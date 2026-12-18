const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { HttpError } = require('../errors');

class AuthService {
  constructor(users, cfg) { this.users = users; this.cfg = cfg; }
  async register({ name, email, password }) {
    name = String(name || '').trim(); email = String(email || '').trim().toLowerCase(); password = String(password || '');
    if (!name || name.length > 60) throw new HttpError(400, 'Enter your name (max 60 characters).');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter a valid email.');
    if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
    if (await this.users.byEmail(email)) throw new HttpError(409, 'That email is already registered.');
    const id = crypto.randomUUID();
    await this.users.create({ id, email, name, hash: await bcrypt.hash(password, 10) });
    return this.startSession({ id, name, email });
  }
  async login({ email, password }) {
    const u = await this.users.byEmail(String(email || '').trim().toLowerCase());
    const ok = u && await bcrypt.compare(String(password || ''), u.pass_hash);
    if (!ok) throw new HttpError(401, 'Wrong email or password.');
    return this.startSession(u);
  }
  async startSession(u) {
    const token = crypto.randomBytes(32).toString('hex');
    await this.users.addSession(token, u.id, Date.now() + this.cfg.sessionDays * 864e5);
    return { token, user: { id: u.id, name: u.name, email: u.email } };
  }
  async userFor(token) {
    const row = token && await this.users.sessionUser(token);
    if (!row || row.expires < Date.now()) return null;
    return { id: row.id, name: row.name, email: row.email };
  }
  async logout(token) { if (token) await this.users.delSession(token); }
}
module.exports = AuthService;
