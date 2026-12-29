import React, { useEffect, useRef, useState } from 'react';
import {
  X,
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
  { id: 'screen', label: 'Layar Komputer', icon: Monitor, desc: 'Tampilan layar monitor PC' },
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-5">
      <div
        ref={containerRef}
        className="flex h-full max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl"
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse-live" />
              LIVE
            </span>
            <div>
              <h2 className="text-sm font-bold text-white sm:text-base">{device.name}</h2>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <span className="font-mono">{device.local_ip || '-'}</span>
                {activeSource && (
                  <>
                    <span>•</span>
                    <span className="font-semibold text-cyan-400">
                      {activeSource === 'screen' ? 'Sumber: Layar Komputer' : 'Sumber: Webcam'}
                    </span>
                  </>
                )}
                {resolution && (
                  <>
                    <span>•</span>
                    <span className="font-mono">{resolution}</span>
                  </>
                )}
                {fps > 0 && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-emerald-400">{fps} FPS</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              onClick={onClose}
              title="Tutup & Matikan Kamera"
              className="flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30 transition hover:bg-rose-500 hover:text-white"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Tutup</span>
            </button>
          </div>
        </div>

        {/* Banner Fallback ketika webcam sedang dipakai Zoom / Meet / aplikasi lain */}
        {fallbackReason && activeSource === 'screen' && (
          <div className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                {fallbackReason === 'camera_in_use'
                  ? `Webcam sedang digunakan oleh ${cameraBusyApp || 'aplikasi lain (mis. Zoom / Meet)'} — otomatis dialihkan menampilkan Layar Komputer.`
                  : 'Webcam tidak terdeteksi pada PC ini — otomatis menampilkan Layar Komputer.'}
              </span>
            </div>
          </div>
        )}

        {/* Video Viewport */}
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

          {/* Watermark waktu ala CCTV */}
          {frameSrc && !isOffline && (
            <div className="pointer-events-none absolute left-3 top-3 rounded bg-black/60 px-2.5 py-1 font-mono text-[11px] text-slate-200 backdrop-blur-sm">
              {device.name.toUpperCase()} • {activeSource === 'screen' ? 'SCREEN' : 'CAM-01'}
            </div>
          )}
        </div>

        {/* Bottom Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/95 px-4 py-3">
          {/* Pilihan Sumber: Otomatis / Webcam / Layar Komputer */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Sumber:
            </span>
            <div className="inline-flex rounded-xl border border-slate-700/80 bg-slate-950 p-1">
              {MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => changeMode(opt.id)}
                    title={opt.desc}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? 'bg-cyan-500 text-slate-950 shadow'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kualitas & Aksi */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5">
              {QUALITY_OPTIONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => changeQuality(q.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    quality === q.id
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!frameSrc || savingThumb}
              onClick={handleSaveAsPreview}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
            >
              {thumbSaved ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Preview Tersimpan
                </>
              ) : (
                <>
                  <ImageIcon className="h-3.5 w-3.5 text-cyan-400" />
                  Jadikan Preview
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!frameSrc}
              onClick={handleSnapshot}
              className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-slate-700 transition hover:bg-slate-700 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              Snapshot
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
