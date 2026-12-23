import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const LABELS = { name: 'Full name', email: 'Email', reg_no: 'Registration number', course: 'Course', password: 'Password' };
const FIELDS = ['name', 'email', 'reg_no', 'course'];

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Cannot reach the server');
  return data;
}

function Form({ fields, initial = {}, action, onSubmit, onCancel }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await onSubmit(values); setValues(initial); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  return (
    <form onSubmit={submit}>
      {fields.map(f => (
        <label key={f}>{LABELS[f]}
          <input required type={f === 'password' || f === 'email' ? f : 'text'} minLength={f === 'password' ? 8 : undefined}
            value={values[f] || ''} onChange={e => setValues({ ...values, [f]: e.target.value })} />
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{action}</button>
      {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
    </form>
  );
}

function Dashboard() {
  const [students, setStudents] = useState([]);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const load = () => api('/students').then(setStudents).catch(e => setError(e.message));
  useEffect(() => { load(); }, []);

  async function save(v) {
    await api(editing ? `/students/${editing.id}` : '/students', editing ? 'PUT' : 'POST', v);
    setEditing(null); await load();
  }
  async function remove(s) {
    if (!confirm(`Remove ${s.name}? Their record is kept in the database.`)) return;
    try { await api(`/students/${s.id}`, 'DELETE'); await load(); }
    catch (e) { setError(e.message); }
  }
  const shown = students.filter(s => `${s.name} ${s.reg_no} ${s.course}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <h2>{editing ? `Edit ${editing.name}` : 'Add a student'}</h2>
      <Form key={editing?.id ?? 'new'} initial={editing ?? {}} fields={editing ? FIELDS : [...FIELDS, 'password']}
        action={editing ? 'Save changes' : 'Add student'} onSubmit={save} onCancel={editing && (() => setEditing(null))} />
      <h2>Students ({students.length})</h2>
      {error && <p role="alert">{error}</p>}
      <input aria-label="Search students" placeholder="Search name, number or course" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="scroll"><table>
        <thead><tr>{FIELDS.map(f => <th key={f}>{LABELS[f]}</th>)}<th>Actions</th></tr></thead>
        <tbody>{shown.map(s => (
          <tr key={s.id}>{FIELDS.map(f => <td key={f}>{s[f]}</td>)}
            <td><button onClick={() => setEditing(s)}>Edit</button><button onClick={() => remove(s)}>Remove</button></td></tr>
        ))}</tbody>
      </table></div>
      {!shown.length && <p>No students to show.</p>}
    </>
  );
}

function App() {
  const [user, setUser] = useState(undefined);
  const [registering, setRegistering] = useState(false);
  useEffect(() => { api('/me').then(setUser).catch(() => setUser(null)); }, []);
  if (user === undefined) return <main>Loading…</main>;
  return (
    <main>
      <h1>Student register</h1>
      {!user ? (
        <>
          <Form key={String(registering)} fields={registering ? [...FIELDS, 'password'] : ['email', 'password']}
            action={registering ? 'Create account' : 'Log in'}
            onSubmit={async v => setUser(await api(registering ? '/register' : '/login', 'POST', v))} />
          <button onClick={() => setRegistering(!registering)}>{registering ? 'I already have an account' : 'Register as a student'}</button>
        </>
      ) : (
        <>
          <p>Signed in as {user.name} <button onClick={() => api('/logout', 'POST').then(() => setUser(null))}>Log out</button></p>
          {user.role === 'admin' ? <Dashboard /> : <dl>{FIELDS.map(f => <div key={f}><dt>{LABELS[f]}</dt><dd>{user[f]}</dd></div>)}</dl>}
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById('root')).render(<App />);
