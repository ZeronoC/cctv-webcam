import React from 'react';
import { Monitor, QrCode, Users, ClipboardList, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function MobileBottomNav({
  activeTab,
  setActiveTab,
  isAdmin,
  pendingUsersCount,
  onOpenPairModal,
}) {
  const { isDark, toggleTheme } = useTheme();

  if (!isAdmin) {
    return (
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-lg dark:border-slate-800/90 dark:bg-slate-950/95 md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-2 px-4 py-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('monitor')}
            className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2 transition ${
              activeTab === 'monitor'
                ? 'text-cyan-600 dark:text-cyan-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <div
              className={`flex h-7 w-14 items-center justify-center rounded-full transition ${
                activeTab === 'monitor' ? 'bg-cyan-500/15' : ''
              }`}
            >
              <Monitor className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-semibold">Monitor</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-slate-600 transition active:scale-95 dark:text-slate-300"
          >
            <div className="flex h-7 w-14 items-center justify-center rounded-full">
              {isDark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
            </div>
            <span className="text-[11px] font-semibold">{isDark ? 'Tema Terang' : 'Tema Gelap'}</span>
          </button>
        </div>
      </nav>
    );
  }

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-lg dark:border-slate-800/90 dark:bg-slate-950/95 md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-4 items-center px-2 py-1.5">
        {/* Tab 1: Monitor */}
        <button
          type="button"
          onClick={() => setActiveTab('monitor')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 transition active:scale-95 ${
            activeTab === 'monitor'
              ? 'text-cyan-600 dark:text-cyan-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div
            className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
              activeTab === 'monitor' ? 'bg-cyan-500/15' : ''
            }`}
          >
            <Monitor className="h-5 w-5" />
          </div>
          <span className="text-[10px] font-semibold">Monitor</span>
        </button>

        {/* Tab 2: Scan QR (Elevated Android Action) */}
        <button
          type="button"
          onClick={onOpenPairModal}
          className="flex flex-col items-center justify-center gap-0.5 py-1 transition active:scale-95"
        >
          <div className="flex h-9 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/30">
            <QrCode className="h-5 w-5" />
          </div>
          <span className="text-[10px] font-bold text-cyan-600 dark:text-cyan-400">Scan QR</span>
        </button>

        {/* Tab 3: Akun + Badge Pending */}
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 transition active:scale-95 ${
            activeTab === 'users'
              ? 'text-cyan-600 dark:text-cyan-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div
            className={`relative flex h-7 w-12 items-center justify-center rounded-full transition ${
              activeTab === 'users' ? 'bg-cyan-500/15' : ''
            }`}
          >
            <Users className="h-5 w-5" />
            {pendingUsersCount > 0 && (
              <span className="absolute -right-0.5 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-slate-950 ring-2 ring-white dark:ring-slate-950">
                {pendingUsersCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-semibold">Akun</span>
        </button>

        {/* Tab 4: Log */}
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 transition active:scale-95 ${
            activeTab === 'audit'
              ? 'text-cyan-600 dark:text-cyan-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div
            className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
              activeTab === 'audit' ? 'bg-cyan-500/15' : ''
            }`}
          >
            <ClipboardList className="h-5 w-5" />
          </div>
          <span className="text-[10px] font-semibold">Log</span>
        </button>
      </div>
    </nav>
  );
}
