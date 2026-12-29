const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const db = require('../db');
const { verifyTokenString } = require('../auth');

function generatePairCode() {
  // 6 digit angka tanpa karakter membingungkan
  const num = crypto.randomInt(100000, 999999);
  return String(num);
}

function createSocketManager(io) {
  const dashboardNs = io.of('/dashboard');
  const agentNs = io.of('/agent');

  // pairToken -> { pairToken, pairCode, socketId, hostname, localIp, osInfo, createdAt }
  const pendingPairings = new Map();
  // pairCode -> pairToken
  const pairCodeIndex = new Map();
  // deviceId -> state object
  const onlineAgents = new Map();
  // deviceId -> Map(viewerSocketId -> { userId, username, mode, quality })
  const deviceWatchers = new Map();

  function cleanupExpiredPairings() {
    const now = Date.now();
    for (const [token, info] of pendingPairings.entries()) {
      if (now - info.createdAt > config.PAIRING_TTL_MS) {
        pendingPairings.delete(token);
        pairCodeIndex.delete(info.pairCode);
      }
    }
  }
  setInterval(cleanupExpiredPairings, 60 * 1000).unref();

  function getEnrichedDevice(deviceRow) {
    if (!deviceRow) return null;
    const live = onlineAgents.get(deviceRow.id);
    const watchers = deviceWatchers.get(deviceRow.id);
    const viewerCount = watchers ? watchers.size : 0;
    return {
      id: deviceRow.id,
      name: deviceRow.name,
      hostname: deviceRow.hostname,
      local_ip: deviceRow.local_ip,
      os_info: deviceRow.os_info,
      has_thumbnail: Boolean(deviceRow.has_thumbnail),
      thumbnail_source: deviceRow.thumbnail_source,
      thumbnail_updated_at: deviceRow.thumbnail_updated_at,
      last_seen_at: live ? new Date(live.lastSeen).toISOString() : deviceRow.last_seen_at,
      created_at: deviceRow.created_at,
      online: Boolean(live),
      streaming: Boolean(live && live.streaming),
      active_source: live ? live.activeSource : null,
      requested_mode: live ? live.requestedMode : null,
      fallback_reason: live ? live.fallbackReason : null,
      camera_busy_app: live ? live.cameraBusyApp : null,
      viewer_count: viewerCount,
    };
  }

  function listAllDevicesEnriched() {
    const rows = db.all('SELECT * FROM devices ORDER BY created_at ASC');
    return rows.map(getEnrichedDevice);
  }

  function broadcastDeviceUpdate(deviceId) {
    const row = db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
    if (!row) return;
    dashboardNs.emit('dashboard:device_updated', getEnrichedDevice(row));
  }

  function broadcastDeviceRemoved(deviceId) {
    dashboardNs.emit('dashboard:device_removed', { id: deviceId });
  }

  function broadcastPendingUsersCount() {
    const countRow = db.get("SELECT COUNT(*) as total FROM users WHERE status = 'pending'");
    dashboardNs.emit('dashboard:pending_users_count', { count: countRow ? countRow.total : 0 });
  }

  function saveDeviceThumbnail(deviceId, jpegBuffer, source) {
    try {
      const thumbPath = path.join(config.THUMBNAILS_DIR, `${deviceId}.jpg`);
      fs.writeFileSync(thumbPath, jpegBuffer);
      const now = new Date().toISOString();
      db.run(
        `UPDATE devices
         SET has_thumbnail = 1, thumbnail_source = ?, thumbnail_updated_at = ?
         WHERE id = ?`,
        [source || 'webcam', now, deviceId]
      );
      const live = onlineAgents.get(deviceId);
      if (live) {
        live.hasThumbnail = true;
      }
      broadcastDeviceUpdate(deviceId);
      return true;
    } catch (err) {
      console.error('[Thumb] Gagal menyimpan thumbnail:', err.message);
      return false;
    }
  }

  function lookupPairing(codeOrToken) {
    cleanupExpiredPairings();
    if (!codeOrToken) return null;
    const raw = String(codeOrToken).trim();

    // Support format QR: "CCTVPAIR:<pairToken>:<pairCode>" atau JSON atau plain code/token
    let searchToken = raw;
    let searchCode = raw;

    if (raw.startsWith('CCTVPAIR:')) {
      const parts = raw.split(':');
      if (parts[1]) searchToken = parts[1].trim();
      if (parts[2]) searchCode = parts[2].trim();
    } else if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.token) searchToken = String(parsed.token).trim();
        if (parsed.code) searchCode = String(parsed.code).trim();
      } catch {
        // ignore invalid json
      }
    }

    if (pendingPairings.has(searchToken)) {
      return pendingPairings.get(searchToken);
    }
    const cleanCode = searchCode.replace(/[^0-9]/g, '');
    if (pairCodeIndex.has(cleanCode)) {
      const mappedToken = pairCodeIndex.get(cleanCode);
      return pendingPairings.get(mappedToken) || null;
    }
    return null;
  }

  function completePairing({ codeOrToken, name, adminUser }) {
    const pending = lookupPairing(codeOrToken);
    if (!pending) {
      return { error: 'Kode QR / pairing tidak ditemukan atau sudah kedaluwarsa. Pastikan layar QR di PC klien masih terbuka.' };
    }

    const agentSocket = agentNs.sockets.get(pending.socketId);
    if (!agentSocket || !agentSocket.connected) {
      pendingPairings.delete(pending.pairToken);
      pairCodeIndex.delete(pending.pairCode);
      return { error: 'Koneksi PC klien terputus sebelum pairing selesai. Silakan refresh QR di PC klien.' };
    }

    const deviceId = uuidv4();
    const deviceToken = crypto.randomBytes(32).toString('hex');
    const now = new Date().toISOString();
    const cleanName = String(name || pending.hostname || 'PC Baru').trim();

    db.run(
      `INSERT INTO devices (id, name, device_token, hostname, local_ip, os_info, has_thumbnail, last_seen_at, paired_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [
        deviceId,
        cleanName,
        deviceToken,
        pending.hostname || 'Windows-PC',
        pending.localIp || '',
        pending.osInfo || 'Windows 10',
        now,
        adminUser.username,
        now,
      ]
    );

    // Hapus dari pending
    pendingPairings.delete(pending.pairToken);
    pairCodeIndex.delete(pending.pairCode);

    // Langsung register agent sebagai online pada socket yang sama
    agentSocket.data.deviceId = deviceId;
    agentSocket.data.deviceName = cleanName;
    agentSocket.data.isAuthenticated = true;

    onlineAgents.set(deviceId, {
      socketId: agentSocket.id,
      deviceId,
      hasThumbnail: false,
      activeSource: null,
      requestedMode: 'auto',
      quality: 'medium',
      fallbackReason: null,
      cameraBusyApp: null,
      streaming: false,
      lastSeen: Date.now(),
      lastFrameBuffer: null,
      lastFrameSource: null,
    });

    // Kirim konfirmasi ke Client Agent (agent akan simpan config, auto-start, notif 5 detik, lalu minimize ke tray)
    agentSocket.emit('agent:paired', {
      deviceId,
      deviceToken,
      deviceName: cleanName,
    });

    db.logAudit({
      userId: adminUser.id,
      username: adminUser.username,
      action: 'DEVICE_PAIRED',
      deviceId,
      deviceName: cleanName,
      details: `Dipasangkan dari ${pending.hostname} (${pending.localIp})`,
    });

    const deviceRow = db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
    const enriched = getEnrichedDevice(deviceRow);
    dashboardNs.emit('dashboard:device_added', enriched);

    return { device: enriched };
  }

  function disconnectDeviceAgent(deviceId) {
    const live = onlineAgents.get(deviceId);
    if (live) {
      const sock = agentNs.sockets.get(live.socketId);
      if (sock) {
        sock.emit('agent:unpaired', { reason: 'Perangkat dihapus oleh Admin dari dashboard.' });
        sock.disconnect(true);
      }
      onlineAgents.delete(deviceId);
    }
    deviceWatchers.delete(deviceId);
  }

  function captureCurrentFrameAsThumbnail(deviceId) {
    const live = onlineAgents.get(deviceId);
    if (!live || !live.lastFrameBuffer) {
      return false;
    }
    return saveDeviceThumbnail(deviceId, live.lastFrameBuffer, live.lastFrameSource || live.activeSource);
  }

  function removeWatcher(viewerSocket, deviceId) {
    const watchers = deviceWatchers.get(deviceId);
    if (!watchers || !watchers.has(viewerSocket.id)) return;

    const info = watchers.get(viewerSocket.id);
    watchers.delete(viewerSocket.id);
    viewerSocket.leave(`watch:${deviceId}`);

    const devRow = db.get('SELECT name FROM devices WHERE id = ?', [deviceId]);
    db.logAudit({
      userId: info.userId,
      username: info.username,
      action: 'WATCH_STOP',
      deviceId,
      deviceName: devRow ? devRow.name : deviceId,
      details: 'Berhenti memantau perangkat',
    });

    if (watchers.size === 0) {
      deviceWatchers.delete(deviceId);
      const live = onlineAgents.get(deviceId);
      if (live) {
        live.streaming = false;
        live.activeSource = null;
        live.fallbackReason = null;
        live.cameraBusyApp = null;
        const agentSocket = agentNs.sockets.get(live.socketId);
        if (agentSocket && agentSocket.connected) {
          agentSocket.emit('agent:stop_stream');
        }
      }
    }
    broadcastDeviceUpdate(deviceId);
  }

  function removeWatcherFromAll(viewerSocket) {
    for (const deviceId of Array.from(deviceWatchers.keys())) {
      removeWatcher(viewerSocket, deviceId);
    }
  }

  // ==================== NAMESPACE: /dashboard ====================
  dashboardNs.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    const user = verifyTokenString(token);
    if (!user) {
      return next(new Error('UNAUTHORIZED'));
    }
    socket.data.user = user;
    next();
  });

  dashboardNs.on('connection', (socket) => {
    const user = socket.data.user;
    socket.emit('dashboard:init', {
      devices: listAllDevicesEnriched(),
    });

    socket.on('viewer:watch', ({ deviceId, mode = 'auto', quality = 'medium' } = {}, ack) => {
      if (!deviceId) {
        if (ack) ack({ ok: false, error: 'deviceId diperlukan' });
        return;
      }
      const devRow = db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
      if (!devRow) {
        if (ack) ack({ ok: false, error: 'Perangkat tidak ditemukan' });
        return;
      }
      const live = onlineAgents.get(deviceId);
      if (!live) {
        if (ack) ack({ ok: false, error: 'PC sedang Offline' });
        return;
      }

      if (!deviceWatchers.has(deviceId)) {
        deviceWatchers.set(deviceId, new Map());
      }
      const watchers = deviceWatchers.get(deviceId);
      const isNewWatcher = !watchers.has(socket.id);
      watchers.set(socket.id, {
        userId: user.id,
        username: user.username,
        mode,
        quality,
      });
      socket.join(`watch:${deviceId}`);

      live.streaming = true;
      live.requestedMode = mode;
      live.quality = quality;

      const agentSocket = agentNs.sockets.get(live.socketId);
      if (agentSocket && agentSocket.connected) {
        agentSocket.emit('agent:start_stream', { mode, quality });
      }

      if (isNewWatcher) {
        db.logAudit({
          userId: user.id,
          username: user.username,
          action: 'WATCH_START',
          deviceId,
          deviceName: devRow.name,
          details: `Mulai memantau (mode: ${mode}, kualitas: ${quality})`,
        });
      }

      broadcastDeviceUpdate(deviceId);
      if (ack) ack({ ok: true, device: getEnrichedDevice(devRow) });
    });

    socket.on('viewer:set_mode', ({ deviceId, mode = 'auto', quality = 'medium' } = {}, ack) => {
      const live = onlineAgents.get(deviceId);
      if (!live) {
        if (ack) ack({ ok: false, error: 'PC sedang Offline' });
        return;
      }
      const watchers = deviceWatchers.get(deviceId);
      if (watchers && watchers.has(socket.id)) {
        const entry = watchers.get(socket.id);
        entry.mode = mode;
        entry.quality = quality;
      }
      live.requestedMode = mode;
      live.quality = quality;

      const agentSocket = agentNs.sockets.get(live.socketId);
      if (agentSocket && agentSocket.connected) {
        agentSocket.emit('agent:set_mode', { mode, quality });
      }

      const devRow = db.get('SELECT name FROM devices WHERE id = ?', [deviceId]);
      db.logAudit({
        userId: user.id,
        username: user.username,
        action: 'SWITCH_MODE',
        deviceId,
        deviceName: devRow ? devRow.name : deviceId,
        details: `Ganti mode ke ${mode} (${quality})`,
      });

      broadcastDeviceUpdate(deviceId);
      if (ack) ack({ ok: true });
    });

    socket.on('viewer:unwatch', ({ deviceId } = {}) => {
      if (deviceId) {
        removeWatcher(socket, deviceId);
      } else {
        removeWatcherFromAll(socket);
      }
    });

    socket.on('disconnect', () => {
      removeWatcherFromAll(socket);
    });
  });

  // ==================== NAMESPACE: /agent ====================
  agentNs.on('connection', (socket) => {
    const clientIp =
      (socket.handshake.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      (socket.handshake.address || '').replace(/^::ffff:/, '');

    // 1. Agent baru pertama kali instal -> minta QR Pairing Code
    socket.on('agent:request_pairing', (info = {}, ack) => {
      // Hapus sesi pairing lama milik socket ini jika ada
      if (socket.data.pendingPairToken) {
        const prev = pendingPairings.get(socket.data.pendingPairToken);
        if (prev) pairCodeIndex.delete(prev.pairCode);
        pendingPairings.delete(socket.data.pendingPairToken);
      }

      const pairToken = uuidv4();
      let pairCode = generatePairCode();
      while (pairCodeIndex.has(pairCode)) {
        pairCode = generatePairCode();
      }

      const session = {
        pairToken,
        pairCode,
        socketId: socket.id,
        hostname: String(info.hostname || 'Windows-PC').slice(0, 80),
        localIp: String(info.localIp || clientIp || '').slice(0, 64),
        osInfo: String(info.osInfo || 'Windows 10').slice(0, 100),
        createdAt: Date.now(),
      };

      pendingPairings.set(pairToken, session);
      pairCodeIndex.set(pairCode, pairToken);
      socket.data.pendingPairToken = pairToken;

      const payload = {
        pairToken,
        pairCode,
        qrPayload: `CCTVPAIR:${pairToken}:${pairCode}`,
        expiresInSec: Math.floor(config.PAIRING_TTL_MS / 1000),
      };

      socket.emit('agent:pairing_ready', payload);
      if (ack) ack({ ok: true, ...payload });
    });

    // 2. Agent yang sudah ter-pairing -> autentikasi ulang saat startup / reconnect
    socket.on('agent:authenticate', ({ deviceId, deviceToken, hostname, localIp, osInfo } = {}, ack) => {
      if (!deviceId || !deviceToken) {
        if (ack) ack({ ok: false, error: 'Kredensial perangkat tidak lengkap' });
        return;
      }

      const devRow = db.get('SELECT * FROM devices WHERE id = ? AND device_token = ?', [deviceId, deviceToken]);
      if (!devRow) {
        socket.emit('agent:unpaired', { reason: 'Perangkat tidak dikenali atau sudah dihapus oleh Admin.' });
        if (ack) ack({ ok: false, error: 'INVALID_CREDENTIALS' });
        return;
      }

      // Putus koneksi lama jika ada duplikat socket untuk deviceId yang sama
      const prevLive = onlineAgents.get(deviceId);
      if (prevLive && prevLive.socketId !== socket.id) {
        const oldSock = agentNs.sockets.get(prevLive.socketId);
        if (oldSock) oldSock.disconnect(true);
      }

      const nowIso = new Date().toISOString();
      const effectiveIp = localIp || clientIp || devRow.local_ip || '';
      db.run(
        `UPDATE devices
         SET hostname = ?, local_ip = ?, os_info = ?, last_seen_at = ?
         WHERE id = ?`,
        [hostname || devRow.hostname, effectiveIp, osInfo || devRow.os_info, nowIso, deviceId]
      );

      socket.data.deviceId = deviceId;
      socket.data.deviceName = devRow.name;
      socket.data.isAuthenticated = true;

      const existingWatchers = deviceWatchers.get(deviceId);
      const hasWatchers = Boolean(existingWatchers && existingWatchers.size > 0);
      let desiredMode = 'auto';
      let desiredQuality = 'medium';
      if (hasWatchers) {
        const firstWatcher = existingWatchers.values().next().value;
        desiredMode = firstWatcher.mode || 'auto';
        desiredQuality = firstWatcher.quality || 'medium';
      }

      onlineAgents.set(deviceId, {
        socketId: socket.id,
        deviceId,
        hasThumbnail: Boolean(devRow.has_thumbnail),
        activeSource: null,
        requestedMode: desiredMode,
        quality: desiredQuality,
        fallbackReason: null,
        cameraBusyApp: null,
        streaming: hasWatchers,
        lastSeen: Date.now(),
        lastFrameBuffer: null,
        lastFrameSource: null,
      });

      if (ack) {
        ack({
          ok: true,
          deviceId: devRow.id,
          deviceName: devRow.name,
        });
      }

      // Jika sudah ada admin yang membuka live view saat PC reconnect, langsung mulai stream
      if (hasWatchers) {
        socket.emit('agent:start_stream', { mode: desiredMode, quality: desiredQuality });
      }

      broadcastDeviceUpdate(deviceId);
    });

    // 3. Heartbeat berkala dari agent
    socket.on('agent:heartbeat', (info = {}) => {
      const deviceId = socket.data.deviceId;
      if (!deviceId) return;
      const live = onlineAgents.get(deviceId);
      if (live) {
        live.lastSeen = Date.now();
        if (info.cameraBusyApp !== undefined) {
          live.cameraBusyApp = info.cameraBusyApp;
        }
      }
    });

    // 4. Update status stream / sumber kamera atau layar
    socket.on('agent:status', ({ activeSource, fallbackReason, cameraBusyApp, streaming } = {}) => {
      const deviceId = socket.data.deviceId;
      if (!deviceId) return;
      const live = onlineAgents.get(deviceId);
      if (!live) return;

      live.lastSeen = Date.now();
      if (activeSource !== undefined) live.activeSource = activeSource;
      if (fallbackReason !== undefined) live.fallbackReason = fallbackReason;
      if (cameraBusyApp !== undefined) live.cameraBusyApp = cameraBusyApp;
      if (streaming !== undefined) live.streaming = Boolean(streaming);

      dashboardNs.to(`watch:${deviceId}`).emit('stream:status', {
        deviceId,
        activeSource: live.activeSource,
        fallbackReason: live.fallbackReason,
        cameraBusyApp: live.cameraBusyApp,
        streaming: live.streaming,
      });
      broadcastDeviceUpdate(deviceId);
    });

    // 5. Frame video dari agent (JPEG base64 atau Buffer)
    socket.on('agent:frame', (payload = {}) => {
      const deviceId = socket.data.deviceId;
      if (!deviceId) return;
      const live = onlineAgents.get(deviceId);
      if (!live) return;

      live.lastSeen = Date.now();

      const watchers = deviceWatchers.get(deviceId);
      if (!watchers || watchers.size === 0) {
        // Tidak ada yang menonton -> pastikan agent berhenti streaming
        if (live.streaming) {
          live.streaming = false;
          socket.emit('agent:stop_stream');
          broadcastDeviceUpdate(deviceId);
        }
        return;
      }

      let jpegBuffer = null;
      let base64Image = null;

      if (Buffer.isBuffer(payload.image)) {
        jpegBuffer = payload.image;
        base64Image = payload.image.toString('base64');
      } else if (typeof payload.image === 'string' && payload.image.length > 0) {
        base64Image = payload.image;
        jpegBuffer = Buffer.from(payload.image, 'base64');
      } else {
        return;
      }

      const source = payload.source || 'webcam';
      const statusChanged =
        live.activeSource !== source ||
        live.fallbackReason !== (payload.fallbackReason || null) ||
        live.cameraBusyApp !== (payload.cameraBusyApp || null);

      live.activeSource = source;
      live.fallbackReason = payload.fallbackReason || null;
      live.cameraBusyApp = payload.cameraBusyApp || null;
      live.streaming = true;
      live.lastFrameBuffer = jpegBuffer;
      live.lastFrameSource = source;

      // Tangkap otomatis gambar PERTAMA kali dilihat menjadi thumbnail kotak preview di halaman depan!
      if (!live.hasThumbnail) {
        live.hasThumbnail = true;
        saveDeviceThumbnail(deviceId, jpegBuffer, source);
      }

      if (statusChanged) {
        broadcastDeviceUpdate(deviceId);
      }

      dashboardNs.to(`watch:${deviceId}`).emit('stream:frame', {
        deviceId,
        image: base64Image,
        source,
        fallbackReason: live.fallbackReason,
        cameraBusyApp: live.cameraBusyApp,
        width: payload.width || 0,
        height: payload.height || 0,
        fps: payload.fps || 0,
        ts: payload.ts || Date.now(),
      });
    });

    // 6. Agent terputus
    socket.on('disconnect', () => {
      if (socket.data.pendingPairToken) {
        const pending = pendingPairings.get(socket.data.pendingPairToken);
        if (pending && pending.socketId === socket.id) {
          pendingPairings.delete(pending.pairToken);
          pairCodeIndex.delete(pending.pairCode);
        }
      }

      const deviceId = socket.data.deviceId;
      if (deviceId) {
        const live = onlineAgents.get(deviceId);
        if (live && live.socketId === socket.id) {
          onlineAgents.delete(deviceId);
          db.run('UPDATE devices SET last_seen_at = ? WHERE id = ?', [new Date().toISOString(), deviceId]);
          dashboardNs.to(`watch:${deviceId}`).emit('stream:offline', { deviceId });
          broadcastDeviceUpdate(deviceId);
        }
      }
    });
  });

  return {
    getEnrichedDevice,
    listAllDevicesEnriched,
    lookupPairing,
    completePairing,
    broadcastDeviceUpdate,
    broadcastDeviceRemoved,
    broadcastPendingUsersCount,
    disconnectDeviceAgent,
    captureCurrentFrameAsThumbnail,
    saveDeviceThumbnail,
  };
}

module.exports = { createSocketManager };
