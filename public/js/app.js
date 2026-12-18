import { Dom, el } from './dom.js';
import { ApiClient } from './api.js';
import { AuthView } from './views/AuthView.js';
import { HomeView } from './views/HomeView.js';
import { RoomView } from './views/RoomView.js';

const root = document.getElementById('app');
const POLL_MS = 5000;

// Controller: holds UI state, calls the API, and re-renders the current view.
class App {
  constructor() {
    this.api = new ApiClient();
    this.user = null; this.view = { t: 'auth' }; this.mode = 'login';
    this.rooms = { organized: [], joined: [] }; this.R = undefined;
    this.msg = ''; this.busy = false; this.confirmKey = null; this.editing = null; this.revealed = false;
    this.pending = false; this.timer = null;
    root.addEventListener('focusout', () => setTimeout(() => {
      const f = document.activeElement;
      if (this.pending && !(f && root.contains(f) && /INPUT|TEXTAREA/.test(f.tagName))) this.render(true);
    }, 0));
  }
  async start() {
    Dom.snow();
    try { this.user = (await this.api.me()).user; } catch (e) { /* signed out */ }
    this.user ? await this.goHome() : this.render(true);
  }
  render(force) {
    const f = document.activeElement;
    if (!force && f && root.contains(f) && /INPUT|TEXTAREA/.test(f.tagName)) { this.pending = true; return; }
    this.pending = false;
    document.getElementById('who').textContent = this.user ? 'Signed in as ' + this.user.name : 'Draw a name. Keep the secret.';
    const V = this.view.t === 'auth' ? AuthView : this.view.t === 'home' ? HomeView : RoomView;
    root.replaceChildren(...new V(this).build());
  }
  set(fn) { fn(); this.render(true); }
  flash(t) { this.set(() => this.msg = t); }
  confirm(key, fn) { if (this.confirmKey !== key) { this.set(() => this.confirmKey = key); return; } this.confirmKey = null; fn(); }
  setEditing(id) { this.set(() => this.editing = id); }
  setRevealed(v, burst) { this.set(() => this.revealed = v); if (burst) Dom.confetti(); }
  setMode(m) { this.set(() => { this.mode = m; this.msg = ''; }); }
  // runs an API call; shows the server's error message on failure
  async run(fn, after) {
    try { const r = await fn(); this.msg = ''; if (after) await after(r); return r; }
    catch (e) { if (e.status === 401) { this.user = null; this.view = { t: 'auth' }; this.stopPolling(); } this.flash(e.message); }
  }
  // navigation
  stopPolling() { clearInterval(this.timer); this.timer = null; }
  async goHome() {
    this.stopPolling();
    this.R = undefined; this.revealed = false; this.editing = null; this.confirmKey = null; this.msg = '';
    await this.run(() => this.api.rooms(), r => { this.rooms = r; });
    this.set(() => { if (this.user) this.view = { t: 'home' }; });
  }
  async openRoom(id) {
    this.stopPolling();
    this.view = { t: 'room', id }; this.R = undefined; this.revealed = false; this.editing = null; this.confirmKey = null; this.msg = '';
    this.render(true);
    await this.loadRoom();
    this.timer = setInterval(() => this.loadRoom(true), POLL_MS);
  }
  async loadRoom(quiet) {
    if (this.view.t !== 'room') return;
    try { this.R = await this.api.room(this.view.id); }
    catch (e) { if (e.status === 404) { this.R = null; this.stopPolling(); } else if (quiet) return; else this.msg = e.message; }
    this.render(quiet ? false : true);
  }
  // actions
  async authenticate(name, email, pass) {
    this.busy = true; this.render(true);
    await this.run(() => this.mode === 'register' ? this.api.register(name, email, pass) : this.api.login(email, pass),
      async r => { this.user = r.user; await this.goHome(); });
    this.set(() => this.busy = false);
  }
  async logout() { await this.run(() => this.api.logout()); this.stopPolling(); this.set(() => { this.user = null; this.view = { t: 'auth' }; this.mode = 'login'; }); }
  create(name) { if (name.trim()) return this.run(() => this.api.createRoom(name), r => this.openRoom(r.id)); }
  join(code) { if (code.trim()) return this.run(() => this.api.join(code), r => this.openRoom(r.id)); }
  async claim(pid) { this.set(() => this.busy = true); await this.run(() => this.api.claim(this.view.id, pid), () => this.loadRoom()); this.set(() => this.busy = false); }
  async draw() {
    this.set(() => { this.busy = true; this.msg = ''; });
    const ok = await this.run(() => this.api.draw(this.view.id), async () => { await this.loadRoom(); this.revealed = true; setTimeout(Dom.confetti, 60); });
    this.set(() => this.busy = false);
  }
  async addNames(text) { await this.run(() => this.api.addNames(this.view.id, text), async r => { Dom.toast(r.added ? `Added ${r.added} name${r.added > 1 ? 's' : ''}` : 'Nothing new to add'); await this.loadRoom(); }); }
  async rename(p, v) { v = v.trim(); this.editing = null; if (v && v !== p.name) await this.run(() => this.api.rename(this.view.id, p.id, v)); await this.loadRoom(); }
  removePerson(pid) { return this.run(() => this.api.removePerson(this.view.id, pid), () => this.loadRoom()); }
  unlink(pid) { return this.run(() => this.api.unlink(this.view.id, pid), () => this.loadRoom()); }
  reset() { return this.run(() => this.api.reset(this.view.id), async () => { this.revealed = false; Dom.toast('Draw reset'); await this.loadRoom(); }); }
  removeRoom() { return this.run(() => this.api.deleteRoom(this.view.id), () => this.goHome()); }
  async copyInvite() {
    const r = this.R.room, t = `🎁 Join our gift exchange “${r.name}”! Open ${location.origin} and enter code ${r.code}`;
    try { await navigator.clipboard.writeText(t); Dom.toast('Invite copied!'); } catch (e) { Dom.toast('Share this code: ' + r.code); }
  }
}
new App().start();
