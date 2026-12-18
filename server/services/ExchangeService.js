const crypto = require('crypto');
const { HttpError } = require('../errors');
const RoomRepo = require('../repositories/RoomRepo');
const PickRepo = require('../repositories/PickRepo');
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// The gift exchange rules. Pairings are decided and kept on the server; a client only ever gets its own pick.
class ExchangeService {
  constructor(rooms, picks, database) { this.rooms = rooms; this.picks = picks; this.database = database; }

  static cleanName(s) {
    const n = String(s || '').trim().replace(/\s+/g, ' ');
    if (!n || n.length > 60) throw new HttpError(400, 'Names must be 1 to 60 characters.');
    return n;
  }
  async _access(uid, id, rooms = this.rooms) {
    const room = await rooms.byId(id);
    const member = room && await rooms.member(id, uid);
    if (!room || (room.owner_id !== uid && !member)) throw new HttpError(404, 'Room not found.');
    return { room, member };
  }
  async _owned(uid, id) {
    const { room } = await this._access(uid, id);
    if (room.owner_id !== uid) throw new HttpError(403, 'Only the organizer can do that.');
    return room;
  }
  static pub(r) { return { id: r.id, name: r.name, code: r.code }; }

  async list(uid) {
    const [org, joined] = await Promise.all([this.rooms.byOwner(uid), this.rooms.joinedBy(uid)]);
    return { organized: org.map(ExchangeService.pub), joined: joined.map(ExchangeService.pub) };
  }
  async create(uid, name) {
    name = ExchangeService.cleanName(name);
    let code;
    do { code = Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''); } while (await this.rooms.byCode(code));
    const id = crypto.randomUUID();
    await this.rooms.create({ id, ownerId: uid, name, code });
    return { id };
  }
  async join(uid, code) {
    const room = await this.rooms.byCode(String(code || '').trim().toUpperCase());
    if (!room) throw new HttpError(404, 'No room with that code.');
    await this.rooms.addMember(room.id, uid);
    return { id: room.id };
  }
  async view(uid, id) {
    const { room, member } = await this._access(uid, id);
    const [people, claimedList, rows] = await Promise.all([this.rooms.people(id), this.rooms.claimedPeople(id), this.picks.forRound(id, room.round)]);
    const claimed = new Set(claimedList), drawn = new Set(rows.map(p => p.giver_id));
    const me = member && member.person_id;
    let myPick = null;
    const pk = me && await this.picks.giverPick(id, room.round, me);
    if (pk) myPick = { receiver: (people.find(p => p.id === pk.receiver_id) || {}).name || '(removed)' };
    return {
      room: { ...ExchangeService.pub(room), round: Number(room.round) }, isOwner: room.owner_id === uid,
      people: people.map(p => ({ id: p.id, name: p.name, joined: claimed.has(p.id), drawn: drawn.has(p.id) })),
      myPersonId: me || null, myPick,
    };
  }
  async addNames(uid, id, text) {
    await this._owned(uid, id);
    const have = new Set((await this.rooms.people(id)).map(p => p.name.toLowerCase()));
    const names = String(text || '').split(/[\n,]+/).map(s => s.trim()).filter(Boolean).slice(0, 200);
    let added = 0;
    for (const raw of names) {
      const name = ExchangeService.cleanName(raw);
      if (have.has(name.toLowerCase())) continue;
      have.add(name.toLowerCase());
      await this.rooms.addPerson({ id: crypto.randomUUID(), roomId: id, name }); added++;
    }
    return { added };
  }
  async rename(uid, id, pid, name) {
    await this._owned(uid, id);
    if (!await this.rooms.person(id, pid)) throw new HttpError(404, 'Name not found.');
    await this.rooms.renamePerson(pid, ExchangeService.cleanName(name));
  }
  async removePerson(uid, id, pid) { await this._owned(uid, id); await this.rooms.deletePerson(pid); }
  async unclaim(uid, id, pid) { await this._owned(uid, id); await this.rooms.unclaim(id, pid); }
  async claim(uid, id, pid) {
    await this._access(uid, id);
    if (!await this.rooms.person(id, pid)) throw new HttpError(404, 'Name not found.');
    if ((await this.rooms.claimedPeople(id)).includes(pid)) throw new HttpError(409, 'Someone already claimed that name.');
    await this.rooms.addMember(id, uid);
    if ((await this.rooms.member(id, uid)).person_id) throw new HttpError(409, 'You already picked a name. Ask the organizer to unlink it.');
    try { await this.rooms.claim(id, uid, pid); }
    catch (e) { throw new HttpError(409, 'Someone already claimed that name.'); }
  }
  // Blind draw: one write transaction, never your own name, never leaves the last giver with only themselves.
  draw(uid, id) {
    return this.database.transaction(async tdb => {
      const rooms = new RoomRepo(tdb), picks = new PickRepo(tdb);
      const { room, member } = await this._access(uid, id, rooms);
      const me = member && member.person_id;
      if (!me) throw new HttpError(400, 'Pick your name first.');
      const people = await rooms.people(id);
      const nameOf = pid => people.find(p => p.id === pid).name;
      const done = await picks.giverPick(id, room.round, me);
      if (done) return { receiver: nameOf(done.receiver_id) };
      if (people.length < 2) throw new HttpError(400, 'At least 2 names are needed.');
      const rows = await picks.forRound(id, room.round);
      const drawn = new Set(rows.map(r => r.giver_id)), taken = new Set(rows.map(r => r.receiver_id));
      const givers = people.map(p => p.id).filter(x => !drawn.has(x));
      const avail = people.map(p => p.id).filter(x => !taken.has(x));
      const gAfter = givers.filter(g => g !== me);
      const opts = avail.filter(r => r !== me).filter(r => {
        const rA = avail.filter(x => x !== r);
        return !(gAfter.length === 1 && rA.length === 1 && gAfter[0] === rA[0]);
      });
      if (!opts.length) throw new HttpError(409, 'No valid name is left. Ask the organizer to reset the draw.');
      const pick = opts[crypto.randomInt(opts.length)];
      await picks.add(id, room.round, me, pick);
      return { receiver: nameOf(pick) };
    });
  }
  async reset(uid, id) { const r = await this._owned(uid, id); await this.rooms.setRound(id, Number(r.round) + 1); }
  async remove(uid, id) { await this._owned(uid, id); await this.rooms.delete(id); }
}
module.exports = ExchangeService;
