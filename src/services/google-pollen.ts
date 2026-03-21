import type { PollenAllergen } from '../types';

const ALLERGEN_NAME_MAP: Record<string, string> = {
  ALDER: 'Jelša',
  BIRCH: 'Breza',
  OAK: 'Dub',
  ASH: 'Jaseň',
  LINDEN: 'Lipa',
  POPLAR: 'Topoľ',
  HAZEL: 'Lieska',
  GRASS: 'Trávy',
  RAGWEED: 'Ambrózia',
  MUGWORT: 'Palina',
  OLIVE: 'Oliva',
  PINE: 'Borovica',
  CYPRESS: 'Cypruštek',
  ELM: 'Brest',
  MAPLE: 'Javor',
  WILLOW: 'Vŕba',
};

const INDEX_TO_LEVEL: Record<number, PollenAllergen['level']> = {
  0: 'none',
  1: 'low',
  2: 'low',
  3: 'moderate',
  4: 'high',
  5: 'very_high',
};

export async function fetchGooglePollen(
  apiKey: string,
  latitude: number,
  longitude: number
): Promise<PollenAllergen[]> {
  const url = new URL('https://pollen.googleapis.com/v1/forecast:lookup');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('location.longitude', longitude.toString());
  url.searchParams.set('location.latitude', latitude.toString());
  url.searchParams.set('days', '1');

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Google Pollen API error: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as GooglePollenResponse;
  const allergens: PollenAllergen[] = [];

  if (data.dailyInfo && data.dailyInfo.length > 0) {
    const today = data.dailyInfo[0];

    if (today.pollenTypeInfo) {
      for (const ptype of today.pollenTypeInfo) {
        const index = ptype.indexInfo?.value ?? 0;
        allergens.push({
          name: ptype.code || ptype.displayName,
          name_sk: ALLERGEN_NAME_MAP[ptype.code] || ptype.displayName,
          level: INDEX_TO_LEVEL[Math.min(index, 5)] || 'none',
          index: Math.min(index, 5),
        });
      }
    }

    if (today.plantInfo) {
      for (const plant of today.plantInfo) {
        const index = plant.indexInfo?.value ?? 0;
        if (index > 0) {
          allergens.push({
            name: plant.code || plant.displayName,
            name_sk: ALLERGEN_NAME_MAP[plant.code] || plant.displayName,
            level: INDEX_TO_LEVEL[Math.min(index, 5)] || 'none',
            index: Math.min(index, 5),
          });
        }
      }
    }
  }

  return allergens;
}

interface GooglePollenResponse {
  dailyInfo?: {
    date: { year: number; month: number; day: number };
    pollenTypeInfo?: {
      code: string;
      displayName: string;
      indexInfo?: { value: number; category: string };
    }[];
    plantInfo?: {
      code: string;
      displayName: string;
      indexInfo?: { value: number; category: string };
    }[];
  }[];
}
