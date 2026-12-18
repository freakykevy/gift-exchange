const path = require('path');
// All settings come from environment variables (see .env.example).
// DATABASE_URL: a Turso URL (libsql://...) for hosting, or nothing to use a local file.
module.exports = {
  port: Number(process.env.PORT) || 3000,
  dbUrl: process.env.DATABASE_URL || 'file:' + (process.env.DB_FILE || path.join(__dirname, '..', 'data', 'gift.db')),
  dbToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  sessionDays: Number(process.env.SESSION_DAYS) || 30,
  production: process.env.NODE_ENV === 'production',
};
