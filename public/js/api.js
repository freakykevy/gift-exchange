// The only place that talks to the server.
export class ApiClient {
  async req(method, url, body) {
    const r = await fetch('/api' + url, {
      method, credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(data.error || 'Request failed.'); e.status = r.status; throw e; }
    return data;
  }
  me() { return this.req('GET', '/auth/me'); }
  login(email, password) { return this.req('POST', '/auth/login', { email, password }); }
  register(name, email, password) { return this.req('POST', '/auth/register', { name, email, password }); }
  logout() { return this.req('POST', '/auth/logout'); }
  rooms() { return this.req('GET', '/rooms'); }
  createRoom(name) { return this.req('POST', '/rooms', { name }); }
  join(code) { return this.req('POST', '/rooms/join', { code }); }
  room(id) { return this.req('GET', `/rooms/${id}`); }
  deleteRoom(id) { return this.req('DELETE', `/rooms/${id}`); }
  addNames(id, names) { return this.req('POST', `/rooms/${id}/people`, { names }); }
  rename(id, pid, name) { return this.req('PATCH', `/rooms/${id}/people/${pid}`, { name }); }
  removePerson(id, pid) { return this.req('DELETE', `/rooms/${id}/people/${pid}`); }
  unlink(id, pid) { return this.req('DELETE', `/rooms/${id}/people/${pid}/claim`); }
  claim(id, personId) { return this.req('POST', `/rooms/${id}/claim`, { personId }); }
  draw(id) { return this.req('POST', `/rooms/${id}/draw`); }
  reset(id) { return this.req('POST', `/rooms/${id}/reset`); }
}
