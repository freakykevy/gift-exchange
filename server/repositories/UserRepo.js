class UserRepo {
  constructor(db) { this.db = db; }
  create(u) { return this.db.run('INSERT INTO users(id,email,name,pass_hash,created) VALUES(?,?,?,?,?)', [u.id, u.email, u.name, u.hash, Date.now()]); }
  byEmail(email) { return this.db.get('SELECT * FROM users WHERE email=?', [email]); }
  addSession(token, userId, expires) { return this.db.run('INSERT INTO sessions(token,user_id,expires) VALUES(?,?,?)', [token, userId, expires]); }
  sessionUser(token) {
    return this.db.get('SELECT u.id,u.name,u.email,s.expires FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?', [token]);
  }
  delSession(token) { return this.db.run('DELETE FROM sessions WHERE token=?', [token]); }
  purgeExpired() { return this.db.run('DELETE FROM sessions WHERE expires<?', [Date.now()]); }
}
module.exports = UserRepo;
