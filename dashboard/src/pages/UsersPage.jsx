import React, { useEffect, useState, useCallback } from 'react';
import {
  Check,
  X,
  Trash2,
  Shield,
  User,
  Clock,
  RefreshCw,
  Ban,
  UserCheck,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function UsersPage() {
  const { user: currentUser, setPendingUsersCount } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/users');
      setUsers(data.users || []);
      const pendingCount = (data.users || []).filter((u) => u.status === 'pending').length;
      setPendingUsersCount(pendingCount);
    } catch (err) {
      setFeedback(err.message || 'Gagal memuat data akun.');
    } finally {
      setLoading(false);
    }
  }, [setPendingUsersCount]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const performAction = async (id, fn) => {
    setBusyId(id);
    setFeedback('');
    try {
      const res = await fn();
      if (res?.message) setFeedback(res.message);
      await loadUsers();
    } catch (err) {
      setFeedback(err.message || 'Tindakan gagal.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingUsers = users.filter((u) => u.status === 'pending');
  const otherUsers = users.filter((u) => u.status !== 'pending');

  const statusBadge = (status) => {
    switch (status) {
      case 'approved':
        return (
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
            Aktif
          </span>
        );
      case 'pending':
        return (
          <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
            Menunggu Konfirmasi
          </span>
        );
      case 'rejected':
        return (
          <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-400">
            Ditolak
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-slate-700/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
            Dinonaktifkan
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Manajemen Akun & Konfirmasi Pendaftar</h2>
          <p className="text-xs text-slate-400">
            Setujui atau tolak pendaftar akun baru sebelum mereka dapat mengakses dashboard CCTV
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {/* Daftar Menunggu Konfirmasi */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-bold text-amber-300">
            Menunggu Konfirmasi Admin ({pendingUsers.length})
          </h3>
        </div>

        {pendingUsers.length === 0 ? (
          <p className="text-xs text-slate-400">Tidak ada pendaftar baru yang menunggu konfirmasi.</p>
        ) : (
          <div className="space-y-2.5">
            {pendingUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3"
              >
                <div>
                  <div className="text-sm font-bold text-white">{u.full_name}</div>
                  <div className="text-xs text-slate-400">
                    @{u.username} • Mendaftar{' '}
                    {new Date(u.created_at).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={busyId === u.id}
                    onClick={() =>
                      performAction(u.id, () =>
                        apiFetch(`/api/users/${u.id}/approve`, {
                          method: 'POST',
                          body: JSON.stringify({ role: 'operator' }),
                        })
                      )
                    }
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Setujui (Operator)
                  </button>
                  <button
                    disabled={busyId === u.id}
                    onClick={() =>
                      performAction(u.id, () =>
                        apiFetch(`/api/users/${u.id}/approve`, {
                          method: 'POST',
                          body: JSON.stringify({ role: 'admin' }),
                        })
                      )
                    }
                    className="flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-300 ring-1 ring-cyan-500/30 hover:bg-cyan-500/30 disabled:opacity-50"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Jadikan Admin
                  </button>
                  <button
                    disabled={busyId === u.id}
                    onClick={() =>
                      performAction(u.id, () => apiFetch(`/api/users/${u.id}/reject`, { method: 'POST' }))
                    }
                    className="flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500 hover:text-white disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Semua Akun Terdaftar */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
        <div className="border-b border-slate-800 px-5 py-3.5">
          <h3 className="text-sm font-bold text-white">Daftar Semua Akun ({otherUsers.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Terdaftar</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {otherUsers.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">
                        {u.full_name} {isSelf && <span className="text-cyan-400">(Anda)</span>}
                      </div>
                      <div className="text-slate-400">@{u.username}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          u.role === 'admin'
                            ? 'bg-cyan-500/15 text-cyan-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {u.role === 'admin' ? <Shield className="h-3 w-3" /> : <User className="h-3 w-3" />}
                        {u.role === 'admin' ? 'Admin' : 'Operator'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{statusBadge(u.status)}</td>
                    <td className="px-4 py-3 text-slate-400">
                      {new Date(u.created_at).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isSelf && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            disabled={busyId === u.id}
                            onClick={() =>
                              performAction(u.id, () =>
                                apiFetch(`/api/users/${u.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    role: u.role === 'admin' ? 'operator' : 'admin',
                                  }),
                                })
                              )
                            }
                            className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                          >
                            {u.role === 'admin' ? 'Turunkan ke Operator' : 'Jadikan Admin'}
                          </button>

                          {u.status === 'approved' ? (
                            <button
                              disabled={busyId === u.id}
                              onClick={() =>
                                performAction(u.id, () =>
                                  apiFetch(`/api/users/${u.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: 'disabled' }),
                                  })
                                )
                              }
                              title="Nonaktifkan"
                              className="rounded-lg bg-amber-500/15 p-1.5 text-amber-300 hover:bg-amber-500/25"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              disabled={busyId === u.id}
                              onClick={() =>
                                performAction(u.id, () =>
                                  apiFetch(`/api/users/${u.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: 'approved' }),
                                  })
                                )
                              }
                              title="Aktifkan Kembali"
                              className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                            </button>
                          )}

                          <button
                            disabled={busyId === u.id}
                            onClick={() => {
                              if (window.confirm(`Hapus akun "${u.username}" secara permanen?`)) {
                                performAction(u.id, () =>
                                  apiFetch(`/api/users/${u.id}`, { method: 'DELETE' })
                                );
                              }
                            }}
                            title="Hapus Akun"
                            className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
