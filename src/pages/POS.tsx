import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingCart, 
  CreditCard, 
  Banknote,
  ChevronRight,
  Filter,
  X,
  History,
  Trophy,
  Loader2,
  QrCode,
  Eye,
  EyeOff,
  CheckCircle2,
  Printer,
  ClipboardCheck,
  XCircle,
  ImageIcon,
  Clock3
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { apiFetch } from '@/lib/apiFetch';
import { formatRupiah } from '@/lib/format';

interface Ingredient {
  stockId: string;
  amount: number;
}

interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  promoPrice?: number;
  status: string;
  stock: number;
  description: string;
  displayed: boolean;
  ingredients?: Ingredient[];
  image?: string;
}

interface CartItem extends MenuItem {
  quantity: number;
  note?: string;
}

interface PosTable {
  id: string;
  number: string;
  zone: string;
  type: 'Table' | 'Spot';
}

interface POSProps {
  menuItems: MenuItem[];
  setMenuItems: React.Dispatch<React.SetStateAction<MenuItem[]>>;
  setOrders: React.Dispatch<React.SetStateAction<any[]>>;
  stockItems: any[];
  setStockItems: React.Dispatch<React.SetStateAction<any[]>>;
  orders?: any[];
  onVerifyPaymentProof?: (orderId: string, status: 'approved' | 'rejected') => void;
  onUpdateStatus?: (orderId: string, status: string) => void;
}

