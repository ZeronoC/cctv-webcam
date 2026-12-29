const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../auth');

function createUserRoutes(socketManager) {
  const router = express.Router();

  router.use(requireAuth, requireAdmin);

  // GET /api/users - daftar semua akun (pending diletakkan di atas)
  router.get('/', (req, res) => {
    const users = db.all(
      `SELECT id, username, full_name, role, status, created_at, approved_by, approved_at
       FROM users
       ORDER BY
         CASE status
           WHEN 'pending' THEN 0
           WHEN 'approved' THEN 1
           WHEN 'disabled' THEN 2
           ELSE 3
         END,
         created_at DESC`
    );
    res.json({ users });
  });

  // POST /api/users/:id/approve
  router.post('/:id/approve', (req, res) => {
    const target = db.get('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!target) {
      return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    }

    const role = req.body?.role === 'admin' ? 'admin' : target.role || 'operator';
    const now = new Date().toISOString();
    db.run(
      `UPDATE users SET status = 'approved', role = ?, approved_by = ?, approved_at = ? WHERE id = ?`,
      [role, req.user.username, now, target.id]
    );

    db.logAudit({
      userId: req.user.id,
      username: req.user.username,
      action: 'USER_APPROVED',
      details: `Menyetujui akun ${target.username} (role: ${role})`,
    });

    socketManager.broadcastPendingUsersCount();
    res.json({ message: `Akun ${target.username} telah disetujui.` });
  });

  // POST /api/users/:id/reject
  router.post('/:id/reject', (req, res) => {
    const target = db.get('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!target) {
      return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    }
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'Tidak dapat menolak akun Anda sendiri.' });
    }

    db.run(`UPDATE users SET status = 'rejected' WHERE id = ?`, [target.id]);
    db.logAudit({
      userId: req.user.id,
      username: req.user.username,
      action: 'USER_REJECTED',
      details: `Menolak pendaftaran akun ${target.username}`,
    });

    socketManager.broadcastPendingUsersCount();
    res.json({ message: `Pendaftaran akun ${target.username} ditolak.` });
  });

  // PATCH /api/users/:id - ubah status atau role
  router.patch('/:id', (req, res) => {
    const target = db.get('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!target) {
      return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    }
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'Tidak dapat menonaktifkan atau mengubah peran akun Anda sendiri.' });
    }

    const nextRole = req.body?.role && ['admin', 'operator'].includes(req.body.role) ? req.body.role : target.role;
    const nextStatus =
      req.body?.status && ['approved', 'disabled', 'pending', 'rejected'].includes(req.body.status)
        ? req.body.status
        : target.status;

    db.run('UPDATE users SET role = ?, status = ? WHERE id = ?', [nextRole, nextStatus, target.id]);
    db.logAudit({
      userId: req.user.id,
      username: req.user.username,
      action: 'USER_UPDATED',
      details: `Mengubah akun ${target.username} -> role: ${nextRole}, status: ${nextStatus}`,
    });

    socketManager.broadcastPendingUsersCount();
    res.json({ message: 'Data akun diperbarui.' });
  });

  // DELETE /api/users/:id
  router.delete('/:id', (req, res) => {
    const target = db.get('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!target) {
      return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    }
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'Tidak dapat menghapus akun Anda sendiri.' });
    }

    db.run('DELETE FROM users WHERE id = ?', [target.id]);
    db.logAudit({
      userId: req.user.id,
      username: req.user.username,
      action: 'USER_DELETED',
      details: `Menghapus akun ${target.username}`,
    });

    socketManager.broadcastPendingUsersCount();
    res.json({ message: `Akun ${target.username} dihapus.` });
  });

  return router;
}

module.exports = { createUserRoutes };
