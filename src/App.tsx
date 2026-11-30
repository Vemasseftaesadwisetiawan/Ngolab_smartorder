'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { ThemeProvider } from '@/components/theme-provider';
import { Dashboard } from '@/pages/Dashboard';
import { POS } from '@/pages/POS';
import { KDS } from '@/pages/KDS';
import { MenuCatalog } from '@/pages/MenuCatalog';
import { ManageMenu } from '@/pages/ManageMenu';
import { TableManagement } from '@/pages/TableManagement';
import { StockManagement } from '@/pages/StockManagement';
import { RecipeManagement } from '@/pages/RecipeManagement';
import { TransactionHistory } from '@/pages/TransactionHistory';
import { PromoManagement } from '@/pages/PromoManagement';
import { SalesReport } from '@/pages/SalesReport';
import { UserManagement } from '@/pages/UserManagement';
import { RatingManagement } from '@/pages/RatingManagement';
import { PointsManagement } from '@/pages/PointsManagement';
import { Login } from '@/pages/Login';
import { Profile } from '@/pages/Profile';
import { RatingInput } from '@/pages/RatingInput';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { playNotificationChime } from '@/lib/utils';
import { apiFetch, clearAuthToken, getApiBaseUrl } from '@/lib/apiFetch';
import { CustomerView } from '@/pages/CustomerView';
import { StoreSettings } from '@/pages/StoreSettings';

// Catatan: tidak ada data awal di sisi klien. Semua data menu, pesanan, user,
// promo, dan stok dimuat dari API. Dulu di sini ada `initialPromos` berisi
// promo contoh (RAMADHAN20, PELAJAR5K) yang tampil sebagai data asli setiap
// kali API promo gagal — itu dihapus supaya UI tidak pernah menampilkan data
// palsu.


