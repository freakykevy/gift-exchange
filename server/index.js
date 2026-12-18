const express = require('express');
const path = require('path');
const baseConfig = require('./config');
const Database = require('./db/Database');
const UserRepo = require('./repositories/UserRepo');
const RoomRepo = require('./repositories/RoomRepo');
const PickRepo = require('./repositories/PickRepo');
const AuthService = require('./services/AuthService');
const ExchangeService = require('./services/ExchangeService');
const AuthMiddleware = require('./middleware/auth');
const RateLimiter = require('./middleware/RateLimiter');
const authRoutes = require('./routes/auth');
const roomRoutes = require('./routes/rooms');

class Server {
  constructor(cfg, database) {
    this.cfg = cfg;
    this.users = new UserRepo(database);
    this.auth = new AuthService(this.users, cfg);
    this.exchange = new ExchangeService(new RoomRepo(database), new PickRepo(database), database);
    this.app = this.build();
  }
  static async create(overrides = {}) {
    const cfg = { ...baseConfig, ...overrides };
    if (process.env.VERCEL && !process.env.DATABASE_URL && !overrides.dbUrl) throw new Error('DATABASE_URL is not set. Add your Turso database URL in the Vercel project settings.');
    const database = new Database(cfg.dbUrl, cfg.dbToken);
    await database.init();
    return new Server(cfg, database);
  }
  build() {
    const app = express();
    const mw = new AuthMiddleware(this.auth);
    app.disable('x-powered-by');
    app.set('trust proxy', 1);
    app.use((req, res, next) => {
      res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
        'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:" });
      next();
    });
    app.use(express.json({ limit: '20kb' }));
    app.use('/api', (req, res, next) => (req.method !== 'GET' && !String(req.headers['content-type']||'').startsWith('application/json') ? res.status(415).json({ error: 'JSON only.' }) : next()));
    app.use(mw.attach());
    app.use('/api/auth', authRoutes(this.auth, new RateLimiter(), this.cfg));
    app.use('/api/rooms', roomRoutes(this.exchange, mw.require()));
    app.use(express.static(path.join(__dirname, '..', 'public')));
    app.use((err, req, res, next) => {
      if (!err.status) console.error(err);
      res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong.' });
    });
    return app;
  }
  async start() {
    await this.users.purgeExpired();
    return this.app.listen(this.cfg.port, () => console.log(`Gift Exchange running on http://localhost:${this.cfg.port}`));
  }
}
module.exports = Server;
if (require.main === module) Server.create().then(s => s.start()).catch(e => { console.error(e); process.exit(1); });
