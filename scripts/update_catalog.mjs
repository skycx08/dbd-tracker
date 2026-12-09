import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://dbd.tricky.lol/api';

function normalizeImage(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  let base = s.split('/').pop() || '';
  if (!base) return '';
  base = base
    .replace(/\.(png|webp|jpg|jpeg)$/i, '')
    .replace(/^T_UI_hud_umg_survivorMagicItems_/i, 'iconItems_')
    .replace(/^T_(?:UI_)?/i, '')
    .replace(/^Icons_Addon_/i, 'iconAddon_');
  const capitalized = base.charAt(0).toUpperCase() + base.slice(1);
  return `https://deadbydaylight.wiki.gg/images/${encodeURIComponent(capitalized)}.png`;
}

function cleanList(rawMap) {
  const out = [];
  for (const [id, entry] of Object.entries(rawMap || {})) {
    if (!entry || typeof entry !== 'object') continue;
    const name = String(entry.name || '').trim();
    const parent = Array.isArray(entry.parent) ? entry.parent.join(', ') : String(entry.parent || '');
    if (!name) continue;
    if (parent === 'DISABLED' || name.startsWith('@#') || name.startsWith('Item_Camper_')) continue;
    out.push({
      id,
      name,
      description: String(entry.description || '').replace(/<br\s*\/?>/gi, ' · ').replace(/<[^>]+>/g, '').replace(/([.!?:;])([A-Z])/g, '$1 $2').replace(/,([A-Za-z])/g, ', $1').replace(/(\s*·\s*)+/g, ' · ').replace(/\s+/g, ' ').trim(),
      rarity: String(entry.rarity || 'none').toLowerCase(),
      role: String(entry.role || 'none').toLowerCase(),
      parent,
      image: normalizeImage(entry.image),
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b, 'en'));
}

async function fetchJson(endpoint) {
  const res = await fetch(`${BASE}/${endpoint}`, {
    headers: { 'User-Agent': 'dbd-collection-tracker-catalog-updater' },
  });
  if (!res.ok) throw new Error(`${endpoint}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const [items, addons, offerings] = await Promise.all([
    fetchJson('items'),
    fetchJson('addons'),
    fetchJson('offerings'),
  ]);

  const catalog = {
    updatedAt: new Date().toISOString().slice(0, 10),
    items: cleanList(items),
    addons: cleanList(addons),
    offerings: cleanList(offerings),
  };

  const outPath = path.resolve(process.cwd(), 'catalog.json');
  await fs.writeFile(outPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  console.log(
    `catalog.json atualizado: ${catalog.items.length} itens, ${catalog.addons.length} add-ons, ${catalog.offerings.length} oferendas.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
