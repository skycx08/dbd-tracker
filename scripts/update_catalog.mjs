import fs from 'node:fs';

const BASE = 'https://dbd.tricky.lol/api';
const HEADERS = { 'User-Agent': 'dbd-collection-tracker-bot/1.0', Accept: 'application/json' };

const stripHtml = (s = '') =>
  String(s || '')
    .replace(/<br\s*\/?>/gi, ' · ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

async function fetchEndpoint(name) {
  const res = await fetch(`${BASE}/${name}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const json = await res.json();
  const entries = Array.isArray(json)
    ? json.map((v, i) => [v.id || String(i), v])
    : Object.entries(json || {});

  return entries.map(([id, v]) => ({
    id,
    name: v.name || id,
    description: stripHtml(v.description || ''),
    rarity: v.rarity || '',
    role: v.role || v.type || '',
    parent: Array.isArray(v.parents) ? v.parents.join(', ') : (v.item_type || v.killer || ''),
  }));
}

const [items, addons, offerings] = await Promise.all([
  fetchEndpoint('items'),
  fetchEndpoint('addons'),
  fetchEndpoint('offerings'),
]);

const out = {
  updatedAt: new Date().toISOString().slice(0, 10),
  items,
  addons,
  offerings,
};

fs.writeFileSync('catalog.json', JSON.stringify(out, null, 2), 'utf8');
console.log(`catalog.json gerado: ${items.length} itens, ${addons.length} add-ons, ${offerings.length} oferendas.`);