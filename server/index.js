import express from 'express';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';
import { hashPassword, verifyPassword, validate } from './security.js';

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) throw new Error('Set JWT_SECRET (32+ characters)');
const COLS = 'id, name, email, role, reg_no, course';
const FIELDS = ['name', 'email', 'reg_no', 'course'];
const cookie = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' };

const app = express();
app.use(express.json({ limit: '10kb' }), cookieParser());
app.set('trust proxy', 1);
app.use(express.static(new URL('../client/dist', import.meta.url).pathname));
const limit = rateLimit({ windowMs: 15 * 60_000, limit: 20, message: { error: 'Too many attempts. Try again later.' } });

function signIn(res, user) {
  res.cookie('token', jwt.sign({ id: user.id }, SECRET, { expiresIn: '2h' }), { ...cookie, maxAge: 7_200_000 });
  res.json(user);
}
async function auth(req, res, next) {
  let id;
  try { ({ id } = jwt.verify(req.cookies.token, SECRET, { algorithms: ['HS256'] })); }
  catch { return res.status(401).json({ error: 'Please log in' }); }
  // Read the role from the database so removals and demotions apply at once.
  const { rows } = await pool.query(`SELECT ${COLS} FROM users WHERE id=$1 AND deleted_at IS NULL`, [id]);
  if (!rows[0]) return res.status(401).json({ error: 'Please log in' });
  req.user = rows[0];
  next();
}
const admin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only' });

async function createStudent(body) {
  const { data, error } = validate(body, [...FIELDS, 'password']);
  if (error) throw Object.assign(new Error(error), { status: 400 });
  const { rows } = await pool.query(
    `INSERT INTO users (name,email,reg_no,course,password_hash) VALUES ($1,$2,$3,$4,$5) RETURNING ${COLS}`,
    [data.name, data.email, data.reg_no, data.course, await hashPassword(data.password)]);
  return rows[0];
}

app.post('/api/register', limit, async (req, res) => signIn(res, await createStudent(req.body)));
app.post('/api/login', limit, async (req, res) => {
  const { data, error } = validate(req.body, ['email', 'password']);
  if (error) return res.status(400).json({ error });
  const { rows } = await pool.query(`SELECT ${COLS}, password_hash FROM users WHERE email=$1 AND deleted_at IS NULL`, [data.email]);
  if (!rows[0] || !(await verifyPassword(data.password, rows[0].password_hash)))
    return res.status(401).json({ error: 'Wrong email or password' });
  const { password_hash, ...user } = rows[0];
  signIn(res, user);
});
app.post('/api/logout', (req, res) => res.clearCookie('token', cookie).json({}));
app.get('/api/me', auth, (req, res) => res.json(req.user));

app.get('/api/students', auth, admin, async (req, res) => {
  const { rows } = await pool.query(`SELECT ${COLS} FROM users WHERE role='student' AND deleted_at IS NULL ORDER BY name`);
  res.json(rows);
});
app.post('/api/students', auth, admin, async (req, res) => res.status(201).json(await createStudent(req.body)));
app.put('/api/students/:id', auth, admin, async (req, res) => {
  const { data, error } = validate(req.body, FIELDS);
  if (error) return res.status(400).json({ error });
  const { rows } = await pool.query(
    `UPDATE users SET name=$1,email=$2,reg_no=$3,course=$4 WHERE id=$5 AND role='student' AND deleted_at IS NULL RETURNING ${COLS}`,
    [...FIELDS.map(f => data[f]), Number(req.params.id) || 0]);
  rows[0] ? res.json(rows[0]) : res.status(404).json({ error: 'Student not found' });
});
app.delete('/api/students/:id', auth, admin, async (req, res) => {
  const r = await pool.query("UPDATE users SET deleted_at=now() WHERE id=$1 AND role='student' AND deleted_at IS NULL", [Number(req.params.id) || 0]);
  r.rowCount ? res.json({}) : res.status(404).json({ error: 'Student not found' });
});

app.use((err, req, res, next) => {
  if (err.code === '23505') return res.status(409).json({ error: 'That email or registration number is already in use' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});
const port = process.env.PORT || 4000;
app.listen(port, () => console.log('Listening on ' + port));
