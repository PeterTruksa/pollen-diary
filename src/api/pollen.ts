import { Hono } from 'hono';
import type { Env, PollenData, User } from '../types';
import { fetchAndStorePollenData } from '../cron/fetch-pollen';

const pollen = new Hono<{ Bindings: Env; Variables: { userId: string } }>();

// Aktuálne peľové dáta pre používateľa (s fallbackom na predchádzajúci týždeň)
pollen.get('/current', async (c) => {
  const userId = c.get('userId');
  const now = new Date();
  const { week, year } = getISOWeekImport(now);

  let { results } = await c.env.DB.prepare(
    'SELECT * FROM pollen_data WHERE user_id = ? AND week_number = ? AND year = ? ORDER BY source'
  )
    .bind(userId, week, year)
    .all<PollenData>();

  // Ak nie sú dáta pre aktuálny týždeň, skúsime predchádzajúci
  if (results.length === 0) {
    const prev = getPreviousWeek(week, year);
    const prevResult = await c.env.DB.prepare(
      'SELECT * FROM pollen_data WHERE user_id = ? AND week_number = ? AND year = ? ORDER BY source'
    )
      .bind(userId, prev.week, prev.year)
      .all<PollenData>();
    results = prevResult.results;
  }

  const parsed = results.map((r) => ({
    ...r,
    allergens: JSON.parse(r.allergens as unknown as string),
  }));

  return c.json(parsed);
});

// Manuálne spustenie načítania peľových dát pre aktuálneho používateľa
pollen.post('/refresh', async (c) => {
  const userId = c.get('userId');
  const now = new Date();
  const { week, year } = getISOWeekImport(now);

  const user = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
    .bind(userId)
    .first<User>();

  if (!user) {
    return c.json({ error: 'Používateľ nenájdený' }, 404);
  }

  await fetchAndStorePollenData(c.env, user, week, year);

  let { results } = await c.env.DB.prepare(
    'SELECT * FROM pollen_data WHERE user_id = ? AND week_number = ? AND year = ? ORDER BY source'
  )
    .bind(userId, week, year)
    .all<PollenData>();

  // Ak ani po refresh nie sú dáta, fallback na predchádzajúci týždeň
  if (results.length === 0) {
    const prev = getPreviousWeek(week, year);
    const prevResult = await c.env.DB.prepare(
      'SELECT * FROM pollen_data WHERE user_id = ? AND week_number = ? AND year = ? ORDER BY source'
    )
      .bind(userId, prev.week, prev.year)
      .all<PollenData>();
    results = prevResult.results;
  }

  const parsed = results.map((r) => ({
    ...r,
    allergens: JSON.parse(r.allergens as unknown as string),
  }));

  return c.json(parsed);
});

// Peľové dáta pre celý rok
pollen.get('/:year', async (c) => {
  const userId = c.get('userId');
  const year = parseInt(c.req.param('year'));
  if (isNaN(year) || year < 2020 || year > 2100) {
    return c.json({ error: 'Neplatný rok' }, 400);
  }

  const { results } = await c.env.DB.prepare(
    'SELECT * FROM pollen_data WHERE user_id = ? AND year = ? ORDER BY week_number'
  )
    .bind(userId, year)
    .all<PollenData>();

  const parsed = results.map((r) => ({
    ...r,
    allergens: JSON.parse(r.allergens as unknown as string),
  }));

  return c.json(parsed);
});

function getPreviousWeek(week: number, year: number): { week: number; year: number } {
  if (week > 1) return { week: week - 1, year };
  // Týždeň 1 → posledný týždeň predchádzajúceho roka (28. dec je vždy v poslednom ISO týždni)
  return getISOWeekImport(new Date(Date.UTC(year - 1, 11, 28)));
}

function getISOWeekImport(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, year: d.getUTCFullYear() };
}

export { pollen };
