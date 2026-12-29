const fs = require('fs');
const path = require('path');
const express = require('express');
const config = require('../config');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

function createDeviceRoutes(socketManager) {
  const router = express.Router();

  // GET /api/devices - daftar semua PC beserta status live
  router.get('/', requireAuth, (req, res) => {
    res.json({ devices: socketManager.listAllDevicesEnriched() });
  });

  // GET /api/devices/audit-logs - riwayat pemantauan (Admin)
  router.get('/audit-logs', requireAuth, requireAdmin, (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit || '100', 10), 1), 500);
    const logs = db.all('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?', [limit]);
    res.json({ logs });
  });

  // GET /api/devices/pairing/lookup?code=... - cek QR / kode pairing sebelum konfirmasi nama PC
  router.get('/pairing/lookup', requireAuth, requireAdmin, (req, res) => {
    const code = req.query.code || '';
    const pending = socketManager.lookupPairing(code);
    if (!pending) {
      return res.status(404).json({
        error: 'Kode QR atau kode pairing tidak ditemukan / sudah kedaluwarsa. Pastikan layar QR terbuka di PC klien.',
      });
    }
    res.json({
      pairing: {
        pairToken: pending.pairToken,
        pairCode: pending.pairCode,
        hostname: pending.hostname,
        localIp: pending.localIp,
        osInfo: pending.osInfo,
      },
    });
  });

  // POST /api/devices/pair - konfirmasi pairing QR dan beri nama PC
  router.post('/pair', requireAuth, requireAdmin, (req, res) => {
    const codeOrToken = String(req.body?.code || req.body?.token || '').trim();
    const name = String(req.body?.name || '').trim();

    if (!codeOrToken) {
      return res.status(400).json({ error: 'Kode QR atau kode pairing wajib diisi.' });
    }
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Nama PC wajib diisi (minimal 2 karakter).' });
    }

    const result = socketManager.completePairing({
      codeOrToken,
      name,
      adminUser: req.user,
    });

    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    res.status(201).json({
      message: `PC "${result.device.name}" berhasil terhubung!`,
      device: result.device,
    });
  });

  // GET /api/devices/:id/thumbnail - gambar preview kotak depan
  router.get('/:id/thumbnail', requireAuth, (req, res) => {
    const safeId = String(req.params.id).replace(/[^a-zA-Z0-9_-]/g, '');
    const thumbPath = path.join(config.THUMBNAILS_DIR, `${safeId}.jpg`);
    if (!fs.existsSync(thumbPath)) {
      return res.status(404).json({ error: 'Thumbnail belum tersedia.' });
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(thumbPath);
  });

  // POST /api/devices/:id/thumbnail/capture - perbarui gambar preview kotak depan dari frame live saat ini
  router.post('/:id/thumbnail/capture', requireAuth, (req, res) => {
    const ok = socketManager.captureCurrentFrameAsThumbnail(req.params.id);
    if (!ok) {
      return res.status(400).json({ error: 'Belum ada frame live aktif untuk dijadikan gambar preview.' });
    }
    res.json({ message: 'Gambar preview kotak depan berhasil diperbarui.' });
  });

  // PATCH /api/devices/:id - ubah nama PC
  router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
    const devRow = db.get('SELECT * FROM devices WHERE id = ?', [req.params.id]);
    if (!devRow) {
      return res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
    }
    const name = String(req.body?.name || '').trim();
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Nama PC minimal 2 karakter.' });
    }

    db.run('UPDATE devices SET name = ? WHERE id = ?', [name, devRow.id]);
    db.logAudit({
      userId: req.user.id,
      username: req.user.username,
      action: 'DEVICE_RENAMED',
      deviceId: devRow.id,
      deviceName: name,
      details: `Ganti nama dari "${devRow.name}" menjadi "${name}"`,
    });

    socketManager.broadcastDeviceUpdate(devRow.id);
    const updated = db.get('SELECT * FROM devices WHERE id = ?', [devRow.id]);
    res.json({ device: socketManager.getEnrichedDevice(updated) });
  });

  // DELETE /api/devices/:id - hapus PC dari daftar
  router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
    const devRow = db.get('SELECT * FROM devices WHERE id = ?', [req.params.id]);
    if (!devRow) {
      return res.status(404).json({ error: 'Perangkat tidak ditemukan.' });
    }

    socketManager.disconnectDeviceAgent(devRow.id);
    db.run('DELETE FROM devices WHERE id = ?', [devRow.id]);

    const thumbPath = path.join(config.THUMBNAILS_DIR, `${devRow.id}.jpg`);
    if (fs.existsSync(thumbPath)) {
      try {
        fs.unlinkSync(thumbPath);
      } catch {
        // ignore
      }
    }

    db.logAudit({
      userId: req.user.id,
      username: req.user.username,
      action: 'DEVICE_DELETED',
      deviceId: devRow.id,
      deviceName: devRow.name,
      details: 'Menghapus PC dari sistem pemantauan',
    });

    socketManager.broadcastDeviceRemoved(devRow.id);
    res.json({ message: `Perangkat "${devRow.name}" berhasil dihapus.` });
  });

  return router;
}

module.exports = { createDeviceRoutes };
