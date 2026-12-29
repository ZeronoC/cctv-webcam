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
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20">
            <Camera className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-wide text-white sm:text-base">
                CCTV PC MONITOR
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  socketConnected
                    ? 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/30'
                }`}
              >
                {socketConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {socketConnected ? 'TERHUBUNG' : 'TERPUTUS'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Tim IT SMK Mekarwangi Cibinong •{' '}
              <span className="text-emerald-400 font-medium">{onlineCount}</span>/{totalCount} PC Online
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
                className={`relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-slate-800 text-white shadow-inner ring-1 ring-slate-700'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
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

        {/* Actions */}
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={onOpenPairModal}
              className="flex items-center gap-2 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400 active:scale-[0.98] sm:px-4 sm:text-sm"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">Scan QR Tambah PC</span>
              <span className="sm:hidden">Scan QR</span>
            </button>
          )}

          <div className="hidden items-center gap-1.5 border-l border-slate-800 pl-2.5 sm:flex">
            <div className="mr-1 text-right leading-tight">
              <div className="text-xs font-semibold text-slate-200">{user?.full_name || user?.username}</div>
              <div className="text-[10px] uppercase tracking-wider text-cyan-400">
                {user?.role === 'admin' ? 'Admin' : 'Operator'}
              </div>
            </div>
            <button
              onClick={onOpenPasswordModal}
              title="Ubah Password"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              onClick={logout}
              title="Keluar"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          {/* Mobile menu toggle */}
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-slate-800 p-2 text-slate-300 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Nav */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-800 bg-slate-900/95 px-4 py-3 md:hidden">
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div>
              <div className="text-sm font-semibold text-white">{user?.full_name}</div>
              <div className="text-xs text-cyan-400">@{user?.username} ({user?.role})</div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPasswordModal();
                }}
                className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200"
              >
                Password
              </button>
              <button
                onClick={logout}
                className="rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs text-rose-300"
              >
                Keluar
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-slate-950">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
