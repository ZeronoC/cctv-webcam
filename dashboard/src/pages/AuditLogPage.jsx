import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, ClipboardList } from 'lucide-react';
import { apiFetch } from '../lib/api';

const ACTION_LABELS = {
  LOGIN: 'Login Dashboard',
  USER_REGISTERED: 'Daftar Akun Baru',
  USER_APPROVED: 'Setujui Akun',
  USER_REJECTED: 'Tolak Akun',
  USER_UPDATED: 'Ubah Akun',
  USER_DELETED: 'Hapus Akun',
  PASSWORD_CHANGED: 'Ubah Password',
  DEVICE_PAIRED: 'Tambah PC (QR)',
  DEVICE_RENAMED: 'Ubah Nama PC',
  DEVICE_DELETED: 'Hapus PC',
  WATCH_START: 'Mulai Pantau Live',
  WATCH_STOP: 'Selesai Pantau',
  SWITCH_MODE: 'Ganti Sumber View',
};

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/devices/audit-logs?limit=150');
      setLogs(data.logs || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Log Aktivitas Pemantauan</h2>
          <p className="text-xs text-slate-400">
            Catatan otomatis siapa yang memantau PC mana, penggantian sumber, dan aktivitas akun
          </p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center text-slate-500">
            <ClipboardList className="mb-2 h-8 w-8" />
            <p className="text-xs">Belum ada aktivitas tercatat.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-4 py-3">Target PC</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/30">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-slate-400">
                      {new Date(row.created_at).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-white">@{row.username}</td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-cyan-300">
                        {ACTION_LABELS[row.action] || row.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-200">{row.target_device_name || '-'}</td>
                    <td className="px-4 py-2.5 text-slate-400">{row.details || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
