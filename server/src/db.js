const fs = require('fs');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const config = require('./config');

let db = null;
let saveTimer = null;

function persistNow() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${config.DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, config.DB_PATH);
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      persistNow();
    } catch (err) {
      console.error('[DB] Gagal menyimpan database:', err.message);
    }
  }, 150);
}

async function initDb() {
  const SQL = await initSqlJs();
  if (fs.existsSync(config.DB_PATH)) {
    const fileBuffer = fs.readFileSync(config.DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'operator',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      approved_by TEXT,
      approved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      device_token TEXT UNIQUE NOT NULL,
      hostname TEXT,
      local_ip TEXT,
      os_info TEXT,
      has_thumbnail INTEGER NOT NULL DEFAULT 0,
      thumbnail_source TEXT,
      thumbnail_updated_at TEXT,
      last_seen_at TEXT,
      paired_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      username TEXT,
      action TEXT NOT NULL,
      target_device_id TEXT,
      target_device_name TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
  `);

  // Seed akun Super Admin default jika belum ada user sama sekali
  const existingAdmin = get('SELECT id FROM users WHERE role = ? LIMIT 1', ['admin']);
  if (!existingAdmin) {
    const hash = bcrypt.hashSync(config.DEFAULT_ADMIN_PASS, 10);
    const now = new Date().toISOString();
    run(
      `INSERT INTO users (id, username, full_name, password_hash, role, status, created_at, approved_at)
       VALUES (?, ?, ?, ?, 'admin', 'approved', ?, ?)`,
      [uuidv4(), config.DEFAULT_ADMIN_USER, 'Administrator IT SMK Mekarwangi', hash, now, now]
    );
    console.log(
      `[DB] Akun Admin awal dibuat -> username: "${config.DEFAULT_ADMIN_USER}", password: "${config.DEFAULT_ADMIN_PASS}"`
    );
  }

  persistNow();
  return db;
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function get(sql, params = []) {
  const rows = all(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function run(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
  scheduleSave();
}

function logAudit({ userId = null, username = 'system', action, deviceId = null, deviceName = null, details = null }) {
  try {
    run(
      `INSERT INTO audit_logs (user_id, username, action, target_device_id, target_device_name, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, username, action, deviceId, deviceName, details, new Date().toISOString()]
    );
  } catch (err) {
    console.error('[Audit] Gagal mencatat log:', err.message);
  }
}

module.exports = {
  initDb,
  all,
  get,
  run,
  persistNow,
  logAudit,
};
