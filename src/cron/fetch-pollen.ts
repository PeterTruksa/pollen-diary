import type { Env, User } from '../types';
import { getISOWeek } from '../types';
import { fetchGooglePollen } from '../services/google-pollen';
import { scrapeUVZSR } from '../services/uvzsr-scraper';
import { sendPushNotification } from '../services/push';

export async function handleCron(env: Env) {
  const { results: users } = await env.DB.prepare('SELECT * FROM users').all<User>();
  const { week, year } = getISOWeek(new Date());

  for (const user of users) {
    try {
      await fetchAndStorePollenData(env, user, week, year);
      await sendWeeklyNotification(env, user, week, year);
    } catch (e) {
      console.error(`Cron error for user ${user.id}:`, e);
    }
  }

  // Streda reminder pre tých, čo nevyplnili
  const dayOfWeek = new Date().getUTCDay();
  if (dayOfWeek === 3) {
    for (const user of users) {
      await sendReminder(env, user, week, year);
    }
  }
}

export async function fetchAndStorePollenData(env: Env, user: User, week: number, year: number) {
  // Google Pollen API
  try {
    const googleAllergens = await fetchGooglePollen(
      env.GOOGLE_API_KEY,
      user.latitude,
      user.longitude
    );

    if (googleAllergens.length > 0) {
      await env.DB.prepare(
        `INSERT INTO pollen_data (user_id, week_number, year, source, allergens)
         VALUES (?, ?, ?, 'google_api', ?)
         ON CONFLICT(user_id, week_number, year, source) DO UPDATE SET
           allergens = excluded.allergens, fetched_at = datetime('now')`
      )
        .bind(user.id, week, year, JSON.stringify(googleAllergens))
        .run();
    }
  } catch (e) {
    console.error('Google Pollen API fetch failed:', e);
  }

  // ÚVZSR scraping
  try {
    const uvzsrAllergens = await scrapeUVZSR();

    if (uvzsrAllergens.length > 0) {
      await env.DB.prepare(
        `INSERT INTO pollen_data (user_id, week_number, year, source, allergens)
         VALUES (?, ?, ?, 'uvzsr', ?)
         ON CONFLICT(user_id, week_number, year, source) DO UPDATE SET
           allergens = excluded.allergens, fetched_at = datetime('now')`
      )
        .bind(user.id, week, year, JSON.stringify(uvzsrAllergens))
        .run();
    }
  } catch (e) {
    console.error('ÚVZSR scraping failed:', e);
  }
}

async function sendWeeklyNotification(env: Env, user: User, week: number, year: number) {
  if (!user.push_subscription) return;

  const { results } = await env.DB.prepare(
    'SELECT allergens FROM pollen_data WHERE user_id = ? AND week_number = ? AND year = ?'
  )
    .bind(user.id, week, year)
    .all<{ allergens: string }>();

  // Zostaviť správu o aktuálnych alergénoch
  const allAllergens = results.flatMap((r) => JSON.parse(r.allergens));
  const highAllergens = allAllergens.filter(
    (a: { index: number; name_sk: string }) => a.index >= 3
  );

  let body: string;
  if (highAllergens.length > 0) {
    const names = highAllergens.map((a: { name_sk: string }) => a.name_sk).join(', ');
    body = `Zvýšené hodnoty: ${names}. Vyplň svoj týždenný záznam.`;
  } else {
    body = 'Peľová záťaž je nízka. Vyplň svoj týždenný záznam.';
  }

  const subscription = JSON.parse(user.push_subscription);
  await sendPushNotification(
    subscription,
    { title: 'Peľový Denník', body, url: '/' },
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
    env.VAPID_CONTACT_EMAIL
  );
}

async function sendReminder(env: Env, user: User, week: number, year: number) {
  if (!user.push_subscription) return;

  const entry = await env.DB.prepare(
    'SELECT id FROM symptom_entries WHERE user_id = ? AND week_number = ? AND year = ?'
  )
    .bind(user.id, week, year)
    .first();

  if (!entry) {
    const subscription = JSON.parse(user.push_subscription);
    await sendPushNotification(
      subscription,
      {
        title: 'Peľový Denník - Pripomienka',
        body: 'Ešte si nevyplnil tento týždeň. Stačí minútka!',
        url: '/',
      },
      env.VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY,
      env.VAPID_CONTACT_EMAIL
    );
  }
}