export function POS({
  menuItems, setMenuItems, setOrders, stockItems, setStockItems,
  orders = [], onVerifyPaymentProof, onUpdateStatus
}: POSProps) {
  // Dua tab: POS kasir (default) dan verifikasi pesanan/pembayaran dari pelanggan.
  const [activeView, setActiveView] = useState<'pos' | 'verify'>('pos');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('Semua');
  const [isProcessing, setIsProcessing] = useState(false);

  // Tipe pesanan & meja/lokasi — dipilih kasir karena pemesanan dilakukan manual lewat POS,
  // bukan otomatis dari aplikasi pemesanan pelanggan.
  const [orderType, setOrderType] = useState<'Dine-In' | 'Takeaway'>('Dine-In');
  const [tables, setTables] = useState<PosTable[]>([]);
  const [selectedTableId, setSelectedTableId] = useState('');
  const [manualTable, setManualTable] = useState('');
  
  // Promo States
  const [promoCode, setPromoCode] = useState('');
  // Catatan untuk seluruh pesanan (bukan per item), ikut dikirim ke dapur & struk.
  const [orderNote, setOrderNote] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ type: string; discount: number } | null>(null);

  // Payment States
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'QRIS' | null>(null);
  const [amountPaid, setAmountPaid] = useState<string>('');

  // Receipt States
  const [showReceiptDialog, setShowReceiptDialog] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<null | {
    id: string;
    date: string;
    time: string;
    items: { id: string; name: string; price: number; quantity: number; note?: string }[];
    orderTypeLabel: string;
    subtotal: number;
    discountAmount: number;
    appliedPromoCode: string;
    total: number;
    paymentMethod: 'Cash' | 'QRIS' | null;
    amountPaid: number;
    change: number;
    cashierName: string;
    note?: string;
  }>(null);

  // Ambil daftar meja/lokasi dari Smart Tags (sumber yang sama dengan Table Management)
  useEffect(() => {
    apiFetch('/api/smart-tags')
      .then(res => res.json())
      .then((data: any) => {
        // Respons sukses berupa array; error API berupa objek { error } sehingga otomatis terabaikan
        if (Array.isArray(data)) {
          const mapped: PosTable[] = data.map((t: any) => ({
            id: String(t.id),
            number: String(t.number ?? ''),
            zone: String(t.zone ?? ''),
            type: t.type === 'Meja' || t.type === 'Table' ? 'Table' : 'Spot'
          }));
          // Meja dulu, lalu lokasi lain; urut berdasarkan nomor (mis. T1, T2, T10)
          mapped.sort((a, b) => {
            if (a.type !== b.type) return a.type === 'Table' ? -1 : 1;
            return a.number.localeCompare(b.number, 'id', { numeric: true });
          });
          setTables(mapped);
        }
      })
      .catch(() => { /* daftar meja gagal dimuat: kasir tetap bisa isi manual */ });
  }, []);

  const categories = ['Semua', ...Array.from(new Set(menuItems.map(item => item.category)))];

  const subtotal = cart.reduce((sum, item) => sum + ((item.promoPrice || item.price) * item.quantity), 0);
  // Diskon dihitung ulang setiap subtotal berubah; dulu nominalnya dibekukan saat
  // promo diterapkan sehingga total salah setelah item ditambah/dihapus.
  const discountAmount = appliedPromo
    ? Math.min(
        subtotal,
        appliedPromo.type === 'Persentase' || appliedPromo.type === 'Percentage'
          ? (subtotal * Number(appliedPromo.discount)) / 100
          : Number(appliedPromo.discount) || 0
      )
    : 0;
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const total = subtotalAfterDiscount;

  // Meja/lokasi terpilih & label tujuan pesanan yang dikirim ke server
  const selectedTable = tables.find(t => t.id === selectedTableId) || null;
  const tableLabel = selectedTable
    ? (selectedTable.zone ? `${selectedTable.number} · ${selectedTable.zone}` : selectedTable.number)
    : manualTable.trim();
  const destinationLabel = orderType === 'Takeaway' ? 'Take Away' : (tableLabel || 'Dine In');
  const customerLabel = orderType === 'Takeaway'
    ? 'Customer Take Away'
    : `Customer ${selectedTable?.number || manualTable.trim() || 'Dine In'}`;

  const validateOrderMeta = () => {
    if (orderType === 'Dine-In' && !tableLabel) {
      toast.error('Pilih meja/lokasi untuk pesanan Dine In');
      return false;
    }
    return true;
  };

  const handleApplyPromo = async () => {
    const inputCode = promoCode.trim().toUpperCase();
    if (!inputCode) {
      toast.error("Masukkan kode promo");
      return;
    }

    try {
      const res = await apiFetch('/api/promos');
      const promos = await res.json();
      const matched = Array.isArray(promos) ? promos.find((p: any) => p.code?.toUpperCase() === inputCode) : null;

      if (!matched) {
        toast.error("Kode promo tidak ditemukan");
        return;
      }

      if (matched.status !== 'Active') {
        toast.error("Kode promo sudah tidak aktif");
        return;
      }

      if (matched.maxUsage && matched.usageCount >= matched.maxUsage) {
        toast.error("Kuota penggunaan kode promo telah habis");
        return;
      }

      if (matched.minPurchase && subtotal < matched.minPurchase) {
        toast.error(`Minimal pembelian untuk promo ini adalah Rp ${Number(matched.minPurchase).toLocaleString('id-ID')}`);
        return;
      }

      let discount = 0;
      if (matched.type === 'Persentase' || matched.type === 'Percentage') {
        discount = subtotal * (Number(matched.discount) / 100);
      } else {
        discount = Number(matched.discount);
      }

      setAppliedPromo({ type: String(matched.type || ''), discount: Number(matched.discount) || 0 });
      setAppliedPromoCode(inputCode);
      toast.success(`Promo ${matched.title || inputCode} diterapkan: hemat ${formatRupiah(discount)}`);
    } catch (err) {
      toast.error("Gagal memvalidasi kode promo");
    }
  };

  const change = useMemo(() => {
    const paid = parseFloat(amountPaid) || 0;
    return Math.max(0, paid - total);
  }, [amountPaid, total]);

  const canFinishPayment = useMemo(() => {
    if (paymentMethod === 'QRIS') return true;
    if (paymentMethod === 'Cash') return (parseFloat(amountPaid) || 0) >= total;
    return false;
  }, [paymentMethod, amountPaid, total]);

  const toggleDisplay = async (id: string) => {
    const itemToToggle = menuItems.find(i => i.id === id);
    if (!itemToToggle) return;
    
    const newState = !itemToToggle.displayed;

    try {
      const response = await apiFetch(`/api/menu/${id}/display`, {
        method: 'PUT',
        body: JSON.stringify({ displayed: newState })
      });
      
      if (!response.ok) throw new Error('Gagal update ke server');

      setMenuItems(prev => prev.map(item => 
        item.id === id ? { ...item, displayed: newState } : item
      ));
      toast.success(`${itemToToggle.name} ${newState ? 'diaktifkan' : 'dinonaktifkan'}`);
    } catch (err) {
      toast.error('Gagal menyimpan perubahan ke database MySQL');
    }
  };

  const filteredItems = useMemo(() => {
    const filtered = menuItems.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = activeCategory === 'Semua' || item.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
    // Urutan grup kategori di tab "Semua": Makanan diprioritaskan sebelum Minuman (konsisten dengan Katalog Menu)
    const CATEGORY_ORDER = ['Makanan', 'Minuman', 'Ice Cream', 'Snack'];
    const categoryRank = (cat: string) => {
      const idx = CATEGORY_ORDER.indexOf(cat);
      return idx === -1 ? CATEGORY_ORDER.length : idx;
    };
    return [...filtered].sort((a, b) => {
      // 1. Menu habis (stok <= 0) diletakkan paling bawah agar menu tersedia jadi prioritas di atas
      const aOut = Number(a.stock) <= 0 || a.status === 'Habis';
      const bOut = Number(b.stock) <= 0 || b.status === 'Habis';
      const outDiff = Number(aOut) - Number(bOut);
      if (outDiff !== 0) return outDiff;
      // 2. Di tab "Semua": Makanan -> Minuman -> Ice Cream -> Snack -> lainnya
      //    (menu terbaru tetap di atas di dalam grupnya masing-masing)
      if (activeCategory === 'Semua') {
        const catDiff = categoryRank(a.category) - categoryRank(b.category);
        if (catDiff !== 0) return catDiff;
      }
      return 0;
    });
  }, [menuItems, searchTerm, activeCategory]);

  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1, note: '' }];
    });
    toast.success(`${item.name} ditambahkan ke keranjang`);
  };

  const updateNote = (id: string, note: string) => {
    setCart(prev => prev.map(i => i.id === id ? { ...i, note } : i));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.id === id) {
        const newQty = Math.max(1, i.quantity + delta);
        return { ...i, quantity: newQty };
      }
      return i;
    }));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error('Keranjang masih kosong');
      return;
    }
    if (!validateOrderMeta()) return;

    setIsProcessing(true);

    const buildOrder = () => ({
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      table: destinationLabel,
      customer: customerLabel,
      items: cart.map(item => ({
        id: item.id,
        name: item.name,
        price: item.promoPrice || item.price,
        quantity: item.quantity,
        note: item.note
      })),
      total: total,
      paymentMethod,
      amountPaid: paymentMethod === 'Cash' ? parseFloat(amountPaid) : total,
      change: paymentMethod === 'Cash' ? change : 0,
      type: orderType,
      promoCode: appliedPromoCode || undefined,
      notes: orderNote.trim() || undefined
    });

    let placedOrder: { id: string; items: any[]; total: number; amountPaid: number; change: number } | null = null;

    try {
      let response: Response;
      let attempts = 0;
      while (attempts < 5) {
        const attemptOrder = buildOrder();
        response = await apiFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify(attemptOrder)
        });
        
        if (response.ok) {
          const orderForUI = {
            ...attemptOrder,
            status: 'Menunggu',
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            date: new Date().toLocaleDateString('id-ID'),
          };
          placedOrder = {
            id: attemptOrder.id,
            items: attemptOrder.items,
            total: attemptOrder.total,
            amountPaid: attemptOrder.amountPaid,
            change: attemptOrder.change
          };
          setOrders(prev => [orderForUI, ...prev]);
          break;
        }
        
        const errData = await response.json().catch(() => ({}));
        const msg = errData?.details || errData?.error || '';
        if (response.status === 500 && /Duplicate entry/.test(String(msg))) {
          attempts++;
          continue;
        }
        throw new Error(errData.error || 'Gagal memproses transaksi di server');
      }

      if (!response.ok) throw new Error('Gagal memproses transaksi di server setelah retry');

      // 2b. Simpan struk transaksi terakhir untuk ditampilkan & dicetak
      if (placedOrder) {
        const now = new Date();
        let cashierName = 'Kasir';
        try {
          const savedUser = localStorage.getItem('smartorder_user');
          if (savedUser) {
            const parsedUser = JSON.parse(savedUser);
            if (parsedUser?.name) cashierName = parsedUser.name;
          }
        } catch { /* abaikan */ }
        setLastReceipt({
          id: placedOrder.id,
          date: now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
          time: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          items: placedOrder.items,
          orderTypeLabel: destinationLabel,
          subtotal,
          discountAmount,
          appliedPromoCode,
          total,
          paymentMethod,
          amountPaid: placedOrder.amountPaid,
          change: placedOrder.change,
          cashierName,
          note: orderNote.trim()
        });
        setShowReceiptDialog(true);
      }

      // 3. Reset form
      setCart([]);
      setAppliedPromo(null);
      setAppliedPromoCode('');
      setShowPaymentDialog(false);
      setAmountPaid('');
      setPaymentMethod(null);
      setPromoCode('');
      setAppliedPromoCode('');
      setOrderNote('');
      // Meja dikosongkan lagi agar transaksi berikutnya memilih meja/lokasi baru; tipe pesanan dipertahankan
      setSelectedTableId('');
      setManualTable('');
      toast.success('Transaksi berhasil diproses dan disimpan ke Database!');

    } catch (error) {
      toast.error("Terjadi kesalahan sistem saat menyimpan transaksi.");
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const openPayment = (method: 'Cash' | 'QRIS') => {
    if (isProcessing) return;
    if (cart.length === 0) {
      toast.error('Keranjang masih kosong');
      return;
    }
    if (!validateOrderMeta()) return;
    setPaymentMethod(method);
    setAmountPaid(method === 'QRIS' ? total.toString() : '');
    setShowPaymentDialog(true);
  };

  // Badge = pesanan yang pembayarannya belum diverifikasi kasir (bukan semua
  // pesanan berstatus Menunggu: pesanan yang sudah dibayar tetap menunggu di
  // antrean KDS sampai koki menekan MULAI MASAK, jadi tidak ikut dihitung).
  const pendingVerifications = (orders || []).filter((o: any) => {
    const proofStatus = String(o.paymentProofStatus || '').toLowerCase();
    const paid = proofStatus === 'approved' || proofStatus === 'terverifikasi';
    const rejected = proofStatus === 'rejected' || proofStatus === 'ditolak';
    return o.status === 'Menunggu' && !paid && !rejected;
  });

  return (
    <div className="flex flex-col gap-3 h-auto md:h-[calc(100vh-104px)]">
      {/* Tab terminal: POS tetap utuh, verifikasi dipisah agar tidak mengganggu kasir */}
      <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl w-fit shrink-0" role="tablist" aria-label="Mode terminal">
        <button
          role="tab"
          aria-selected={activeView === 'pos'}
          onClick={() => setActiveView('pos')}
          className={cn(
            "px-4 h-9 rounded-lg text-sm font-semibold transition-all flex items-center gap-2",
            activeView === 'pos' ? "bg-white text-orange-600 shadow-sm" : "text-stone-500 hover:text-stone-700"
          )}
        >
          <ShoppingCart size={15} /> Kasir (POS)
        </button>
        <button
          role="tab"
          aria-selected={activeView === 'verify'}
          onClick={() => setActiveView('verify')}
          className={cn(
            "px-4 h-9 rounded-lg text-sm font-semibold transition-all flex items-center gap-2",
            activeView === 'verify' ? "bg-white text-orange-600 shadow-sm" : "text-stone-500 hover:text-stone-700"
          )}
        >
          <ClipboardCheck size={15} /> Verifikasi Pesanan
          {pendingVerifications.length > 0 && (
            <span className="ml-1 min-w-[1.25rem] h-5 px-1 rounded-full bg-orange-600 text-white text-[10px] font-bold flex items-center justify-center">
              {pendingVerifications.length}
            </span>
          )}
        </button>
      </div>

      {activeView === 'verify' ? (
        <VerificationPanel
          orders={orders}
          onVerifyPaymentProof={onVerifyPaymentProof}
        />
      ) : (
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 flex-1 min-h-0 max-lg:[&>*]:min-w-0">
      {/* Left Side: Product Selection */}
      <div className="flex-1 min-w-0 flex flex-col gap-4 overflow-hidden">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
            <Input 
              placeholder="Cari menu..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 h-11 bg-white border-stone-200"
            />
          </div>
          <Tabs value={activeCategory} onValueChange={setActiveCategory} className="w-auto">
            <TabsList className="bg-stone-100 p-1 flex-wrap h-auto">
              {categories.map(cat => (
                <TabsTrigger 
                  key={cat} 
                  value={cat}
                  className="px-3 sm:px-4 py-2 data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm text-xs sm:text-sm"
                >
                  {cat}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <ScrollArea className="flex-1 md:min-h-0 pr-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-4">
            {filteredItems.length === 0 && (
              <div className="col-span-full py-16 text-center text-sm text-neutral-500">
                Menu tidak ditemukan. Coba ubah kata kunci atau kategori.
              </div>
            )}
            {filteredItems.map(item => {
              const isDeactivated = !item.displayed;
              const isSoldOut = Number(item.stock) <= 0 || item.status === 'Habis';
              const isUnavailable = isDeactivated || isSoldOut;
              return (
                <Card
                  key={item.id}
                  role="button"
                  tabIndex={isUnavailable ? -1 : 0}
                  aria-disabled={isUnavailable}
                  className={cn(
                    "group overflow-hidden border border-neutral-200 bg-white transition-colors",
                    isUnavailable ? "opacity-40 cursor-not-allowed" : "cursor-pointer hover:border-orange-300"
                  )}
                  onClick={() => !isUnavailable && addToCart(item)}
                  onKeyDown={(e) => {
                    if (isUnavailable) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      addToCart(item);
                    }
                  }}
                >
                  <div className="aspect-square bg-neutral-100 relative overflow-hidden">
                    <img 
                      src={item.image || '/placeholder-menu.svg'} 
                      alt={item.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleDisplay(item.id);
                      }}
                      className={cn(
                        "absolute top-2 left-2 p-1.5 rounded-md bg-white/90 border border-neutral-200 transition-colors",
                        item.displayed ? "text-neutral-900" : "text-neutral-400"
                      )}
                    >
                      {item.displayed ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <div className="absolute top-2 right-2">
                      {item.promoPrice ? (
                        <>
                          <Badge className="bg-neutral-900 text-white border-0 mr-1">
                            {formatRupiah(item.promoPrice || 0)}
                          </Badge>
                          <Badge variant="outline" className="bg-white text-neutral-400 border-neutral-200 line-through text-[10px]">
                            {formatRupiah(item.price || 0)}
                          </Badge>
                        </>
                      ) : (
                        <Badge className="bg-white text-neutral-900 border border-neutral-200">
                          {formatRupiah(item.price || 0)}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-medium text-neutral-900 truncate text-sm">{item.name}</h3>
                      {isSoldOut && (
                        <Badge className="bg-red-100 text-red-700 border-0 text-[10px] shrink-0">Habis</Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 mt-0.5">{item.category}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {/* Right Side: Cart & Checkout — sticky di layar besar, static di layar kecil */}
      <Card className="w-full md:w-[320px] lg:w-[380px] xl:w-[420px] shrink-0 flex flex-col border border-neutral-200 bg-white md:sticky md:top-4 md:max-h-[calc(100vh-104px)]">
        <CardHeader className="border-b border-neutral-100 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-neutral-900 text-white flex items-center justify-center">
                <ShoppingCart size={16} />
              </div>
              <CardTitle className="text-base font-semibold">Daftar Pesanan</CardTitle>
            </div>
            <span className="text-[11px] font-medium text-neutral-500">{cart.reduce((a, b) => a + b.quantity, 0)} item</span>
          </div>
        </CardHeader>
        
        <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-100 flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0 space-y-2">
            <label className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wide block">Tipe Pesanan</label>
            <Select
              value={orderType}
              items={[{ value: 'Dine-In', label: 'Dine In' }, { value: 'Takeaway', label: 'Take Away' }]}
              onValueChange={(v) => setOrderType(v as 'Dine-In' | 'Takeaway')}
            >
              <SelectTrigger size="sm" className="w-full bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Dine-In">Dine In</SelectItem>
                <SelectItem value="Takeaway">Take Away</SelectItem>
              </SelectContent>
            </Select>
            {orderType === 'Dine-In' && (
              tables.length > 0 ? (
                <Select
                  value={selectedTableId}
                  items={tables.map(t => ({
                    value: t.id,
                    label: `${t.number}${t.zone ? ` · ${t.zone}` : ''}${t.type === 'Spot' ? ' (Lokasi)' : ''}`,
                  }))}
                  onValueChange={setSelectedTableId}
                >
                  <SelectTrigger size="sm" className="w-full bg-white">
                    <SelectValue placeholder="Pilih meja / lokasi" />
                  </SelectTrigger>
                  <SelectContent>
                    {tables.map(t => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.number}{t.zone ? ` · ${t.zone}` : ''}{t.type === 'Spot' ? ' (Lokasi)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  placeholder="Tulis meja/lokasi (mis. Meja 5)..."
                  value={manualTable}
                  onChange={(e) => setManualTable(e.target.value)}
                  className="h-7 text-xs bg-white border-stone-200"
                />
              )
            )}
          </div>
          <span className="text-[11px] font-medium px-2 py-1 rounded-md bg-neutral-900 text-white shrink-0">KASIR</span>
        </div>

        <ScrollArea className="flex-1 min-h-0">
          <div className="p-4 space-y-3">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-neutral-400 text-center">
                <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center mb-3">
                  <ShoppingCart size={20} className="opacity-40" />
                </div>
                <p className="text-sm font-medium text-neutral-600">Keranjang kosong</p>
                <p className="text-[11px] mt-1 text-neutral-500">Pilih menu untuk memulai pesanan</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.id} className="flex gap-3">
                  <div className="w-10 h-10 rounded-md bg-neutral-100 overflow-hidden shrink-0 border border-neutral-200">
                    <img src={item.image || '/placeholder-menu.svg'} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-neutral-900 truncate">{item.name}</h4>
                    <p className="text-[11px] text-neutral-500 font-medium mt-0.5">{formatRupiah((item.promoPrice || item.price || 0) * item.quantity)}</p>
                    
                    {/* Catatan per item — tampil di KDS sebagai catatan item */}
                    <div className="mt-2">
                      <Input 
                        placeholder="Catatan item (mis. tanpa sambal)"
                        value={item.note || ''}
                        onChange={(e) => updateNote(item.id, e.target.value)}
                        maxLength={120}
                        className="h-8 text-[11px] bg-stone-50 border-stone-200 focus:ring-orange-500 py-1"
                      />
                    </div>

                    <div className="flex items-center gap-3 mt-3">
                      <div className="flex items-center bg-stone-100 rounded-lg p-0.5">
                        <button 
                          onClick={() => updateQuantity(item.id, -1)}
                          className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-white text-stone-600 transition-all"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-stone-900">{item.quantity}</span>
                        <button 
                          onClick={() => updateQuantity(item.id, 1)}
                          className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-white text-stone-600 transition-all"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button 
                        onClick={() => removeFromCart(item.id)}
                        className="text-stone-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        <CardFooter className="flex-col gap-4 p-6 bg-stone-50/50 border-t border-stone-100">
          {/* Catatan pesanan: ikut tampil di KDS dan struk */}
          <div className="w-full">
            <label htmlFor="order-note" className="text-[10px] font-bold uppercase tracking-wide text-stone-500">
              Catatan pesanan
            </label>
            <textarea
              id="order-note"
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              maxLength={200}
              rows={2}
              placeholder="mis. tanpa sambal, dibungkus terpisah"
              className="mt-1 w-full resize-none rounded-lg border border-stone-200 bg-white px-2.5 py-2 text-xs text-stone-800 outline-none focus:border-orange-400"
            />
          </div>

          {/* Promo Code Input */}
          <div className="w-full flex gap-2 pb-3 border-b border-stone-100">
            <Input 
              id="promo-code-input"
              placeholder="Masukkan kode promo..." 
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              className="h-9 text-xs bg-white border-stone-200"
              disabled={cart.length === 0}
            />
            <Button 
              variant="outline" 
              onClick={handleApplyPromo}
              className="h-9 text-xs border-stone-200 font-bold hover:text-orange-600 hover:border-orange-200"
              disabled={cart.length === 0}
            >
              Terapkan
            </Button>
          </div>

          <div className="w-full space-y-2">
            <div className="flex justify-between text-sm text-stone-500">
              <span>Subtotal</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-sm text-green-600 font-bold">
                <span>Diskon {appliedPromoCode ? `(${appliedPromoCode})` : ''}</span>
                <span>- {formatRupiah(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold text-stone-900 pt-2 border-t border-stone-200">
              <span>Total</span>
              <span className="text-orange-600">{formatRupiah(total)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full">
            <Button 
              variant="outline" 
              className="h-12 bg-white hover:bg-orange-50 hover:text-orange-600 hover:border-orange-500 text-stone-900 border-stone-300 font-bold shadow-lg transition-all px-2 text-sm sm:text-base"
              onClick={() => openPayment('QRIS')}
              disabled={isProcessing || cart.length === 0}
            >
              <QrCode size={18} className="mr-1 sm:mr-2 shrink-0" />
              QRIS
            </Button>
            <Button 
              className="h-12 bg-stone-900 hover:bg-stone-800 text-white font-bold shadow-lg transition-all px-2 text-sm sm:text-base"
              onClick={() => openPayment('Cash')}
              disabled={isProcessing || cart.length === 0}
            >
              <Banknote size={18} className="mr-1 sm:mr-2 shrink-0" />
              Tunai
            </Button>
          </div>
          
          <p className="text-[10px] text-center text-stone-400 font-medium">
            Transaksi akan otomatis tercatat di laporan harian dan memotong stok inventory.
          </p>
        </CardFooter>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {paymentMethod === 'Cash' ? <Banknote className="text-orange-600" /> : <QrCode className="text-orange-600" />}
              Pembayaran {paymentMethod === 'Cash' ? 'Tunai' : 'QRIS'}
            </DialogTitle>
            <DialogDescription>
              Selesaikan transaksi untuk pesanan {destinationLabel}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-stone-500">Total Tagihan</span>
                <span className="text-lg font-bold text-stone-900">{formatRupiah(total)}</span>
              </div>
            </div>

            {paymentMethod === 'Cash' ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-stone-700">Uang Diterima</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">Rp</span>
                    <Input 
                      type="number"
                      placeholder="0"
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      className="pl-10 h-12 text-lg font-bold focus:ring-orange-500"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {Array.from(
                    new Set([
                      total,
                      total + 5000,
                      Math.ceil(total / 50000) * 50000,
                      Math.ceil(total / 100000) * 100000,
                    ])
                  )
                    .filter(v => v > 0 && v >= total)
                    .map(val => (
                      <Button
                        key={val}
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => setAmountPaid(String(val))}
                      >
                        {val === total ? 'Uang Pas' : formatRupiah(val)}
                      </Button>
                    ))}
                </div>

                <div className={cn(
                  "p-4 rounded-xl border-2 transition-all",
                  (parseFloat(amountPaid) || 0) >= total 
                    ? "bg-green-50 border-green-200" 
                    : "bg-red-50 border-red-100"
                )}>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-stone-600">Kembalian</span>
                    <span className={cn(
                      "text-xl font-bold",
                      (parseFloat(amountPaid) || 0) >= total ? "text-green-600" : "text-red-500"
                    )}>
                      {formatRupiah(change)}
                    </span>
                  </div>
                  {(parseFloat(amountPaid) || 0) < total && (
                    <p className="text-[10px] text-red-500 mt-1 font-medium italic">
                      * Uang tidak cukup
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-4 sm:p-6 bg-white border-2 border-stone-100 rounded-2xl">
                <div className="w-full max-w-[280px] sm:w-64 sm:h-64 rounded-xl overflow-hidden border border-stone-200 mb-4 bg-white">
                  <img 
                    src="/qris-static.jpeg" 
                    alt="QRIS Ngolab" 
                    className="w-full h-full object-contain"
                  />
                </div>
                <p className="text-sm font-bold text-stone-900">Scan QRIS Ngolab</p>
                <p className="text-xs text-stone-500 mt-1 text-center">Tunjukkan QR ke pelanggan untuk pembayaran</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowPaymentDialog(false)}>Batal</Button>
            <Button 
              className="bg-orange-600 hover:bg-orange-700 text-white font-bold px-8 shadow-lg shadow-orange-200"
              onClick={handleCheckout}
              disabled={isProcessing || !canFinishPayment}
            >
              {isProcessing ? <Loader2 className="animate-spin mr-2" /> : null}
              Selesaikan Pembayaran
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Dialog */}
      <Dialog open={showReceiptDialog} onOpenChange={setShowReceiptDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle2 className="w-5 h-5" />
              Transaksi Berhasil
            </DialogTitle>
            <DialogDescription>
              Struk siap dicetak ke printer thermal
            </DialogDescription>
          </DialogHeader>

          {lastReceipt && (
            <div className="space-y-4 py-2">
              {/* Struk thermal 80mm */}
              <div id="pos-receipt" className="bg-white text-black mx-auto w-[300px] font-mono text-[11px] leading-relaxed print:w-[80mm] print:mx-0 print:shadow-none">
                <div className="text-center">
                  <p className="text-sm font-bold">NGOLAB SMART ORDER</p>
                  <p>Smart Order</p>
                  <p className="border-t border-dashed border-black my-2"></p>
                </div>
                <div className="flex justify-between">
                  <span>No.</span>
                  <span>{lastReceipt.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal</span>
                  <span>{lastReceipt.date} {lastReceipt.time}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir</span>
                  <span>{lastReceipt.cashierName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tipe</span>
                  <span>{lastReceipt.orderTypeLabel}</span>
                </div>
                <p className="border-t border-dashed border-black my-2"></p>
                {lastReceipt.items.map(item => (
                  <div key={item.id} className="mb-1">
                    <p className="font-bold">{item.name}</p>
                    <div className="flex justify-between">
                      <span>{item.quantity} x {item.price.toLocaleString('id-ID')}</span>
                      <span>{(item.price * item.quantity).toLocaleString('id-ID')}</span>
                    </div>
                    {item.note && <p className="italic">+ {item.note}</p>}
                  </div>
                ))}
                {lastReceipt.note && (
                  <div className="mt-1">
                    <p className="font-bold">Catatan:</p>
                    <p className="italic whitespace-pre-wrap">{lastReceipt.note}</p>
                  </div>
                )}
                <p className="border-t border-dashed border-black my-2"></p>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{lastReceipt.subtotal.toLocaleString('id-ID')}</span>
                </div>
                {lastReceipt.discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Diskon {lastReceipt.appliedPromoCode ? `(${lastReceipt.appliedPromoCode})` : ''}</span>
                    <span>-{lastReceipt.discountAmount.toLocaleString('id-ID')}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm">
                  <span>TOTAL</span>
                  <span>Rp {lastReceipt.total.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between">
                  <span>Bayar ({lastReceipt.paymentMethod === 'Cash' ? 'Tunai' : 'QRIS'})</span>
                  <span>{lastReceipt.amountPaid.toLocaleString('id-ID')}</span>
                </div>
                {lastReceipt.paymentMethod === 'Cash' && (
                  <div className="flex justify-between">
                    <span>Kembali</span>
                    <span>{lastReceipt.change.toLocaleString('id-ID')}</span>
                  </div>
                )}
                <p className="border-t border-dashed border-black my-2"></p>
                <div className="text-center">
                  <p>Terima kasih!</p>
                  <p>Barang yang sudah dibeli</p>
                  <p>tidak dapat ditukar.</p>
                </div>
                <div className="h-6"></div>
                <p className="text-center text-[9px] text-stone-400 print:hidden">--- potong di sini ---</p>
              </div>

              <div className="grid grid-cols-2 gap-2 print:hidden">
                <Button variant="outline" onClick={() => setShowReceiptDialog(false)}>Tutup</Button>
                <Button
                  className="bg-stone-900 hover:bg-stone-800 text-white font-bold"
                  onClick={() => {
                    document.body.classList.add('receipt-printing');
                    window.print();
                    setTimeout(() => document.body.classList.remove('receipt-printing'), 500);
                  }}
                >
                  <Printer size={16} className="mr-2" />
                  Cetak Struk
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tab "Verifikasi Pesanan": kasir memeriksa pesanan/pembayaran yang masuk dari
// aplikasi pelanggan sebelum diproses ke dapur.
// ─────────────────────────────────────────────────────────────────────────────
interface VerificationPanelProps {
  orders: any[];
  onVerifyPaymentProof?: (orderId: string, status: 'approved' | 'rejected', reason?: string) => void;
}

const REJECT_REASONS = [
  'Nominal transfer tidak sesuai',
  'Bukti tidak jelas / terpotong',
  'Bukan bukti transfer Ngolab',
  'Pesanan ganda / dobel bayar',
];

function VerificationPanel({ orders, onVerifyPaymentProof }: VerificationPanelProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Bukti yang sudah dibuka kasir. Tombol Setujui baru aktif setelah bukti dilihat,
  // supaya verifikasi tidak berubah jadi "klik setujui tanpa memeriksa".
  const [openedProofs, setOpenedProofs] = useState<Record<string, boolean>>({});
  const [rejecting, setRejecting] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [rejectNote, setRejectNote] = useState('');

  const paymentState = (o: any) => String(o.paymentProofStatus || '').toLowerCase();
  const isPaid = (o: any) => ['approved', 'terverifikasi'].includes(paymentState(o));
  const isRejected = (o: any) => ['rejected', 'ditolak'].includes(paymentState(o));
  // Bukti transfer yang masih menunggu keputusan kasir.
  const needsPaymentCheck = (o: any) => !!o.paymentProofUrl && !isPaid(o) && !isRejected(o);

  // Kasir hanya memverifikasi PEMBAYARAN. Status pesanan tidak diubah di sini:
  // pesanan tetap "Menunggu" di antrean KDS sampai koki menekan MULAI MASAK.
  const pending = orders
    .filter((o: any) => o.status === 'Menunggu' && !isPaid(o) && !isRejected(o))
    .slice()
    .sort((a: any, b: any) => String(a.time || '').localeCompare(String(b.time || '')));

  const run = async (id: string, fn: () => void | Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const openProof = (order: any) => {
    setPreview(order.paymentProofUrl);
    setOpenedProofs(prev => ({ ...prev, [String(order.id)]: true }));
  };

  const openReject = (order: any) => {
    setRejectReason(REJECT_REASONS[0]);
    setRejectNote('');
    setRejecting(order);
  };

  const submitReject = () => {
    if (!rejecting) return;
    const order = rejecting;
    const reason = rejectNote.trim() ? `${rejectReason} — ${rejectNote.trim()}` : rejectReason;
    setRejecting(null);
    run(order.id, () => onVerifyPaymentProof?.(order.id, 'rejected', reason));
  };

  if (pending.length === 0) {
    return (
      <Card className="flex-1 min-h-0 border border-dashed border-neutral-200 bg-white">
        <CardContent className="h-full flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center">
            <CheckCircle2 className="text-green-600" size={24} />
          </div>
          <p className="text-sm font-semibold text-neutral-800">Tidak ada pesanan yang menunggu verifikasi</p>
          <p className="text-xs text-neutral-500 max-w-sm">
            Kasir hanya memverifikasi pembayaran. Setelah pembayaran terverifikasi, pesanan masuk antrean KDS
            dan baru mulai dimasak saat koki menekan MULAI MASAK.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <div className="grid gap-3 lg:grid-cols-2 pb-4">
          {pending.map((order: any) => {
            const proof = needsPaymentCheck(order);
            const checked = !!openedProofs[String(order.id)];
            const busy = busyId === order.id;
            const total = Number(order.total) || 0;
            return (
              <Card key={order.id} className="border border-neutral-200 bg-white flex flex-col">
                <CardHeader className="pb-3 border-b border-neutral-100">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-lg font-bold text-neutral-900 truncate">
                        {order.table || 'Walk-in'}
                      </CardTitle>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-neutral-500">
                        <span className="font-mono">#{String(order.id).slice(-6)}</span>
                        <span className="text-neutral-300">•</span>
                        <Clock3 size={12} />
                        <span>{order.time || '-'}</span>
                        {order.type && (
                          <>
                            <span className="text-neutral-300">•</span>
                            <span>{order.type}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <Badge
                      className={cn(
                        "border text-[10px] font-bold shrink-0",
                        proof ? "bg-amber-100 text-amber-800 border-amber-200" : "bg-neutral-100 text-neutral-600 border-neutral-200"
                      )}
                    >
                      {proof ? 'Perlu verifikasi bayar' : 'Belum dibayar'}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="py-3 flex-1">
                  <div className="space-y-1.5">
                    {(order.items || []).map((item: any, i: number) => (
                      <div key={i} className="flex justify-between text-sm">
                        <span className="text-neutral-700 min-w-0 truncate">
                          <span className="font-bold text-neutral-900">{item.quantity}x</span> {item.name}
                        </span>
                        <span className="text-neutral-500 font-mono text-xs shrink-0 ml-2">
                          {formatRupiah((Number(item.price) || 0) * (Number(item.quantity) || 0))}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.notes && (
                    <div className="mt-2 rounded-md bg-amber-50 border border-amber-100 px-2 py-1.5">
                      <p className="text-[10px] font-bold text-amber-800 uppercase">Catatan</p>
                      <p className="text-[11px] text-amber-700 whitespace-pre-wrap">{order.notes}</p>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-neutral-100">
                    <span className="text-xs text-neutral-500">
                      {order.paymentMethod || 'Tunai'}
                    </span>
                    <span className="text-lg font-bold text-neutral-900">{formatRupiah(total)}</span>
                  </div>

                  {order.paymentProofUrl && (
                    <div className="mt-2 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => openProof(order)}
                        className="relative block w-full overflow-hidden rounded-lg border border-neutral-200 hover:border-orange-300 transition-colors"
                      >
                        <img
                          src={order.paymentProofUrl}
                          alt="Bukti pembayaran"
                          className="h-40 w-full object-cover"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-neutral-900/75 text-white text-[11px] font-semibold py-1.5 flex items-center justify-center gap-1.5">
                          <ImageIcon size={12} /> Ketuk untuk periksa bukti
                        </span>
                      </button>
                      {checked && (
                        <p className="text-[11px] font-semibold text-green-700 flex items-center gap-1">
                          <CheckCircle2 size={12} /> Bukti sudah diperiksa
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="pt-0 pb-3 px-4">
                  {proof ? (
                    <div className="w-full space-y-2">
                      {!checked && (
                        <p className="text-[11px] text-neutral-500">
                          Buka bukti pembayaran dulu untuk bisa menyetujui.
                        </p>
                      )}
                      <div className="flex gap-2">
                        <Button
                          className="flex-1 h-10 bg-green-600 hover:bg-green-700 text-white text-xs font-bold gap-1.5 disabled:bg-neutral-200 disabled:text-neutral-500"
                          disabled={busy || !checked || !onVerifyPaymentProof}
                          onClick={() => run(order.id, () => onVerifyPaymentProof?.(order.id, 'approved'))}
                        >
                          <CheckCircle2 size={14} /> Setujui Pembayaran
                        </Button>
                        <Button
                          variant="outline"
                          className="flex-1 h-10 border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold gap-1.5"
                          disabled={busy || !onVerifyPaymentProof}
                          onClick={() => openReject(order)}
                        >
                          <XCircle size={14} /> Tolak
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      className="w-full h-10 bg-green-600 hover:bg-green-700 text-white text-xs font-bold gap-1.5"
                      disabled={busy || !onVerifyPaymentProof}
                      onClick={() => run(order.id, () => onVerifyPaymentProof?.(order.id, 'approved'))}
                    >
                      <CheckCircle2 size={14} /> Pembayaran Diterima
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Pratinjau bukti pembayaran */}
      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bukti Pembayaran</DialogTitle>
            <DialogDescription>Periksa nominal dan tujuan transfer sebelum menyetujui.</DialogDescription>
          </DialogHeader>
          {preview && (
            <img src={preview} alt="Bukti pembayaran" className="w-full rounded-lg border border-neutral-200" />
          )}
          <DialogFooter>
            <Button onClick={() => setPreview(null)}>Sudah diperiksa</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Alasan penolakan */}
      <Dialog open={!!rejecting} onOpenChange={(open) => !open && setRejecting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak bukti pembayaran</DialogTitle>
            <DialogDescription>
              Pesanan {rejecting ? `#${String(rejecting.id).slice(-6)}` : ''} tetap di antrean KDS; pelanggan perlu mengunggah ulang bukti.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {REJECT_REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2 rounded-md border border-neutral-200 px-3 py-2 text-sm cursor-pointer hover:border-orange-300">
                <input
                  type="radio"
                  name="reject-reason"
                  value={r}
                  checked={rejectReason === r}
                  onChange={() => setRejectReason(r)}
                  className="accent-orange-600"
                />
                <span className="text-neutral-800">{r}</span>
              </label>
            ))}
            <textarea
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Catatan tambahan (opsional)"
              rows={2}
              className="w-full rounded-md border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-orange-400"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Batal</Button>
            <Button className="bg-red-600 hover:bg-red-700 text-white" onClick={submitReject}>
              Tolak pembayaran
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
