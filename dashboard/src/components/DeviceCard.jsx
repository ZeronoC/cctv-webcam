import React, { useEffect, useState } from 'react';
import {
  Camera,
  Monitor,
  Play,
  Pencil,
  Trash2,
  WifiOff,
  AlertTriangle,
  Eye,
  Clock,
} from 'lucide-react';
import { getThumbnailUrl } from '../lib/api';

function formatRelativeTime(iso) {
  if (!iso) return 'Belum pernah online';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DeviceCard({ device, isAdmin, onWatch, onRename, onDelete }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [device.thumbnail_updated_at, device.has_thumbnail]);

  const showThumb = device.has_thumbnail && !imgError;
  const thumbUrl = showThumb ? getThumbnailUrl(device.id, device.thumbnail_updated_at) : null;

  return (
    <div
      onClick={() => onWatch(device)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onWatch(device);
        }
      }}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-200 dark:bg-slate-900/85 dark:shadow-none ${
        device.online
          ? 'cursor-pointer border-slate-200/90 hover:-translate-y-0.5 hover:border-cyan-500/70 hover:shadow-lg hover:shadow-cyan-500/10 active:scale-[0.985] dark:border-slate-800 dark:hover:border-cyan-500/60 dark:hover:shadow-cyan-950/40'
          : 'cursor-not-allowed border-slate-200/70 opacity-75 dark:border-slate-800/60'
      }`}
    >
      {/* Kotak Preview 16:9 (Tetap layar gelap ala CCTV agar kontras video tajam di tema terang & gelap) */}
      <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
        {showThumb ? (
          <img
            src={thumbUrl}
            alt={`Preview ${device.name}`}
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition duration-300 ${
              device.online ? 'group-hover:scale-[1.03]' : 'grayscale-[55%] brightness-75'
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,_rgba(30,41,59,0.75),_rgba(2,6,23,1))] p-4 text-center">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/90 text-slate-400">
              {device.online ? <Camera className="h-6 w-6 text-cyan-400/90" /> : <WifiOff className="h-6 w-6" />}
            </div>
            <p className="text-xs font-medium text-slate-200">
              {device.online ? 'Ketuk untuk Pantau Live' : 'PC Sedang Offline'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {device.online
                ? 'Gambar pertama otomatis tersimpan sebagai preview'
                : 'Menunggu PC dinyalakan'}
            </p>
          </div>
        )}

        {/* Overlay gelap halus */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/55" />

        {/* Status Kiri Atas */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          {device.online ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 backdrop-blur-sm ring-1 ring-emerald-500/30">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              ONLINE
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300 backdrop-blur-sm ring-1 ring-slate-700">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              OFFLINE
            </span>
          )}

          {device.streaming && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600/90 px-2.5 py-1 text-[11px] font-bold text-white shadow">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse-live" />
              LIVE {device.viewer_count > 1 ? `(${device.viewer_count})` : ''}
            </span>
          )}
        </div>

        {/* Badge Kanan Atas */}
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          {device.camera_busy_app && device.online && (
            <span
              title={`Webcam dipakai oleh ${device.camera_busy_app}`}
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/95 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow"
            >
              <AlertTriangle className="h-3 w-3" />
              Kamera Dipakai
            </span>
          )}
          {showThumb && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-medium text-slate-200 backdrop-blur-sm ring-1 ring-white/10">
              {device.thumbnail_source === 'screen' ? (
                <>
                  <Monitor className="h-3 w-3 text-cyan-400" />
                  Layar
                </>
              ) : (
                <>
                  <Camera className="h-3 w-3 text-emerald-400" />
                  Webcam
                </>
              )}
            </span>
          )}
        </div>

        {/* Tombol Play (hover di desktop, pill kecil kanan bawah di mobile) */}
        {device.online && (
          <>
            <div className="hidden items-center justify-center bg-slate-950/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100 md:absolute md:inset-0 md:flex">
              <div className="flex items-center gap-2 rounded-full bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/30">
                <Play className="h-3.5 w-3.5 fill-slate-950" />
                BUKA LIVE
              </div>
            </div>
            <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-cyan-500/95 px-2.5 py-1 text-[10px] font-bold text-slate-950 shadow md:hidden">
              <Play className="h-3 w-3 fill-slate-950" />
              LIVE
            </div>
          </>
        )}

        {/* Info waktu preview */}
        {device.has_thumbnail && device.thumbnail_updated_at && (
          <div className="absolute bottom-2.5 left-3 flex items-center text-[10px] text-slate-200/90">
            <span className="inline-flex items-center gap-1 rounded-md bg-black/45 px-1.5 py-0.5 backdrop-blur-sm">
              <Eye className="h-3 w-3 text-cyan-400" />
              {formatRelativeTime(device.thumbnail_updated_at)}
            </span>
          </div>
        )}
      </div>

      {/* Footer Info PC */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-3 sm:px-4">
        <div className="min-w-0">
          <h3
            className="truncate text-sm font-bold text-slate-900 dark:text-white"
            title={device.name}
          >
            {device.name}
          </h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-mono text-slate-700 dark:text-slate-300">
              {device.local_ip || 'IP tidak diketahui'}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 truncate">
              <Clock className="h-3 w-3 shrink-0" />
              {device.online ? 'Siaga' : formatRelativeTime(device.last_seen_at)}
            </span>
          </div>
        </div>

        {isAdmin && (
          <div
            className="flex shrink-0 items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onRename(device)}
              title="Ubah Nama PC"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-cyan-600 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cyan-400 sm:h-8 sm:w-8"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(device)}
              title="Hapus PC"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 active:scale-95 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 sm:h-8 sm:w-8"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
