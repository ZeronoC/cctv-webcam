import React, { useState } from 'react';
import {
  Camera,
  QrCode,
  Users,
  ClipboardList,
  LogOut,
  KeyRound,
  Monitor,
  Wifi,
  WifiOff,
  Sun,
  Moon,
  UserCircle2,
  X,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar({
  activeTab,
  setActiveTab,
  socketConnected,
  onlineCount,
  totalCount,
  onOpenPairModal,
  onOpenPasswordModal,
}) {
  const { user, pendingUsersCount, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

  const isAdmin = user?.role === 'admin';

  const navItems = [
    { id: 'monitor', label: 'Monitor CCTV', icon: Monitor },
    ...(isAdmin
      ? [
          { id: 'users', label: 'Manajemen Akun', icon: Users, badge: pendingUsersCount },
          { id: 'audit', label: 'Log Aktivitas', icon: ClipboardList },
        ]
      : []),
  ];

  const initials = (user?.full_name || user?.username || 'A')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md transition-colors dark:border-slate-800/90 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3">
          {/* Brand / Android App Bar Title */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-md shadow-cyan-500/25 sm:h-10 sm:w-10">
              <Camera className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
                  CCTV Monitor
                </h1>
                <span
                  title={socketConnected ? 'Terhubung ke server' : 'Terputus dari server'}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    socketConnected
                      ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-400'
                      : 'bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/30 dark:text-rose-400'
                  }`}
                >
                  {socketConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  <span className="hidden sm:inline">{socketConnected ? 'TERHUBUNG' : 'TERPUTUS'}</span>
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                <span className="hidden sm:inline">SMK Mekarwangi Cibinong • </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{onlineCount}</span>/{totalCount} PC Online
              </p>
            </div>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden items-center gap-1.5 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-500/30 dark:bg-slate-800 dark:text-white dark:ring-slate-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  {item.badge > 0 && (
                    <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-slate-950">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Tombol Ganti Tema Gelap / Terang (Selalu tampil di Android & Desktop) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Ganti ke Tema Terang' : 'Ganti ke Tema Gelap'}
              aria-label={isDark ? 'Ganti ke Tema Terang' : 'Ganti ke Tema Gelap'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-700 transition hover:bg-slate-200 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-400 dark:hover:bg-slate-800 sm:h-10 sm:w-10"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </button>

            {/* Tombol Scan QR (Desktop - di Android ada di Bottom Navigation Bar) */}
            {isAdmin && (
              <button
                onClick={onOpenPairModal}
                className="hidden items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-cyan-600/20 transition hover:bg-cyan-500 active:scale-[0.98] dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 md:flex"
              >
                <QrCode className="h-4 w-4" />
                Scan QR Tambah PC
              </button>
            )}

            {/* Profil Desktop */}
            <div className="hidden items-center gap-1.5 border-l border-slate-200 pl-2.5 dark:border-slate-800 md:flex">
              <div className="mr-1 text-right leading-tight">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {user?.full_name || user?.username}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                  {user?.role === 'admin' ? 'Admin' : 'Operator'}
                </div>
              </div>
              <button
                onClick={onOpenPasswordModal}
                title="Ubah Password"
                className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                onClick={logout}
                title="Keluar"
                className="rounded-xl p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>

            {/* Avatar Profil Mobile (buka Android Bottom Sheet Profil) */}
            <button
              type="button"
              onClick={() => setProfileSheetOpen(true)}
              aria-label="Profil Akun"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-xs font-bold text-white shadow-sm active:scale-95 md:hidden"
            >
              {initials}
            </button>
          </div>
        </div>
      </header>

      {/* Android Profile Bottom Sheet */}
      {profileSheetOpen && (
        <div
          onClick={() => setProfileSheetOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up safe-bottom w-full rounded-t-3xl border-t border-slate-200 bg-white px-5 pb-6 pt-3 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Drag Handle */}
            <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-700" />

            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-base font-bold text-white shadow">
                  {initials}
                </div>
                <div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {user?.full_name || user?.username}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>@{user?.username}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-cyan-600 dark:text-cyan-400">
                      {isAdmin ? <Shield className="h-3 w-3" /> : <UserCircle2 className="h-3 w-3" />}
                      {isAdmin ? 'Admin' : 'Operator'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileSheetOpen(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm font-semibold text-slate-800 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100"
              >
                <span className="flex items-center gap-3">
                  {isDark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5 text-cyan-600" />}
                  Tampilan Aplikasi
                </span>
                <span className="rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-700 dark:text-cyan-400">
                  {isDark ? 'Tema Gelap' : 'Tema Terang'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileSheetOpen(false);
                  onOpenPasswordModal();
                }}
                className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm font-semibold text-slate-800 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100"
              >
                <KeyRound className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
                Ubah Password Akun
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileSheetOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm font-semibold text-rose-700 active:scale-[0.99] dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
              >
                <LogOut className="h-5 w-5" />
                Keluar dari Akun
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
