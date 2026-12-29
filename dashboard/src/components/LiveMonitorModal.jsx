import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ArrowLeft,
  Camera,
  Monitor,
  Sparkles,
  Download,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  AlertTriangle,
  Loader2,
  WifiOff,
  Check,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

const MODE_OPTIONS = [
  { id: 'auto', label: 'Otomatis', icon: Sparkles, desc: 'Webcam utama, pindah layar jika kamera dipakai' },
  { id: 'webcam', label: 'Webcam', icon: Camera, desc: 'Kamera PC karyawan' },
  { id: 'screen', label: 'Layar', icon: Monitor, desc: 'Tampilan layar monitor PC' },
];

const QUALITY_OPTIONS = [
  { id: 'low', label: 'Hemat' },
  { id: 'medium', label: 'Standar' },
  { id: 'high', label: 'Jernih' },
];

export default function LiveMonitorModal({ device, socket, onClose }) {
  const [mode, setMode] = useState('auto');
  const [quality, setQuality] = useState('medium');
  const [frameSrc, setFrameSrc] = useState(null);
  const [activeSource, setActiveSource] = useState(null);
  const [fallbackReason, setFallbackReason] = useState(null);
  const [cameraBusyApp, setCameraBusyApp] = useState(null);
  const [fps, setFps] = useState(0);
  const [resolution, setResolution] = useState('');
  const [statusMsg, setStatusMsg] = useState('Menyalakan kamera & menghubungkan stream...');
  const [isOffline, setIsOffline] = useState(!device.online);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [savingThumb, setSavingThumb] = useState(false);
  const [thumbSaved, setThumbSaved] = useState(false);

  const containerRef = useRef(null);
  const frameCountRef = useRef(0);

  useEffect(() => {
    if (!socket || !device) return;

    let active = true;
    setIsOffline(!device.online);
    setFrameSrc(null);
    setStatusMsg('Menyalakan kamera & menghubungkan stream...');

    socket.emit('viewer:watch', { deviceId: device.id, mode: 'auto', quality: 'medium' }, (res) => {
      if (!active) return;
      if (!res?.ok) {
        setStatusMsg(res?.error || 'Gagal memulai stream.');
        if (res?.error?.toLowerCase().includes('offline')) {
          setIsOffline(true);
        }
      }
    });

    const handleFrame = (payload) => {
      if (payload.deviceId !== device.id) return;
      frameCountRef.current += 1;
      setFrameSrc(`data:image/jpeg;base64,${payload.image}`);
      setActiveSource(payload.source || 'webcam');
      setFallbackReason(payload.fallbackReason || null);
      setCameraBusyApp(payload.cameraBusyApp || null);
      if (payload.width && payload.height) {
        setResolution(`${payload.width}×${payload.height}`);
      }
      setIsOffline(false);
      setStatusMsg('');
    };

    const handleStatus = (payload) => {
      if (payload.deviceId !== device.id) return;
      if (payload.activeSource) setActiveSource(payload.activeSource);
      setFallbackReason(payload.fallbackReason || null);
      setCameraBusyApp(payload.cameraBusyApp || null);
    };

    const handleOffline = (payload) => {
      if (payload.deviceId !== device.id) return;
      setIsOffline(true);
      setStatusMsg('Koneksi PC klien terputus (Offline).');
    };

    socket.on('stream:frame', handleFrame);
    socket.on('stream:status', handleStatus);
    socket.on('stream:offline', handleOffline);

    const fpsTimer = setInterval(() => {
      setFps(frameCountRef.current);
      frameCountRef.current = 0;
    }, 1000);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      active = false;
      clearInterval(fpsTimer);
      window.removeEventListener('keydown', handleKeyDown);
      socket.off('stream:frame', handleFrame);
      socket.off('stream:status', handleStatus);
      socket.off('stream:offline', handleOffline);
      socket.emit('viewer:unwatch', { deviceId: device.id });
    };
  }, [socket, device.id]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const changeMode = (nextMode) => {
    setMode(nextMode);
    if (!socket) return;
    socket.emit('viewer:set_mode', { deviceId: device.id, mode: nextMode, quality });
  };

  const changeQuality = (nextQuality) => {
    setQuality(nextQuality);
    if (!socket) return;
    socket.emit('viewer:set_mode', { deviceId: device.id, mode, quality: nextQuality });
  };

  const handleSnapshot = () => {
    if (!frameSrc) return;
    const link = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const safeName = device.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    link.href = frameSrc;
    link.download = `snapshot_${safeName}_${activeSource || 'live'}_${stamp}.jpg`;
    link.click();
  };

  const handleSaveAsPreview = async () => {
    if (!frameSrc || savingThumb) return;
    setSavingThumb(true);
    try {
      await apiFetch(`/api/devices/${device.id}/thumbnail/capture`, { method: 'POST' });
      setThumbSaved(true);
      setTimeout(() => setThumbSaved(false), 2500);
    } catch (err) {
      alert(err.message || 'Gagal memperbarui gambar preview');
    } finally {
      setSavingThumb(false);
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm sm:p-5">
      <div
        ref={containerRef}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl dark:bg-slate-950 sm:h-full sm:max-h-[92vh] sm:max-w-6xl sm:rounded-2xl sm:border sm:border-slate-200 dark:sm:border-slate-800"
      >
        {/* Top Bar (Android App Header style di HP) */}
        <div className="safe-top flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/95 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Tombol Kembali ala Android */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800 sm:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white sm:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse-live sm:h-2 sm:w-2" />
              LIVE
            </span>

            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                {device.name}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-mono">{device.local_ip || '-'}</span>
                {activeSource && (
                  <>
                    <span>•</span>
                    <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                      {activeSource === 'screen' ? 'Layar' : 'Webcam'}
                    </span>
                  </>
                )}
                {resolution && (
                  <span className="hidden font-mono sm:inline">• {resolution}</span>
                )}
                {fps > 0 && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">{fps} FPS</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              onClick={onClose}
              title="Tutup & Matikan Kamera"
              className="hidden items-center gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-600 ring-1 ring-rose-500/30 transition hover:bg-rose-500 hover:text-white dark:text-rose-300 sm:flex"
            >
              <X className="h-4 w-4" />
              Tutup
            </button>
          </div>
        </div>

        {/* Banner Fallback */}
        {fallbackReason && activeSource === 'screen' && (
          <div className="flex items-center gap-2.5 border-b border-amber-500/30 bg-amber-50 px-3.5 py-2 text-xs text-amber-800 dark:bg-amber-500/15 dark:text-amber-200 sm:px-4">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
            <span>
              {fallbackReason === 'camera_in_use'
                ? `Webcam sedang digunakan oleh ${cameraBusyApp || 'aplikasi lain (Zoom / Meet)'} — otomatis menampilkan Layar Komputer.`
                : 'Webcam tidak terdeteksi — otomatis menampilkan Layar Komputer.'}
            </span>
          </div>
        )}

        {/* Video Viewport (Selalu hitam seperti CCTV/video player) */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
          {frameSrc && !isOffline ? (
            <img
              src={frameSrc}
              alt={`Live ${device.name}`}
              className="max-h-full max-w-full object-contain select-none"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-6 text-center">
              {isOffline ? (
                <>
                  <WifiOff className="mb-3 h-12 w-12 text-rose-400" />
                  <p className="text-sm font-semibold text-white">PC Sedang Offline</p>
                  <p className="mt-1 text-xs text-slate-400">{statusMsg}</p>
                </>
              ) : (
                <>
                  <Loader2 className="mb-3 h-10 w-10 animate-spin text-cyan-400" />
                  <p className="text-sm font-medium text-slate-200">{statusMsg}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Webcam di PC karyawan sedang dinyalakan secara otomatis...
                  </p>
                </>
              )}
            </div>
          )}

          {/* Watermark ala CCTV */}
          {frameSrc && !isOffline && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/60 px-2.5 py-1 font-mono text-[10px] text-slate-200 backdrop-blur-sm sm:text-[11px]">
              {device.name.toUpperCase()} • {activeSource === 'screen' ? 'SCREEN' : 'CAM-01'}
            </div>
          )}
        </div>

        {/* Bottom Control Deck (Ergonomis untuk jempol Android & rapi di Desktop) */}
        <div className="safe-bottom flex flex-col gap-2.5 border-t border-slate-200 bg-white px-3.5 py-3 dark:border-slate-800 dark:bg-slate-900/95 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4">
          {/* Pilihan Sumber: Otomatis / Webcam / Layar */}
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
            <span className="hidden text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:inline">
              Sumber:
            </span>
            <div className="grid grid-cols-3 rounded-2xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700/80 dark:bg-slate-950 sm:inline-flex sm:rounded-xl">
              {MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => changeMode(opt.id)}
                    title={opt.desc}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition active:scale-95 sm:rounded-lg sm:px-3 sm:py-1.5 ${
                      selected
                        ? 'bg-cyan-600 text-white shadow dark:bg-cyan-500 dark:text-slate-950'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kualitas & Aksi */}
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-950">
              {QUALITY_OPTIONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => changeQuality(q.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition sm:py-1 ${
                    quality === q.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!frameSrc || savingThumb}
                onClick={handleSaveAsPreview}
                title="Simpan frame ini sebagai gambar kotak preview"
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-95 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:py-1.5"
              >
                {thumbSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="hidden sm:inline">Tersimpan</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span className="hidden sm:inline">Jadikan Preview</span>
                    <span className="sm:hidden">Preview</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!frameSrc}
                onClick={handleSnapshot}
                title="Unduh Snapshot"
                className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-40 dark:bg-slate-800 dark:ring-1 dark:ring-slate-700 dark:hover:bg-slate-700 sm:py-1.5"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Snapshot</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
