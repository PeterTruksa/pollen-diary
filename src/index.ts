import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env, Session } from './types';
import { auth } from './api/auth';
import { entries } from './api/entries';
import { settings } from './api/settings';
import { pollen } from './api/pollen';
import { summary } from './api/summary';
import { handleCron } from './cron/fetch-pollen';

type AppEnv = { Bindings: Env; Variables: { userId: string } };

const app = new Hono<AppEnv>();

// CORS — restricted to configured frontend origin
app.use('/api/*', async (c, next) => {
  const origin = c.env.CORS_ORIGIN || 'https://pollen-diary.pages.dev';
  return cors({ origin })(c, next);
});

// D1-backed rate limiting for auth endpoints (shared across all isolates)
app.use('/api/auth/*', async (c, next) => {
  const ip = c.req.header('cf-connecting-ip') || 'unknown';
  const windowMs = 15 * 60 * 1000;
  const windowStart = new Date(Date.now() - windowMs).toISOString();

  const row = await c.env.DB.prepare(
    'SELECT attempts, window_start FROM auth_attempts WHERE ip = ?'
  )
    .bind(ip)
    .first<{ attempts: number; window_start: string }>();

  if (row && row.window_start > windowStart && row.attempts >= 10) {
    return c.json({ error: 'Prilis vela pokusov. Skus neskor.' }, 429);
  }

  const now = new Date().toISOString();
  if (!row || row.window_start <= windowStart) {
    await c.env.DB.prepare(
      'INSERT OR REPLACE INTO auth_attempts (ip, attempts, window_start) VALUES (?, 1, ?)'
    )
      .bind(ip, now)
      .run();
  } else {
    await c.env.DB.prepare(
      'UPDATE auth_attempts SET attempts = attempts + 1 WHERE ip = ?'
    )
      .bind(ip)
      .run();
  }

  await next();
});

// Auth routes (verejne)
app.route('/api/auth', auth);

// Session-based auth middleware pre chránené endpointy
app.use('/api/*', async (c, next) => {
  if (c.req.path.startsWith('/api/auth')) return next();

  const token = c.req.header('Authorization')?.replace('Bearer ', '');
  if (!token) {
    return c.json({ error: 'Chýba autorizácia' }, 401);
  }

  const session = await c.env.DB.prepare(
    "SELECT user_id FROM sessions WHERE token = ? AND expires_at > datetime('now')"
  )
    .bind(token)
    .first<Session>();

  if (!session) {
    return c.json({ error: 'Neplatný alebo expirovaný token' }, 401);
  }

  c.set('userId', session.user_id);
  await next();
});

// Chránené API routes
app.route('/api/entries', entries);
app.route('/api/settings', settings);
app.route('/api/pollen', pollen);
app.route('/api/summary', summary);

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }));

export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(handleCron(env));
  },
};
