const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const config = require('./config');
const db = require('./db');
const { createSocketManager } = require('./socket/socketHandler');
const { createAuthRoutes } = require('./routes/authRoutes');
const { createUserRoutes } = require('./routes/userRoutes');
const { createDeviceRoutes } = require('./routes/deviceRoutes');

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

async function start() {
  await db.initDb();

  const app = express();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PATCH', 'DELETE'] },
    maxHttpBufferSize: 10 * 1024 * 1024, // 10 MB untuk frame resolusi tinggi
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  const socketManager = createSocketManager(io);

  // Health & info endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      app: 'CCTV Webcam Monitor - SMK Mekarwangi Cibinong',
      port: config.PORT,
      lanIps: getLanIps(),
      timestamp: new Date().toISOString(),
    });
  });

  // API routes
  app.use('/api/auth', createAuthRoutes(socketManager));
  app.use('/api/users', createUserRoutes(socketManager));
  app.use('/api/devices', createDeviceRoutes(socketManager));

  // Serve built Web Dashboard (server/public)
  if (fs.existsSync(config.PUBLIC_DIR)) {
    app.use(express.static(config.PUBLIC_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) {
        return next();
      }
      const indexFile = path.join(config.PUBLIC_DIR, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      next();
    });
  } else {
    app.get('/', (req, res) => {
      res.send(
        '<h2>CCTV Webcam Server aktif di port ' +
          config.PORT +
          '</h2><p>Dashboard frontend belum di-build. Jalankan <code>npm run build</code> di folder <code>dashboard</code>.</p>'
      );
    });
  }

  server.listen(config.PORT, config.HOST, () => {
    const ips = getLanIps();
    console.log('');
    console.log('===============================================================');
    console.log('  CCTV WEBCAM MONITOR - SMK MEKARWANGI CIBINONG');
    console.log('===============================================================');
    console.log(`  Localhost : http://localhost:${config.PORT}`);
    for (const ip of ips) {
      console.log(`  LAN / HP  : http://${ip}:${config.PORT}`);
    }
    console.log('===============================================================');
    console.log('');
  });

  process.on('SIGINT', () => {
    db.persistNow();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    db.persistNow();
    process.exit(0);
  });
}

start().catch((err) => {
  console.error('[Server] Fatal error saat startup:', err);
  process.exit(1);
});
