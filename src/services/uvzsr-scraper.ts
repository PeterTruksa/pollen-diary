import type { PollenAllergen } from '../types';

const LEVEL_TO_INDEX: Record<PollenAllergen['level'], number> = {
  none: 0,
  low: 1,
  moderate: 3,
  high: 4,
  very_high: 5,
};

// Kmene slovenských názvov → anglický kód a display name
const SK_STEMS: Array<{ stems: string[]; name: string; name_sk: string }> = [
  { stems: ['jelš'],              name: 'Alder',    name_sk: 'Jelša' },
  { stems: ['brez'],              name: 'Birch',    name_sk: 'Breza' },
  { stems: ['dub'],               name: 'Oak',      name_sk: 'Dub' },
  { stems: ['jaseň', 'jaseňa'],  name: 'Ash',      name_sk: 'Jaseň' },
  { stems: ['lip'],               name: 'Linden',   name_sk: 'Lipa' },
  { stems: ['topoľ'],             name: 'Poplar',   name_sk: 'Topoľ' },
  { stems: ['liesk'],             name: 'Hazel',    name_sk: 'Lieska' },
  { stems: ['tráv', 'trav'],      name: 'Grass',    name_sk: 'Trávy' },
  { stems: ['obilnin'],           name: 'Cereals',  name_sk: 'Obilniny' },
  { stems: ['ambrózi', 'ambrozi'],name: 'Ragweed',  name_sk: 'Ambrózia' },
  { stems: ['palin'],             name: 'Mugwort',  name_sk: 'Palina' },
  { stems: ['pŕhľav', 'prhlav'], name: 'Nettle',   name_sk: 'Pŕhľava' },
  { stems: ['plese', 'plesn'],    name: 'Mold',     name_sk: 'Plesne' },
  { stems: ['borovic'],           name: 'Pine',     name_sk: 'Borovica' },
  { stems: ['brest'],             name: 'Elm',      name_sk: 'Brest' },
  { stems: ['vŕb', 'vrb'],        name: 'Willow',   name_sk: 'Vŕba' },
  { stems: ['cyprus', 'tisov'],   name: 'Cypress',  name_sk: 'Cypruštek' },
  { stems: ['javor'],             name: 'Maple',    name_sk: 'Javor' },
];

export async function scrapeUVZSR(): Promise<PollenAllergen[]> {
  const mainUrl = 'https://www.uvzsr.sk/web/uvz/pelova-situacia-v-sr-za-aktualny-tyzden';

  try {
    // 1. Hlavná stránka → nájdeme link na aktuálny článok
    const mainResponse = await fetch(mainUrl, {
      headers: { 'User-Agent': 'PelovyDennik/1.0 (health-tracking-app)', Accept: 'text/html' },
    });

    if (!mainResponse.ok) {
      console.error(`ÚVZSR main page fetch failed: ${mainResponse.status}`);
      return [];
    }

    const mainHtml = await mainResponse.text();
    const articleLinkMatch = mainHtml.match(
      /href="([^"]*pelova-situacia-v-sr-za-\d+-tyzden-\d+[^"]*)"/i
    );

    if (!articleLinkMatch) {
      console.error('ÚVZSR: link na aktuálny článok sa nenašiel (mimo sezónu?)');
      return [];
    }

    // 2. Zostavíme URL článku
    let articleUrl = articleLinkMatch[1];
    const qIdx = articleUrl.indexOf('?');
    if (qIdx >= 0) articleUrl = articleUrl.slice(0, qIdx);
    if (articleUrl.startsWith('/')) articleUrl = 'https://www.uvzsr.sk' + articleUrl;
    articleUrl = articleUrl.replace(':443', '');

    // 3. Fetchneme článok
    const articleResponse = await fetch(articleUrl, {
      headers: { 'User-Agent': 'PelovyDennik/1.0 (health-tracking-app)', Accept: 'text/html' },
    });

    if (!articleResponse.ok) {
      console.error(`ÚVZSR article fetch failed: ${articleResponse.status}`);
      return [];
    }

    const articleHtml = await articleResponse.text();
    return parseUVZSRArticle(articleHtml);
  } catch (e) {
    console.error('ÚVZSR scraping error:', e);
    return [];
  }
}

