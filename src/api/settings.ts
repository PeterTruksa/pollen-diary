import { Hono } from 'hono';
import type { Env, User, SuspectedAllergen } from '../types';

const settings = new Hono<{ Bindings: Env; Variables: { userId: string } }>();

// Získať nastavenia
settings.get('/', async (c) => {
  const userId = c.get('userId');

  const user = await c.env.DB.prepare(
    'SELECT id, location_name, latitude, longitude, push_subscription, created_at FROM users WHERE id = ?'
  )
    .bind(userId)
    .first<Omit<User, 'pin_hash'>>();

  const { results: allergens } = await c.env.DB.prepare(
    'SELECT * FROM suspected_allergens WHERE user_id = ? ORDER BY allergen_name'
  )
    .bind(userId)
    .all<SuspectedAllergen>();

  return c.json({ user, allergens });
});

// Aktualizovať lokalitu
settings.put('/location', async (c) => {
  const userId = c.get('userId');
  const { location_name, latitude, longitude } = await c.req.json();

  await c.env.DB.prepare(
    'UPDATE users SET location_name = ?, latitude = ?, longitude = ? WHERE id = ?'
  )
    .bind(location_name, latitude, longitude, userId)
    .run();

  return c.json({ ok: true });
});

// Nastaviť podozrivé alergény (nahradí všetky)
settings.put('/allergens', async (c) => {
  const userId = c.get('userId');
  const { allergens } = await c.req.json<{
    allergens: { allergen_name: string; confidence: string; notes?: string }[];
  }>();

  await c.env.DB.prepare('DELETE FROM suspected_allergens WHERE user_id = ?')
    .bind(userId)
    .run();

  for (const a of allergens) {
    await c.env.DB.prepare(
      `INSERT INTO suspected_allergens (user_id, allergen_name, confidence, notes)
       VALUES (?, ?, ?, ?)`
    )
      .bind(userId, a.allergen_name, a.confidence || 'suspected', a.notes || null)
      .run();
  }

  return c.json({ ok: true });
});

// Uložiť push subscription
settings.put('/push', async (c) => {
  const userId = c.get('userId');
  const { subscription } = await c.req.json();

  await c.env.DB.prepare('UPDATE users SET push_subscription = ? WHERE id = ?')
    .bind(JSON.stringify(subscription), userId)
    .run();

  return c.json({ ok: true });
});

export { settings };
