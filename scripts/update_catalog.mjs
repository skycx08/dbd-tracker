import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://dbd.tricky.lol/api';
const WIKI_IMG = 'https://deadbydaylight.wiki.gg/images';
const WIKI_API = 'https://deadbydaylight.wiki.gg/api.php';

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
  return `${WIKI_IMG}/${encodeURIComponent(capitalized)}.png`;
}

function toCamel(name) {
  const words = String(name || '')
    .replace(/['’"]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '';
  return words[0].toLowerCase() + words.slice(1).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}

function cleanList(rawMap) {
  const out = [];
  for (const [id, entry] of Object.entries(rawMap || {})) {
    if (!entry || typeof entry !== 'object') continue;
    const name = String(entry.name || '').trim();
    const parent = Array.isArray(entry.parent) ? entry.parent.join(', ') : String(entry.parent || '');
    if (!name) continue;
    if (parent === 'DISABLED' || name.startsWith('@#') || name.startsWith('Item_Camper_')) continue;
    const desc = String(entry.description || '')
      .replace(/<br\s*\/?>/gi, ' · ')
      .replace(/<[^>]+>/g, '')
      .replace(/([.!?:;])([A-Z])/g, '$1 $2')
      .replace(/,([A-Za-z])/g, ', $1')
      .replace(/(\s*·\s*)+/g, ' · ')
      .replace(/\s+/g, ' ')
      .trim();
    out.push({
      id,
      name,
      description: desc,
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

async function headOk(url) {
  try {
    const r = await fetch(url, { method: 'HEAD' });
    return r.ok;
  } catch {
    return false;
  }
}

async function mapPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await fn(cur);
    }
  });
  await Promise.all(workers);
}

async function resolveMissingViaWikiApi(entries, category) {
  const prefixMap = {
    items: ['IconItems_', 'IconPowers_', 'FulliconItems_', 'FulliconPowers_'],
    addons: ['IconAddon_', 'FulliconAddon_', 'Icons_Addon_'],
    offerings: ['IconFavors_', 'IconsFavors_', 'FulliconFavors_'],
  };
  const prefixes = prefixMap[category] || ['Icon'];

  // Step 1: Test current URL + quick filename candidates
  const stillMissing = [];
  await mapPool(entries, 20, async (e) => {
    if (e.image && (await headOk(e.image))) return;
    const camel = toCamel(e.name);
    const candidates = [];
    if (e.image) {
      const fn = e.image.split('/').pop() || '';
      if (fn.startsWith('Icon')) candidates.push(`${WIKI_IMG}/Full${fn.charAt(0).toLowerCase()}${fn.slice(1)}`);
      if (fn.startsWith('IconsFavors_')) candidates.push(`${WIKI_IMG}/${fn.replace('IconsFavors_', 'IconFavors_')}`);
      if (fn.startsWith('IconFavors_')) candidates.push(`${WIKI_IMG}/${fn.replace('IconFavors_', 'IconsFavors_')}`);
    }
    if (camel) {
      for (const p of prefixes) candidates.push(`${WIKI_IMG}/${p}${camel}.png`);
    }
    for (const c of candidates) {
      if (await headOk(c)) {
        e.image = c;
        return;
      }
    }
    stillMissing.push(e);
  });

  if (!stillMissing.length) return 0;

  // Step 2: Batch-query Wiki API (up to 40 titles per request) for remaining entries
  for (let i = 0; i < stillMissing.length; i += 40) {
    const batch = stillMissing.slice(i, i + 40);
    const titles = batch.map((e) => e.name.replace(/ /g, '_')).join('|');
    try {
      const res = await fetch(
        `${WIKI_API}?action=query&titles=${encodeURIComponent(titles)}&prop=images&imlimit=500&redirects=1&format=json`
      );
      if (!res.ok) continue;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      const normMap = new Map();
      for (const n of data?.query?.normalized || []) normMap.set(n.from, n.to);
      for (const r of data?.query?.redirects || []) normMap.set(r.from, r.to);

      const pageByTitle = new Map();
      for (const pg of pages) {
        if (pg.title && Array.isArray(pg.images)) {
          pageByTitle.set(pg.title.toLowerCase(), pg.images.map((im) => im.title.replace(/^File:/i, '').replace(/ /g, '_')));
        }
      }

      for (const e of batch) {
        let t = e.name;
        if (normMap.has(t)) t = normMap.get(t);
        if (normMap.has(t)) t = normMap.get(t);
        const imgs = pageByTitle.get(t.toLowerCase()) || [];
        const match = imgs.find((fn) => prefixes.some((p) => fn.toLowerCase().startsWith(p.toLowerCase())))
          || imgs.find((fn) => /^(Icon|Fullicon)/i.test(fn) && !/^IconHelp/i.test(fn));
        if (match) {
          e.image = `${WIKI_IMG}/${encodeURIComponent(match)}`;
        }
      }
    } catch {
      /* ignore batch failure */
    }
  }
  return stillMissing.length;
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

  console.log('Verificando imagens na deadbydaylight.wiki.gg...');
  await resolveMissingViaWikiApi(catalog.items, 'items');
  await resolveMissingViaWikiApi(catalog.addons, 'addons');
  await resolveMissingViaWikiApi(catalog.offerings, 'offerings');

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