export function parseUVZSRArticle(html: string): PollenAllergen[] {
  // Nájdeme journal-content-article s titulom obsahujúcim "týždeň" (nie language-switch ani footer)
  // Hľadáme div s konkrétnym číslom týždňa (napr. "15. týždeň 2026"), nie generický "aktuálny týždeň"
  const weeklyArticleRegex =
    /journal-content-article[^>]*data-analytics-asset-title="[^"]*\d+\.\s*t[yý][žz]de[ňn][^"]*"/i;
  const match = weeklyArticleRegex.exec(html);
  if (!match) return [];
  const contentStart = match.index;
  const contentArea = html.slice(contentStart, contentStart + 8000);

  // Prostý text na analýzu — block elementy → bodka (aby sa vety nepresakovali)
  const plainText = contentArea
    .replace(/<\/(p|li|h[1-6]|div|br)[^>]*>/gi, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s+/g, ' ');

  // Aktívne rastliny: nájdeme prvý <li> s dlhším zoznamom (Aktuálne druhy)
  // Používame [\s\S] namiesto [^<] pretože ÚVZSR obaľuje rastliny tagmi <em><strong>
  const liMatch = contentArea.match(/<li>([\s\S]{10,500}?)<\/li>/i);
  const activeNames = new Set<string>();

  if (liMatch) {
    const rawList = liMatch[1].replace(/<[^>]+>/g, ' ').toLowerCase();
    for (const entry of SK_STEMS) {
      if (entry.stems.some((s) => rawList.includes(s.toLowerCase()))) {
        activeNames.add(entry.name);
      }
    }
  }

  if (activeNames.size === 0) return [];

  // Priradíme úrovne
  const allergens: PollenAllergen[] = [];
  for (const entry of SK_STEMS) {
    if (!activeNames.has(entry.name)) continue;
    const level = inferLevel(entry.stems, plainText);
    allergens.push({ name: entry.name, name_sk: entry.name_sk, level, index: LEVEL_TO_INDEX[level] });
  }

  return allergens;
}

function inferLevel(stems: string[], text: string): PollenAllergen['level'] {
  // Pracujeme po vetách aby sa čísla koncentrácií neprenášali medzi rastlinami
  const sentences = text.split(/\.(?:\s|$)/);
  let bestConc = -1;
  let keywordLevel: PollenAllergen['level'] | null = null;
  let isEnding = false;

  for (const sentence of sentences) {
    const sentLower = sentence.toLowerCase();
    if (!stems.some((s) => sentLower.includes(s.toLowerCase()))) continue;

    // Sezóna končí
    if (/pomaly\s+kon[cč]í|len\s+ojedinele|takmer\s+ukon[cč]/i.test(sentence)) {
      isEnding = true;
    }

    // Numerické koncentrácie (zŕn/m³)
    for (const m of sentence.matchAll(/(\d+)\s*(?:peľových\s+)?zŕn/gi)) {
      bestConc = Math.max(bestConc, parseInt(m[1]));
    }

    // Slovné popisky (najpresnejší prvý)
    if (!keywordLevel) {
      if (/veľmi\s+vysoké|extrémn/i.test(sentence)) keywordLevel = 'very_high';
      else if (/dominoval|najvyšš|silný|vysokých\s+denných/i.test(sentence)) keywordLevel = 'high';
      else if (/stredné\s+(?:denné|koncentr|hodnot)|nanajvýš\s+stredné/i.test(sentence)) keywordLevel = 'moderate';
      else if (/nízke|nízka|nízky/i.test(sentence)) keywordLevel = 'low';
    }
  }

  // Priorita: čísla > popisky > sezóna končí > default low
  if (bestConc >= 500) return 'very_high';
  if (bestConc >= 200) return 'high';
  if (bestConc >= 50)  return 'moderate';
  if (bestConc >= 0)   return 'low';
  if (keywordLevel)    return keywordLevel;
  if (isEnding)        return 'low';
  return 'low';
}
