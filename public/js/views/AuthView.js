import { el } from '../dom.js';

export class AuthView {
  constructor(app) { this.a = app; }
  build() {
    const a = this.a, reg = a.mode === 'register';
    const name = el('input', { autocomplete: 'name', maxlength: '60' });
    const email = el('input', { type: 'email', autocomplete: 'email' });
    const pass = el('input', { type: 'password', autocomplete: reg ? 'new-password' : 'current-password', minlength: '8' });
    const form = el('form', {},
      reg ? [el('label', {}, 'Your name'), name] : null,
      el('label', {}, 'Email'), email,
      el('label', {}, 'Password' + (reg ? ' (8+ characters)' : '')), pass,
      el('button', { class: 'p big', type: 'submit', disabled: a.busy ? '' : null }, reg ? 'Create account' : 'Sign in'));
    form.onsubmit = e => { e.preventDefault(); a.authenticate(name.value, email.value, pass.value); };
    const card = el('div', { class: 'card auth' }, el('h2', {}, reg ? 'Create your account' : 'Sign in'), form);
    if (a.msg) card.append(el('p', { class: 'msg err' }, a.msg));
    card.append(el('div', { class: 'center' }, reg ? 'Already have an account? ' : 'New here? ',
      el('button', { class: 'linkbtn', onclick: () => a.setMode(reg ? 'login' : 'register') }, reg ? 'Sign in' : 'Create an account')));
    return [card];
  }
}
