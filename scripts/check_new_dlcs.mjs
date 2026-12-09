import fs from 'node:fs';

const raw = fs.readFileSync('data.js', 'utf8');
const match = raw.match(/const\s+DATA\s*=\s*(\{[\s\S]*\})\s*;?/);
if (!match) throw new Error('Formato de data.js não reconhecido.');

const data = JSON.parse(match[1]);
const knownIds = new Set(
  data.dlcs
    .map((d) => String(d.url || '').match(/\/app\/(\d+)/)?.[1])
    .filter(Boolean)
);
const IGNORED_APPIDS = new Set([
  '492140',
  '5348550',
]);
const res = await fetch(
  'https://store.steampowered.com/api/appdetails?appids=381210&cc=br&l=portuguese',
  { headers: { 'User-Agent': 'dbd-collection-tracker-bot/1.0' } }
);
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const json = await res.json();
const steamDlcs = json?.['381210']?.data?.dlc || [];
const missing = steamDlcs.filter(
  (id) => !knownIds.has(String(id)) && !IGNORED_APPIDS.has(String(id))
);

const out = { missingCount: missing.length, missing };
fs.writeFileSync('missing_dlcs_report.json', JSON.stringify(out, null, 2));
console.log(`DLCs na Steam não cadastradas no data.js: ${missing.length}`, missing);
