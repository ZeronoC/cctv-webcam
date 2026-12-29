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
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4 md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama PC atau IP..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                statusFilter === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Semua ({devices.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('online')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                statusFilter === 'online'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Online ({onlineCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('offline')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                statusFilter === 'offline'
                  ? 'bg-slate-800 text-slate-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Offline ({offlineCount})
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 md:justify-end">
          <div className="hidden items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 sm:inline-flex">
            <button
              type="button"
              onClick={() => setGridCols(2)}
              title="2 Kolom (Besar)"
              className={`rounded-lg p-1.5 ${
                gridCols === 2 ? 'bg-slate-800 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Grid2x2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setGridCols(3)}
              title="3 Kolom (Standar)"
              className={`rounded-lg p-1.5 ${
                gridCols === 3 ? 'bg-slate-800 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Grid3x3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setGridCols(4)}
              title="4 Kolom (Padat)"
              className={`rounded-lg p-1.5 ${
                gridCols === 4 ? 'bg-slate-800 text-cyan-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Empty State */}
      {devices.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-cyan-400 ring-1 ring-slate-800">
            <Monitor className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-white">Belum Ada PC yang Terhubung</h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-400">
            Jalankan aplikasi Client Agent di komputer karyawan Windows 10 hingga muncul QR Code di layar, lalu scan QR Code tersebut dari tombol di bawah ini.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenPairModal}
              className="mt-5 flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 hover:bg-cyan-400"
            >
              <QrCode className="h-4 w-4" />
              Scan QR Tambah PC Pertama
            </button>
          )}
        </div>
      ) : filteredDevices.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          Tidak ada PC yang cocok dengan pencarian atau filter Anda.
        </div>
      ) : (
        /* Grid Kotak Preview CCTV */
        <div className={`grid gap-4 ${gridClass}`}>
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
