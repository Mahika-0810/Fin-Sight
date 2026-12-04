import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLogin, validateRegister } from './validators.js';

const good = { name: 'Asha Rao', email: 'asha@example.com', password: 'Passw0rd123', confirm: 'Passw0rd123' };

test('valid registration has no errors', () => assert.deepEqual(validateRegister(good), {}));

test('registration rejects weak or mismatched passwords', () => {
  assert.ok(validateRegister({ ...good, password: 'short1', confirm: 'short1' }).password);
  assert.match(validateRegister({ ...good, password: 'onlyletters', confirm: 'onlyletters' }).password, /letter and a number/);
  assert.match(validateRegister({ ...good, password: 'a1'.repeat(37), confirm: 'a1'.repeat(37) }).password, /at most 72/);
  assert.ok(validateRegister({ ...good, confirm: 'different1' }).confirm);
});

test('registration rejects bad name and email', () => {
  const e = validateRegister({ ...good, name: 'A', email: 'nope' });
  assert.ok(e.name && e.email);
});

test('login requires a valid email and a password', () => {
  assert.deepEqual(validateLogin({ email: 'a@b.co', password: 'x' }), {});
  const e = validateLogin({ email: 'bad', password: '' });
  assert.ok(e.email && e.password);
});
