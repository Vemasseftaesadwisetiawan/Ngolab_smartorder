import React, { useEffect, useState } from 'react';
import { Store, Clock, Save } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/apiFetch';

// Status buka/tutup toko untuk aplikasi pemesanan pelanggan.
// Sumber kebenaran ada di tabel store_settings (server.js); komponen ini hanya
// membaca dan mengubahnya. Menutup toko = pelanggan melihat "Tutup" dan pesanan
// baru dari aplikasi pemesanan ditolak (POS kasir tetap bisa memesan).

type StoreStatus = {
  is_open: boolean;
  message: string;
  auto_schedule: boolean;
  open_time: string;
  close_time: string;
  now: string;
  reason: string;
};

const DEFAULT_STATUS: StoreStatus = {
  is_open: true,
  message: 'Restoran sedang tutup. Silakan pesan kembali saat jam operasional.',
  auto_schedule: false,
  open_time: '08:00',
  close_time: '22:00',
  now: '',
  reason: 'open',
};

export function StoreStatusCard() {
  const [status, setStatus] = useState<StoreStatus>(DEFAULT_STATUS);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const apply = (data: any) => {
    if (!data) return;
    setStatus({
      is_open: !!data.is_open,
      message: data.message || DEFAULT_STATUS.message,
      auto_schedule: !!data.auto_schedule,
      open_time: (data.open_time || '08:00').slice(0, 5),
      close_time: (data.close_time || '22:00').slice(0, 5),
      now: data.now || '',
      reason: data.reason || 'open',
    });
    setLoaded(true);
  };

  useEffect(() => {
    let alive = true;
    apiFetch('/api/store-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (alive && data) apply(data); })
      .catch(() => { /* biarkan nilai default */ });
    return () => { alive = false; };
  }, []);

  const save = async (patch: Partial<StoreStatus>, message = 'Status toko diperbarui') => {
    const next = { ...status, ...patch };
    setStatus(next);
    setSaving(true);
    try {
      const res = await apiFetch('/api/store-status', {
        method: 'PUT',
        body: JSON.stringify({
          is_open: next.is_open,
          message: next.message,
          auto_schedule: next.auto_schedule,
          open_time: next.open_time,
          close_time: next.close_time,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Gagal menyimpan status toko');
        return;
      }
      apply(data);
      toast.success(message);
    } catch {
      toast.error('Tidak dapat menghubungi server');
    } finally {
      setSaving(false);
    }
  };

  const open = status.is_open;

  return (
    <Card className="border border-neutral-200 bg-white">
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Store size={18} className="text-neutral-600" />
            Status Toko
          </CardTitle>
          <CardDescription className="text-[11px] text-neutral-500">
            Tutup toko di akhir jam operasional: aplikasi pemesanan menampilkan “Tutup” dan pesanan baru ditolak.
          </CardDescription>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
            !loaded
              ? 'bg-neutral-100 text-neutral-400'
              : open
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-red-50 text-red-600'
          }`}
        >
          {!loaded ? 'Memuat' : open ? 'Buka' : 'Tutup'}
        </span>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label className="text-sm font-semibold text-neutral-900">Terima pesanan online</Label>
            <p className="text-xs text-neutral-500">
              {open ? 'Pelanggan bisa memesan dari aplikasi sekarang.' : 'Pemesanan online sedang ditutup.'}
            </p>
          </div>
          <Switch
            checked={open}
            disabled={saving || !loaded}
            onCheckedChange={(value) => save({ is_open: value }, value ? 'Toko dibuka' : 'Toko ditutup')}
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label className="text-sm font-semibold text-neutral-900">Tutup otomatis di luar jam</Label>
            <p className="text-xs text-neutral-500">Jam di bawah dipakai saat opsi ini aktif (WIB).</p>
          </div>
          <Switch
            checked={status.auto_schedule}
            disabled={saving || !loaded}
            onCheckedChange={(value) => save({ auto_schedule: value }, value ? 'Tutup otomatis aktif' : 'Tutup otomatis nonaktif')}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="store-open" className="text-xs text-neutral-600">Jam Buka</Label>
            <Input
              id="store-open"
              type="time"
              value={status.open_time}
              disabled={saving}
              onChange={(e) => setStatus((prev) => ({ ...prev, open_time: e.target.value }))}
              className="bg-white border-neutral-200"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="store-close" className="text-xs text-neutral-600">Jam Tutup</Label>
            <Input
              id="store-close"
              type="time"
              value={status.close_time}
              disabled={saving}
              onChange={(e) => setStatus((prev) => ({ ...prev, close_time: e.target.value }))}
              className="bg-white border-neutral-200"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="store-message" className="text-xs text-neutral-600">Pesan saat toko tutup</Label>
          <Textarea
            id="store-message"
            value={status.message}
            disabled={saving}
            onChange={(e) => setStatus((prev) => ({ ...prev, message: e.target.value }))}
            className="bg-white border-neutral-200 min-h-[64px]"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <Clock size={12} />
            {status.now ? `${status.now} WIB` : 'Waktu server tidak tersedia'}
          </p>
          <Button
            type="button"
            size="sm"
            disabled={saving || !loaded}
            onClick={() => save({}, 'Jam operasional & pesan disimpan')}
            className="gap-2 bg-neutral-900 hover:bg-neutral-800"
          >
            <Save size={14} /> Simpan
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
