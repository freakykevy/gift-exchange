// Tiny in-memory limiter for login/register (per IP). Use Redis or a reverse proxy for multi-server setups.
class RateLimiter {
  constructor(max = 10, windowMs = 15 * 60 * 1000) { this.max = max; this.windowMs = windowMs; this.hits = new Map(); }
  middleware() {
    return (req, res, next) => {
      const now = Date.now(), key = req.ip;
      const list = (this.hits.get(key) || []).filter(t => now - t < this.windowMs);
      if (list.length >= this.max) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
      list.push(now); this.hits.set(key, list); next();
    };
  }
}
module.exports = RateLimiter;
