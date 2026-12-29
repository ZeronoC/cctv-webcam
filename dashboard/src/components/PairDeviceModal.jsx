import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  X,
  QrCode,
  Camera,
  Keyboard,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Monitor,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

export default function PairDeviceModal({ onClose, onPaired }) {
  const [step, setStep] = useState('scan'); // 'scan' | 'name' | 'done'
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [error, setError] = useState('');

  const [pairingInfo, setPairingInfo] = useState(null);
  const [rawCodeToken, setRawCodeToken] = useState('');
  const [pcName, setPcName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);
  const busyScanRef = useRef(false);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const verifyCodeOrQr = async (codeValue) => {
    if (!codeValue || busyScanRef.current) return;
    busyScanRef.current = true;
    setLookupLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/devices/pairing/lookup?code=${encodeURIComponent(codeValue.trim())}`);
      stopCamera();
      setPairingInfo(data.pairing);
      setRawCodeToken(data.pairing.pairToken || codeValue.trim());
      setPcName(data.pairing.hostname || '');
      setStep('name');
    } catch (err) {
      setError(err.message || 'Kode QR tidak valid atau sudah kedaluwarsa.');
    } finally {
      setLookupLoading(false);
      setTimeout(() => {
        busyScanRef.current = false;
      }, 1200);
    }
  };

  const startLiveCamera = async () => {
    setError('');
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Browser memblokir kamera live pada alamat HTTP lokal (non-HTTPS). Gunakan tombol "Foto QR (Kamera HP)" di samping — tetap membuka kamera HP secara langsung!'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.play().catch(() => {});

        const scanLoop = () => {
          if (!streamRef.current || !videoRef.current || !canvasRef.current) return;
          const v = videoRef.current;
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            const canvas = canvasRef.current;
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const qr = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (qr && qr.data) {
              verifyCodeOrQr(qr.data);
              return;
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      }, 100);
    } catch {
      setCameraError(
        'Tidak bisa membuka kamera live (izin ditolak atau diakses lewat HTTP). Gunakan tombol "Foto QR (Kamera HP)" atau masukkan 6 digit kode di bawah.'
      );
    }
  };

  const handlePhotoCapture = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setLookupLoading(true);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const qr = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        setLookupLoading(false);
        if (qr && qr.data) {
          verifyCodeOrQr(qr.data);
        } else {
          setError('QR Code tidak terbaca pada foto tersebut. Coba foto lebih dekat dan jelas, atau ketik 6 digit kodenya.');
        }
      };
      img.onerror = () => {
        setLookupLoading(false);
        setError('Gagal membaca gambar yang dipilih.');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmPair = async (e) => {
    e.preventDefault();
    if (!pcName.trim()) {
      setError('Silakan masukkan nama PC terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await apiFetch('/api/devices/pair', {
        method: 'POST',
        body: JSON.stringify({
          code: rawCodeToken,
          name: pcName.trim(),
        }),
      });
      setStep('done');
      if (onPaired) onPaired(res.device);
    } catch (err) {
      setError(err.message || 'Gagal menghubungkan PC.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animate-sheet-up safe-bottom w-full max-w-lg overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        {/* Android Bottom Sheet Drag Handle */}
        <div className="pt-2.5 sm:hidden">
          <div className="mx-auto h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800 sm:py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Tambah PC via Scan QR</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scan barcode yang tampil di layar komputer karyawan
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[80dvh] overflow-y-auto p-5">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: SCAN QR / INPUT KODE */}
          {step === 'scan' && (
            <div className="space-y-4">
              {cameraActive ? (
                <div className="relative overflow-hidden rounded-2xl border border-cyan-500/50 bg-black">
                  <video ref={videoRef} className="aspect-[4/3] w-full object-cover" muted playsInline />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-48 w-48 rounded-2xl border-2 border-cyan-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                  </div>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="absolute bottom-3 right-3 rounded-xl bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Hentikan Kamera
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={startLiveCamera}
                    className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-cyan-500/35 bg-cyan-50/70 px-3 py-5 text-center transition hover:bg-cyan-100/70 active:scale-[0.98] dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:hover:bg-cyan-500/20"
                  >
                    <Camera className="h-7 w-7 text-cyan-600 dark:text-cyan-400" />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                        Kamera Live
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Scan langsung</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-50/70 px-3 py-5 text-center transition hover:bg-emerald-100/70 active:scale-[0.98] dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20"
                  >
                    <Upload className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                        Foto QR (HP)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Cocok HTTP LAN</div>
                    </div>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoCapture}
                    className="hidden"
                  />
                </div>
              )}

              {cameraError && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                  {cameraError}
                </div>
              )}

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="mx-3 shrink text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Atau Masukkan Kode 6 Digit
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyCodeOrQr(manualCode);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Keyboard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Contoh: 482910"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-10 pr-3 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 sm:py-2.5"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!manualCode.trim() || lookupLoading}
                  className="flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-cyan-500 active:scale-95 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 sm:py-2.5"
                >
                  {lookupLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cek'}
                </button>
              </form>
            </div>
          )}

          {/* STEP 2: BERI NAMA PC */}
          {step === 'name' && pairingInfo && (
            <form onSubmit={handleConfirmPair} className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50 p-4 dark:bg-emerald-500/10">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  <Monitor className="h-4 w-4" />
                  PC KLIEN DITEMUKAN
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Hostname:</span>
                    <div className="font-semibold text-slate-900 dark:text-white">{pairingInfo.hostname}</div>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">IP Lokal:</span>
                    <div className="font-mono font-semibold text-slate-900 dark:text-white">
                      {pairingInfo.localIp || '-'}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500 dark:text-slate-400">Sistem Operasi:</span>
                    <div className="text-slate-700 dark:text-slate-200">{pairingInfo.osInfo}</div>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Beri Nama PC Ini
                </label>
                <input
                  type="text"
                  autoFocus
                  value={pcName}
                  onChange={(e) => setPcName(e.target.value)}
                  placeholder="Contoh: PC Tata Usaha 1 / PC Pak Ahmad"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 sm:py-2.5"
                />
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Setelah disimpan, aplikasi di PC karyawan otomatis masuk latar belakang dan memunculkan notifikasi 5 detik.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep('scan');
                    setError('');
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 sm:flex-none"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan & Hubungkan
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: SELESAI */}
          {step === 'done' && (
            <div className="py-4 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">PC Berhasil Terhubung!</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-900 dark:text-white">{pcName}</span> sekarang sudah tampil di dashboard CCTV.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full rounded-xl bg-cyan-600 py-3 text-sm font-bold text-white hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 sm:py-2.5"
              >
                Selesai & Lihat di Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
