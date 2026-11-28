import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UtensilsCrossed, Lock, Mail, ArrowRight, Loader2, Eye, EyeOff, ShieldCheck, BarChart3, ChefHat } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, setAuthToken } from '@/lib/apiFetch';

interface LoginProps {
  onLogin: (role: string) => void;
}

export function Login({ onLogin }: LoginProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await apiFetch('/api/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        if (data.token) {
          setAuthToken(data.token);
        }
        if (data.user) {
          localStorage.setItem('smartorder_user', JSON.stringify(data.user));
        }
        toast.success(data.message || `Selamat datang, ${data.user?.name}!`);
        onLogin(data.user.role);
      } else {
        toast.error(data.message || data.error || 'Login gagal');
      }
    } catch (error) {
      toast.error('Gagal terhubung ke server database. Pastikan server nyala.');
    } finally {
      setIsLoading(false);
    }
  };

  const highlights = [
    { icon: ChefHat, title: 'KDS & Dapur Realtime', desc: 'Sinkronisasi status masak instan antar dapur.' },
    { icon: BarChart3, title: 'Laporan Penjualan', desc: 'Analitik transaksi, stok, dan rating terpusat.' },
    { icon: ShieldCheck, title: 'Keamanan Berlapis', desc: 'Autentikasi token & kontrol akses per peran.' },
  ];

  return (
    <div className="min-h-screen w-full flex bg-stone-950 font-sans">
      {/* ===== Left Brand Panel ===== */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[42%] relative overflow-hidden bg-gradient-to-br from-orange-950 via-stone-950 to-stone-950">
        {/* Decorative glows */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-orange-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 -right-24 w-[28rem] h-[28rem] bg-orange-500/10 rounded-full blur-3xl pointer-events-none pointer-events-none" />

        {/* Subtle grid texture */}
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage: 'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />

        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 w-full text-white">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-orange-600 rounded-xl flex items-center justify-center shadow-lg shadow-orange-600/30">
              <UtensilsCrossed size={22} />
            </div>
            <div>
              <p className="font-bold text-lg leading-tight tracking-tight">Ngolab Smart Order</p>
              <p className="text-[11px] text-orange-200/70 font-medium tracking-wide">NGOLAB Smart Order</p>
            </div>
          </div>

          {/* Headline */}
          <div className="max-w-md">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-orange-500/30 bg-orange-500/10 text-orange-300 text-xs font-semibold tracking-wide mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
              Pengelolaan Terpusat
            </span>
            <h2 className="text-4xl xl:text-5xl font-bold leading-[1.15] tracking-tight">
              Satu dashboard untuk{' '}
              <span className="text-orange-400">seluruh</span> operasional resto Anda.
            </h2>
            <p className="mt-5 text-stone-400 leading-relaxed">
              Kasir, dapur, stok, promo, hingga poin loyalitas — semuanya terhubung dalam satu modul pengelola terpadu.
            </p>

            {/* Highlights */}
            <div className="mt-10 space-y-5">
              {highlights.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-4">
                  <div className="shrink-0 w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-orange-400">
                    <Icon size={18} />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{title}</p>
                    <p className="text-sm text-stone-400 mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="uppercase font-bold tracking-[0.2em]">Precision • Automation • Insight</span>
            <span>© {new Date().getFullYear()} Ngolab</span>
          </div>
        </div>
      </div>

      {/* ===== Right Form Panel ===== */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 relative bg-stone-50">
        {/* Light decorative accents */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-orange-100/60 rounded-full blur-3xl -mr-28 -mt-28 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-orange-100/40 rounded-full blur-3xl -ml-28 -mb-28 pointer-events-none" />

        <div className="w-full max-w-md relative z-10">
          {/* Mobile brand */}
          <div className="flex flex-col items-center mb-8 lg:hidden">
            <div className="w-14 h-14 bg-orange-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-orange-200 mb-4">
              <UtensilsCrossed size={28} />
            </div>
            <h1 className="text-2xl font-bold text-stone-900 tracking-tight">Ngolab Smart Order</h1>
            <p className="text-sm text-stone-500 font-medium">Modul Pengelola Terpusat</p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xl shadow-stone-300/30 p-8 sm:p-10">
            <div className="space-y-1 mb-8">
              <h2 className="text-2xl font-bold text-stone-900 tracking-tight">Selamat datang kembali</h2>
              <p className="text-sm text-stone-500 font-medium leading-relaxed">
                Masuk dengan akun yang telah didaftarkan oleh administrator untuk melanjutkan.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-stone-700 font-semibold text-sm">Email</Label>
                <div className="relative group">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-orange-500 transition-colors" size={18} />
                  <Input
                    id="email"
                    type="email"
                    placeholder="Masukkan email atau NIM Anda"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 h-11 border-stone-200 focus:ring-orange-500 focus:border-orange-500 rounded-xl transition-all bg-white text-stone-900 placeholder:text-stone-400 dark:bg-white dark:text-stone-900 dark:placeholder:text-stone-400"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-stone-700 font-semibold text-sm">Kata Sandi</Label>
                  <span className="text-xs font-medium text-stone-500">Lupa sandi? Hubungi admin</span>
                </div>
                <div className="relative group">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-orange-500 transition-colors" size={18} />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-10 h-11 border-stone-200 focus:ring-orange-500 focus:border-orange-500 rounded-xl transition-all bg-white text-stone-900 placeholder:text-stone-400 dark:bg-white dark:text-stone-900 dark:placeholder:text-stone-400"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors"
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-11 bg-orange-600 hover:bg-orange-700 focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 text-white font-bold rounded-xl shadow-lg shadow-orange-600/25 transition-all group"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Memproses…
                  </>
                ) : (
                  <>
                    Masuk Sekarang
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center text-xs text-stone-400 font-medium">
            © {new Date().getFullYear()} Ngolab System. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
