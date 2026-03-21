export interface Env {
  DB: D1Database;
  GOOGLE_API_KEY: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_CONTACT_EMAIL: string;
  CORS_ORIGIN: string;
}

export interface Session {
  token: string;
  user_id: string;
  expires_at: string;
}

export interface User {
  id: string;
  pin_hash: string;
  salt: string;
  location_name: string;
  latitude: number;
  longitude: number;
  push_subscription: string | null;
  created_at: string;
}

export interface PollenAllergen {
  name: string;
  name_sk: string;
  level: 'none' | 'low' | 'moderate' | 'high' | 'very_high';
  index: number; // 0-5
}

export interface PollenData {
  id: number;
  user_id: string;
  week_number: number;
  year: number;
  source: string;
  allergens: PollenAllergen[];
  raw_response: string | null;
  fetched_at: string;
}

export interface SymptomEntry {
  id: number;
  user_id: string;
  week_number: number;
  year: number;
  sneezing: number;
  nasal_congestion: number;
  runny_nose: number;
  itchy_eyes: number;
  watery_eyes: number;
  cough: number;
  fatigue: number;
  skin_reaction: number;
  overall_severity: number;
  medication_taken: string | null;
  notes: string | null;
  created_at: string;
}

export interface SuspectedAllergen {
  id: number;
  user_id: string;
  allergen_name: string;
  confidence: 'suspected' | 'confirmed' | 'unlikely';
  notes: string | null;
  updated_at: string;
}

export const SYMPTOM_FIELDS = [
  { key: 'sneezing', label: 'Kýchanie' },
  { key: 'nasal_congestion', label: 'Upchatý nos' },
  { key: 'runny_nose', label: 'Tečúci nos' },
  { key: 'itchy_eyes', label: 'Svrbenie očí' },
  { key: 'watery_eyes', label: 'Slzenie' },
  { key: 'cough', label: 'Kašeľ' },
  { key: 'fatigue', label: 'Únava' },
  { key: 'skin_reaction', label: 'Kožné prejavy' },
] as const;

export const COMMON_ALLERGENS = [
  { name: 'Alder', name_sk: 'Jelša' },
  { name: 'Birch', name_sk: 'Breza' },
  { name: 'Oak', name_sk: 'Dub' },
  { name: 'Ash', name_sk: 'Jaseň' },
  { name: 'Linden', name_sk: 'Lipa' },
  { name: 'Poplar', name_sk: 'Topoľ' },
  { name: 'Hazel', name_sk: 'Lieska' },
  { name: 'Grass', name_sk: 'Trávy' },
  { name: 'Cereals', name_sk: 'Obilniny' },
  { name: 'Ragweed', name_sk: 'Ambrózia' },
  { name: 'Mugwort', name_sk: 'Palina' },
  { name: 'Nettle', name_sk: 'Pŕhľava' },
  { name: 'Mold', name_sk: 'Plesne' },
] as const;

export function getISOWeek(date: Date): { week: number; year: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, year: d.getUTCFullYear() };
}
