import type { PollenAllergen } from '../types';

const LEVEL_MAP: Record<string, PollenAllergen['level']> = {
  'veľmi nízka': 'low',
  'nízka': 'low',
  'stredná': 'moderate',
  'vysoká': 'high',
  'veľmi vysoká': 'very_high',
};

const SK_TO_EN: Record<string, string> = {
  'jelša': 'Alder',
  'breza': 'Birch',
  'dub': 'Oak',
  'jaseň': 'Ash',
  'lipa': 'Linden',
  'topoľ': 'Poplar',
  'lieska': 'Hazel',
  'trávy': 'Grass',
  'obilniny': 'Cereals',
  'ambrózia': 'Ragweed',
  'palina': 'Mugwort',
  'pŕhľava': 'Nettle',
  'plesne': 'Mold',
  'borovica': 'Pine',
  'brest': 'Elm',
  'vŕba': 'Willow',
};

const LEVEL_TO_INDEX: Record<PollenAllergen['level'], number> = {
  none: 0,
  low: 1,
  moderate: 3,
  high: 4,
  very_high: 5,
};

export async function scrapeUVZSR(): Promise<PollenAllergen[]> {
  const url = 'https://www.uvzsr.sk/web/uvz/pelova-situacia-v-sr-za-aktualny-tyzden';

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'PelovyDennik/1.0 (health-tracking-app)',
        Accept: 'text/html',
      },
    });

    if (!response.ok) {
      console.error(`ÚVZSR scraping failed: ${response.status}`);
      return [];
    }

    const html = await response.text();
    return parseUVZSRHtml(html);
  } catch (e) {
    console.error('ÚVZSR scraping error:', e);
    return [];
  }
}

export function parseUVZSRHtml(html: string): PollenAllergen[] {
  const allergens: PollenAllergen[] = [];

  // Hľadáme vzory ako "breza - vysoká", "trávy - stredná koncentrácia"
  const patterns = [
    /([\p{L}]+)\s*[-–]\s*(veľmi\s+)?(nízka|stredná|vysoká)/giu,
    /koncentráci[aeu]\s+([\p{L}]+)\s*:?\s*(veľmi\s+)?(nízka|stredná|vysoká)/giu,
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const name_sk = match[1].toLowerCase();
      const prefix = (match[2] || '').trim().toLowerCase();
      const levelWord = match[3].toLowerCase();
      const fullLevel = prefix ? `${prefix} ${levelWord}` : levelWord;

      if (SK_TO_EN[name_sk]) {
        const level = LEVEL_MAP[fullLevel] || 'moderate';
        allergens.push({
          name: SK_TO_EN[name_sk],
          name_sk: name_sk.charAt(0).toUpperCase() + name_sk.slice(1),
          level,
          index: LEVEL_TO_INDEX[level],
        });
      }
    }
  }

  // Deduplikácia - ponecháme najvyššiu úroveň
  const deduped = new Map<string, PollenAllergen>();
  for (const a of allergens) {
    const existing = deduped.get(a.name);
    if (!existing || a.index > existing.index) {
      deduped.set(a.name, a);
    }
  }

  return Array.from(deduped.values());
}
