-- Additive only: safe to run again, never drops data.
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','admin')),
  reg_no TEXT UNIQUE,
  course TEXT,
  deleted_at TIMESTAMPTZ
);
