class PickRepo {
  constructor(db) { this.db = db; }
  forRound(roomId, round) { return this.db.all('SELECT giver_id,receiver_id FROM picks WHERE room_id=? AND round=?', [roomId, round]); }
  giverPick(roomId, round, giverId) { return this.db.get('SELECT receiver_id FROM picks WHERE room_id=? AND round=? AND giver_id=?', [roomId, round, giverId]); }
  add(roomId, round, giverId, receiverId) { return this.db.run('INSERT INTO picks(room_id,round,giver_id,receiver_id) VALUES(?,?,?,?)', [roomId, round, giverId, receiverId]); }
}
module.exports = PickRepo;
