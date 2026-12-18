class RoomRepo {
  constructor(db) { this.db = db; }
  create(r) { return this.db.run('INSERT INTO rooms(id,owner_id,name,code,created) VALUES(?,?,?,?,?)', [r.id, r.ownerId, r.name, r.code, Date.now()]); }
  byId(id) { return this.db.get('SELECT * FROM rooms WHERE id=?', [id]); }
  byCode(code) { return this.db.get('SELECT * FROM rooms WHERE code=?', [code]); }
  byOwner(uid) { return this.db.all('SELECT * FROM rooms WHERE owner_id=? ORDER BY created DESC', [uid]); }
  joinedBy(uid) {
    return this.db.all('SELECT r.* FROM rooms r JOIN members m ON m.room_id=r.id WHERE m.user_id=? AND r.owner_id<>? ORDER BY r.created DESC', [uid, uid]);
  }
  setRound(id, n) { return this.db.run('UPDATE rooms SET round=? WHERE id=?', [n, id]); }
  async delete(id) {
    for (const t of ['picks', 'members', 'people']) await this.db.run(`DELETE FROM ${t} WHERE room_id=?`, [id]);
    await this.db.run('DELETE FROM rooms WHERE id=?', [id]);
  }
  // people
  people(roomId) { return this.db.all('SELECT * FROM people WHERE room_id=? ORDER BY name COLLATE NOCASE', [roomId]); }
  person(roomId, id) { return this.db.get('SELECT * FROM people WHERE id=? AND room_id=?', [id, roomId]); }
  addPerson(p) { return this.db.run('INSERT INTO people(id,room_id,name,created) VALUES(?,?,?,?)', [p.id, p.roomId, p.name, Date.now()]); }
  renamePerson(id, name) { return this.db.run('UPDATE people SET name=? WHERE id=?', [name, id]); }
  async deletePerson(id) {
    await this.db.run('DELETE FROM picks WHERE giver_id=? OR receiver_id=?', [id, id]);
    await this.db.run('UPDATE members SET person_id=NULL WHERE person_id=?', [id]);
    await this.db.run('DELETE FROM people WHERE id=?', [id]);
  }
  // members (a user who joined a room; person_id is the name they claimed)
  member(roomId, userId) { return this.db.get('SELECT * FROM members WHERE room_id=? AND user_id=?', [roomId, userId]); }
  addMember(roomId, userId) { return this.db.run('INSERT OR IGNORE INTO members(room_id,user_id) VALUES(?,?)', [roomId, userId]); }
  claim(roomId, userId, personId) { return this.db.run('UPDATE members SET person_id=? WHERE room_id=? AND user_id=?', [personId, roomId, userId]); }
  unclaim(roomId, personId) { return this.db.run('UPDATE members SET person_id=NULL WHERE room_id=? AND person_id=?', [roomId, personId]); }
  async claimedPeople(roomId) { return (await this.db.all('SELECT person_id FROM members WHERE room_id=? AND person_id IS NOT NULL', [roomId])).map(r => r.person_id); }
}
module.exports = RoomRepo;
