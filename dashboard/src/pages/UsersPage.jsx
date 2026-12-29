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
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            Aktif
          </span>
        );
      case 'pending':
        return (
          <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            Menunggu
          </span>
        );
      case 'rejected':
        return (
          <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
            Ditolak
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-700/70 dark:text-slate-300">
            Nonaktif
          </span>
        );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Manajemen Akun
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Konfirmasi pendaftar akun baru sebelum mereka dapat mengakses dashboard
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-50 px-4 py-2.5 text-xs font-medium text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-200">
          {feedback}
        </div>
      )}

      {/* Menunggu Konfirmasi */}
      <div className="rounded-2xl border border-amber-500/35 bg-amber-50/70 p-4 dark:bg-amber-500/5 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">
            Menunggu Konfirmasi Admin ({pendingUsers.length})
          </h3>
        </div>

        {pendingUsers.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tidak ada pendaftar baru yang menunggu konfirmasi.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{u.full_name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    @{u.username} • Mendaftar{' '}
                    {new Date(u.created_at).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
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
                    className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Setujui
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
                    className="flex items-center justify-center gap-1 rounded-xl bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-700 ring-1 ring-cyan-500/30 hover:bg-cyan-500/25 disabled:opacity-50 dark:text-cyan-300"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Admin
                  </button>
                  <button
                    disabled={busyId === u.id}
                    onClick={() =>
                      performAction(u.id, () => apiFetch(`/api/users/${u.id}/reject`, { method: 'POST' }))
                    }
                    className="flex items-center justify-center gap-1 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-500/30 hover:bg-rose-500 hover:text-white disabled:opacity-50 dark:text-rose-300"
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

      {/* Daftar Semua Akun — Android Cards (Mobile) */}
      <div className="space-y-2.5 md:hidden">
        <h3 className="px-1 text-sm font-bold text-slate-800 dark:text-white">
          Semua Akun ({otherUsers.length})
        </h3>
        {otherUsers.map((u) => {
          const isSelf = u.id === currentUser?.id;
          return (
            <div
              key={u.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {u.full_name} {isSelf && <span className="text-cyan-600 dark:text-cyan-400">(Anda)</span>}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">@{u.username}</div>
                </div>
                {statusBadge(u.status)}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    u.role === 'admin'
                      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {u.role === 'admin' ? <Shield className="h-3 w-3" /> : <User className="h-3 w-3" />}
                  {u.role === 'admin' ? 'Admin' : 'Operator'}
                </span>

                {!isSelf && (
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={busyId === u.id}
                      onClick={() =>
                        performAction(u.id, () =>
                          apiFetch(`/api/users/${u.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ role: u.role === 'admin' ? 'operator' : 'admin' }),
                          })
                        )
                      }
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
                    >
                      {u.role === 'admin' ? 'Ke Operator' : 'Ke Admin'}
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
                        className="rounded-lg bg-amber-500/15 p-2 text-amber-700 dark:text-amber-300"
                      >
                        <Ban className="h-4 w-4" />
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
                        className="rounded-lg bg-emerald-500/15 p-2 text-emerald-700 dark:text-emerald-300"
                      >
                        <UserCheck className="h-4 w-4" />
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
                      className="rounded-lg bg-rose-500/15 p-2 text-rose-700 dark:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Daftar Semua Akun — Desktop Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none md:block">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Daftar Semua Akun ({otherUsers.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Terdaftar</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {otherUsers.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {u.full_name} {isSelf && <span className="text-cyan-600 dark:text-cyan-400">(Anda)</span>}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">@{u.username}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          u.role === 'admin'
                            ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {u.role === 'admin' ? <Shield className="h-3 w-3" /> : <User className="h-3 w-3" />}
                        {u.role === 'admin' ? 'Admin' : 'Operator'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{statusBadge(u.status)}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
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
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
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
                              className="rounded-lg bg-amber-500/15 p-1.5 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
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
                              className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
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
                            className="rounded-lg bg-rose-500/15 p-1.5 text-rose-700 hover:bg-rose-500 hover:text-white dark:text-rose-300"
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
