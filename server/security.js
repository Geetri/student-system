import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);

export async function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(pw, salt, 64)).toString('hex')}`;
}
export async function verifyPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(await derive(pw, salt, 64), Buffer.from(hash, 'hex'));
}
// Returns { data } with only allowed fields, or { error }.
export function validate(body, fields) {
  const data = {};
  for (const f of fields) {
    let v = body?.[f];
    if (typeof v !== 'string' || !v.trim()) return { error: `${f} is required` };
    if (f !== 'password') v = v.trim();
    if (v.length > 128) return { error: `${f} is too long` };
    if (f === 'email') {
      v = v.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { error: 'email is invalid' };
    }
    if (f === 'password' && v.length < 8) return { error: 'password needs at least 8 characters' };
    data[f] = v;
  }
  return { data };
}
