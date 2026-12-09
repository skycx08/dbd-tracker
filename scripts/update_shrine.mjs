import fs from 'node:fs';

const SHRINE_API = 'https://dbd.tricky.lol/api/shrine';
const PERKS_API = 'https://dbd.tricky.lol/api/perks';

const headers = { 'User-Agent': 'dbd-collection-tracker-bot/1.0' };
const shrineRes = await fetch(SHRINE_API, { headers });
if (!shrineRes.ok) throw new Error(`Falha ao consultar Shrine: HTTP ${shrineRes.status}`);
const shrine = await shrineRes.json();

let perksCatalog = {};
try {
  const perksRes = await fetch(PERKS_API, { headers });
  if (perksRes.ok) perksCatalog = await perksRes.json();
} catch {
  /* fallback apenas com IDs caso /api/perks falhe */
}

const rawPerks = Array.isArray(shrine?.perks) ? shrine.perks : [];
const perks = rawPerks.map((item) => {
  const pid = typeof item === 'string' ? item : item?.id || '';
  const meta = perksCatalog?.[pid] || {};
  return {
    id: pid,
    name: meta?.name || (typeof item === 'object' && item?.name) || pid,
    shards: typeof item === 'object' && Number(item?.shards) ? Number(item.shards) : 2000,
  };
});

const out = {
  updatedAt: new Date().toISOString(),
  start: shrine?.start ?? null,
  end: shrine?.end ?? null,
  perks,
};

const prev = fs.existsSync('shrine.json') ? fs.readFileSync('shrine.json', 'utf8') : '';
const next = JSON.stringify(out, null, 2) + '\n';
if (prev !== next) {
  fs.writeFileSync('shrine.json', next, 'utf8');
  console.log(`shrine.json atualizado (${perks.length} perks).`);
} else {
  console.log('Sem alterações em shrine.json.');
}
