import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, validate } from '../security.js';

test('password hashing', async () => {
  const h = await hashPassword('correct horse');
  assert.ok(!h.includes('correct'));
  assert.equal(await verifyPassword('correct horse', h), true);
  assert.equal(await verifyPassword('wrong horse', h), false);
});
test('validation normalises and drops extra fields', () => {
  assert.deepEqual(validate({ email: ' A@B.co ', role: 'admin' }, ['email']), { data: { email: 'a@b.co' } });
});
test('validation rejects bad input', () => {
  assert.ok(validate({ email: 'nope' }, ['email']).error);
  assert.ok(validate({ password: 'short' }, ['password']).error);
  assert.ok(validate({ name: 5 }, ['name']).error);
});
