const { HttpError } = require('../errors');
class AuthMiddleware {
  constructor(auth) { this.auth = auth; }
  static token(req) { const m = /(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie || ''); return m && m[1]; }
  // Attaches req.user (or null) on every request.
  attach() {
    return async (req, res, next) => {
      try { req.token = AuthMiddleware.token(req); req.user = await this.auth.userFor(req.token); next(); } catch (e) { next(e); }
    };
  }
  require() { return (req, res, next) => (req.user ? next() : next(new HttpError(401, 'Please sign in.'))); }
}
module.exports = AuthMiddleware;
