import React from 'react';
import { Search, Sparkles } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface HeaderProps {
  title: string;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  userRole: string | null;
  onNavigateProfile?: () => void;
  onLogout?: () => void;
  // Halaman yang punya kolom pencarian sendiri (mis. POS) tidak perlu
  // pencarian global di header — dua kolom pencarian membingungkan.
  showSearch?: boolean;
}

const ROLE_LABEL: Record<string, string> = {
  Admin: 'Administrator',
  Kasir: 'Kasir',
  Koki: 'Koki',
};

export function Header({ title, searchTerm, setSearchTerm, userRole, onNavigateProfile, onLogout, showSearch = true }: HeaderProps) {
  const roleLabel = userRole ? ROLE_LABEL[userRole] || userRole : '';
  const initials = userRole ? userRole.slice(0, 2).toUpperCase() : 'NG';

  return (
    <header className="h-14 border-b border-neutral-200 bg-white/90 backdrop-blur flex items-center justify-between gap-4 px-5 sticky top-0 z-50 print:hidden">
      <div className="flex items-center gap-3 min-w-0">
        <div className="hidden md:flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-orange-600 text-white">
          <Sparkles size={14} />
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-neutral-900 leading-tight truncate">{title}</h1>
          <p className="text-[10px] text-neutral-500 font-medium hidden sm:block">Ngolab Smart Order</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {showSearch && (
          <div className="relative hidden md:block w-56">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400" />
            <Input
              type="search"
              placeholder="Cari..."
              aria-label="Cari di halaman ini"
              className="pl-8 h-8 bg-neutral-50 border-neutral-200 focus:bg-white focus:border-orange-500 transition-colors text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2 hover:bg-neutral-100 rounded-lg transition-colors">
              <Avatar className="h-8 w-8 border border-neutral-200">
                <AvatarFallback className="bg-orange-100 text-orange-700 font-bold text-xs">{initials}</AvatarFallback>
              </Avatar>
              <div className="text-left hidden lg:block leading-tight">
                <p className="text-sm font-medium text-neutral-900 leading-none">Akun Saya</p>
                {roleLabel && <p className="text-[11px] text-neutral-500 mt-1">{roleLabel}</p>}
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-xl border-stone-200 shadow-lg">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-stone-900 font-bold">Akun Saya</DropdownMenuLabel>
              {roleLabel && (
                <p className="px-2 pb-1.5 text-[11px] text-neutral-500">Masuk sebagai {roleLabel}</p>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer hover:bg-orange-50 hover:text-orange-700 transition-colors"
              onClick={onNavigateProfile}
            >Profil</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors"
              onClick={onLogout}
            >Keluar</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
