import { Hono } from 'hono';
import type { Env, SymptomEntry, PollenAllergen } from '../types';
import { SYMPTOM_FIELDS } from '../types';

const summary = new Hono<{ Bindings: Env; Variables: { userId: string } }>();

interface WeeklyCorrelation {
  week: number;
  symptoms: SymptomEntry | null;
  pollen: PollenAllergen[];
}

interface AllergenCorrelation {
  allergen: string;
  allergen_sk: string;
  correlation: number;
  avg_severity_when_high: number;
  avg_severity_when_low: number;
  verdict: 'likely' | 'possible' | 'unlikely';
}

// Ročný sumár s koreláciou
summary.get('/:year', async (c) => {
  const userId = c.get('userId');
  const year = parseInt(c.req.param('year'));
  if (isNaN(year) || year < 2020 || year > 2100) {
    return c.json({ error: 'Neplatný rok' }, 400);
  }

  const { results: symptoms } = await c.env.DB.prepare(
    'SELECT * FROM symptom_entries WHERE user_id = ? AND year = ? ORDER BY week_number'
  )
    .bind(userId, year)
    .all<SymptomEntry>();

  const { results: pollenRaw } = await c.env.DB.prepare(
    'SELECT * FROM pollen_data WHERE user_id = ? AND year = ? ORDER BY week_number'
  )
    .bind(userId, year)
    .all<{ week_number: number; allergens: string }>();

  const pollenByWeek = new Map<number, PollenAllergen[]>();
  for (const p of pollenRaw) {
    const existing = pollenByWeek.get(p.week_number) || [];
    existing.push(...JSON.parse(p.allergens));
    pollenByWeek.set(p.week_number, existing);
  }

  // Týždenný prehľad
  const weeks: WeeklyCorrelation[] = [];
  for (let w = 1; w <= 53; w++) {
    const s = symptoms.find((s) => s.week_number === w) || null;
    const p = pollenByWeek.get(w) || [];
    if (s || p.length > 0) {
      weeks.push({ week: w, symptoms: s, pollen: p });
    }
  }

  // Korelačná analýza
  const correlations = computeCorrelations(symptoms, pollenByWeek);

  // Štatistiky
  const totalWeeksLogged = symptoms.length;
  const weeksWithSymptoms = symptoms.filter((s) => s.overall_severity > 0).length;
  const avgSeverity =
    symptoms.length > 0
      ? symptoms.reduce((sum, s) => sum + s.overall_severity, 0) / symptoms.length
      : 0;

  const worstWeek = symptoms.reduce(
    (worst, s) => (s.overall_severity > (worst?.overall_severity || 0) ? s : worst),
    null as SymptomEntry | null
  );

  // Top symptómy
  const symptomTotals = SYMPTOM_FIELDS.map(({ key, label }) => ({
    key,
    label,
    total: symptoms.reduce((sum, s) => sum + (s[key as keyof SymptomEntry] as number), 0),
    avg:
      symptoms.length > 0
        ? symptoms.reduce((sum, s) => sum + (s[key as keyof SymptomEntry] as number), 0) /
          symptoms.length
        : 0,
  })).sort((a, b) => b.total - a.total);

  return c.json({
    year,
    totalWeeksLogged,
    weeksWithSymptoms,
    avgSeverity: Math.round(avgSeverity * 10) / 10,
    worstWeek: worstWeek ? { week: worstWeek.week_number, severity: worstWeek.overall_severity } : null,
    symptomTotals,
    correlations,
    weeks,
  });
});

function computeCorrelations(
  symptoms: SymptomEntry[],
  pollenByWeek: Map<number, PollenAllergen[]>
): AllergenCorrelation[] {
  const allergenNames = new Set<string>();
  for (const allergens of pollenByWeek.values()) {
    for (const a of allergens) {
      allergenNames.add(a.name);
    }
  }

  const results: AllergenCorrelation[] = [];

  for (const allergenName of allergenNames) {
    const pairs: { pollenIndex: number; severity: number }[] = [];

    for (const s of symptoms) {
      const weekPollen = pollenByWeek.get(s.week_number) || [];
      const allergen = weekPollen.find((a) => a.name === allergenName);
      if (allergen) {
        pairs.push({ pollenIndex: allergen.index, severity: s.overall_severity });
      }
    }

    if (pairs.length < 3) continue;

    // Pearsonova korelácia
    const n = pairs.length;
    const sumX = pairs.reduce((s, p) => s + p.pollenIndex, 0);
    const sumY = pairs.reduce((s, p) => s + p.severity, 0);
    const sumXY = pairs.reduce((s, p) => s + p.pollenIndex * p.severity, 0);
    const sumX2 = pairs.reduce((s, p) => s + p.pollenIndex ** 2, 0);
    const sumY2 = pairs.reduce((s, p) => s + p.severity ** 2, 0);

    const num = n * sumXY - sumX * sumY;
    const den = Math.sqrt((n * sumX2 - sumX ** 2) * (n * sumY2 - sumY ** 2));
    const correlation = den === 0 ? 0 : num / den;

    const highPollen = pairs.filter((p) => p.pollenIndex >= 3);
    const lowPollen = pairs.filter((p) => p.pollenIndex <= 1);

    const avgHigh =
      highPollen.length > 0
        ? highPollen.reduce((s, p) => s + p.severity, 0) / highPollen.length
        : 0;
    const avgLow =
      lowPollen.length > 0
        ? lowPollen.reduce((s, p) => s + p.severity, 0) / lowPollen.length
        : 0;

    const allergenData = [...pollenByWeek.values()].flat().find((a) => a.name === allergenName);

    results.push({
      allergen: allergenName,
      allergen_sk: allergenData?.name_sk || allergenName,
      correlation: Math.round(correlation * 100) / 100,
      avg_severity_when_high: Math.round(avgHigh * 10) / 10,
      avg_severity_when_low: Math.round(avgLow * 10) / 10,
      verdict: correlation > 0.6 ? 'likely' : correlation > 0.3 ? 'possible' : 'unlikely',
    });
  }

  return results.sort((a, b) => b.correlation - a.correlation);
}

export { summary };
