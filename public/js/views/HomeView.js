import { el } from '../dom.js';

export class HomeView {
  constructor(app) { this.a = app; }
  roomList(rooms, handler) {
    const l = el('div', { class: 'room-list' });
    rooms.forEach(r => l.append(el('button', { onclick: () => handler(r) }, el('span', {}, r.name), el('span', { class: 'pill' }, r.code))));
    return l;
  }
  build() {
    const a = this.a, { organized, joined } = a.rooms, k = [];
    if (!organized.length && !joined.length) k.push(el('div', { class: 'card steps' }, el('h2', {}, 'How it works'), el('ol', {},
      ...[['Organizer creates a room', 'and adds everyone’s names.'], ['Friends join with the code', 'and pick their own name.'], ['Everyone draws blindly', 'and taps to reveal who they’re gifting.']]
        .map((t, i) => el('li', {}, el('b', { class: 'num' }, String(i + 1)), el('span', {}, el('b', {}, t[0]), ' ', t[1]))))));
    const code = el('input', { placeholder: 'Room code, e.g. K7MQ2X', maxlength: '12', style: 'text-transform:uppercase' });
    code.onkeydown = e => { if (e.key === 'Enter') a.join(code.value); };
    const j = el('div', { class: 'card' }, el('h2', {}, 'Join a room'),
      el('div', { class: 'row' }, code, el('button', { class: 'p', onclick: () => a.join(code.value) }, 'Join')));
    if (a.msg) j.append(el('p', { class: 'msg err' }, a.msg));
    k.push(j);
    if (joined.length) k.push(el('div', { class: 'card' }, el('h2', {}, 'Rooms I joined'), this.roomList(joined, r => a.openRoom(r.id))));
    const name = el('input', { placeholder: 'Room name, e.g. Office Christmas 2026', maxlength: '60' });
    name.onkeydown = e => { if (e.key === 'Enter') a.create(name.value); };
    const o = el('div', { class: 'card' }, el('h2', {}, 'Organize a gift exchange'),
      el('div', { class: 'row' }, name, el('button', { class: 'p', onclick: () => a.create(name.value) }, 'Create room')));
    if (organized.length) o.append(this.roomList(organized, r => a.openRoom(r.id)));
    k.push(o, el('div', { class: 'center' }, el('button', { class: 'linkbtn', onclick: () => a.logout() }, 'Sign out')));
    return k;
  }
}
