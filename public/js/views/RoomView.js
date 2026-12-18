import { Dom, el } from '../dom.js';

export class RoomView {
  constructor(app) { this.a = app; this.R = app.R; }
  build() {
    const a = this.a, R = this.R;
    const top = el('div', { class: 'top' }, el('button', { onclick: () => a.goHome() }, '← Back'));
    if (R === undefined) return [top, el('div', { class: 'card' }, 'Loading room…')];
    if (R === null) return [top, el('div', { class: 'card err' }, 'This room no longer exists.')];
    top.append(el('span', { class: 'code' }, R.room.code), el('button', { class: 'p', onclick: () => a.copyInvite() }, 'Copy invite'));
    const k = [top, el('div', { class: 'rname' }, R.room.name), this.playerCard()];
    if (R.isOwner) k.push(this.organizerCard());
    return k;
  }
  playerCard() {
    const a = this.a, R = this.R, c = el('div', { class: 'card' }, el('h2', {}, 'Your draw'));
    const total = R.people.length, done = R.people.filter(p => p.drawn).length;
    if (!total) { c.append(el('p', { class: 'msg' }, 'No names yet. The organizer needs to add them first.')); return c; }
    if (!R.myPersonId) {
      c.append(el('div', {}, 'Who are you?'));
      const free = R.people.filter(p => !p.joined), box = el('div', { class: 'pick-list' });
      free.forEach(p => box.append(el('button', { onclick: () => a.claim(p.id), disabled: a.busy ? '' : null }, Dom.avatar(p.name), p.name)));
      if (!free.length) box.append(el('p', { class: 'msg' }, 'All names are already claimed.'));
      c.append(box); if (a.msg) c.append(el('p', { class: 'msg err' }, a.msg)); return c;
    }
    c.append(el('div', {}, 'Hi, ', el('b', {}, R.people.find(p => p.id === R.myPersonId)?.name || ''), '!'));
    if (R.myPick) {
      const r = el('div', { class: 'reveal' });
      if (a.revealed) {
        r.append(el('div', { class: 'msg' }, 'You are giving a gift to'), el('div', { class: 'big-name' }, R.myPick.receiver));
        c.append(r, el('button', { onclick: () => a.setRevealed(false) }, 'Hide'));
      } else {
        r.append(el('div', { class: 'giftbox' }, '🎁'), el('div', { class: 'msg' }, 'Your secret name is ready. Make sure no one is looking.'));
        c.append(r, el('button', { class: 'p big', onclick: () => a.setRevealed(true, true) }, '🎁 Tap to reveal my name'));
      }
    } else {
      const need = total < 2;
      c.append(el('button', { class: 'p big', style: 'margin-top:12px', onclick: () => a.draw(), disabled: (a.busy || need) ? '' : null }, a.busy ? 'Drawing…' : 'Draw my name'));
      if (need) c.append(el('p', { class: 'msg' }, 'At least 2 names are needed.'));
    }
    c.append(el('div', { class: 'bar' }, el('div', { style: `width:${done / total * 100}%` })), el('div', { class: 'msg' }, `${done} of ${total} have drawn`));
    if (a.msg) c.append(el('p', { class: 'msg err' }, a.msg));
    return c;
  }
  organizerCard() {
    const a = this.a, R = this.R, c = el('div', { class: 'card' }, el('h2', {}, 'Organizer · manage names'));
    const ta = el('textarea', { rows: '2', placeholder: 'Add names (one per line or comma-separated)' });
    c.append(ta, el('div', { class: 'row', style: 'margin-top:8px' }, el('button', { class: 'p', onclick: () => { const v = ta.value; ta.value = ''; a.addNames(v); } }, 'Add')));
    const ul = el('ul');
    R.people.forEach(p => ul.append(this.personRow(p)));
    if (!R.people.length) ul.append(el('p', { class: 'msg' }, 'Add the first names above.'));
    c.append(ul, el('div', { style: 'margin-top:16px;display:flex;gap:8px;flex-wrap:wrap' },
      el('button', { class: 'd', onclick: () => a.confirm('reset', () => a.reset()) }, a.confirmKey === 'reset' ? 'Really reset all draws?' : 'Reset draw'),
      el('button', { class: 'd', onclick: () => a.confirm('room', () => a.removeRoom()) }, a.confirmKey === 'room' ? 'Really delete this room?' : 'Delete room')),
      el('p', { class: 'msg' }, 'Add all names before anyone draws. Resetting keeps the names but clears everyone’s result. Pairings are stored on the server and never shown to you.'));
    return c;
  }
  personRow(p) {
    const a = this.a, li = el('li');
    if (a.editing === p.id) {
      const inp = el('input', { value: p.name, maxlength: '60' });
      const save = () => a.rename(p, inp.value);
      inp.onkeydown = e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') a.setEditing(null); };
      li.append(inp, el('button', { class: 'p', onclick: save }, 'Save'), el('button', { onclick: () => a.setEditing(null) }, 'Cancel'));
      setTimeout(() => inp.focus(), 0); return li;
    }
    li.append(Dom.avatar(p.name), el('span', { class: 'n' }, p.name),
      p.joined ? el('span', { class: 'pill ok' }, p.drawn ? 'drawn' : 'joined') : el('span', { class: 'pill' }, 'not joined'),
      el('button', { onclick: () => a.setEditing(p.id) }, 'Edit'));
    if (p.joined) li.append(el('button', { onclick: () => a.unlink(p.id) }, 'Unlink'));
    const k = 'del-' + p.id;
    li.append(el('button', { class: 'd', onclick: () => a.confirm(k, () => a.removePerson(p.id)) }, a.confirmKey === k ? 'Sure?' : 'Delete'));
    return li;
  }
}
