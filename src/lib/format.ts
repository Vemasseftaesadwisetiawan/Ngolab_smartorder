// Helper format bersama: angka, tanggal, dan label status.
// Dipakai lintas halaman supaya tampilan konsisten (dulu tiap halaman memanggil
// toLocaleString() tanpa locale sehingga pemisah ribuan mengikuti browser).

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat('id-ID');

/** "Rp 15.000" */
export function formatRupiah(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return rupiah.format(Number.isFinite(n) ? n : 0).replace(/\s/g, ' ');
}

/** "1,2 jt" / "450 rb" untuk sumbu grafik dan kartu ringkas. */
export function formatRupiahShort(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return 'Rp 0';
  if (Math.abs(n) >= 1_000_000) return `Rp ${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (Math.abs(n) >= 1_000) return `Rp ${Math.round(n / 1_000).toLocaleString('id-ID')} rb`;
  return `Rp ${number.format(n)}`;
}

/** Angka dengan pemisah ribuan Indonesia. */
export function formatNumber(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return number.format(Number.isFinite(n) ? n : 0);
}

/** Kunci tanggal lokal "YYYY-MM-DD" (bukan UTC, supaya tidak salah hari sebelum 07:00 WIB). */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "28 Nov 2026" dari "2026-11-28", ISO, atau Date. Kembalikan apa adanya bila tak bisa diurai. */
export function formatDateID(value: string | Date | null | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!value) return '-';
  const d = value instanceof Date ? value : new Date(String(value).includes('T') ? String(value) : `${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('id-ID', opts ?? { day: '2-digit', month: 'short', year: 'numeric' });
}

/** "14:30" dari "14:30", "14.30", atau timestamp ISO. */
export function formatTimeID(value: string | null | undefined): string {
  if (!value) return '-';
  const raw = String(value);
  if (/^\d{1,2}[:.]\d{2}/.test(raw)) return raw.replace('.', ':').slice(0, 5);
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 5);
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

const STATUS_LABEL: Record<string, string> = {
  Menunggu: 'Menunggu',
  'Sedang Disiapkan': 'Sedang Disiapkan',
  'Siap Disajikan': 'Siap Disajikan',
  Selesai: 'Selesai',
  Dibatalkan: 'Dibatalkan',
};

/** Label status pesanan berbahasa Indonesia (jangan pakai "Success"/"Pending"). */
export function statusLabel(status: string | null | undefined): string {
  if (!status) return '-';
  return STATUS_LABEL[status] ?? status;
}

/** Kelas warna badge status agar konsisten antar halaman. */
export function statusBadgeClass(status: string | null | undefined): string {
  switch (status) {
    case 'Selesai':
    case 'Siap Disajikan':
      return 'bg-green-100 text-green-700 border-green-200';
    case 'Sedang Disiapkan':
      return 'bg-blue-100 text-blue-700 border-blue-200';
    case 'Menunggu':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Dibatalkan':
      return 'bg-red-100 text-red-700 border-red-200';
    default:
      return 'bg-neutral-100 text-neutral-700 border-neutral-200';
  }
}

/** Unduh teks sebagai file (dipakai ekspor CSV). */
export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob(['\uFEFF' + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Bungkus satu sel CSV dengan kutip bila perlu. */
export function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
