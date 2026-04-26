export const SYMPTOM_FIELDS = [
  { key: 'sneezing', label: 'Kýchanie', icon: '🤧' },
  { key: 'nasal_congestion', label: 'Upchatý nos', icon: '👃' },
  { key: 'runny_nose', label: 'Tečúci nos', icon: '💧' },
  { key: 'itchy_eyes', label: 'Svrbenie očí', icon: '👁' },
  { key: 'watery_eyes', label: 'Slzenie', icon: '😢' },
  { key: 'cough', label: 'Kašeľ', icon: '😷' },
  { key: 'fatigue', label: 'Únava', icon: '😴' },
  { key: 'skin_reaction', label: 'Kožné prejavy', icon: '🔴' },
] as const;

export const COMMON_ALLERGENS = [
  { name: 'Alder', name_sk: 'Jelša', category: 'Stromy' },
  { name: 'Birch', name_sk: 'Breza', category: 'Stromy' },
  { name: 'Oak', name_sk: 'Dub', category: 'Stromy' },
  { name: 'Ash', name_sk: 'Jaseň', category: 'Stromy' },
  { name: 'Linden', name_sk: 'Lipa', category: 'Stromy' },
  { name: 'Poplar', name_sk: 'Topoľ', category: 'Stromy' },
  { name: 'Hazel', name_sk: 'Lieska', category: 'Stromy' },
  { name: 'Grass', name_sk: 'Trávy', category: 'Trávy' },
  { name: 'Cereals', name_sk: 'Obilniny', category: 'Trávy' },
  { name: 'Ragweed', name_sk: 'Ambrózia', category: 'Buriny' },
  { name: 'Mugwort', name_sk: 'Palina', category: 'Buriny' },
  { name: 'Nettle', name_sk: 'Pŕhľava', category: 'Buriny' },
  { name: 'Mold', name_sk: 'Plesne', category: 'Iné' },
] as const;

export const LOCATIONS = [
  { name: 'Bratislava', lat: 48.1486, lon: 17.1077 },
  { name: 'Košice', lat: 48.7164, lon: 21.2611 },
  { name: 'Banská Bystrica', lat: 48.7395, lon: 19.1530 },
  { name: 'Nitra', lat: 48.3069, lon: 18.0864 },
  { name: 'Žilina', lat: 49.2231, lon: 18.7394 },
  { name: 'Trnava', lat: 48.3774, lon: 17.5883 },
  { name: 'Prešov', lat: 48.9986, lon: 21.2391 },
  { name: 'Trenčín', lat: 48.8945, lon: 18.0444 },
] as const;

export const SEVERITY_COLORS: Record<number, string> = {
  0: '#5a7a5a',
  1: '#84cc16',
  2: '#eab308',
  3: '#f59e0b',
  4: '#d4603a',
  5: '#8b3a2a',
};

export const LEVEL_LABELS: Record<string, string> = {
  none: 'Žiadne',
  low: 'Nízke',
  moderate: 'Stredné',
  high: 'Vysoké',
  very_high: 'Veľmi vysoké',
};

export const LEVEL_COLORS: Record<string, string> = {
  none: 'bg-green-500',
  low: 'bg-lime-500',
  moderate: 'bg-amber-500',
  high: 'bg-red-500',
  very_high: 'bg-red-900',
};
