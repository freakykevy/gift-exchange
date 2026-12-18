const express = require('express');
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

module.exports = function authRoutes(auth, limiter, cfg) {
  const r = express.Router();
  const cookie = (res, token, maxAge) => res.cookie('sid', token, { httpOnly: true, sameSite: 'lax', secure: cfg.production, maxAge, path: '/' });
  r.get('/me', (req, res) => res.json({ user: req.user }));
  r.post('/register', limiter.middleware(), wrap(async (req, res) => {
    const { token, user } = await auth.register(req.body); cookie(res, token, cfg.sessionDays * 864e5); res.json({ user });
  }));
  r.post('/login', limiter.middleware(), wrap(async (req, res) => {
    const { token, user } = await auth.login(req.body); cookie(res, token, cfg.sessionDays * 864e5); res.json({ user });
  }));
  r.post('/logout', wrap(async (req, res) => { await auth.logout(req.token); res.clearCookie('sid', { path: '/' }); res.json({ ok: true }); }));
  return r;
};
