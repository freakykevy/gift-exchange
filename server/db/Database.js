const fs = require('fs');
const path = require('path');

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users(
    id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    pass_hash TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS rooms(
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL, round INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS people(
    id TEXT PRIMARY KEY, room_id TEXT NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS members(
    room_id TEXT NOT NULL, user_id TEXT NOT NULL, person_id TEXT,
    PRIMARY KEY(room_id, user_id), UNIQUE(room_id, person_id));
  CREATE TABLE IF NOT EXISTS picks(
    room_id TEXT NOT NULL, round INTEGER NOT NULL, giver_id TEXT NOT NULL, receiver_id TEXT NOT NULL,
    PRIMARY KEY(room_id, round, giver_id), UNIQUE(room_id, round, receiver_id));
`;

// Thin async wrapper: repositories only use run / get / all.
class Executor {
  constructor(client) { this.client = client; }
  async run(sql, args = []) { await this.client.execute({ sql, args }); }
  async get(sql, args = []) { return (await this.client.execute({ sql, args })).rows[0]; }
  async all(sql, args = []) { return (await this.client.execute({ sql, args })).rows; }
}

// Works with a local file (file:...) or a hosted Turso database (libsql://...).
class Database extends Executor {
  constructor(url, authToken) {
    if (url.startsWith('file:')) {
      fs.mkdirSync(path.dirname(url.slice(5)), { recursive: true });
      super(require('@libsql/client').createClient({ url }));            // local file (your computer)
    } else {
      // Hosted Turso over HTTPS: pure JavaScript, nothing native to build, works on Vercel.
      super(require('@libsql/client/web').createClient({ url: url.replace(/^libsql:/, 'https:'), authToken }));
    }
  }
  async init() { await this.client.executeMultiple(SCHEMA); }
  async transaction(fn) {
    const tx = await this.client.transaction('write');
    try { const r = await fn(new Executor(tx)); await tx.commit(); return r; }
    catch (e) { await tx.rollback(); throw e; }
    finally { tx.close(); }
  }
}
module.exports = Database;
