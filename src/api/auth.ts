import { Hono } from 'hono';
import type { Env, User } from '../types';

const auth = new Hono<{ Bindings: Env }>();

async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin + 'pollen-diary-salt');
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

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
  const pin_hash = await hashPin(pin);

  await c.env.DB.prepare(
    `INSERT INTO users (id, pin_hash, location_name, latitude, longitude) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(id, pin_hash, location_name || 'Bratislava', latitude || 48.1486, longitude || 17.1077)
    .run();

  return c.json({ id, token: pin_hash });
});

// Prihlásenie
auth.post('/login', async (c) => {
  const { pin } = await c.req.json();
  const pin_hash = await hashPin(pin);

  const user = await c.env.DB.prepare('SELECT id FROM users WHERE pin_hash = ?')
    .bind(pin_hash)
    .first<User>();

  if (!user) {
    return c.json({ error: 'Nesprávny PIN' }, 401);
  }

  return c.json({ id: user.id, token: pin_hash });
});

export { auth, hashPin };