export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem('smartorder_auth') === 'true';
  });
  const [userRole, setUserRole] = useState<string | null>(() => {
    return localStorage.getItem('smartorder_role');
  });
  const [activePage, setActivePage] = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  
  // Global State
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [promos, setPromos] = useState<any[]>([]);
  const [stockItems, setStockItems] = useState<any[]>([]);

  // Helper to refresh menu items from API
  const refreshMenu = () => {
    apiFetch('/api/menu')
      .then(res => res.json())
      .then(data => {
        if (data && !data.error && Array.isArray(data)) {
          const menuDariDatabase = data.map((item: any) => ({
            id: String(item.id),
            name: item.name,
            category: item.category,
            price: Number(item.price),
            status: item.status,
            stock: item.stock,
            displayed: item.displayed !== undefined ? Boolean(item.displayed) : true,
            description: item.description || '',
            promoPrice: item.promoPrice ? Number(item.promoPrice) : undefined,
            image: item.image_url
              ? `${window.location.origin}${item.image_url}`
              : '/placeholder-menu.svg',
            ingredients: (item.ingredients || []).map((ing: any) => ({
              ...ing,
              stockId: String(ing.stockId)
            })),
            availability_type: item.availability_type || 'permanent',
            available_from: item.available_from || undefined,
            available_to: item.available_to || undefined
          }));
          setMenuItems(menuDariDatabase);
        }
      })
      .catch(err => console.error("Gagal memanggil API Menu.", err));
  };

  // Helper to refresh stock items from API
  const refreshStock = () => {
    apiFetch('/api/stock')
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          const mapped = data.map((item: any) => ({
            ...item,
            id: String(item.id)
          }));
          setStockItems(mapped);
        }
      })
      .catch(err => console.error("Gagal memanggil API Stok.", err));
  };

  // Ambil Data Menu dari Database MySQL (Backend) saat aplikasi pertama dimuat
  useEffect(() => {
    refreshMenu();
    refreshStock();

    // Ambil Data Akun Pengguna (Users)
    apiFetch('/api/users')
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          setUsers(data);
        }
      })
      .catch(err => console.error("Gagal memanggil API Users.", err));

    // Ambil Data Promo (Promos)
    apiFetch('/api/promos')
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          setPromos(data);
        } else {
          setPromos([]);
        }
      })
      .catch(err => {
        console.error("Gagal memanggil API Promos.", err);
        setPromos([]);
      });

  }, []);

  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const isInitialLoadRef = useRef(true);

  // Polling Data Transaksi (Orders) secara berkala (tiap 3 detik) untuk Notifikasi Lonceng KDS
  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await apiFetch('/api/orders');
        const data = await res.json();
        if (data && !data.error) {
          if (isInitialLoadRef.current) {
            const initialIds = new Set(data.map((o: any) => String(o.id)));
            knownOrderIdsRef.current = initialIds;
            isInitialLoadRef.current = false;
            setOrders(data);
          } else {
            let hasNewOrder = false;
            let newestOrder: any = null;

            data.forEach((order: any) => {
              const orderIdStr = String(order.id);
              if (!knownOrderIdsRef.current.has(orderIdStr)) {
                knownOrderIdsRef.current.add(orderIdStr);
                if (order.status === 'Menunggu') {
                  hasNewOrder = true;
                  newestOrder = order;
                }
              }
            });

            setOrders(data);

            if (hasNewOrder && newestOrder) {
              playNotificationChime();
              toast.success(`🔔 Pesanan Baru Masuk! #${newestOrder.id}`, {
                description: `Meja: ${newestOrder.table || 'Walk-in'} | Rincian: ${newestOrder.items?.length || 0} item`,
                duration: 8000,
              });
              refreshMenu();
              refreshStock();
            }
          }
        }
      } catch (err) {
        console.error("Gagal memanggil API Orders.", err);
      }
    };

    fetchOrders();
    const interval = setInterval(fetchOrders, 3000);
    return () => clearInterval(interval);
  }, []);

  // Logic Update Status Pesanan ke Backend
  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const response = await apiFetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus })
      });
      if (!response.ok) throw new Error('Gagal update status');
      
      // Update state lokal agar UI langsung berubah
      setOrders(prevOrders => {
        const updatedOrders = prevOrders.map(order => 
          order.id === orderId 
            ? { 
                ...order, 
                status: newStatus,
              }
            : order
        );
        return updatedOrders;
      });
    } catch (err) {
      console.error("Gagal mengupdate status pesanan:", err);
    }
  };

  const handleVerifyPaymentProof = async (orderId: string, status: 'approved' | 'rejected', reason?: string) => {
    try {
      const response = await apiFetch(`/api/orders/${orderId}/payment-proof/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, reason })
      });
      if (!response.ok) throw new Error('Gagal update verifikasi');
      
      // Verifikasi kasir hanya mengubah status pembayaran. Status pesanan
      // dibiarkan apa adanya supaya pesanan tetap di antrean KDS dan baru
      // berubah jadi "Sedang Disiapkan" saat koki menekan MULAI MASAK.
      setOrders(prevOrders => prevOrders.map(order => 
        order.id === orderId 
          ? { 
              ...order, 
              paymentProofStatus: status === 'approved' ? 'Terverifikasi' : 'Ditolak',
              paymentNote: status === 'rejected' ? (reason || null) : null
            }
          : order
      ));
      
      toast.success(status === 'approved' ? 'Pembayaran terverifikasi — pesanan menunggu koki mulai masak' : 'Bukti pembayaran ditolak');
    } catch (err) {
      console.error("Gagal verifikasi bukti pembayaran:", err);
      toast.error("Gagal memverifikasi bukti pembayaran");
    }
  };

  // Reset search when page changes
  useEffect(() => {
    setGlobalSearchTerm('');
  }, [activePage]);

  const handleLogin = (role: string) => {
    setIsAuthenticated(true);
    setUserRole(role);
    // Simpan sesi ke memori browser agar tidak hilang saat di-refresh
    localStorage.setItem('smartorder_auth', 'true');
    localStorage.setItem('smartorder_role', role);

    // Simpan user lengkap untuk halaman Profil (ditulis oleh Login via onLoginUser)
    // (kompatibilitas: kalau sudah ada, biarkan)
    // Role-specific landing page
    if (role === 'Kasir') {
      setActivePage('pos');
    } else if (role === 'Koki') {
      setActivePage('kds');
    } else if (role === 'Admin') {
      setActivePage('dashboard');
    } else {
      setActivePage('dashboard');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserRole(null);
    clearAuthToken();
    localStorage.removeItem('smartorder_auth');
    localStorage.removeItem('smartorder_role');
  };

  const getPageTitle = (page: string) => {
    switch (page) {
      case 'profile': return 'Profil Saya';
      case 'pos': return 'POS Terminal';
      case 'kds': return 'Kitchen Display (KDS)';
      case 'dashboard': return 'Dashboard';
      case 'menu-catalog': return 'Katalog Menu';
      case 'manage-menu': return 'Kelola Menu';
      case 'recipe': return 'Kelola Resep';
      case 'manage-tables': return 'Smart Tag / Meja';
      case 'stock': return 'Stok Bahan Baku';
      case 'history': return 'Histori Transaksi';
      case 'promo': return 'Kelola Promo';
      case 'reports': return 'Laporan Penjualan';
      case 'users': return 'Kelola User';
      case 'points': return 'Kelola Poin & Rewards';
      case 'ratings': return 'Rating & Ulasan';
      case 'store-status': return 'Status Toko';
      default: return 'Dashboard';
    }
  };

  // Tautan QR meja membawa ?meja=<nomor>&zona=<zona>; pelanggan harus melihat
  // halaman pelanggan, bukan form login admin.
  if (new URLSearchParams(window.location.search).get('meja')) {
    return (
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        <div className="min-h-screen bg-stone-50 text-stone-900 font-sans">
          <CustomerView />
          <Toaster position="top-right" />
        </div>
      </ThemeProvider>
    );
  }

  if (window.location.pathname === '/ratings-input') {
    return (
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} forcedTheme="light">
        <div className="flex h-screen bg-stone-50 overflow-hidden text-stone-900 font-sans">
          <RatingInput />
          <Toaster position="top-right" />
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} forcedTheme="light">
      <div className="flex h-screen bg-stone-50 overflow-hidden text-stone-900 font-sans">
      {!isAuthenticated ? (
        <Login onLogin={handleLogin} />
      ) : (
        <>
          <Sidebar 
            activePage={activePage} 
            setActivePage={setActivePage} 
            collapsed={collapsed}
            setCollapsed={setCollapsed}
            onLogout={handleLogout}
            userRole={userRole}
          />
          
          <div className="flex-1 flex flex-col overflow-hidden">
            <Header 
              title={getPageTitle(activePage)} 
              searchTerm={globalSearchTerm}
              setSearchTerm={setGlobalSearchTerm}
              userRole={userRole}
              showSearch={['menu-catalog', 'manage-menu', 'recipe', 'stock', 'history', 'promo', 'users'].includes(activePage)}
              onNavigateProfile={() => setActivePage('profile')}
              onLogout={handleLogout}
            />
            
            <main className="flex-1 overflow-y-auto p-6">
              <div className="max-w-7xl mx-auto">
                <MainContent 
                  page={activePage}
                  menuItems={menuItems}
                  setMenuItems={setMenuItems}
                  orders={orders}
                  setOrders={setOrders}
                  stockItems={stockItems}
                  setStockItems={setStockItems}
                  promos={promos}
                  setPromos={setPromos}
                  users={users}
                  setUsers={setUsers}
                  searchTerm={globalSearchTerm}
                  onUpdateStatus={handleUpdateOrderStatus}
                  onVerifyPaymentProof={handleVerifyPaymentProof}
                  userRole={userRole}
                  refreshMenu={refreshMenu}
                  onNavigate={setActivePage}
                />
              </div>
            </main>
          </div>
        </>
      )}
      <Toaster position="top-right" />
      </div>
    </ThemeProvider>
  );
}

// Separate component for page rendering to ensure clean hook boundaries
function MainContent({ 
  page, 
  menuItems, 
  setMenuItems, 
  orders, 
  setOrders, 
  stockItems, 
  setStockItems, 
  promos, 
  setPromos, 
  users, 
  setUsers, 
  searchTerm, 
  onUpdateStatus,
  onVerifyPaymentProof,
  userRole,
  refreshMenu,
  onNavigate
}: any) {
  // Access Control Logic
  const canAccess = (roles: string[]) => {
  if (!userRole) return false;
  if (userRole === 'Admin') return true;
  return roles.includes(userRole);
};

  switch (page) {
    case 'dashboard': 
      return canAccess(['Admin', 'Kasir', 'Koki']) ? <Dashboard menuItems={menuItems} orders={orders} stockItems={stockItems} onNavigate={onNavigate} /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'pos':
      return canAccess(['Admin', 'Kasir']) ? (
        <POS
          menuItems={menuItems}
          setMenuItems={setMenuItems}
          setOrders={setOrders}
          stockItems={stockItems}
          setStockItems={setStockItems}
          orders={orders}
          onVerifyPaymentProof={onVerifyPaymentProof}
          onUpdateStatus={onUpdateStatus}
        />
      ) : <div className="text-center py-20 text-stone-500">Akses Terminal POS hanya untuk Kasir.</div>;
    case 'kds':
      return canAccess(['Admin', 'Koki']) ? <KDS orders={orders} setOrders={setOrders} onUpdateStatus={onUpdateStatus} /> : <div className="text-center py-20 text-stone-500">Akses KDS hanya untuk Koki.</div>;
    case 'menu-catalog': 
      return <MenuCatalog menuItems={menuItems} setMenuItems={setMenuItems} searchTerm={searchTerm} userRole={userRole} />;
    case 'manage-menu': 
      return canAccess(['Admin']) ? <ManageMenu menuItems={menuItems} setMenuItems={setMenuItems} stockItems={stockItems} searchTerm={searchTerm} /> : <MenuCatalog menuItems={menuItems} setMenuItems={setMenuItems} searchTerm={searchTerm} userRole={userRole} />;
    case 'recipe':
      return canAccess(['Admin', 'Koki']) ? <RecipeManagement menuItems={menuItems} setMenuItems={setMenuItems} stockItems={stockItems} searchTerm={searchTerm} refreshMenu={refreshMenu} /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'manage-tables':
      return canAccess(['Admin']) ? <TableManagement /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'stock': 
      return canAccess(['Admin', 'Kasir', 'Koki']) ? <StockManagement stockItems={stockItems} setStockItems={setStockItems} searchTerm={searchTerm} /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'history': 
      return canAccess(['Admin', 'Kasir', 'Koki']) ? <TransactionHistory orders={orders} searchTerm={searchTerm} onVerifyPaymentProof={onVerifyPaymentProof} /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'promo': 
      return canAccess(['Admin']) ? <PromoManagement promos={promos} setPromos={setPromos} searchTerm={searchTerm} /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'reports': 
      return canAccess(['Admin', 'Kasir', 'Koki']) ? <SalesReport orders={orders} /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'users': 
      return canAccess(['Admin']) ? <UserManagement users={users} setUsers={setUsers} searchTerm={searchTerm} /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'points':
      return canAccess(['Admin']) ? <PointsManagement /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'ratings':
      return canAccess(['Admin', 'Kasir', 'Koki']) ? <RatingManagement /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'store-status':
      return canAccess(['Admin']) ? <StoreSettings /> : <div className="text-center py-20 text-stone-500">Anda tidak memiliki akses ke halaman ini.</div>;
    case 'profile':
      return <Profile userRole={userRole} />;
    default:
      return <Dashboard menuItems={menuItems} orders={orders} stockItems={stockItems} onNavigate={onNavigate} />;
  }
}
