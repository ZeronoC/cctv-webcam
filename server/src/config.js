const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const THUMBNAILS_DIR = path.join(DATA_DIR, 'thumbnails');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DB_PATH = path.join(DATA_DIR, 'app.db');
const SECRET_PATH = path.join(DATA_DIR, 'secret.key');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(THUMBNAILS_DIR, { recursive: true });

function getOrCreateJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (fs.existsSync(SECRET_PATH)) {
    const existing = fs.readFileSync(SECRET_PATH, 'utf8').trim();
    if (existing.length >= 16) return existing;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_PATH, generated, { mode: 0o600 });
  return generated;
}

module.exports = {
  PORT: parseInt(process.env.PORT || '3123', 10),
  HOST: process.env.HOST || '0.0.0.0',
  JWT_SECRET: getOrCreateJwtSecret(),
  JWT_EXPIRES_IN: '7d',
  ROOT_DIR,
  DATA_DIR,
  THUMBNAILS_DIR,
  PUBLIC_DIR,
  DB_PATH,
  DEFAULT_ADMIN_USER: process.env.ADMIN_USER || 'admin',
  DEFAULT_ADMIN_PASS: process.env.ADMIN_PASS || 'admin123',
  PAIRING_TTL_MS: 15 * 60 * 1000, // 15 menit
};
