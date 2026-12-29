import React, { useMemo, useState } from 'react';
import {
  Search,
  QrCode,
  Monitor,
  LayoutGrid,
  Grid2x2,
  Grid3x3,
  RefreshCw,
} from 'lucide-react';
import DeviceCard from '../components/DeviceCard';

export default function DashboardPage({
  devices,
  isAdmin,
  onWatch,
  onRename,
  onDelete,
  onOpenPairModal,
  onRefresh,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'online' | 'offline'
  const [gridCols, setGridCols] = useState(3); // 2 | 3 | 4

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return devices
      .filter((d) => {
        if (statusFilter === 'online' && !d.online) return false;
        if (statusFilter === 'offline' && d.online) return false;
        if (!q) return true;
        return (
          (d.name || '').toLowerCase().includes(q) ||
          (d.local_ip || '').toLowerCase().includes(q) ||
          (d.hostname || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.online) - Number(a.online));
  }, [devices, search, statusFilter]);

  const onlineCount = devices.filter((d) => d.online).length;
  const offlineCount = devices.length - onlineCount;

  const gridClass =
    gridCols === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : gridCols === 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Android-style Search + Horizontal Filter Chips + Desktop Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm dark:border-slate-800/90 dark:bg-slate-900/60 dark:shadow-none md:flex-row md:items-center md:justify-between md:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama PC atau IP..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 sm:py-2"
            />
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Semua ({devices.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('online')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                statusFilter === 'online'
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/40'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Online ({onlineCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('offline')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                statusFilter === 'offline'
                  ? 'bg-slate-700 text-white dark:bg-slate-800 dark:text-slate-100'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Offline ({offlineCount})
            </button>

            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh daftar PC"
              className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 active:scale-95 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 md:hidden"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Desktop Grid Size + Refresh */}
        <div className="hidden items-center justify-end gap-2 md:flex">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setGridCols(2)}
              title="2 Kolom (Besar)"
              className={`rounded-lg p-1.5 transition ${
                gridCols === 2
                  ? 'bg-white text-cyan-600 shadow-sm dark:bg-slate-800 dark:text-cyan-400'
                  : 'text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300'
              }`}
            >
              <Grid2x2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setGridCols(3)}
              title="3 Kolom (Standar)"
              className={`rounded-lg p-1.5 transition ${
                gridCols === 3
                  ? 'bg-white text-cyan-600 shadow-sm dark:bg-slate-800 dark:text-cyan-400'
                  : 'text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300'
              }`}
            >
              <Grid3x3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setGridCols(4)}
              title="4 Kolom (Padat)"
              className={`rounded-lg p-1.5 transition ${
                gridCols === 4
                  ? 'bg-white text-cyan-600 shadow-sm dark:bg-slate-800 dark:text-cyan-400'
                  : 'text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Empty State */}
      {devices.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900/40 sm:rounded-2xl sm:py-16">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-600 ring-1 ring-cyan-500/20 dark:bg-slate-900 dark:text-cyan-400 dark:ring-slate-800">
            <Monitor className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Belum Ada PC yang Terhubung
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Jalankan aplikasi Client Agent di komputer karyawan Windows 10 hingga muncul QR Code di layar, lalu scan QR Code tersebut dari tombol di bawah ini.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenPairModal}
              className="mt-5 flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-600/20 hover:bg-cyan-500 active:scale-95 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 sm:py-2.5"
            >
              <QrCode className="h-4 w-4" />
              Scan QR Tambah PC Pertama
            </button>
          )}
        </div>
      ) : filteredDevices.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
          Tidak ada PC yang cocok dengan pencarian atau filter Anda.
        </div>
      ) : (
        /* Grid Kotak Preview CCTV */
        <div className={`grid gap-3.5 sm:gap-4 ${gridClass}`}>
          {filteredDevices.map((device) => (
            <DeviceCard
              key={device.id}
              device={device}
              isAdmin={isAdmin}
              onWatch={onWatch}
              onRename={onRename}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
