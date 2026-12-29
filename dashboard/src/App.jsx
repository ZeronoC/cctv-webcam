import React, { useEffect, useState, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { apiFetch } from './lib/api';
import { connectDashboardSocket, disconnectDashboardSocket } from './lib/socket';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import LiveMonitorModal from './components/LiveMonitorModal';
import PairDeviceModal from './components/PairDeviceModal';
import ChangePasswordModal from './components/ChangePasswordModal';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import AuditLogPage from './pages/AuditLogPage';

export default function App() {
  const { user, loading, pendingUsersCount, setPendingUsersCount } = useAuth();
  const [authView, setAuthView] = useState('login'); // 'login' | 'register'
  const [activeTab, setActiveTab] = useState('monitor'); // 'monitor' | 'users' | 'audit'
  const [devices, setDevices] = useState([]);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [watchingDeviceId, setWatchingDeviceId] = useState(null);
  const [showPairModal, setShowPairModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }, []);

  const fetchDevices = useCallback(async () => {
    try {
      const data = await apiFetch('/api/devices');
      setDevices(data.devices || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!user) {
      disconnectDashboardSocket();
      setSocket(null);
      setSocketConnected(false);
      setDevices([]);
      setWatchingDeviceId(null);
      return;
    }

    fetchDevices();
    const sock = connectDashboardSocket();
    setSocket(sock);

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    const onInit = ({ devices: list }) => {
      if (Array.isArray(list)) setDevices(list);
    };
    const onDeviceAdded = (dev) => {
      setDevices((prev) => {
        const exists = prev.some((d) => d.id === dev.id);
        return exists ? prev.map((d) => (d.id === dev.id ? dev : d)) : [...prev, dev];
      });
    };
    const onDeviceUpdated = (dev) => {
      setDevices((prev) => {
        const exists = prev.some((d) => d.id === dev.id);
        return exists ? prev.map((d) => (d.id === dev.id ? dev : d)) : [...prev, dev];
      });
    };
    const onDeviceRemoved = ({ id }) => {
      setDevices((prev) => prev.filter((d) => d.id !== id));
      setWatchingDeviceId((cur) => (cur === id ? null : cur));
    };
    const onPendingUsers = ({ count }) => {
      setPendingUsersCount(count || 0);
    };

    sock.on('connect', onConnect);
    sock.on('disconnect', onDisconnect);
    sock.on('dashboard:init', onInit);
    sock.on('dashboard:device_added', onDeviceAdded);
    sock.on('dashboard:device_updated', onDeviceUpdated);
    sock.on('dashboard:device_removed', onDeviceRemoved);
    sock.on('dashboard:pending_users_count', onPendingUsers);

    if (sock.connected) setSocketConnected(true);

    return () => {
      sock.off('connect', onConnect);
      sock.off('disconnect', onDisconnect);
      sock.off('dashboard:init', onInit);
      sock.off('dashboard:device_added', onDeviceAdded);
      sock.off('dashboard:device_updated', onDeviceUpdated);
      sock.off('dashboard:device_removed', onDeviceRemoved);
      sock.off('dashboard:pending_users_count', onPendingUsers);
    };
  }, [user, fetchDevices, setPendingUsersCount]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-500" />
      </div>
    );
  }

  if (!user) {
    return authView === 'register' ? (
      <RegisterPage onSwitchToLogin={() => setAuthView('login')} />
    ) : (
      <LoginPage onSwitchToRegister={() => setAuthView('register')} />
    );
  }

  const isAdmin = user.role === 'admin';
  const watchingDevice = devices.find((d) => d.id === watchingDeviceId) || null;
  const onlineCount = devices.filter((d) => d.online).length;

  const handleWatch = (device) => {
    if (!device.online) {
      showToast(`"${device.name}" sedang Offline — tidak dapat membuka live stream.`);
      return;
    }
    setWatchingDeviceId(device.id);
  };

  const handleRename = async (device) => {
    const nextName = window.prompt('Masukkan nama baru untuk PC ini:', device.name);
    if (!nextName || !nextName.trim() || nextName.trim() === device.name) return;
    try {
      await apiFetch(`/api/devices/${device.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: nextName.trim() }),
      });
      showToast(`Nama PC diubah menjadi "${nextName.trim()}".`);
    } catch (err) {
      showToast(err.message || 'Gagal mengubah nama PC.');
    }
  };

  const handleDelete = async (device) => {
    if (!window.confirm(`Hapus "${device.name}" dari dashboard pemantauan?`)) return;
    try {
      await apiFetch(`/api/devices/${device.id}`, { method: 'DELETE' });
      showToast(`PC "${device.name}" telah dihapus.`);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus PC.');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        socketConnected={socketConnected}
        onlineCount={onlineCount}
        totalCount={devices.length}
        onOpenPairModal={() => setShowPairModal(true)}
        onOpenPasswordModal={() => setShowPasswordModal(true)}
      />

      {/* Padding bawah ekstra di mobile agar konten tidak tertutup Bottom Navigation Bar */}
      <main className="mx-auto max-w-[1600px] px-3.5 pb-24 pt-4 sm:px-6 sm:pt-6 md:pb-8">
        {activeTab === 'monitor' && (
          <DashboardPage
            devices={devices}
            isAdmin={isAdmin}
            onWatch={handleWatch}
            onRename={handleRename}
            onDelete={handleDelete}
            onOpenPairModal={() => setShowPairModal(true)}
            onRefresh={fetchDevices}
          />
        )}

        {activeTab === 'users' && isAdmin && <UsersPage />}
        {activeTab === 'audit' && isAdmin && <AuditLogPage />}
      </main>

      {/* Android Bottom Navigation Bar (muncul di HP < md) */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isAdmin={isAdmin}
        pendingUsersCount={pendingUsersCount}
        onOpenPairModal={() => setShowPairModal(true)}
      />

      {watchingDevice && (
        <LiveMonitorModal
          device={watchingDevice}
          socket={socket}
          onClose={() => setWatchingDeviceId(null)}
        />
      )}

      {showPairModal && (
        <PairDeviceModal
          onClose={() => setShowPairModal(false)}
          onPaired={(dev) => {
            if (dev) {
              setDevices((prev) => (prev.some((d) => d.id === dev.id) ? prev : [...prev, dev]));
              showToast(`PC "${dev.name}" berhasil dihubungkan!`);
            }
          }}
        />
      )}

      {showPasswordModal && <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />}

      {toastMsg && (
        <div className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md rounded-2xl border border-slate-200 bg-slate-900/95 px-4 py-3 text-center text-xs font-medium text-white shadow-2xl backdrop-blur dark:border-slate-700 md:inset-x-auto md:bottom-5 md:right-5 md:mx-0 md:text-left">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
