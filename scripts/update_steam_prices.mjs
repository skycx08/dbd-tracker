import fs from 'node:fs';

const DATA_PATH = 'data.js';
const raw = fs.readFileSync(DATA_PATH, 'utf8');
const match = raw.match(/const\s+DATA\s*=\s*(\{[\s\S]*\})\s*;?/);
if (!match) throw new Error('Formato de data.js não reconhecido.');

const data = JSON.parse(match[1]);
const today = new Date().toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function extractAppId(url) {
  if (!url) return null;
  const m = String(url).match(/\/app\/(\d+)/);
  return m ? m[1] : null;
}

let updatedCount = 0;

for (const dlc of data.dlcs) {
  if (dlc.type === 'Gratuito') continue;
  const appId = extractAppId(dlc.url);
  if (!appId) continue;

  try {
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=br&l=portuguese`,
      { headers: { 'User-Agent': 'dbd-collection-tracker-bot/1.0' } }
    );
    if (!res.ok) continue;
    const json = await res.json();
    const entry = json?.[appId];
    if (!entry || !entry.success || !entry.data) continue;

    const info = entry.data;
    const po = info.price_overview;
    if (!po) {
      if (info.is_free) {
        dlc.price = 0;
        dlc.disc = 0;
        dlc.final = 0;
        dlc.avail = true;
      }
      continue;
    }

    const price = Math.round(po.initial) / 100;
    const finalPrice = Math.round(po.final) / 100;
    const disc = (Number(po.discount_percent) || 0) / 100;

    if (
      dlc.price !== price ||
      dlc.final !== finalPrice ||
      dlc.disc !== disc ||
      dlc.avail !== true
    ) {
      dlc.price = price;
      dlc.final = finalPrice;
      dlc.disc = disc;
      dlc.avail = true;
      updatedCount++;
    }

    if (dlc.minPrice == null || finalPrice < dlc.minPrice) {
      dlc.minPrice = finalPrice;
      dlc.maxDisc = disc;
      dlc.minDate = today;
    }
  } catch (err) {
    console.warn(`Falha ao consultar ${dlc.name} (${appId}):`, err.message);
  }

  await sleep(350);
}

const nextContent = `// Atualizado automaticamente via GitHub Actions (${today})\nconst DATA = ${JSON.stringify(data, null, 2)};\n`;
if (nextContent !== raw) {
  fs.writeFileSync(DATA_PATH, nextContent, 'utf8');
  console.log(`data.js atualizado (${updatedCount} DLCs alteradas).`);
} else {
  console.log('Nenhuma alteração de preço detectada.');
}
