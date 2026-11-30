import React from 'react';
import { Store } from 'lucide-react';
import { StoreStatusCard } from '@/components/StoreStatusCard';

// Halaman terpisah untuk mengatur buka/tutup toko. Dipisah dari Dashboard
// supaya dashboard tetap murni berisi angka KPI, dan pengaturan operasional
// punya tempat sendiri di sidebar.
export function StoreSettings() {
  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-semibold leading-tight text-neutral-900">
          <Store size={18} className="text-neutral-600" />
          Status Toko
        </h1>
        <p className="mt-1 text-xs text-neutral-500">
          Tentukan kapan pelanggan masih bisa memesan dari aplikasi pemesanan.
        </p>
      </div>

      <div className="max-w-2xl">
        <StoreStatusCard />
      </div>
    </div>
  );
}
