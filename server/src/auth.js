const jwt = require('jsonwebtoken');
const config = require('./config');
const db = require('./db');

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
    },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  );
}

function verifyTokenString(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.JWT_SECRET);
    const user = db.get(
      'SELECT id, username, full_name, role, status, created_at FROM users WHERE id = ?',
      [payload.sub]
    );
    if (!user || user.status !== 'approved') {
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && req.query.token) {
    return String(req.query.token);
  }
  return null;
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  const user = verifyTokenString(token);
  if (!user) {
    return res.status(401).json({ error: 'Sesi tidak valid atau belum disetujui. Silakan login kembali.' });
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Akses ditolak. Hanya Admin yang dapat melakukan tindakan ini.' });
  }
  next();
}

module.exports = {
  signToken,
  verifyTokenString,
  requireAuth,
  requireAdmin,
};
