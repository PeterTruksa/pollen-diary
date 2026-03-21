// Jednorazový skript: vloží peľové dáta za 11. týždeň 2026 do D1
// Úrovne zodpovedajú výstupu opraveného scraperu na článok ÚVZSR za 11. týždeň 2026
// (Cypruštek 383 zŕn=very_high, Topoľ 232 zŕn=high, ostatné low podľa textu)
import { writeFileSync, unlinkSync } from 'fs';
import { execSync } from 'child_process';
import { tmpdir } from 'os';
import { join } from 'path';

const USER_ID = 'f2b1d751188f418aac1d4cc873997bec';
const WEEK = 11;
const YEAR = 2026;

const allergens = [
  { name: 'CYPRESS',  name_sk: 'Cypruštek', level: 'very_high', index: 5 },
  { name: 'POPLAR',   name_sk: 'Topoľ',     level: 'high',      index: 4 },
  { name: 'ALDER',    name_sk: 'Jelša',      level: 'low',       index: 1 },
  { name: 'HAZEL',    name_sk: 'Lieska',     level: 'low',       index: 1 },
  { name: 'OAK',      name_sk: 'Dub',        level: 'low',       index: 1 },
  { name: 'ASH',      name_sk: 'Jaseň',      level: 'low',       index: 1 },
  { name: 'WILLOW',   name_sk: 'Vŕba',       level: 'low',       index: 1 },
  { name: 'ELM',      name_sk: 'Brest',      level: 'low',       index: 1 },
];

const allergensJson = JSON.stringify(allergens).replace(/'/g, "''");

const sql = `
INSERT INTO pollen_data (user_id, week_number, year, source, allergens)
VALUES ('${USER_ID}', ${WEEK}, ${YEAR}, 'uvzsr', '${allergensJson}')
ON CONFLICT(user_id, week_number, year, source) DO UPDATE SET
  allergens = excluded.allergens, fetched_at = datetime('now');
`;

const tmpFile = join(tmpdir(), 'pollen-seed.sql');
writeFileSync(tmpFile, sql, 'utf8');

console.log(`Vkladám dáta: týždeň ${WEEK}/${YEAR}, ${allergens.length} alergénov`);
execSync(`npx wrangler d1 execute pollen-diary-db --remote --file="${tmpFile}"`, {
  stdio: 'inherit',
  cwd: process.cwd(),
});

unlinkSync(tmpFile);
console.log('Hotovo!');
