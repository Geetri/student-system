# Student management system (PERN)

Needs Node 20.11+ and PostgreSQL.

    createdb sms
    cd server && npm install && cp .env.example .env   # fill in both values
    npm run db:init && npm test && npm run dev
    cd ../client && npm install && npm run dev          # second terminal

Register in the browser, then make that account the admin:
`cd server && npm run make-admin -- you@example.com`, and reload.

## Design decisions
- JWT in an httpOnly, SameSite=Strict cookie: page scripts cannot read it.
- Role is read from the database on every request.
- Passwords use Node's built-in scrypt with a random salt.
- "Remove" is a soft delete, so records can be recovered.
- One `users` table with a role keeps auth and student data simple.
- Parameterised SQL, field allow-listing and rate-limited auth.

## Limits
No password reset, pagination or restore screen. Logout clears the cookie but does not revoke a copied token (2h expiry).
