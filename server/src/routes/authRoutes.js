const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { signToken, requireAuth } = require('../auth');

function createAuthRoutes(socketManager) {
  const router = express.Router();

  // POST /api/auth/login
  router.post('/login', (req, res) => {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi.' });
    }

    const user = db.get('SELECT * FROM users WHERE LOWER(username) = ?', [username]);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Username atau password salah.' });
    }

    if (user.status === 'pending') {
      return res.status(403).json({
        code: 'ACCOUNT_PENDING',
        error: 'Akun Anda masih menunggu konfirmasi dari Admin.',
      });
    }
    if (user.status === 'rejected') {
      return res.status(403).json({
        code: 'ACCOUNT_REJECTED',
        error: 'Pendaftaran akun Anda ditolak oleh Admin.',
      });
    }
    if (user.status !== 'approved') {
      return res.status(403).json({
        code: 'ACCOUNT_DISABLED',
        error: 'Akun Anda sedang dinonaktifkan oleh Admin.',
      });
    }

    const token = signToken(user);
    db.logAudit({
      userId: user.id,
      username: user.username,
      action: 'LOGIN',
      details: 'Login ke web dashboard',
    });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        status: user.status,
      },
    });
  });

  // POST /api/auth/register
  router.post('/register', (req, res) => {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const fullName = String(req.body?.full_name || '').trim();
    const password = String(req.body?.password || '');

    if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      return res.status(400).json({
        error: 'Username minimal 3 karakter dan hanya boleh huruf, angka, titik, underscore, atau tanda hubung.',
      });
    }
    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ error: 'Nama lengkap wajib diisi (minimal 2 karakter).' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter.' });
    }

    const existing = db.get('SELECT id FROM users WHERE LOWER(username) = ?', [username]);
    if (existing) {
      return res.status(409).json({ error: 'Username tersebut sudah terdaftar. Gunakan username lain.' });
    }

    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO users (id, username, full_name, password_hash, role, status, created_at)
       VALUES (?, ?, ?, ?, 'operator', 'pending', ?)`,
      [id, username, fullName, hash, now]
    );

    db.logAudit({
      userId: id,
      username,
      action: 'USER_REGISTERED',
      details: `Pendaftaran akun baru (${fullName}) menunggu konfirmasi Admin`,
    });

    socketManager.broadcastPendingUsersCount();

    res.status(201).json({
      message: 'Pendaftaran berhasil! Akun Anda menunggu konfirmasi dari Admin sebelum dapat masuk.',
      user: {
        id,
        username,
        full_name: fullName,
        role: 'operator',
        status: 'pending',
      },
    });
  });

  // GET /api/auth/me
  router.get('/me', requireAuth, (req, res) => {
    const pendingRow =
      req.user.role === 'admin'
        ? db.get("SELECT COUNT(*) as total FROM users WHERE status = 'pending'")
        : { total: 0 };

    res.json({
      user: req.user,
      pendingUsersCount: pendingRow ? pendingRow.total : 0,
    });
  });

  // POST /api/auth/change-password
  router.post('/change-password', requireAuth, (req, res) => {
    const currentPassword = String(req.body?.current_password || '');
    const newPassword = String(req.body?.new_password || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Password lama dan password baru wajib diisi.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }

    const userRow = db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!userRow || !bcrypt.compareSync(currentPassword, userRow.password_hash)) {
      return res.status(400).json({ error: 'Password lama tidak sesuai.' });
    }

    const newHash = bcrypt.hashSync(newPassword, 10);
    db.run('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
    db.logAudit({
      userId: req.user.id,
      username: req.user.username,
      action: 'PASSWORD_CHANGED',
      details: 'Mengubah password akun',
    });

    res.json({ message: 'Password berhasil diperbarui.' });
  });

  return router;
}

module.exports = { createAuthRoutes };
