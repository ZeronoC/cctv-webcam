import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, ClipboardList, Monitor } from 'lucide-react';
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
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Log Aktivitas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Riwayat pemantauan PC, pergantian sumber, dan aktivitas akun
          </p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900/70">
          <ClipboardList className="mb-2 h-8 w-8" />
          <p className="text-xs">Belum ada aktivitas tercatat.</p>
        </div>
      ) : (
        <>
          {/* Mobile Android Card Feed */}
          <div className="space-y-2.5 md:hidden">
            {logs.map((row) => (
              <div
                key={row.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-cyan-500/15 px-2 py-0.5 text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                    {ACTION_LABELS[row.action] || row.action}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(row.created_at).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">@{row.username}</span>
                  {row.target_device_name && (
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <Monitor className="h-3 w-3 text-slate-400" />
                      {row.target_device_name}
                    </span>
                  )}
                </div>
                {row.details && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{row.details}</p>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Aktivitas</th>
                    <th className="px-4 py-3">Target PC</th>
                    <th className="px-4 py-3">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {logs.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(row.created_at).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                        @{row.username}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-md bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold text-cyan-700 dark:bg-slate-800 dark:text-cyan-300">
                          {ACTION_LABELS[row.action] || row.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 dark:text-slate-200">
                        {row.target_device_name || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">
                        {row.details || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
