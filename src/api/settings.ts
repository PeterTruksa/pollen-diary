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

  if (
    typeof location_name !== 'string' || location_name.trim().length === 0 || location_name.length > 200
  ) {
    return c.json({ error: 'Neplatný názov lokality' }, 400);
  }
  if (typeof latitude !== 'number' || latitude < -90 || latitude > 90) {
    return c.json({ error: 'Neplatná zemepisná šírka' }, 400);
  }
  if (typeof longitude !== 'number' || longitude < -180 || longitude > 180) {
    return c.json({ error: 'Neplatná zemepisná dĺžka' }, 400);
  }

  await c.env.DB.prepare(
    'UPDATE users SET location_name = ?, latitude = ?, longitude = ? WHERE id = ?'
  )
    .bind(location_name.trim(), latitude, longitude, userId)
    .run();

  return c.json({ ok: true });
});

// Nastaviť podozrivé alergény (nahradí všetky)
settings.put('/allergens', async (c) => {
  const userId = c.get('userId');
  const { allergens } = await c.req.json<{
    allergens: { allergen_name: string; confidence: string; notes?: string }[];
  }>();

  const VALID_CONFIDENCE = ['suspected', 'confirmed', 'unlikely'] as const;
  const MAX_ALLERGENS = 50;

  if (!Array.isArray(allergens) || allergens.length > MAX_ALLERGENS) {
    return c.json({ error: 'Neplatný zoznam alergénov' }, 400);
  }
  for (const a of allergens) {
    if (typeof a.allergen_name !== 'string' || a.allergen_name.trim().length === 0 || a.allergen_name.length > 100) {
      return c.json({ error: `Neplatný názov alergénu: ${a.allergen_name}` }, 400);
    }
    if (!VALID_CONFIDENCE.includes(a.confidence)) {
      return c.json({ error: `Neplatná hodnota confidence: ${a.confidence}` }, 400);
    }
  }

  await c.env.DB.prepare('DELETE FROM suspected_allergens WHERE user_id = ?')
    .bind(userId)
    .run();

  for (const a of allergens) {
    await c.env.DB.prepare(
      `INSERT INTO suspected_allergens (user_id, allergen_name, confidence, notes)
       VALUES (?, ?, ?, ?)`
    )
      .bind(userId, a.allergen_name.trim(), a.confidence, a.notes || null)
      .run();
  }

  return c.json({ ok: true });
});

const PUSH_ENDPOINT_PREFIXES = [
  'https://fcm.googleapis.com/',
  'https://fcm.googleapis.com/fcm/',
  'https://updates.push.services.mozilla.com/',
  'https://push.services.mozilla.com/',
  'https://notify.windows.com/',
  'https://wns2-',
  'https://fcm.googleapis.com/wp/',
  'https://web.push.apple.com/',
];

// Uložiť push subscription
settings.put('/push', async (c) => {
  const userId = c.get('userId');
  const { subscription } = await c.req.json();

  if (
    !subscription ||
    typeof subscription.endpoint !== 'string' ||
    !PUSH_ENDPOINT_PREFIXES.some((prefix) => subscription.endpoint.startsWith(prefix))
  ) {
    return c.json({ error: 'Neplatná push subscription' }, 400);
  }
  if (
    !subscription.keys ||
    typeof subscription.keys.p256dh !== 'string' ||
    typeof subscription.keys.auth !== 'string' ||
    subscription.keys.p256dh.length < 10 ||
    subscription.keys.auth.length < 10
  ) {
    return c.json({ error: 'Neplatné push subscription keys' }, 400);
  }

  await c.env.DB.prepare('UPDATE users SET push_subscription = ? WHERE id = ?')
    .bind(JSON.stringify(subscription), userId)
    .run();

  return c.json({ ok: true });
});

// Vymazať push subscription
settings.delete('/push', async (c) => {
  const userId = c.get('userId');
  await c.env.DB.prepare('UPDATE users SET push_subscription = NULL WHERE id = ?')
    .bind(userId)
    .run();
  return c.json({ ok: true });
});

export { settings };
