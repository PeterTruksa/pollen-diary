import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env, User } from './types';
import { auth, hashPin } from './api/auth';
import { entries } from './api/entries';
import { settings } from './api/settings';
import { pollen } from './api/pollen';
import { summary } from './api/summary';
import { handleCron } from './cron/fetch-pollen';

type AppEnv = { Bindings: Env; Variables: { userId: string } };

const app = new Hono<AppEnv>();

// CORS pre PWA frontend
app.use('/api/*', cors({ origin: '*' }));

// Simple rate limiting for auth endpoints (per-isolate)
const authAttempts = new Map<string, { count: number; resetAt: number }>();
app.use('/api/auth/*', async (c, next) => {
  const ip = c.req.header('cf-connecting-ip') || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);

  if (entry && entry.resetAt > now && entry.count >= 10) {
    return c.json({ error: 'Prilis vela pokusov. Skus neskor.' }, 429);
  }

  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count++;
  }

  await next();
});

// Auth routes (verejne)
app.route('/api/auth', auth);

// Auth middleware pre chránené endpointy
app.use('/api/*', async (c, next) => {
  if (c.req.path.startsWith('/api/auth')) return next();

  const token = c.req.header('Authorization')?.replace('Bearer ', '');
  if (!token) {
    return c.json({ error: 'Chýba autorizácia' }, 401);
  }

  const user = await c.env.DB.prepare('SELECT id FROM users WHERE pin_hash = ?')
    .bind(token)
    .first<User>();

  if (!user) {
    return c.json({ error: 'Neplatný token' }, 401);
  }

  c.set('userId', user.id);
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
