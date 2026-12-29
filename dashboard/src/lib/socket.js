import { io } from 'socket.io-client';
import { getStoredToken } from './api';

let socketInstance = null;

export function connectDashboardSocket() {
  const token = getStoredToken();
  if (!token) return null;

  if (socketInstance) {
    if (socketInstance.auth?.token === token) {
      if (!socketInstance.connected) socketInstance.connect();
      return socketInstance;
    }
    socketInstance.disconnect();
  }

  socketInstance = io('/dashboard', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 5000,
  });

  return socketInstance;
}

export function disconnectDashboardSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getDashboardSocket() {
  return socketInstance;
}
