import React, { useState } from 'react';
import { Camera, Lock, User, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage({ onSwitchToRegister }) {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.message || 'Gagal login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,_rgba(6,182,212,0.14),_rgba(2,6,23,1)_60%)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800/90 bg-slate-900/90 p-6 shadow-2xl backdrop-blur sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25">
            <Camera className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">CCTV PC Monitor</h1>
          <p className="mt-1 text-xs text-slate-400">
            Tim IT SMK Mekarwangi Cibinong • Dashboard Pemantauan Internal
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Username</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Masuk ke Dashboard
          </button>
        </form>

        <div className="mt-6 border-t border-slate-800 pt-5 text-center">
          <p className="text-xs text-slate-400">
            Belum memiliki akun?{' '}
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-semibold text-cyan-400 hover:text-cyan-300"
            >
              Daftar Akun Baru
            </button>
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-500" />
            Pendaftar baru memerlukan konfirmasi Admin
          </div>
        </div>
      </div>
    </div>
  );
}
