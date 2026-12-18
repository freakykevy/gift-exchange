// End-to-end check: runs the real server on a throwaway in-memory database.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const Server = require('../server');

(async () => {
  const file = path.join(os.tmpdir(), 'gift-test-' + Date.now() + '.db');
  const srv = (await Server.create({ dbUrl: 'file:' + file })).app.listen(0);
  const base = `http://localhost:${srv.address().port}/api`;
  class Client {
    constructor() { this.cookie = ''; }
    async call(method, url, body) {
      const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', cookie: this.cookie }, body: body && JSON.stringify(body) });
      const sc = r.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
      return { status: r.status, data: await r.json() };
    }
  }
  const mk = async (n) => { const c = new Client(); const r = await c.call('POST', '/auth/register', { name: n, email: `${n}@x.com`, password: 'password1' }); assert.equal(r.status, 200); return c; };

  const org = await mk('Org'), users = await Promise.all(['Ana', 'Ben', 'Cy', 'Dee'].map(mk));
  assert.equal((await new Client().call('GET', '/rooms')).status, 401);
  assert.equal((await users[0].call('POST', '/auth/login', { email: 'Ana@x.com', password: 'bad' })).status, 401);

  const room = (await org.call('POST', '/rooms', { name: 'Test' })).data;
  const code = (await org.call('GET', '/rooms')).data.organized[0].code;
  assert.equal((await org.call('POST', `/rooms/${room.id}/people`, { names: 'Ana, Ben\nCy,Dee,ana' })).data.added, 4);
  assert.equal((await users[0].call('POST', `/rooms/${room.id}/people`, { names: 'Hack' })).status, 404);

  for (const u of users) assert.equal((await u.call('POST', '/rooms/join', { code })).status, 200);
  assert.equal((await users[0].call('POST', `/rooms/${room.id}/people`, { names: 'Hack' })).status, 403);
  const ppl = (await org.call('GET', `/rooms/${room.id}`)).data.people;
  for (let i = 0; i < 4; i++) assert.equal((await users[i].call('POST', `/rooms/${room.id}/claim`, { personId: ppl.find(p => p.name === ['Ana', 'Ben', 'Cy', 'Dee'][i]).id })).status, 200);
  assert.equal((await org.call('POST', `/rooms/${room.id}/claim`, { personId: ppl[0].id })).status, 409);

  const names = ['Ana', 'Ben', 'Cy', 'Dee'], got = [];
  for (let i = 0; i < 4; i++) { const r = await users[i].call('POST', `/rooms/${room.id}/draw`); assert.equal(r.status, 200); got.push(r.data.receiver); assert.notEqual(r.data.receiver, names[i]); }
  assert.deepEqual([...got].sort(), [...names].sort());
  assert.equal((await users[0].call('POST', `/rooms/${room.id}/draw`)).data.receiver, got[0]);
  const ov = (await org.call('GET', `/rooms/${room.id}`)).data;
  assert.equal(ov.myPick, null); assert.ok(!JSON.stringify(ov).includes('receiver'));
  assert.equal((await users[1].call('POST', `/rooms/${room.id}/reset`)).status, 403);
  await org.call('POST', `/rooms/${room.id}/reset`);
  assert.equal((await users[0].call('GET', `/rooms/${room.id}`)).data.myPick, null);
  assert.equal((await org.call('DELETE', `/rooms/${room.id}`)).status, 200);
  assert.equal((await users[0].call('GET', `/rooms/${room.id}`)).status, 404);
  // many rounds: every full draw is a valid derangement
  for (let n = 0; n < 40; n++) {
    const rm = (await org.call('POST', '/rooms', { name: 'R' + n })).data;
    const cd = (await org.call('GET', '/rooms')).data.organized[0].code;
    await org.call('POST', `/rooms/${rm.id}/people`, { names: 'Ana,Ben,Cy' });
    const pp = (await org.call('GET', `/rooms/${rm.id}`)).data.people, cs = users.slice(0, 3);
    for (let i = 0; i < 3; i++) { await cs[i].call('POST', '/rooms/join', { code: cd }); await cs[i].call('POST', `/rooms/${rm.id}/claim`, { personId: pp.find(p => p.name === names[i]).id }); }
    const seen = []; for (let i = 0; i < 3; i++) { const r = await cs[i].call('POST', `/rooms/${rm.id}/draw`); assert.equal(r.status, 200); assert.notEqual(r.data.receiver, names[i]); seen.push(r.data.receiver); }
    assert.equal(new Set(seen).size, 3);
  }
  console.log('All smoke tests passed');
  srv.close(); fs.rmSync(file, { force: true });
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
