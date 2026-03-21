import { Hono } from 'hono';
import type { Env, SymptomEntry } from '../types';
import { getISOWeek } from '../types';

const entries = new Hono<{ Bindings: Env; Variables: { userId: string } }>();

function clamp(val: unknown, min: number, max: number): number {
  const n = typeof val === 'number' ? val : 0;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeText(val: unknown, maxLen: number): string | null {
  if (typeof val !== 'string' || val.trim().length === 0) return null;
  return val.trim().slice(0, maxLen);
}

// Ulozit/aktualizovat tyzdennyy zaznam
entries.post('/', async (c) => {
  const userId = c.get('userId');
  const body = await c.req.json();
  const { week, year } = body.week_number
    ? { week: Number(body.week_number), year: Number(body.year) }
    : getISOWeek(new Date());

  if (week < 1 || week > 53 || year < 2020 || year > 2100) {
    return c.json({ error: 'Neplatny tyzden alebo rok' }, 400);
  }

  await c.env.DB.prepare(
    `INSERT INTO symptom_entries
      (user_id, week_number, year, sneezing, nasal_congestion, runny_nose,
       itchy_eyes, watery_eyes, cough, fatigue, skin_reaction,
       overall_severity, medication_taken, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, week_number, year) DO UPDATE SET
       sneezing=excluded.sneezing, nasal_congestion=excluded.nasal_congestion,
       runny_nose=excluded.runny_nose, itchy_eyes=excluded.itchy_eyes,
       watery_eyes=excluded.watery_eyes, cough=excluded.cough,
       fatigue=excluded.fatigue, skin_reaction=excluded.skin_reaction,
       overall_severity=excluded.overall_severity,
       medication_taken=excluded.medication_taken, notes=excluded.notes`
  )
    .bind(
      userId, week, year,
      clamp(body.sneezing, 0, 5), clamp(body.nasal_congestion, 0, 5), clamp(body.runny_nose, 0, 5),
      clamp(body.itchy_eyes, 0, 5), clamp(body.watery_eyes, 0, 5), clamp(body.cough, 0, 5),
      clamp(body.fatigue, 0, 5), clamp(body.skin_reaction, 0, 5), clamp(body.overall_severity, 0, 5),
      sanitizeText(body.medication_taken, 500), sanitizeText(body.notes, 2000)
    )
    .run();

  return c.json({ ok: true, week, year });
});

// Získať záznam pre konkrétny týždeň
entries.get('/:year/:week', async (c) => {
  const userId = c.get('userId');
  const year = parseInt(c.req.param('year'));
  const week = parseInt(c.req.param('week'));
  if (isNaN(year) || isNaN(week) || year < 2020 || year > 2100 || week < 1 || week > 53) {
    return c.json({ error: 'Neplatný rok alebo týždeň' }, 400);
  }

  const entry = await c.env.DB.prepare(
    'SELECT * FROM symptom_entries WHERE user_id = ? AND week_number = ? AND year = ?'
  )
    .bind(userId, week, year)
    .first<SymptomEntry>();

  return c.json(entry || null);
});

// Získať všetky záznamy pre rok
entries.get('/:year', async (c) => {
  const userId = c.get('userId');
  const year = parseInt(c.req.param('year'));
  if (isNaN(year) || year < 2020 || year > 2100) {
    return c.json({ error: 'Neplatný rok' }, 400);
  }

  const { results } = await c.env.DB.prepare(
    'SELECT * FROM symptom_entries WHERE user_id = ? AND year = ? ORDER BY week_number'
  )
    .bind(userId, year)
    .all<SymptomEntry>();

  return c.json(results);
});

export { entries };
