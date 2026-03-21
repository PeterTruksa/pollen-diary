import { Hono } from 'hono';
import type { Env, User } from '../types';

const auth = new Hono<{ Bindings: Env }>();

// --- Helpers ---

function generateToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPinPbkdf2(pin: string, salt: string): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100_000 },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Legacy hash used before PBKDF2 migration
async function hashPinLegacy(pin: string): Promise<string> {
  const data = new TextEncoder().encode(pin + 'pollen-diary-salt');
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyPin(db: D1Database, user: User, pin: string): Promise<boolean> {
  if (!user.salt) {
    // Legacy SHA-256 — verify then transparently upgrade to PBKDF2
    const legacyHash = await hashPinLegacy(pin);
    if (legacyHash !== user.pin_hash) return false;

    const salt = generateSalt();
    const newHash = await hashPinPbkdf2(pin, salt);
    await db
      .prepare('UPDATE users SET pin_hash = ?, salt = ? WHERE id = ?')
      .bind(newHash, salt, user.id)
      .run();
    return true;
  }
  const hash = await hashPinPbkdf2(pin, user.salt);
  return hash === user.pin_hash;
}

async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  await db
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(token, userId, expiresAt)
    .run();
  return token;
}

// --- Routes ---

// Registrácia - vytvorenie nového používateľa
auth.post('/register', async (c) => {
  const { pin, location_name, latitude, longitude } = await c.req.json();

  if (!pin || pin.length < 4 || pin.length > 6) {
    return c.json({ error: 'PIN musí mať 4-6 číslic' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT id FROM users LIMIT 1').first();
  if (existing) {
    return c.json({ error: 'Používateľ už existuje. Použi /api/auth/login.' }, 409);
  }

  const id = crypto.randomUUID().replace(/-/g, '');
  const salt = generateSalt();
  const pin_hash = await hashPinPbkdf2(pin, salt);

  await c.env.DB.prepare(
    `INSERT INTO users (id, pin_hash, salt, location_name, latitude, longitude) VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(id, pin_hash, salt, location_name || 'Bratislava', latitude || 48.1486, longitude || 17.1077)
    .run();

  const token = await createSession(c.env.DB, id);
  return c.json({ id, token });
});

// Prihlásenie
auth.post('/login', async (c) => {
  const { pin } = await c.req.json();

  const user = await c.env.DB.prepare('SELECT * FROM users LIMIT 1').first<User>();
  if (!user) {
    return c.json({ error: 'Nesprávny PIN' }, 401);
  }

  const valid = await verifyPin(c.env.DB, user, pin);
  if (!valid) {
    return c.json({ error: 'Nesprávny PIN' }, 401);
  }

  // Clean up expired sessions on login
  await c.env.DB.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();

  const token = await createSession(c.env.DB, user.id);
  return c.json({ id: user.id, token });
});

export { auth };
