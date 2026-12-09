'use strict';

const STORAGE_KEY = 'dbd-collection-tracker-v1';
const LEGACY_KEY = 'dbd-tracker-v1';

const $ = (s) => document.querySelector(s);
const esc = (v = '') =>
  String(v ?? '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[m]));
const fmtN = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
const fmtR = (n) =>
  (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const defaults = () => ({
  owned: {},
  perks: {},
  prestige: {},
  dlcs: {},
  wishlist: {},
  perkWishlist: {},
  redeemedCodes: {},
  cart: [], // [{ kind: 'char'|'dlc', id: string, currency: 'AC'|'IS'|'BRL' }]
  builds: [], // [{ id, name, role, charId, perks: [en1..en4], note, createdAt }]
  settings: {
    ac: DATA.settings?.ac ?? 0,
    is_: DATA.settings?.is_ ?? 0,
    discAC: DATA.settings?.discAC ?? 0,
    discIS: DATA.settings?.discIS ?? 0.5,
    lang: DATA.settings?.lang ?? 'pt',
    hasBase: DATA.settings?.hasBase ?? true,
    img: true,
    perksAuto: true,
    bpDaily: 250000,
  },
});

function normalizePerksMap(rawPerks) {
  const out = {};
  if (!rawPerks || typeof rawPerks !== 'object') return out;
  for (const [cid, val] of Object.entries(rawPerks)) {
    if (Array.isArray(val)) {
      out[cid] = [!!val[0], !!val[1], !!val[2]];
    } else if (val && typeof val === 'object') {
      out[cid] = [!!(val[0] || val['0']), !!(val[1] || val['1']), !!(val[2] || val['2'])];
    }
  }
  return out;
}

function normalizeState(parsed) {
  const d = defaults();
  const s = (parsed && typeof parsed.settings === 'object' && parsed.settings) || {};
  const mergedSettings = {
    ...d.settings,
    ...s,
    ac: Number.isFinite(Number(s.ac)) ? Number(s.ac) : d.settings.ac,
    is_: Number.isFinite(Number(s.is_)) ? Number(s.is_) : (Number.isFinite(Number(s.is)) ? Number(s.is) : d.settings.is_),
    lang: s.lang || s.language || d.settings.lang,
    bpDaily: Number.isFinite(Number(s.bpDaily)) && Number(s.bpDaily) > 0 ? Number(s.bpDaily) : d.settings.bpDaily,
  };
  return {
    ...d,
    ...(parsed || {}),
    owned: (parsed && typeof parsed.owned === 'object' && !Array.isArray(parsed.owned) && parsed.owned) || {},
    perks: normalizePerksMap(parsed && parsed.perks),
    prestige: (parsed && typeof parsed.prestige === 'object' && !Array.isArray(parsed.prestige) && parsed.prestige) || {},
    dlcs: (parsed && typeof parsed.dlcs === 'object' && !Array.isArray(parsed.dlcs) && parsed.dlcs) || {},
    wishlist: (parsed && typeof parsed.wishlist === 'object' && !Array.isArray(parsed.wishlist) && parsed.wishlist) || {},
    perkWishlist: (parsed && typeof parsed.perkWishlist === 'object' && !Array.isArray(parsed.perkWishlist) && parsed.perkWishlist) || {},
    redeemedCodes: (parsed && typeof parsed.redeemedCodes === 'object' && !Array.isArray(parsed.redeemedCodes) && parsed.redeemedCodes) || {},
    cart: Array.isArray(parsed && parsed.cart) ? parsed.cart : [],
    builds: Array.isArray(parsed && parsed.builds) ? parsed.builds : [],
    settings: mergedSettings,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (raw) return normalizeState(JSON.parse(raw));
  } catch (e) {
    /* localStorage indisponível ou corrompido */
  }
  return defaults();
}

let state = loadState();
let currentPage = 'inicio';
let charFilters = { q: '', owned: 'all', lic: 'all', prestige: 'all', sort: 'name' };
let dlcFilters = { q: '', type: 'all', owned: 'all', deal: 'all', wishOnly: false };
let priceFilters = { q: '', type: 'all', status: 'all', scope: 'all', wishOnly: false };
let perkFilters = { q: '', role: 'all', owned: 'all', sort: 'char' };
let buildDraft = { role: 'Survivor', onlyOwned: true, name: '', charId: '', note: '', perks: ['', '', '', ''] };
let buildListFilter = { q: '', role: 'all' };
let shrineData = { updatedAt: '', start: null, end: null, perks: [] };
let codeFilters = { q: '', cat: 'all', status: 'all', showExpired: false };
let catalogFilters = { tab: 'items', q: '', role: 'all', origin: 'all', rarity: 'all', page: 1, perPage: 30 };
let catalogData = (typeof EMBEDDED_CATALOG !== 'undefined' && EMBEDDED_CATALOG) ? EMBEDDED_CATALOG : { updatedAt: '', items: [], addons: [], offerings: [] };
let codesData = {"updatedAt": "2026-12-09", "codes": [{"code": "SANTACLOWNBNR", "reward": "Banner Santa's Best Effort", "category": "Cosmético", "expires": "2026-12-31"}, {"code": "HARTSHORNE", "reward": "Amuleto Bunny Ride", "category": "Cosmético", "expires": "2027-01-01"}, {"code": "DBDDY", "reward": "200.000 Bloodpoints", "category": "Bloodpoints", "expires": "2026-12-31"}, {"code": "DBDXHS", "reward": "200.000 Bloodpoints", "category": "Bloodpoints", "expires": "2026-12-31"}, {"code": "DBDXHH", "reward": "200.000 Bloodpoints", "category": "Bloodpoints", "expires": "2026-12-31"}, {"code": "ROADTRIP", "reward": "Torso Dark Bomber (Shane Wiigwaas)", "category": "Cosmético", "expires": "2027-10-01"}, {"code": "IFLOOKSCOULDCHILL", "reward": "Cosméticos Olhos Gelados (Killers originais)", "category": "Cosmético", "expires": null}, {"code": "REDDIT1MIL", "reward": "Insígnia Corvo 8-bit", "category": "Cosmético", "expires": null}, {"code": "WARRIORPUPPERS", "reward": "Amuleto Warrior Puppers", "category": "Cosmético", "expires": null}, {"code": "LETSROLL", "reward": "Amuleto Miniatura de Dwight", "category": "Cosmético", "expires": null}, {"code": "PRIDE", "reward": "Amuleto Bandeira Arco-Íris", "category": "Orgulho", "expires": null}, {"code": "PRIDE2022", "reward": "Amuleto Bandeira do Orgulho 2022", "category": "Orgulho", "expires": null}, {"code": "CAWCAW", "reward": "Amuleto Penas do Orgulho", "category": "Orgulho", "expires": null}, {"code": "KINDRD", "reward": "Amuleto Olhar do Orgulho", "category": "Orgulho", "expires": null}, {"code": "BDGPRIDE", "reward": "Insígnia Jogador Orgulhoso", "category": "Orgulho", "expires": null}, {"code": "BDGPRG", "reward": "Insígnia Orgulho do Progresso", "category": "Orgulho", "expires": null}, {"code": "BDGL", "reward": "Insígnia Orgulho WLW", "category": "Orgulho", "expires": null}, {"code": "BDGM", "reward": "Insígnia Orgulho MLM", "category": "Orgulho", "expires": null}, {"code": "BDGB", "reward": "Insígnia Orgulho Bissexual", "category": "Orgulho", "expires": null}, {"code": "BDGP", "reward": "Insígnia Orgulho Pansexual", "category": "Orgulho", "expires": null}, {"code": "BDGT", "reward": "Insígnia Orgulho Trans", "category": "Orgulho", "expires": null}, {"code": "BDGGQ", "reward": "Insígnia Orgulho Genderqueer", "category": "Orgulho", "expires": null}, {"code": "BDGGF", "reward": "Insígnia Orgulho Genderfluid", "category": "Orgulho", "expires": null}, {"code": "BDGNB", "reward": "Insígnia Orgulho Não-Binário", "category": "Orgulho", "expires": null}, {"code": "BDGIS", "reward": "Insígnia Orgulho Intersex", "category": "Orgulho", "expires": null}, {"code": "BDGAG", "reward": "Insígnia Orgulho Agênero", "category": "Orgulho", "expires": null}, {"code": "BDG2S", "reward": "Insígnia Orgulho Dois Espíritos", "category": "Orgulho", "expires": null}, {"code": "BDGPA", "reward": "Insígnia Orgulho Poliamoroso", "category": "Orgulho", "expires": null}, {"code": "BDGAS", "reward": "Insígnia Orgulho Assexual", "category": "Orgulho", "expires": null}, {"code": "BDGAR", "reward": "Insígnia Orgulho Aromântico", "category": "Orgulho", "expires": null}, {"code": "BDGDM", "reward": "Insígnia Orgulho Demissexual", "category": "Orgulho", "expires": null}, {"code": "FLAGL", "reward": "Amuleto Bandeira Lésbica", "category": "Orgulho", "expires": null}, {"code": "MFLAG", "reward": "Amuleto Bandeira MLM", "category": "Orgulho", "expires": null}, {"code": "FLAGB", "reward": "Amuleto Bandeira Bissexual", "category": "Orgulho", "expires": null}, {"code": "FLAGP", "reward": "Amuleto Bandeira Pansexual", "category": "Orgulho", "expires": null}, {"code": "FLAGT", "reward": "Amuleto Bandeira Transgênero", "category": "Orgulho", "expires": null}, {"code": "ISFLAG", "reward": "Amuleto Bandeira Intersex", "category": "Orgulho", "expires": null}, {"code": "AFLAGG", "reward": "Amuleto Bandeira Agênero", "category": "Orgulho", "expires": null}, {"code": "GFLAGF", "reward": "Amuleto Bandeira Genderfluid", "category": "Orgulho", "expires": null}, {"code": "NBFLAG", "reward": "Amuleto Bandeira Não-Binária", "category": "Orgulho", "expires": null}, {"code": "GFLAGQ", "reward": "Amuleto Bandeira Genderqueer", "category": "Orgulho", "expires": null}, {"code": "AFLAGS", "reward": "Amuleto Bandeira Assexual", "category": "Orgulho", "expires": null}, {"code": "POLYFLAG", "reward": "Amuleto Bandeira Poliamorosa", "category": "Orgulho", "expires": null}, {"code": "DEMISFLAG", "reward": "Amuleto Bandeira Demissexual", "category": "Orgulho", "expires": null}, {"code": "AROMFLAG", "reward": "Amuleto Bandeira Aromântica", "category": "Orgulho", "expires": null}, {"code": "TWOSFLAG", "reward": "Amuleto Bandeira Dois Espíritos", "category": "Orgulho", "expires": null}]};

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    /* ignore */
  }
}

const S = () => state.settings;
const getChars = () => DATA.chars;
const getDlcs = () => DATA.dlcs;
const getById = () => Object.fromEntries(getChars().map((c) => [c.id, c]));
const getDlcById = () => Object.fromEntries(getDlcs().map((d) => [d.id, d]));

const charName = (c) => (S().lang === 'pt' && c.namePt ? c.namePt : c.name);
const wikiUrl = (title) => `https://deadbydaylight.wiki.gg/wiki/${encodeURIComponent(String(title || '').replace(/ /g, '_'))}`;
const perkName = (c, i) =>
  S().lang === 'pt' && c.perksPt && c.perksPt[i] ? c.perksPt[i] : c.perks[i];
const dlcNames = (c) => { const dm = getDlcById(); return (c.dlcs || []).map((id) => dm[id]?.name).filter(Boolean); };
const isOwned = (c) => (c.base ? !!S().hasBase : !!state.owned[c.id]);
const acCost = (c) => (c.avail ? (Number(c.ac) || 0) * (1 - (Number(S().discAC) || 0)) : 0);
const isCost = (c) =>
  c.avail && c.is_ != null ? (Number(c.is_) || 0) * (1 - (Number(S().discIS) || 0)) : null;

/* ---------- Toast & Modal ---------- */
let toastTimer = null;
function showToast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2800);
}

let modalAction = null;
function openModal({ title, body, confirmText = 'Confirmar', danger = false, onConfirm }) {
  $('#modal-title').textContent = title;
  $('#modal-body').textContent = body;
  const btn = $('#modal-confirm');
  btn.textContent = confirmText;
  btn.classList.toggle('danger-btn', danger);
  btn.classList.toggle('primary-btn', !danger);
  modalAction = onConfirm;
  $('#modal-backdrop').hidden = false;
}

function closeModal() {
  $('#modal-backdrop').hidden = true;
  modalAction = null;
}

$('#modal-cancel').addEventListener('click', closeModal);
$('#modal-backdrop').addEventListener('click', (e) => {
  if (e.target.id === 'modal-backdrop') closeModal();
});
$('#modal-confirm').addEventListener('click', () => {
  const fn = modalAction;
  closeModal();
  if (typeof fn === 'function') fn();
});

/* ---------- DP Otimizador de Pacotes de AC ---------- */
function minPacks(need) {
  if (need <= 0) return { cost: 0, counts: {}, ac: 0 };
  const packs = DATA.packs.map((p) => ({ ...p, cents: Math.round(p.price * 100) }));
  const max = Math.max(...packs.map((p) => p.ac));
  const lim = Math.ceil(need) + max;
  const best = new Array(lim + 1).fill(Infinity);
  const pick = new Array(lim + 1).fill(-1);
  best[0] = 0;

  for (let n = 1; n <= lim; n++) {
    for (let i = 0; i < packs.length; i++) {
      const p = packs[i];
      const from = Math.max(0, n - p.ac);
      if (best[from] + p.cents < best[n]) {
        best[n] = best[from] + p.cents;
        pick[n] = i;
      }
    }
  }

  let n = Math.ceil(need);
  for (let k = n; k <= lim; k++) {
    if (best[k] < best[n]) n = k;
  }

  const total = n;
  const counts = {};
  const cost = best[n] / 100;
  while (n > 0 && pick[n] >= 0) {
    const p = packs[pick[n]];
    counts[p.id] = (counts[p.id] || 0) + 1;
    n = Math.max(0, n - p.ac);
  }
  return { cost, counts, ac: total };
}

function bestRate() {
  return Math.min(...DATA.packs.map((p) => p.price / p.ac));
}

/* ---------- Totais Globais e Por Escopo ---------- */
function computeTotals(scope = 'all') {
  const all = scope === 'all' ? getChars() : getChars().filter((c) => c.type === scope);
  const sur = getChars().filter((c) => c.type === 'Survivor');
  const kil = getChars().filter((c) => c.type === 'Killer');
  const ownedList = all.filter(isOwned);
  const ownedCount = ownedList.length;
  const surOwned = sur.filter(isOwned).length;
  const kilOwned = kil.filter(isOwned).length;

  let perksUnlocked = 0;
  let p1Count = 0;
  let p3Count = 0;
  for (const c of all) {
    const p = state.perks[c.id];
    if (Array.isArray(p)) perksUnlocked += p.filter(Boolean).length;
    else if (p && typeof p === 'object') perksUnlocked += [p[0], p[1], p[2]].filter(Boolean).length;
    const pr = Number(state.prestige[c.id]) || 0;
    if (isOwned(c)) {
      if (pr >= 1) p1Count++;
      if (pr >= 3) p3Count++;
    }
  }

  const missingAll = all.filter((c) => !isOwned(c));
  const missingAvail = missingAll.filter((c) => !c.base && c.avail);
  const missingUnavail = missingAll.filter((c) => !c.base && !c.avail);
  const missingIS = missingAvail.filter((c) => isCost(c) != null);
  const missingACOnly = missingAvail.filter((c) => isCost(c) == null);

  const acAll = missingAvail.reduce((s, c) => s + acCost(c), 0);
  const isNeed = missingAvail.reduce((s, c) => s + (isCost(c) ?? 0), 0);
  const acMixed = missingAvail.reduce((s, c) => s + (isCost(c) == null ? acCost(c) : 0), 0);

  const faltaAcAll = Math.max(0, Math.ceil(acAll - S().ac));
  const faltaAcMixed = Math.max(0, Math.ceil(acMixed - S().ac));
  const faltaIS = Math.max(0, Math.ceil(isNeed - S().is_));

  const wishMissing = missingAvail.filter((c) => !!state.wishlist[c.id]);
  const wishAC = wishMissing.reduce((s, c) => s + (isCost(c) == null ? acCost(c) : 0), 0);
  const wishIS = wishMissing.reduce((s, c) => s + (isCost(c) ?? 0), 0);

  return {
    scope,
    total: all.length,
    ownedCount,
    surOwned,
    surTotal: sur.length,
    kilOwned,
    kilTotal: kil.length,
    perksUnlocked,
    perksTotal: all.length * 3,
    p1Count,
    p3Count,
    missingAll,
    missingAvail,
    missingUnavail,
    missingIS,
    missingACOnly,
    acAll,
    isNeed,
    acMixed,
    faltaAcAll,
    faltaAcMixed,
    faltaIS,
    isLevelsEst: Math.ceil(faltaIS / 300),
    wishCount: wishMissing.length,
    wishAC,
    wishIS,
    packsAll: minPacks(faltaAcAll),
    packsMixed: minPacks(faltaAcMixed),
  };
}

function recommendDLCs(scope = 'all') {
  const rate = bestRate();
  const candidates = getDlcs()
    .filter((d) => !state.dlcs[d.id] && d.avail)
    .map((d) => {
      const eff = d.final != null ? d.final : (typeof d.price === 'number' ? d.price : null);
      if (eff == null || eff <= 0) return null;
      const ch = (d.chars || [])
        .map((id) => getById()[id])
        .filter((c) => c && !isOwned(c) && (scope === 'all' || c.type === scope));
      if (!ch.length) return null;
      const eqAC = ch.reduce((s, c) => s + acCost(c), 0) * rate;
      const savings = eqAC - eff;
      if (savings <= 0.5) return null;
      return {
        dlc: d,
        eff,
        missingChars: ch,
        costPerChar: eff / ch.length,
        eqAC,
        savings,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.costPerChar - b.costPerChar || b.savings - a.savings);

  const picked = [];
  const covered = new Set();
  for (const item of candidates) {
    const fresh = item.missingChars.filter((c) => !covered.has(c.id));
    if (!fresh.length) continue;
    const eqFresh = fresh.reduce((s, c) => s + acCost(c), 0) * rate;
    if (eqFresh - item.eff <= 0.5) continue;
    fresh.forEach((c) => covered.add(c.id));
    picked.push({
      ...item,
      freshChars: fresh,
      freshSavings: eqFresh - item.eff,
    });
    if (picked.length >= 6) break;
  }
  return picked;
}

/* ---------- Bloodpoints & Santuário ---------- */
const BP_PER_PRESTIGE = 1100000; // ~1,1M BP médio por nível de prestígio (lvl 1-50)
function computeBloodpoints(scope = 'all') {
  const chars = scope === 'all' ? getChars() : getChars().filter((c) => c.type === scope);
  const ownedChars = chars.filter(isOwned);
  const needP1 = ownedChars.filter((c) => (Number(state.prestige[c.id]) || 0) < 1);
  const needP3 = ownedChars.filter((c) => (Number(state.prestige[c.id]) || 0) < 3);

  const bpP1 = needP1.length * BP_PER_PRESTIGE;
  const bpP3 = needP3.reduce((s, c) => s + Math.max(0, 3 - (Number(state.prestige[c.id]) || 0)) * BP_PER_PRESTIGE, 0);

  const wishOwned = ownedChars.filter((c) => !!state.wishlist[c.id]);
  const bpWishP1 = wishOwned.filter((c) => (Number(state.prestige[c.id]) || 0) < 1).length * BP_PER_PRESTIGE;
  const bpWishP3 = wishOwned.reduce((s, c) => s + Math.max(0, 3 - (Number(state.prestige[c.id]) || 0)) * BP_PER_PRESTIGE, 0);

  const daily = Math.max(1000, Number(S().bpDaily) || 250000);
  return {
    needP1Count: needP1.length,
    needP3Count: needP3.length,
    bpP1,
    bpP3,
    daysP1: Math.ceil(bpP1 / daily),
    daysP3: Math.ceil(bpP3 / daily),
    wishCount: wishOwned.length,
    bpWishP1,
    bpWishP3,
    daysWishP1: Math.ceil(bpWishP1 / daily),
    daysWishP3: Math.ceil(bpWishP3 / daily),
    daily,
  };
}

function getShrineCandidates(scope = 'all') {
  const chars = scope === 'all' ? getChars() : getChars().filter((c) => c.type === scope);
  return chars
    .filter((c) => !isOwned(c) && c.avail && !c.base)
    .map((c) => {
      const p = state.perks[c.id] || [false, false, false];
      const havePerks = [0, 1, 2].filter((i) => !!p[i]).length;
      if (havePerks === 0 || havePerks === 3) return null;
      const missingPerks = 3 - havePerks;
      const shrineIS = missingPerks * 2000;
      const charIS = isCost(c);
      const charAC = acCost(c);
      let advice = '';
      if (charIS != null) {
        advice = shrineIS < charIS ? `Santuário economiza ${fmtN(charIS - shrineIS)} IS` : `Personagem (${fmtN(charIS)} IS) compensa mais`;
      } else {
        advice = `Economiza ${fmtN(charAC)} AC esperando ${missingPerks} perk(s) no Santuário`;
      }
      return { char: c, havePerks, missingPerks, shrineIS, charIS, charAC, advice };
    })
    .filter(Boolean);
}

/* ---------- Views ---------- */
function renderOverview() {
  const t = computeTotals('all');
  const pct = t.total ? Math.round((t.ownedCount / t.total) * 100) : 0;
  const p1Pct = t.ownedCount ? Math.round((t.p1Count / t.ownedCount) * 100) : 0;
  const p3Pct = t.ownedCount ? Math.round((t.p3Count / t.ownedCount) * 100) : 0;
  const econ = Math.max(0, t.packsAll.cost - t.packsMixed.cost);

  return `
    <div class="stats">
      <article class="stat">
        <div class="stat-label">Personagens adquiridos</div>
        <div class="stat-value">${t.ownedCount}<small class="muted-txt" style="font-size:16px"> / ${t.total}</small></div>
        <div class="stat-sub">${t.missingAll.length} faltando (${t.missingUnavail.length} indisponíveis)</div>
      </article>
      <article class="stat">
        <div class="stat-label">Progresso da coleção</div>
        <div class="stat-value">${pct}%</div>
        <div class="progress-track"><div style="width:${pct}%"></div></div>
      </article>
      <article class="stat">
        <div class="stat-label">Survivors</div>
        <div class="stat-value">${t.surOwned}<small class="muted-txt" style="font-size:16px"> / ${t.surTotal}</small></div>
        <div class="stat-sub">${t.surTotal - t.surOwned} a obter</div>
      </article>
      <article class="stat">
        <div class="stat-label">Killers</div>
        <div class="stat-value">${t.kilOwned}<small class="muted-txt" style="font-size:16px"> / ${t.kilTotal}</small></div>
        <div class="stat-sub">${t.kilTotal - t.kilOwned} a obter</div>
      </article>
    </div>

    <div class="stats stats-3">
      <article class="stat">
        <div class="stat-label">Auric Cells (estratégia mista)</div>
        <div class="stat-value gold">${fmtN(t.acMixed)}</div>
        <div class="stat-sub">Saldo ${fmtN(S().ac)} · faltam ${fmtN(t.faltaAcMixed)} AC</div>
      </article>
      <article class="stat">
        <div class="stat-label">Iridescent Shards necessários</div>
        <div class="stat-value iri">${fmtN(t.isNeed)}</div>
        <div class="stat-sub">Saldo ${fmtN(S().is_)} · faltam ${fmtN(t.faltaIS)} IS (~${fmtN(t.isLevelsEst)} níveis)</div>
      </article>
      <article class="stat">
        <div class="stat-label">Custo estimado (AC faltantes)</div>
        <div class="stat-value good">${fmtR(t.packsMixed.cost)}</div>
        <div class="stat-sub">Tudo em AC: ${fmtR(t.packsAll.cost)} (economia ${fmtR(econ)})</div>
      </article>
    </div>

    <div class="prestige-bars">
      <article class="stat">
        <div class="stat-label">Metas de Prestígio — P1+ (Perks Tier 1 liberadas)</div>
        <div class="stat-value" style="font-size:22px">${t.p1Count}<small class="muted-txt" style="font-size:14px"> / ${t.ownedCount} adquiridos (${p1Pct}%)</small></div>
        <div class="progress-track"><div style="width:${p1Pct}%"></div></div>
      </article>
      <article class="stat">
        <div class="stat-label">Metas de Prestígio — P3+ (Perks Tier 3 máximas)</div>
        <div class="stat-value" style="font-size:22px">${t.p3Count}<small class="muted-txt" style="font-size:14px"> / ${t.ownedCount} adquiridos (${p3Pct}%)</small></div>
        <div class="progress-track"><div style="width:${p3Pct}%"></div></div>
      </article>
    </div>

    <div class="section-heading">
      <div>
        <h2>Saldos e progresso rápido</h2>
        <p>Perks marcadas: ${t.perksUnlocked} / ${t.perksTotal}${t.wishCount ? ` · Desejados: ${t.wishCount} (${fmtN(t.wishAC)} AC / ${fmtN(t.wishIS)} IS)` : ''}.</p>
      </div>
    </div>

    <div class="panel">
      <div class="toolbar" style="margin-bottom:0">
        <strong>Saldo informado</strong>
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted)">
          AC <input class="filter-input small-input" id="balance-ac" type="number" min="0" value="${S().ac}">
        </label>
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted)">
          IS <input class="filter-input small-input" id="balance-is" type="number" min="0" value="${S().is_}">
        </label>
        <button class="ghost-button primary-btn" id="save-balances" type="button">Salvar saldos</button>
        <button class="ghost-button" id="copy-summary-btn" type="button">Copiar resumo (Discord)</button>
        <button class="ghost-button" id="toggle-is-promo" type="button">
          ${S().discIS >= 0.5 ? 'Promo IS 50%: ATIVA' : 'Ativar promo IS 50%'}
        </button>
      </div>
    </div>

    ${renderActiveShrinePanel()}

    <div class="section-heading">
      <div>
        <h2>Acesso rápido</h2>
        <p>Navegue pelas seções do tracker.</p>
      </div>
    </div>

    <div class="quick-grid">
      <button class="panel quick" data-go="survivors" type="button">Survivors →</button>
      <button class="panel quick" data-go="killers" type="button">Killers →</button>
      <button class="panel quick" data-go="precos" type="button">Calculadora AC/IS →</button>
      <button class="panel quick" data-go="compras" type="button">Simulador (${state.cart.length}) →</button>
      <button class="panel quick" data-go="dlcs" type="button">Catálogo de DLCs →</button>
      <button class="panel quick" data-go="config" type="button">Configurações →</button>
    </div>
  `;
}

function getFilteredChars(type) {
  const q = charFilters.q.trim().toLowerCase();
  const fo = charFilters.owned;
  const fl = charFilters.lic;
  const fp = charFilters.prestige;
  const sort = charFilters.sort;

  let list = getChars().filter((c) => c.type === type);
  list = list.filter((c) => {
    const o = isOwned(c);
    const pr = Number(state.prestige[c.id]) || 0;
    if (fo === 'owned' && !o) return false;
    if (fo === 'missing' && o) return false;
    if (fo === 'wish' && !state.wishlist[c.id]) return false;
    if (fl === 'lic' && !c.lic) return false;
    if (fl === 'orig' && c.lic) return false;
    if (fp === 'p0' && pr !== 0) return false;
    if (fp === 'p1' && pr < 1) return false;
    if (fp === 'p3' && pr < 3) return false;
    if (!q) return true;
    const hay = [c.name, c.namePt, ...c.perks, ...(c.perksPt || []), ...dlcNames(c)]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  list.sort((a, b) => {
    if (sort === 'id') return a.id.localeCompare(b.id);
    if (sort === 'cost') return acCost(b) - acCost(a) || charName(a).localeCompare(charName(b), 'pt');
    if (sort === 'prestige') {
      return (state.prestige[b.id] || 0) - (state.prestige[a.id] || 0) || charName(a).localeCompare(charName(b), 'pt');
    }
    return charName(a).localeCompare(charName(b), 'pt');
  });
  return list;
}

function characterCardHTML(c) {
  const o = isOwned(c);
  const p = state.perks[c.id] || [false, false, false];
  const ic = isCost(c);
  const ac = acCost(c);
  const inCart = state.cart.some((item) => item.kind === 'char' && item.id === c.id);
  const wished = !!state.wishlist[c.id];
  const nm = charName(c);
  const ini = nm ? nm[0].toUpperCase() : '?';

  const portrait = S().img
    ? `<img class="portrait" loading="lazy" referrerpolicy="no-referrer" src="${esc(c.img)}" alt="${esc(nm)}" data-ini="${esc(ini)}" onerror="this.classList.add('image-missing');this.removeAttribute('src')">`
    : '';

  const chips = [
    c.base ? '<span class="chip base">Jogo base</span>' : '',
    c.lic ? '<span class="chip lic">Licenciado</span>' : '<span class="chip">Original</span>',
    !c.base && !c.avail ? '<span class="chip">Indisponível</span>' : '',
    !c.base && c.avail ? `<span class="chip ac">${fmtN(ac)} AC</span>` : '',
    ic != null && !c.base ? `<span class="chip is">${fmtN(ic)} IS</span>` : '',
    ...dlcNames(c).map((n) => `<span class="chip dlc" title="DLC que inclui este personagem">${esc(n)}</span>`),
  ].join('');

  const simBtn =
    !o && c.avail
      ? `<button class="ghost-button small-btn" data-cart-char="${esc(c.id)}" type="button">${inCart ? 'No simulador ✓' : '+ Simulador'}</button>`
      : '';

  return `
    <article class="character-card ${o ? 'owned' : ''}" data-id="${esc(c.id)}">
      <div class="character-top">
        ${portrait}
        <div class="character-info">
          <div class="character-name">${esc(nm)}</div>
          <div class="character-meta">${esc(c.id)} · ${c.lic ? 'Licenciado' : 'Original'} · <a class="wiki-link" style="margin-left:0" href="${wikiUrl(c.name)}" target="_blank" rel="noopener noreferrer" title="Abrir na Dead by Daylight Wiki">Wiki ↗</a></div>
          <label class="owned-toggle">
            <input type="checkbox" data-act="own" ${o ? 'checked' : ''} ${c.base ? 'disabled' : ''}>
            ${o ? 'Já possuo' : 'Não tenho'}
          </label>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          <button class="star-btn ${wished ? 'on' : ''}" data-wish="${esc(c.id)}" type="button" title="Marcar como desejado / prioridade">${wished ? '★' : '☆'}</button>
          ${simBtn}
        </div>
      </div>
      <div class="perk-list">
        ${[0, 1, 2]
          .map(
            (i) =>
              `<label class="perk-line ${p[i] ? 'on' : ''}">
                <input type="checkbox" data-act="perk" data-i="${i}" ${p[i] ? 'checked' : ''}>
                <span>${esc(perkName(c, i))}</span>
                <a class="wiki-link" href="${wikiUrl(c.perks[i])}" target="_blank" rel="noopener noreferrer" title="Ver perk na Wiki">↗</a>
              </label>`
          )
          .join('')}
      </div>
      <div class="character-footer">
        ${chips}
        <div class="prestige-line">
          <span>Prestígio</span>
          <button class="step-btn" data-prestige-step="-1" data-cid="${esc(c.id)}" type="button" title="Diminuir prestígio">−1</button>
          <input type="number" min="0" max="100" data-act="prestige" value="${state.prestige[c.id] || 0}" aria-label="Nível de prestígio">
          <button class="step-btn" data-prestige-step="1" data-cid="${esc(c.id)}" type="button" title="Aumentar prestígio">+1</button>
        </div>
      </div>
    </article>
  `;
}

function renderCharactersView(type) {
  const list = getFilteredChars(type);
  const t = computeTotals(type);
  const label = type === 'Survivor' ? 'Survivors' : 'Killers';
  const pct = t.total ? Math.round((t.ownedCount / t.total) * 100) : 0;
  const p1Pct = t.ownedCount ? Math.round((t.p1Count / t.ownedCount) * 100) : 0;
  return `
    <div class="stats">
      <article class="stat">
        <div class="stat-label">${label} adquiridos</div>
        <div class="stat-value">${t.ownedCount}<small class="muted-txt" style="font-size:16px"> / ${t.total}</small></div>
        <div class="stat-sub">${t.missingAll.length} faltando (${t.missingUnavail.length} indisponíveis)</div>
      </article>
      <article class="stat">
        <div class="stat-label">Progresso (${label})</div>
        <div class="stat-value">${pct}%</div>
        <div class="progress-track"><div style="width:${pct}%"></div></div>
      </article>
      <article class="stat">
        <div class="stat-label">Prestígio P1+ / P3+</div>
        <div class="stat-value" style="font-size:22px">${t.p1Count}<small class="muted-txt" style="font-size:14px"> P1+ (${p1Pct}%)</small> · ${t.p3Count}<small class="muted-txt" style="font-size:14px"> P3+</small></div>
        <div class="stat-sub">Perks marcadas: ${t.perksUnlocked} / ${t.perksTotal}</div>
      </article>
      <article class="stat">
        <div class="stat-label">Faltam (estratégia mista)</div>
        <div class="stat-value" style="font-size:20px"><span class="gold-txt">${fmtN(t.acMixed)} AC</span> · <span class="iri-txt">${fmtN(t.isNeed)} IS</span></div>
        <div class="stat-sub">Custo AC faltantes: ${fmtR(t.packsMixed.cost)}</div>
      </article>
    </div>
    <div class="toolbar">
      <input class="filter-input" id="char-q" type="search" placeholder="Buscar personagem, perk ou DLC…" value="${esc(charFilters.q)}">
      <select class="filter-input" id="char-owned">
        <option value="all" ${charFilters.owned === 'all' ? 'selected' : ''}>Todos</option>
        <option value="missing" ${charFilters.owned === 'missing' ? 'selected' : ''}>Faltando</option>
        <option value="owned" ${charFilters.owned === 'owned' ? 'selected' : ''}>Que tenho</option>
        <option value="wish" ${charFilters.owned === 'wish' ? 'selected' : ''}>Só desejados ★</option>
      </select>
      <select class="filter-input" id="char-lic">
        <option value="all" ${charFilters.lic === 'all' ? 'selected' : ''}>Licenciados e originais</option>
        <option value="lic" ${charFilters.lic === 'lic' ? 'selected' : ''}>Só licenciados</option>
        <option value="orig" ${charFilters.lic === 'orig' ? 'selected' : ''}>Só originais</option>
      </select>
      <select class="filter-input" id="char-prestige">
        <option value="all" ${charFilters.prestige === 'all' ? 'selected' : ''}>Todos prestígios</option>
        <option value="p0" ${charFilters.prestige === 'p0' ? 'selected' : ''}>Sem prestígio (P0)</option>
        <option value="p1" ${charFilters.prestige === 'p1' ? 'selected' : ''}>P1+ (Tier 1)</option>
        <option value="p3" ${charFilters.prestige === 'p3' ? 'selected' : ''}>P3+ (Tier 3)</option>
      </select>
      <select class="filter-input" id="char-sort">
        <option value="name" ${charFilters.sort === 'name' ? 'selected' : ''}>Ordem alfabética</option>
        <option value="id" ${charFilters.sort === 'id' ? 'selected' : ''}>Ordem da planilha (ID)</option>
        <option value="cost" ${charFilters.sort === 'cost' ? 'selected' : ''}>Maior custo em AC</option>
        <option value="prestige" ${charFilters.sort === 'prestige' ? 'selected' : ''}>Maior prestígio</option>
      </select>
      <span class="muted-txt" id="char-count" style="font-size:13px">${list.length} exibidos</span>
    </div>
    <div class="character-grid" id="char-grid">
      ${list.map(characterCardHTML).join('') || '<p class="muted-txt">Nenhum personagem encontrado com esses filtros.</p>'}
    </div>
  `;
}

/* ---------- Santuário da Semana (shrine.json) & Catálogo de Perks ---------- */
const GENERAL_PERKS = [
  // Survivors (14)
  { role: 'Survivor', en: 'Dark Sense', pt: 'Sentido Obscuro' },
  { role: 'Survivor', en: 'Déjà Vu', pt: 'Déjà Vu' },
  { role: 'Survivor', en: 'Hope', pt: 'Esperança' },
  { role: 'Survivor', en: 'Kindred', pt: 'Parentesco' },
  { role: 'Survivor', en: 'Lightweight', pt: 'Peso Pena' },
  { role: 'Survivor', en: 'No One Left Behind', pt: 'Ninguém Fica para Trás' },
  { role: 'Survivor', en: "Plunderer's Instinct", pt: 'Instinto do Saqueador' },
  { role: 'Survivor', en: 'Premonition', pt: 'Premonição' },
  { role: 'Survivor', en: 'Resilience', pt: 'Resiliência' },
  { role: 'Survivor', en: 'Slippery Meat', pt: 'Carne Escorregadia' },
  { role: 'Survivor', en: 'Small Game', pt: 'Caça Pequena' },
  { role: 'Survivor', en: 'Spine Chill', pt: 'Arrepio' },
  { role: 'Survivor', en: 'This Is Not Happening', pt: 'Isso Não Está Acontecendo' },
  { role: 'Survivor', en: "We'll Make It", pt: 'Vamos Conseguir' },
  // Killers (13)
  { role: 'Killer', en: 'Bitter Murmur', pt: 'Murmúrio Amargo' },
  { role: 'Killer', en: 'Deerstalker', pt: 'Caçador de Cervos' },
  { role: 'Killer', en: 'Distressing', pt: 'Angustiante' },
  { role: 'Killer', en: 'Hex: No One Escapes Death', pt: 'Feitiço: Ninguém Escapa da Morte' },
  { role: 'Killer', en: 'Hex: Thrill of the Hunt', pt: 'Feitiço: Emoção da Caçada' },
  { role: 'Killer', en: 'Insidious', pt: 'Insidioso' },
  { role: 'Killer', en: 'Iron Grasp', pt: 'Aperto de Ferro' },
  { role: 'Killer', en: 'Scourge Hook: Monstrous Shrine', pt: 'Gancho do Tormento: Santuário Monstruoso' },
  { role: 'Killer', en: 'Shattered Hope', pt: 'Esperança Despedaçada' },
  { role: 'Killer', en: 'Sloppy Butcher', pt: 'Açougueiro Desleixado' },
  { role: 'Killer', en: 'Spies from the Shadows', pt: 'Espiões das Sombras' },
  { role: 'Killer', en: 'Unrelenting', pt: 'Implacável' },
  { role: 'Killer', en: 'Whispers', pt: 'Sussurros' },
];

function getAllPerks() {
  const list = [];
  for (const c of getChars()) {
    const pArr = state.perks[c.id] || [false, false, false];
    (c.perks || []).forEach((enName, i) => {
      list.push({
        cid: c.id,
        idx: i,
        char: c,
        role: c.type,
        enName,
        ptName: (c.perksPt && c.perksPt[i]) || enName,
        owned: !!pArr[i],
      });
    });
  }
  GENERAL_PERKS.forEach((gp, i) => {
    list.push({
      cid: 'GENERAL',
      idx: i,
      isGeneral: true,
      char: { id: 'GENERAL', name: 'General (Default)', namePt: 'Geral (Padrão)' },
      role: gp.role,
      enName: gp.en,
      ptName: gp.pt,
      owned: true,
    });
  });
  return list;
}

function findPerkByNameOrId(item) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const targetName = norm(item.name);
  const targetId = norm(item.id);
  return getAllPerks().find(
    (p) => norm(p.enName) === targetName || norm(p.enName) === targetId
  ) || null;
}

async function loadCatalog() {
  if (location.protocol === 'file:') return;
  try {
    const res = await fetch('catalog.json', { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    if (json && Array.isArray(json.items)) {
      catalogData = json;
      if (currentPage === 'catalog') render();
    }
  } catch (e) {
    /* silencioso quando rodando standalone sem catalog.json */
  }
}

async function loadCodes() {
  if (location.protocol === 'file:') return;
  try {
    const res = await fetch('codes.json', { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    if (json && Array.isArray(json.codes)) {
      codesData = json;
      if (currentPage === 'codes') render();
    }
  } catch (e) {
    /* silencioso quando rodando standalone sem codes.json */
  }
}

async function loadShrine() {
  if (location.protocol === 'file:') return;
  try {
    const res = await fetch('shrine.json', { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    if (json && Array.isArray(json.perks)) {
      shrineData = json;
      if (currentPage === 'inicio' || currentPage === 'perks') render();
    }
  } catch (e) {
    /* silencioso quando rodando standalone sem shrine.json */
  }
}

function renderActiveShrinePanel() {
  if (!shrineData.perks || !shrineData.perks.length) {
    return `
      <div class="panel">
        <h2>Santuário dos Segredos (Shrine of Secrets)</h2>
        <p class="muted-txt" style="margin:0;font-size:13px">
          Nenhuma perk carregada ainda em <code>shrine.json</code>. No GitHub Pages, o workflow semanal preenche as 4 perks da semana automaticamente toda terça-feira.
        </p>
      </div>
    `;
  }

  const endTxt = shrineData.end
    ? new Date(shrineData.end * 1000).toLocaleDateString('pt-BR')
    : '';
  const pw = state.perkWishlist || {};
  const wishedMatches = shrineData.perks
    .map((sp) => ({ sp, match: findPerkByNameOrId(sp) }))
    .filter(({ sp, match }) => {
      const key = match ? match.enName : (sp.name || sp.id);
      return !!pw[key] && !(match && match.owned);
    });
  const wishedBanner = wishedMatches.length
    ? `<div class="shrine-wish-alert">★ <b>Alerta do Santuário:</b> ${wishedMatches.map(({ sp, match }) => esc(match ? (S().lang === 'pt' ? match.ptName : match.enName) : (sp.name || sp.id))).join(', ')} está disponível esta semana!</div>`
    : '';

  return `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
        <h2 style="margin:0">Santuário da Semana</h2>
        ${endTxt ? `<span class="muted-txt" style="font-size:12px">Até ${esc(endTxt)}</span>` : ''}
      </div>
      ${wishedBanner}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Perk</th>
              <th>Personagem</th>
              <th class="num">Custo</th>
              <th>Status</th>
              <th class="num">Ação</th>
            </tr>
          </thead>
          <tbody>
            ${shrineData.perks
              .map((sp) => {
                const match = findPerkByNameOrId(sp);
                const label = match ? (S().lang === 'pt' ? match.ptName : match.enName) : (sp.name || sp.id);
                const wikiTarget = match ? match.enName : (sp.name || sp.id);
                const has = match ? match.owned : false;
                const wished = !!(state.perkWishlist && state.perkWishlist[wikiTarget]);
                return `
                  <tr class="${wished && !has ? 'wish-row' : ''}">
                    <td>${wished ? '<span class="gold-txt" title="Perk desejada">★</span> ' : ''}<b>${esc(label)}</b>${wished ? ' <span class="chip wish">Desejada</span>' : ''} <a class="wiki-link" style="margin-left:4px" href="${wikiUrl(wikiTarget)}" target="_blank" rel="noopener noreferrer">↗</a></td>
                    <td>${match ? `${esc(charName(match.char))} <span class="chip">${esc(match.role)}</span>` : '<span class="muted-txt">Geral / não mapeada</span>'}</td>
                    <td class="num iri-txt">${fmtN(sp.shards || 2000)} IS</td>
                    <td>${match ? (has ? '<span class="good-txt">Desbloqueada</span>' : '<span class="bad-txt">Faltando</span>') : '—'}</td>
                    <td class="num">
                      ${
                        match && !match.isGeneral
                          ? `<button class="ghost-button small-btn" data-toggle-perk="${esc(match.cid)}:${match.idx}" type="button">${has ? 'Desmarcar' : 'Marcar como obtida'}</button>`
                          : '—'
                      }
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderPerksView() {
  const all = getAllPerks();
  const unlockedCount = all.filter((p) => p.owned).length;
  const q = perkFilters.q.trim().toLowerCase();

  let list = all.filter((p) => {
    if (perkFilters.role !== 'all' && p.role !== perkFilters.role) return false;
    if (perkFilters.owned === 'owned' && !p.owned) return false;
    if (perkFilters.owned === 'missing' && p.owned) return false;
    if (perkFilters.owned === 'wish' && !(state.perkWishlist && state.perkWishlist[p.enName])) return false;
    if (!q) return true;
    const hay = `${p.enName} ${p.ptName} ${p.char.name} ${p.char.namePt || ''} ${p.cid}`.toLowerCase();
    return hay.includes(q);
  });

  list.sort((a, b) => {
    if (perkFilters.sort === 'char') {
      return charName(a.char).localeCompare(charName(b.char), 'pt') || a.idx - b.idx;
    }
    const na = S().lang === 'pt' ? a.ptName : a.enName;
    const nb = S().lang === 'pt' ? b.ptName : b.enName;
    return na.localeCompare(nb, 'pt');
  });

  return `
    ${renderActiveShrinePanel()}

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <h2 style="margin:0">Catálogo de Perks (${unlockedCount} / ${all.length} desbloqueadas)</h2>
        <span class="muted-txt" style="font-size:13px">${list.length} exibidas</span>
      </div>
      <div class="toolbar">
        <input class="filter-input" id="perk-q" type="search" placeholder="Buscar perk ou personagem…" value="${esc(perkFilters.q)}">
        <select class="filter-input" id="perk-role">
          <option value="all" ${perkFilters.role === 'all' ? 'selected' : ''}>Survivors e Killers</option>
          <option value="Survivor" ${perkFilters.role === 'Survivor' ? 'selected' : ''}>Só Survivor</option>
          <option value="Killer" ${perkFilters.role === 'Killer' ? 'selected' : ''}>Só Killer</option>
        </select>
        <select class="filter-input" id="perk-owned">
          <option value="all" ${perkFilters.owned === 'all' ? 'selected' : ''}>Todas</option>
          <option value="missing" ${perkFilters.owned === 'missing' ? 'selected' : ''}>Faltando</option>
          <option value="owned" ${perkFilters.owned === 'owned' ? 'selected' : ''}>Desbloqueadas</option>
          <option value="wish" ${perkFilters.owned === 'wish' ? 'selected' : ''}>★ Desejadas</option>
        </select>
        <select class="filter-input" id="perk-sort">
          <option value="name" ${perkFilters.sort === 'name' ? 'selected' : ''}>Ordem alfabética</option>
          <option value="char" ${perkFilters.sort === 'char' ? 'selected' : ''}>Por personagem</option>
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>★</th>
              <th>Obtida</th>
              <th>Perk</th>
              <th>Personagem</th>
              <th>Papel</th>
              <th class="num">Wiki</th>
            </tr>
          </thead>
          <tbody>
            ${
              list
                .map((p) => {
                  const display = S().lang === 'pt' ? p.ptName : p.enName;
                  const wished = !!(state.perkWishlist && state.perkWishlist[p.enName]);
                  return `
                    <tr class="${p.owned ? 'owned-row' : wished ? 'wish-row' : ''}">
                      <td>${p.isGeneral ? '—' : `<button class="star-btn ${wished ? 'on' : ''}" data-wish-perk="${esc(p.enName)}" type="button" title="Marcar perk como desejada para o Santuário">${wished ? '★' : '☆'}</button>`}</td>
                      <td>${p.isGeneral ? '<span class="chip" title="Perk padrão do jogo base">Padrão</span>' : `<input type="checkbox" data-toggle-perk-chk="${esc(p.cid)}:${p.idx}" ${p.owned ? 'checked' : ''}>`}</td>
                      <td><b>${esc(display)}</b>${S().lang === 'pt' && p.enName !== p.ptName ? `<div class="muted-txt" style="font-size:11px">${esc(p.enName)}</div>` : ''}</td>
                      <td>${esc(charName(p.char))}</td>
                      <td><span class="chip">${esc(p.role)}</span></td>
                      <td class="num"><a class="wiki-link" href="${wikiUrl(p.enName)}" target="_blank" rel="noopener noreferrer">Wiki ↗</a></td>
                    </tr>
                  `;
                })
                .join('') || '<tr><td colspan="6" class="muted-txt">Nenhuma perk encontrada.</td></tr>'
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}


/* ---------- Catálogo (Itens, Add-ons & Oferendas) ---------- */
const RARITY_ORDER = {
  common: 0,
  uncommon: 1,
  rare: 2,
  veryrare: 3,
  visceral: 4,
  none: 5,
};

const RARITY_LABELS = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Rara',
  veryrare: 'Muito Rara',
  visceral: 'Visceral',
  none: 'Sem raridade',
};

const ITEM_PARENT_LABELS = {
  toolbox: 'Caixa de Ferramentas',
  medkit: 'Kit Médico',
  flashlight: 'Lanterna',
  map: 'Mapa',
  key: 'Chave',
  firecracker: 'Bombinha',
  fogvial: 'Frasco de Névoa',
};

const OFFERING_ROLE_LABELS = {
  survivor: 'Sobrevivente',
  killer: 'Assassino',
  none: 'Ambos',
  points: 'Bloodpoints',
  world: 'Mapa / Reino',
  proceduralgeneration: 'Geração de Mapa',
  atmosphere: 'Atmosfera / Névoa',
  lighting: 'Iluminação',
};

const KILLER_ADDON_PREFIX_MAP = {
  beartrap: 'The Trapper',
  trap: 'The Trapper',
  bell: 'The Wraith',
  chainsaw: 'The Hillbilly',
  hillbillychainsaw: 'The Hillbilly',
  blinker: 'The Nurse',
  lastbreath: 'The Nurse',
  stalker: 'The Shape',
  phantomtrap: 'The Hag',
  spark: 'The Doctor',
  hatchet: 'The Huntress',
  lfchainsaw: 'The Cannibal',
  dreaminducer: 'The Nightmare',
  reversebeartrap: 'The Pig',
  gasbomb: 'The Clown',
  phasewalker: 'The Spirit',
  frenzy: 'The Legion',
  plague: 'The Plague',
  ghost: 'The Ghost Face',
  demogorgon: 'The Demogorgon',
  kanobo: 'The Oni',
  harpoon: 'The Deathslinger',
  tormentmode: 'The Executioner',
  rush: 'The Blight',
  k22power: 'The Twins',
  trickster: 'The Trickster',
  k24power: 'The Nemesis',
  k25power: 'The Cenobite',
  k26power: 'The Artist',
  theonryo: 'The Onryō',
  k28: 'The Dredge',
  k29: 'The Mastermind',
  k30: 'The Knight',
  k31: 'The Skull Merchant',
  k32: 'The Singularity',
  k33: 'The Xenomorph',
  k34: 'The Good Guy',
  k35: 'The Unknown',
  k36: 'The Lich',
  k37: 'The Dark Lord',
  k38: 'The Houndmaster',
  k39: 'The Ghoul',
  k40: 'The Animatronic',
  k41: 'The Krasue',
  k42: 'The First',
  k43: 'K43 (Omnipresent Evil)',
  k44: 'K44 (Will of the Gods)',
  k45: 'K45 (Bag of Toys)',
  killer: 'Geral (Killer)',
};

const CATALOG_TAB_META = {
  items: {
    title: 'Itens',
    sub: 'Equipamentos de sobrevivente e itens de partida',
    ico: '🧰',
  },
  powers: {
    title: 'Poderes',
    sub: 'Habilidades exclusivas dos assassinos',
    ico: '🩸',
  },
  addons: {
    title: 'Complementos',
    sub: 'Modificadores de itens e poderes',
    ico: '🧩',
  },
  offerings: {
    title: 'Oferendas',
    sub: 'Efeitos de partida, mapas e raridades',
    ico: '⬡',
  },
};

function getCatalogPowerMap() {
  const map = {};
  for (const it of (catalogData.items || [])) {
    if (it.id) map[it.id] = it.name;
  }
  return map;
}

function getCatalogOrigin(entry, tab, powerMap) {
  if (tab === 'powers') return 'Poder de Assassino';
  if (tab === 'items') {
    return ITEM_PARENT_LABELS[entry.parent] || (entry.role === 'survivor' ? 'Item de Sobrevivente' : 'Geral');
  }
  if (tab === 'addons') {
    if (entry.role === 'killer') {
      if (entry.parent && powerMap[entry.parent]) return powerMap[entry.parent];
      const parts = String(entry.id || '').split('_');
      const pref = (parts[1] || '').toLowerCase();
      return KILLER_ADDON_PREFIX_MAP[pref] || entry.parent || 'Killer';
    }
    const idLow = String(entry.id || '').toLowerCase();
    if (idLow.includes('medkit')) return 'Kit Médico';
    if (idLow.includes('flashlight')) return 'Lanterna';
    if (idLow.includes('toolbox')) return 'Caixa de Ferramentas';
    if (idLow.includes('map')) return 'Mapa';
    if (idLow.includes('key')) return 'Chave';
    if (idLow.includes('fogvial')) return 'Frasco de Névoa';
    return 'Item de Sobrevivente';
  }
  return OFFERING_ROLE_LABELS[entry.role || 'none'] || entry.role || 'Ambos';
}

function formatCatalogDesc(desc) {
  const cleaned = String(desc || 'Sem descrição.')
    .replace(/<br\s*\/?>/gi, ' · ')
    .replace(/<[^>]+>/g, '')
    .replace(/([.!?:;])([A-Z])/g, '$1 $2')
    .replace(/,([A-Za-z])/g, ', $1')
    .replace(/(\s*·\s*)+/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
  return esc(cleaned)
    .replace(/(POWER:|SPECIAL ABILITY:|SPECIAL ITEM:|SPECIAL AFFLICTION:|SPECIAL INTERACTION:)/g, '<b>$1</b>');
}

function renderCatalogIcon(entry, tab, rar) {
  const fallbackSvg = tab === 'offerings'
    ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 21 7 21 17 12 22 3 17 3 7"/></svg>'
    : tab === 'addons'
      ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 12h6M12 9v6"/></svg>'
      : '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z"/><path d="M8 9V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3"/></svg>';

  let rawSrc = entry.image
    ? String(entry.image).replace('https://deadbydaylight.wiki.gg/wiki/Special:FilePath/', 'https://deadbydaylight.wiki.gg/images/')
    : '';
  let imgSrc = rawSrc;
  if (rawSrc) {
    const parts = rawSrc.split('/');
    let fn = decodeURIComponent(parts.pop() || '');
    fn = fn
      .replace(/^T_UI_hud_umg_survivorMagicItems_/i, 'IconItems_')
      .replace(/^T_(?:UI_)?/i, '')
      .replace(/^Icons_Addon_/i, 'IconAddon_');
    fn = fn.charAt(0).toUpperCase() + fn.slice(1);
    imgSrc = `${parts.join('/')}/${encodeURIComponent(fn)}`;
  }
  const fallbacks = [];
  if (imgSrc.includes('/Icon')) fallbacks.push(imgSrc.replace('/Icon', '/Fullicon'));
  if (imgSrc.includes('/IconsFavors_')) fallbacks.push(imgSrc.replace('/IconsFavors_', '/IconFavors_'));
  else if (imgSrc.includes('/IconFavors_')) fallbacks.push(imgSrc.replace('/IconFavors_', '/IconsFavors_'));
  if (rawSrc && rawSrc !== imgSrc && !fallbacks.includes(rawSrc)) fallbacks.push(rawSrc);
  const fbAttr = fallbacks.length ? ` data-fb="${esc(fallbacks.join('|'))}"` : '';
  const onErr = "const fb=(this.dataset.fb||'').split('|').filter(Boolean);if(fb.length){this.src=fb.shift();this.dataset.fb=fb.join('|');}else{this.style.display='none';this.nextElementSibling.style.display='flex';}";
  const imgHtml = imgSrc
    ? `<img src="${esc(imgSrc)}" alt="${esc(entry.name)}" loading="lazy" referrerpolicy="no-referrer"${fbAttr} onerror="${onErr}">`
    : '';
  const fallbackStyle = entry.image ? 'style="display:none"' : '';

  if (tab === 'offerings') {
    return `
      <div class="cat-icon-wrap is-offering">
        <div class="cat-icon-hex rarity-border-${rar}">
          ${imgHtml}
          <span class="cat-icon-fallback" ${fallbackStyle}>${fallbackSvg}</span>
        </div>
      </div>
    `;
  }
  return `
    <div class="cat-icon-wrap rarity-border-${rar}">
      ${imgHtml}
      <span class="cat-icon-fallback" ${fallbackStyle}>${fallbackSvg}</span>
    </div>
  `;
}

function renderCatalogView() {
  const allItems = catalogData.items || [];
  const items = allItems.filter((e) => e.role !== 'killer');
  const powers = allItems.filter((e) => e.role === 'killer');
  const addons = catalogData.addons || [];
  const offerings = catalogData.offerings || [];
  const totalLoaded = allItems.length + addons.length + offerings.length;

  if (!totalLoaded) {
    return `
      <div class="panel">
        <h2>Catálogo de Itens, Complementos &amp; Oferendas</h2>
        <p class="muted-txt" style="margin:0;font-size:13px">
          Nenhum dado carregado ainda de <code>catalog.json</code>. Rode <code>node scripts/update_catalog.mjs</code> e mantenha o <code>catalog.json</code> na raiz do repositório.
        </p>
      </div>
    `;
  }

  const tab = catalogFilters.tab;
  const meta = CATALOG_TAB_META[tab] || CATALOG_TAB_META.items;
  const rawList = tab === 'powers' ? powers : tab === 'addons' ? addons : tab === 'offerings' ? offerings : items;
  const powerMap = getCatalogPowerMap();

  const survCount = rawList.filter((e) => e.role === 'survivor').length;
  const killCount = rawList.filter((e) => e.role === 'killer').length;
  const kpi2Val = (tab === 'items' || tab === 'powers') ? rawList.filter((e) => e.rarity === 'common' || e.rarity === 'uncommon').length : survCount;
  const kpi2Lbl = (tab === 'items' || tab === 'powers') ? 'Comum / Incomum' : 'Sobrevivente';
  const kpi3Val = (tab === 'items' || tab === 'powers') ? rawList.filter((e) => e.rarity === 'rare' || e.rarity === 'veryrare' || e.rarity === 'visceral').length : killCount;
  const kpi3Lbl = (tab === 'items' || tab === 'powers') ? 'Raro+' : 'Assassino';

  const origins = Array.from(new Set(rawList.map((e) => getCatalogOrigin(e, tab, powerMap)))).sort((a, b) => a.localeCompare(b, 'pt'));
  const q = catalogFilters.q.trim().toLowerCase();

  const filtered = rawList.filter((e) => {
    if (catalogFilters.rarity !== 'all' && (e.rarity || 'none') !== catalogFilters.rarity) return false;
    const orig = getCatalogOrigin(e, tab, powerMap);
    if (catalogFilters.origin !== 'all' && orig !== catalogFilters.origin) return false;
    if (!q) return true;
    const hay = `${e.name} ${e.description} ${orig} ${e.id}`.toLowerCase();
    return hay.includes(q);
  });

  filtered.sort((a, b) => {
    if (tab === 'addons') {
      const oa = getCatalogOrigin(a, tab, powerMap);
      const ob = getCatalogOrigin(b, tab, powerMap);
      const cmpOrig = oa.localeCompare(ob, 'pt');
      if (cmpOrig !== 0) return cmpOrig;
    }
    const ra = RARITY_ORDER[a.rarity] ?? 99;
    const rb = RARITY_ORDER[b.rarity] ?? 99;
    if (ra !== rb) return ra - rb;
    return String(a.name || '').localeCompare(String(b.name || ''), 'en');
  });

  const perPage = catalogFilters.perPage === 'all' ? Math.max(1, filtered.length) : Number(catalogFilters.perPage) || 30;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const page = Math.min(Math.max(1, catalogFilters.page || 1), totalPages);
  const startIdx = (page - 1) * perPage;
  const shown = filtered.slice(startIdx, startIdx + perPage);

  return `
    <div class="cat-subtabs">
      ${['items', 'powers', 'addons', 'offerings'].map((k) => {
        const m = CATALOG_TAB_META[k];
        const cnt = k === 'items' ? items.length : k === 'powers' ? powers.length : k === 'addons' ? addons.length : offerings.length;
        return `
          <button class="cat-subtab ${tab === k ? 'active' : ''}" data-cat-tab="${k}" type="button">
            <span class="cat-subtab-ico">${m.ico}</span>
            <span>
              <span class="cat-subtab-title">${m.title} <span class="chip">${cnt}</span></span>
              <span class="cat-subtab-sub">${m.sub}</span>
            </span>
          </button>
        `;
      }).join('')}
    </div>

    <div class="panel">
      <div class="cat-hero">
        <div>
          <h2 style="margin:0">${meta.title}</h2>
          <p class="muted-txt" style="margin:4px 0 0;font-size:13px">${meta.sub}${catalogData.updatedAt ? ` · Atualizado em ${esc(catalogData.updatedAt)}` : ''}</p>
        </div>
        <div class="cat-kpi-box">
          <div class="cat-kpi-cell">
            <div class="cat-kpi-val">${rawList.length}</div>
            <div class="cat-kpi-lbl">Total disponível</div>
          </div>
          <div class="cat-kpi-cell">
            <div class="cat-kpi-val">${kpi2Val}</div>
            <div class="cat-kpi-lbl">${kpi2Lbl}</div>
          </div>
          <div class="cat-kpi-cell">
            <div class="cat-kpi-val">${kpi3Val}</div>
            <div class="cat-kpi-lbl">${kpi3Lbl}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="cat-filter-bar">
        <input class="filter-input filter-search" id="cat-q" type="search" placeholder="Busque por nome, efeito ou poder…" value="${esc(catalogFilters.q)}">
        <select class="filter-input" id="cat-origin">
          <option value="all" ${catalogFilters.origin === 'all' ? 'selected' : ''}>${tab === 'addons' ? 'Item / Poder: Todos' : 'Categoria: Todas'}</option>
          ${origins.map((o) => `<option value="${esc(o)}" ${catalogFilters.origin === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
        </select>
        <select class="filter-input" id="cat-rarity">
          <option value="all" ${catalogFilters.rarity === 'all' ? 'selected' : ''}>Todas as raridades</option>
          ${Object.entries(RARITY_LABELS).map(([k, lbl]) => `<option value="${k}" ${catalogFilters.rarity === k ? 'selected' : ''}>${lbl}</option>`).join('')}
        </select>
        <button class="ghost-button" id="cat-clear-filters" type="button">↻ Limpar filtros</button>
      </div>

      <div class="cat-pager">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="muted-txt" style="font-size:12px">Itens por página:</span>
          <select class="filter-input small-input" id="cat-per-page">
            ${[30, 60, 100, 'all'].map((n) => `<option value="${n}" ${String(catalogFilters.perPage) === String(n) ? 'selected' : ''}>${n === 'all' ? 'Todos' : n}</option>`).join('')}
          </select>
          <span class="muted-txt" style="font-size:12px">(${filtered.length} resultados)</span>
        </div>
        <div class="cat-pager-nav">
          <button class="ghost-button" id="cat-prev-page" type="button" ${page <= 1 ? 'disabled' : ''}>‹ Anterior</button>
          <span class="muted-txt" style="font-size:12.5px">Página <b>${page}</b> de <b>${totalPages}</b></span>
          <button class="ghost-button" id="cat-next-page" type="button" ${page >= totalPages ? 'disabled' : ''}>Próxima ›</button>
        </div>
      </div>
    </div>

    <div class="cat-grid">
      ${
        shown
          .map((e, i) => {
            const rar = RARITY_LABELS[e.rarity] ? e.rarity : 'none';
            const orig = getCatalogOrigin(e, tab, powerMap);
            const num = String(startIdx + i + 1).padStart(3, '0');
            return `
              <article class="cat-card">
                <span class="cat-card-num">${num}</span>
                ${renderCatalogIcon(e, tab, rar)}
                <div class="cat-card-body">
                  <div class="cat-card-kicker rarity-txt-${rar}">${esc(RARITY_LABELS[rar])} · ${esc(orig)}</div>
                  <div class="cat-card-title">${esc(e.name)}</div>
                  <div class="cat-card-desc" title="${esc(e.description)}">${formatCatalogDesc(e.description)}</div>
                  <div class="cat-card-foot">
                    <a href="${wikiUrl(e.name)}" target="_blank" rel="noopener noreferrer">Ver detalhes na Wiki ↗</a>
                  </div>
                </div>
              </article>
            `;
          })
          .join('') || '<div class="panel muted-txt" style="grid-column:1/-1">Nenhum item encontrado com esses filtros.</div>'
      }
    </div>
  `;
}

/* ---------- Builds (Randomizador & Salvas) ---------- */
function randomizeBuildDraft() {
  const pool = getAllPerks().filter(
    (p) => p.role === buildDraft.role && (!buildDraft.onlyOwned || p.owned)
  );
  if (pool.length < 4) {
    showToast(`Apenas ${pool.length} perk(s) disponíveis com esse filtro (precisa de 4).`);
    return;
  }
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  buildDraft.perks = arr.slice(0, 4).map((p) => p.enName);
}

function renderBuildsView() {
  const rolePerks = getAllPerks()
    .filter((p) => p.role === buildDraft.role)
    .sort((a, b) => {
      const na = S().lang === 'pt' ? a.ptName : a.enName;
      const nb = S().lang === 'pt' ? b.ptName : b.enName;
      return na.localeCompare(nb, 'pt');
    });
  const perkMap = Object.fromEntries(rolePerks.map((p) => [p.enName, p]));
  const allPerkMap = Object.fromEntries(getAllPerks().map((p) => [p.enName, p]));
  const roleChars = getChars()
    .filter((c) => c.type === buildDraft.role)
    .sort((a, b) => charName(a).localeCompare(charName(b), 'pt'));

  const poolCount = rolePerks.filter((p) => !buildDraft.onlyOwned || p.owned).length;

  const slotHTML = [0, 1, 2, 3].map((i) => {
    const cur = buildDraft.perks[i] || '';
    const pObj = perkMap[cur];
    const opts = rolePerks
      .filter((p) => !buildDraft.onlyOwned || p.owned || p.enName === cur)
      .map((p) => {
        const lbl = S().lang === 'pt' && p.ptName !== p.enName ? `${p.ptName} (${p.enName})` : p.enName;
        return `<option value="${esc(p.enName)}" ${p.enName === cur ? 'selected' : ''}>${esc(lbl)} — ${esc(charName(p.char))}</option>`;
      })
      .join('');
    return `
      <div class="build-slot">
        <div class="build-slot-head">
          <span>Perk ${i + 1}</span>
          ${pObj ? `<a class="wiki-link" href="${wikiUrl(pObj.enName)}" target="_blank" rel="noopener noreferrer">Wiki ↗</a>` : ''}
        </div>
        <select class="filter-input" data-build-slot="${i}" style="width:100%">
          <option value="">— Selecione uma perk —</option>
          ${opts}
        </select>
        ${pObj ? `<div class="muted-txt" style="font-size:11px">${esc(charName(pObj.char))} ${pObj.owned ? '· <span class="good-txt">Desbloqueada</span>' : '· <span class="bad-txt">Faltando</span>'}</div>` : ''}
      </div>
    `;
  }).join('');

  const bq = buildListFilter.q.trim().toLowerCase();
  const savedList = (state.builds || []).filter((b) => {
    if (buildListFilter.role !== 'all' && b.role !== buildListFilter.role) return false;
    if (!bq) return true;
    const cObj = b.charId ? getById()[b.charId] : null;
    const pNames = (b.perks || []).map((en) => {
      const mp = allPerkMap[en];
      return mp ? `${mp.enName} ${mp.ptName}` : en;
    }).join(' ');
    const hay = `${b.name || ''} ${b.note || ''} ${cObj ? charName(cObj) : ''} ${pNames}`.toLowerCase();
    return hay.includes(bq);
  });

  return `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px">
        <h2 style="margin:0">Montar ou Randomizar Build</h2>
        <span class="muted-txt" style="font-size:13px">${poolCount} perks disponíveis no sorteio</span>
      </div>
      <div class="toolbar">
        <select class="filter-input" id="build-role">
          <option value="Survivor" ${buildDraft.role === 'Survivor' ? 'selected' : ''}>Survivor</option>
          <option value="Killer" ${buildDraft.role === 'Killer' ? 'selected' : ''}>Killer</option>
        </select>
        <label class="owned-toggle" style="margin:0">
          <input type="checkbox" id="build-only-owned" ${buildDraft.onlyOwned ? 'checked' : ''}>
          Só perks desbloqueadas
        </label>
        <button class="primary-button" id="build-random-btn" type="button">Randomizar 4 perks</button>
        <button class="ghost-button" id="build-clear-btn" type="button">Limpar</button>
      </div>

      <div class="build-slots">${slotHTML}</div>

      <div class="toolbar" style="margin-top:10px;margin-bottom:0">
        <input class="filter-input" id="build-name" type="text" placeholder="Nome da build (ex.: Solo Q, Anti-Gen)…" value="${esc(buildDraft.name)}" style="min-width:220px">
        <select class="filter-input" id="build-char">
          <option value="">Personagem (opcional)</option>
          ${roleChars.map((c) => `<option value="${esc(c.id)}" ${buildDraft.charId === c.id ? 'selected' : ''}>${esc(charName(c))}</option>`).join('')}
        </select>
        <input class="filter-input" id="build-note" type="text" placeholder="Nota / itens / add-ons (opcional)…" value="${esc(buildDraft.note)}" style="min-width:200px">
        <button class="primary-button" id="build-save-btn" type="button">Salvar build</button>
      </div>
    </div>

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <h2 style="margin:0">Builds Salvas (${(state.builds || []).length})</h2>
        <span class="muted-txt" style="font-size:13px">${savedList.length} exibidas</span>
      </div>
      <div class="toolbar">
        <input class="filter-input" id="build-list-q" type="search" placeholder="Buscar build, perk ou personagem…" value="${esc(buildListFilter.q)}">
        <select class="filter-input" id="build-list-role">
          <option value="all" ${buildListFilter.role === 'all' ? 'selected' : ''}>Survivors e Killers</option>
          <option value="Survivor" ${buildListFilter.role === 'Survivor' ? 'selected' : ''}>Só Survivor</option>
          <option value="Killer" ${buildListFilter.role === 'Killer' ? 'selected' : ''}>Só Killer</option>
        </select>
      </div>
      <div class="builds-grid">
        ${
          savedList.map((b) => {
            const cObj = b.charId ? getById()[b.charId] : null;
            return `
              <article class="build-card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                  <div>
                    <div style="font-weight:700;font-size:15px">${esc(b.name || 'Build sem nome')}</div>
                    <div class="muted-txt" style="font-size:12px;margin-top:2px">
                      <span class="chip">${esc(b.role)}</span>
                      ${cObj ? `<span style="margin-left:6px">${esc(charName(cObj))}</span>` : ''}
                    </div>
                  </div>
                  <div style="display:flex;gap:6px">
                    <button class="ghost-button small-btn" data-build-load="${esc(b.id)}" type="button">Carregar</button>
                    <button class="ghost-button small-btn danger-btn" data-build-del="${esc(b.id)}" type="button">Excluir</button>
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:6px">
                  ${(b.perks || []).map((en) => {
                    const mp = allPerkMap[en];
                    const lbl = mp ? (S().lang === 'pt' ? mp.ptName : mp.enName) : en;
                    return `
                      <div class="build-perk-pill">
                        <span>${esc(lbl)}${mp && !mp.owned ? ' <span class="bad-txt" style="font-size:11px">(faltando)</span>' : ''}</span>
                        <a class="wiki-link" href="${wikiUrl(en)}" target="_blank" rel="noopener noreferrer">↗</a>
                      </div>
                    `;
                  }).join('')}
                </div>
                ${b.note ? `<div class="muted-txt" style="font-size:12px">${esc(b.note)}</div>` : ''}
              </article>
            `;
          }).join('') || '<p class="muted-txt">Nenhuma build salva ainda. Monte ou randomize uma acima e clique em <b>Salvar build</b>.</p>'
        }
      </div>
    </div>
  `;
}


/* ---------- Códigos Ativos (codes.json) ---------- */
function getFilteredCodes() {
  const today = new Date().toISOString().slice(0, 10);
  const all = Array.isArray(codesData.codes) ? codesData.codes : [];
  const isExpired = (c) => Boolean(c.expires && c.expires < today);
  const q = codeFilters.q.trim().toLowerCase();
  const list = all.filter((c) => {
    const exp = isExpired(c);
    if (!codeFilters.showExpired && exp) return false;
    if (codeFilters.cat !== 'all' && c.category !== codeFilters.cat) return false;
    const red = !!(state.redeemedCodes && state.redeemedCodes[c.code]);
    if (codeFilters.status === 'pending' && red) return false;
    if (codeFilters.status === 'redeemed' && !red) return false;
    if (!q) return true;
    return `${c.code} ${c.reward} ${c.category || ''}`.toLowerCase().includes(q);
  });
  return { all, list, isExpired };
}

function renderCodesView() {
  const { all, list, isExpired } = getFilteredCodes();
  const activeCount = all.filter((c) => !isExpired(c)).length;
  const redeemedCount = all.filter((c) => !isExpired(c) && state.redeemedCodes?.[c.code]).length;

  const cats = [...new Set(all.map((c) => c.category).filter(Boolean))];

  return `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:8px">
        <h2 style="margin:0">Códigos Ativos (${redeemedCount} / ${activeCount} resgatados)</h2>
        ${codesData.updatedAt ? `<span class="muted-txt" style="font-size:12px">Atualizado em ${esc(codesData.updatedAt)}</span>` : ''}
      </div>
      <p class="muted-txt" style="margin:0 0 14px;font-size:13px">
        Para resgatar no jogo: <b>Loja → Destaques → Resgatar Código</b> (canto inferior esquerdo).
      </p>
      <div class="toolbar">
        <input class="filter-input" id="code-q" type="search" placeholder="Buscar código ou recompensa…" value="${esc(codeFilters.q)}">
        <select class="filter-input" id="code-cat">
          <option value="all" ${codeFilters.cat === 'all' ? 'selected' : ''}>Todas categorias</option>
          ${cats.map((ct) => `<option value="${esc(ct)}" ${codeFilters.cat === ct ? 'selected' : ''}>${esc(ct)}</option>`).join('')}
        </select>
        <select class="filter-input" id="code-status">
          <option value="all" ${codeFilters.status === 'all' ? 'selected' : ''}>Todos</option>
          <option value="pending" ${codeFilters.status === 'pending' ? 'selected' : ''}>Ainda não resgatados</option>
          <option value="redeemed" ${codeFilters.status === 'redeemed' ? 'selected' : ''}>Já resgatados</option>
        </select>
        <label class="owned-toggle" style="margin:0">
          <input type="checkbox" id="code-expired" ${codeFilters.showExpired ? 'checked' : ''}>
          Mostrar expirados
        </label>
        <span class="muted-txt" style="font-size:13px">${list.length} exibidos</span>
        <div style="display:flex;gap:6px;margin-left:auto">
          <button class="ghost-button small-btn" id="codes-mark-all" type="button" ${list.length ? '' : 'disabled'}>Marcar todos</button>
          <button class="ghost-button small-btn" id="codes-unmark-all" type="button" ${list.length ? '' : 'disabled'}>Desmarcar todos</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Resgatado</th>
              <th>Código</th>
              <th>Recompensa</th>
              <th>Categoria</th>
              <th>Validade</th>
              <th class="num">Ação</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.map((c) => {
                const red = !!(state.redeemedCodes && state.redeemedCodes[c.code]);
                const exp = isExpired(c);
                const valTxt = c.expires
                  ? (exp ? `<span class="bad-txt">Expirado (${esc(c.expires)})</span>` : esc(c.expires.split('-').reverse().join('/')))
                  : '<span class="good-txt">Permanente</span>';
                return `
                  <tr class="${red ? 'owned-row' : ''}">
                    <td><input type="checkbox" data-redeem-code="${esc(c.code)}" ${red ? 'checked' : ''}></td>
                    <td><span class="code-badge">${esc(c.code)}</span></td>
                    <td>${esc(c.reward)}</td>
                    <td><span class="chip">${esc(c.category || 'Geral')}</span></td>
                    <td>${valTxt}</td>
                    <td class="num"><button class="ghost-button small-btn" data-copy-code="${esc(c.code)}" type="button">Copiar</button></td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="6" class="muted-txt">Nenhum código encontrado com esses filtros.</td></tr>'
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderPricesView() {
  const scope = priceFilters.scope || 'all';
  const t = computeTotals(scope);
  const tAll = scope === 'all' ? t : computeTotals('all');
  const tSur = scope === 'Survivor' ? t : computeTotals('Survivor');
  const tKil = scope === 'Killer' ? t : computeTotals('Killer');
  const econ = Math.max(0, t.packsAll.cost - t.packsMixed.cost);
  const scopeLabel = scope === 'Survivor' ? 'Só Survivors' : scope === 'Killer' ? 'Só Killers' : 'Coleção completa';

  const scenarioRow = (title, need, falta, pk) => {
    const packDesc =
      DATA.packs
        .filter((p) => pk.counts[p.id])
        .map((p) => `${pk.counts[p.id]}× ${fmtN(p.ac)} AC`)
        .join(' + ') || 'Nenhuma compra necessária';
    return `
      <tr>
        <td><b>${title}</b></td>
        <td class="num gold-txt">${fmtN(need)}</td>
        <td class="num">${fmtN(S().ac)}</td>
        <td class="num">${fmtN(falta)}</td>
        <td class="num">${fmtN(pk.ac)}</td>
        <td class="num good-txt"><b>${fmtR(pk.cost)}</b></td>
        <td>${packDesc}</td>
      </tr>
    `;
  };

  const goalRow = (label, gt) => `
    <tr>
      <td><b>${label}</b></td>
      <td class="num">${gt.missingAvail.length}</td>
      <td class="num gold-txt">${fmtN(gt.faltaAcMixed)} AC</td>
      <td class="num iri-txt">${fmtN(gt.faltaIS)} IS <span class="muted-txt" style="font-size:11px">(~${fmtN(gt.isLevelsEst)} nv)</span></td>
      <td class="num good-txt"><b>${fmtR(gt.packsMixed.cost)}</b></td>
      <td class="num">${fmtR(gt.packsAll.cost)}</td>
    </tr>
  `;

  const recs = recommendDLCs(scope);
  const recSavingsTotal = recs.reduce((s, r) => s + r.freshSavings, 0);

  const pq = priceFilters.q.trim().toLowerCase();
  const matchPriceFilter = (c, canBuyNow) => {
    if (priceFilters.type !== 'all' && c.type !== priceFilters.type) return false;
    if (priceFilters.status === 'now' && !canBuyNow) return false;
    if (priceFilters.status === 'wait' && canBuyNow) return false;
    if (priceFilters.wishOnly && !state.wishlist[c.id]) return false;
    if (!pq) return true;
    return `${c.id} ${c.name} ${c.namePt || ''}`.toLowerCase().includes(pq);
  };

  const isRows = t.missingIS
    .filter((c) => matchPriceFilter(c, isCost(c) <= S().is_))
    .sort((a, b) => (state.wishlist[b.id] ? 1 : 0) - (state.wishlist[a.id] ? 1 : 0) || isCost(a) - isCost(b) || charName(a).localeCompare(charName(b), 'pt'))
    .map((c) => {
      const baseIS = Number(c.is_) || 0;
      const promoIS = Math.round(baseIS * 0.5);
      const curIS = isCost(c);
      const canBuy = curIS <= S().is_;
      const diff = Math.max(0, Math.ceil(curIS - S().is_));
      const inCart = state.cart.some((x) => x.kind === 'char' && x.id === c.id);
      const wished = !!state.wishlist[c.id];
      return `
        <tr>
          <td><button class="star-btn ${wished ? 'on' : ''}" data-wish="${esc(c.id)}" type="button">${wished ? '★' : '☆'}</button></td>
          <td><span class="chip">${esc(c.id)}</span></td>
          <td><b>${esc(charName(c))}</b></td>
          <td>${esc(c.type)}</td>
          <td class="num">${fmtN(baseIS)} IS</td>
          <td class="num iri-txt">${fmtN(promoIS)} IS</td>
          <td class="num iri-txt"><b>${fmtN(curIS)} IS</b></td>
          <td>${canBuy ? '<span class="good-txt">Pode comprar agora</span>' : `<span class="muted-txt">Juntar IS (faltam ${fmtN(diff)})</span>`}</td>
          <td class="num"><button class="ghost-button small-btn" data-cart-char="${esc(c.id)}" type="button">${inCart ? 'No simulador ✓' : '+ Simulador'}</button></td>
        </tr>
      `;
    })
    .join('');

  const acRows = t.missingACOnly
    .filter((c) => matchPriceFilter(c, acCost(c) <= S().ac))
    .sort((a, b) => (state.wishlist[b.id] ? 1 : 0) - (state.wishlist[a.id] ? 1 : 0) || acCost(a) - acCost(b) || charName(a).localeCompare(charName(b), 'pt'))
    .map((c) => {
      const curAC = acCost(c);
      const canBuy = curAC <= S().ac;
      const diff = Math.max(0, Math.ceil(curAC - S().ac));
      const inCart = state.cart.some((x) => x.kind === 'char' && x.id === c.id);
      const wished = !!state.wishlist[c.id];
      return `
        <tr>
          <td><button class="star-btn ${wished ? 'on' : ''}" data-wish="${esc(c.id)}" type="button">${wished ? '★' : '☆'}</button></td>
          <td><span class="chip">${esc(c.id)}</span></td>
          <td><b>${esc(charName(c))}</b></td>
          <td>${esc(c.type)}</td>
          <td class="num gold-txt"><b>${fmtN(curAC)} AC</b></td>
          <td>${canBuy ? '<span class="good-txt">Pode comprar agora</span>' : `<span class="muted-txt">Juntar AC (faltam ${fmtN(diff)})</span>`}</td>
          <td class="num"><button class="ghost-button small-btn" data-cart-char="${esc(c.id)}" type="button">${inCart ? 'No simulador ✓' : '+ Simulador'}</button></td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="scope-tabs" role="tablist" aria-label="Objetivo da calculadora">
      <button class="scope-tab ${scope === 'all' ? 'active' : ''}" data-price-scope="all" type="button">Coleção completa (${tAll.missingAvail.length})</button>
      <button class="scope-tab ${scope === 'Survivor' ? 'active' : ''}" data-price-scope="Survivor" type="button">Só Survivors (${tSur.missingAvail.length})</button>
      <button class="scope-tab ${scope === 'Killer' ? 'active' : ''}" data-price-scope="Killer" type="button">Só Killers (${tKil.missingAvail.length})</button>
    </div>

    <div class="stats">
      <article class="stat">
        <div class="stat-label">${scopeLabel} — faltantes</div>
        <div class="stat-value">${t.missingAvail.length}</div>
        <div class="stat-sub">${t.missingIS.length} com IS · ${t.missingACOnly.length} só AC · ${t.missingUnavail.length} indisponíveis</div>
      </article>
      <article class="stat">
        <div class="stat-label">AC faltantes (mista)</div>
        <div class="stat-value gold">${fmtN(t.faltaAcMixed)}</div>
        <div class="stat-sub">Necessárias: ${fmtN(t.acMixed)} · Saldo: ${fmtN(S().ac)}</div>
      </article>
      <article class="stat">
        <div class="stat-label">IS faltantes (mista)</div>
        <div class="stat-value iri">${fmtN(t.faltaIS)}</div>
        <div class="stat-sub">Necessários: ${fmtN(t.isNeed)} · ~${fmtN(t.isLevelsEst)} níveis de conta</div>
      </article>
      <article class="stat">
        <div class="stat-label">Valor gasto (estratégia mista)</div>
        <div class="stat-value good">${fmtR(t.packsMixed.cost)}</div>
        <div class="stat-sub">Tudo em AC: ${fmtR(t.packsAll.cost)} · Economia: ${fmtR(econ)}</div>
      </article>
    </div>

    <div class="panel">
      <h2>Comparativo por objetivo (Survivors vs. Killers vs. Tudo)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Objetivo</th>
              <th class="num">Faltantes</th>
              <th class="num">AC faltantes (mista)</th>
              <th class="num">IS faltantes (estimativa)</th>
              <th class="num">Custo mista (R$)</th>
              <th class="num">Tudo em AC (R$)</th>
            </tr>
          </thead>
          <tbody>
            ${goalRow('Só Survivors', tSur)}
            ${goalRow('Só Killers', tKil)}
            ${goalRow('Coleção completa', tAll)}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <h2>Quanto custa fechar: ${scopeLabel}</h2>
      <p class="muted-txt" style="font-size:13px;margin-top:0">
        <b>Estratégia mista:</b> usa Iridescent Shards nos personagens originais disponíveis e Auric Cells só nos licenciados.
        <b>Tudo em AC:</b> ignora Shards e calcula a compra integral em Auric Cells.
        ${t.wishCount ? `<br><b>Seus desejados (★) neste objetivo:</b> ${t.wishCount} personagens — ${fmtN(t.wishAC)} AC e ${fmtN(t.wishIS)} IS.` : ''}
      </p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Cenário</th>
              <th class="num">AC necessárias</th>
              <th class="num">Saldo</th>
              <th class="num">Faltam</th>
              <th class="num">AC compradas</th>
              <th class="num">Custo (R$)</th>
              <th>Combinação mais barata</th>
            </tr>
          </thead>
          <tbody>
            ${scenarioRow('Estratégia mista', t.acMixed, t.faltaAcMixed, t.packsMixed)}
            ${scenarioRow('Tudo em AC', t.acAll, t.faltaAcAll, t.packsAll)}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:8px">
        <h2 style="margin:0">Otimizador de DLCs recomendadas</h2>
        <span class="good-txt" style="font-size:13px">Economia estimada vs. AC: ${fmtR(recSavingsTotal)}</span>
      </div>
      <p class="muted-txt" style="font-size:13px;margin-top:0">
        DLCs e expansões disponíveis que atualmente custam menos do que comprar os mesmos personagens faltantes em Auric Cells.
      </p>
      ${
        recs.length
          ? `<div class="table-wrap"><table><thead><tr><th>DLC / Pacote</th><th>Personagens cobertos</th><th class="num">Preço DLC</th><th class="num">R$/faltante</th><th class="num">Economia vs. AC</th><th class="num">Simulador</th></tr></thead><tbody>${recs
              .map((r) => {
                const inCart = state.cart.some((x) => x.kind === 'dlc' && x.id === r.dlc.id);
                return `<tr><td><b>${esc(r.dlc.name)}</b> <span class="chip">${esc(r.dlc.type)}</span></td><td>${r.freshChars.map((c) => esc(charName(c))).join(', ')}</td><td class="num">${fmtR(r.eff)}</td><td class="num">${fmtR(r.eff / r.freshChars.length)}</td><td class="num good-txt">+${fmtR(r.freshSavings)}</td><td class="num"><button class="ghost-button small-btn" data-cart-dlc="${esc(r.dlc.id)}" type="button">${inCart ? 'No simulador ✓' : '+ Simulador'}</button></td></tr>`;
              })
              .join('')}</tbody></table></div>`
          : '<p class="muted-txt" style="margin:0">Nenhuma DLC disponível gera economia direta sobre AC para os personagens restantes neste objetivo.</p>'
      }
    </div>

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <h2 style="margin:0">Lista de preços e prioridade por personagem</h2>
        <button class="ghost-button small-btn" id="toggle-is-promo" type="button">
          ${S().discIS >= 0.5 ? 'Promo IS 50%: ATIVA' : 'Ativar promo IS 50%'}
        </button>
      </div>
      <div class="toolbar">
        <input class="filter-input" id="price-q" type="search" placeholder="Buscar personagem ou ID…" value="${esc(priceFilters.q)}">
        <select class="filter-input" id="price-type">
          <option value="all" ${priceFilters.type === 'all' ? 'selected' : ''}>Survivors e Killers</option>
          <option value="Survivor" ${priceFilters.type === 'Survivor' ? 'selected' : ''}>Só Survivors</option>
          <option value="Killer" ${priceFilters.type === 'Killer' ? 'selected' : ''}>Só Killers</option>
        </select>
        <select class="filter-input" id="price-status">
          <option value="all" ${priceFilters.status === 'all' ? 'selected' : ''}>Todas as prioridades</option>
          <option value="now" ${priceFilters.status === 'now' ? 'selected' : ''}>Pode comprar agora</option>
          <option value="wait" ${priceFilters.status === 'wait' ? 'selected' : ''}>Juntar moedas</option>
        </select>
        <label class="chk-label">
          <input type="checkbox" id="price-wish" ${priceFilters.wishOnly ? 'checked' : ''}>
          Só desejados ★
        </label>
      </div>

      <h3 style="font-size:14px;margin:14px 0 8px;color:var(--iri)">Adquiríveis com Iridescent Shards (${t.missingIS.length} faltantes)</h3>
      <div class="table-wrap" style="margin-bottom:20px">
        <table>
          <thead>
            <tr>
              <th>★</th>
              <th>ID</th>
              <th>Personagem</th>
              <th>Tipo</th>
              <th class="num">IS normal</th>
              <th class="num">IS promo (-50%)</th>
              <th class="num">IS atual</th>
              <th>Prioridade</th>
              <th class="num">Simulador</th>
            </tr>
          </thead>
          <tbody>${isRows || '<tr><td colspan="9" class="muted-txt">Nenhum personagem nesta lista.</td></tr>'}</tbody>
        </table>
      </div>

      <h3 style="font-size:14px;margin:14px 0 8px;color:var(--gold)">Adquiríveis somente com Auric Cells (${t.missingACOnly.length} faltantes)</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>★</th>
              <th>ID</th>
              <th>Personagem</th>
              <th>Tipo</th>
              <th class="num">Custo em AC</th>
              <th>Prioridade</th>
              <th class="num">Simulador</th>
            </tr>
          </thead>
          <tbody>${acRows || '<tr><td colspan="7" class="muted-txt">Nenhum personagem nesta lista.</td></tr>'}</tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px">
        <h2 style="margin:0">Planejador de Bloodpoints (Prestígio P1 e P3)</h2>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted)">
          Média diária de BP
          <input class="filter-input small-input" id="bp-daily-input" type="number" min="1000" step="10000" value="${Math.round(Number(S().bpDaily) || 250000)}">
        </label>
      </div>
      <p class="muted-txt" style="font-size:13px;margin-top:0">
        Estimativa de ~1.100.000 BP por nível de prestígio para os personagens já adquiridos (${scopeLabel}).
      </p>
      ${(() => {
        const bp = computeBloodpoints(scope);
        return `
          <div class="stats stats-3" style="margin-bottom:0">
            <article class="stat">
              <div class="stat-label">Meta P1+ (${bp.needP1Count} faltam)</div>
              <div class="stat-value" style="font-size:21px">${fmtN(bp.bpP1)} BP</div>
              <div class="stat-sub">~${fmtN(bp.daysP1)} dias com ${fmtN(bp.daily)} BP/dia</div>
            </article>
            <article class="stat">
              <div class="stat-label">Meta P3+ (${bp.needP3Count} faltam)</div>
              <div class="stat-value" style="font-size:21px">${fmtN(bp.bpP3)} BP</div>
              <div class="stat-sub">~${fmtN(bp.daysP3)} dias com ${fmtN(bp.daily)} BP/dia</div>
            </article>
            <article class="stat">
              <div class="stat-label">Desejados adquiridos (★ ${bp.wishCount})</div>
              <div class="stat-value" style="font-size:21px">${fmtN(bp.bpWishP1)} <small class="muted-txt" style="font-size:12px">P1</small> / ${fmtN(bp.bpWishP3)} <small class="muted-txt" style="font-size:12px">P3</small></div>
              <div class="stat-sub">P1 em ~${fmtN(bp.daysWishP1)} dias · P3 em ~${fmtN(bp.daysWishP3)} dias</div>
            </article>
          </div>
        `;
      })()}
    </div>

    ${(() => {
      const shrine = getShrineCandidates(scope);
      if (!shrine.length) return '';
      return `
        <div class="panel">
          <h2>Planejador de Santuário dos Segredos (Shrine of Secrets)</h2>
          <p class="muted-txt" style="font-size:13px;margin-top:0">
            Personagens que você ainda não possui, mas já tem 1 ou 2 perks desbloqueadas (2.000 IS por perk no Santuário).
          </p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Personagem</th>
                  <th>Perks obtidas</th>
                  <th class="num">Restantes (Santuário)</th>
                  <th class="num">Preço personagem</th>
                  <th>Recomendação</th>
                </tr>
              </thead>
              <tbody>
                ${shrine
                  .map(
                    (s) => `
                  <tr>
                    <td><b>${esc(charName(s.char))}</b></td>
                    <td>${s.havePerks} / 3</td>
                    <td class="num iri-txt">${fmtN(s.shrineIS)} IS (${s.missingPerks}×)</td>
                    <td class="num">${s.charIS != null ? `${fmtN(s.charIS)} IS` : `${fmtN(s.charAC)} AC`}</td>
                    <td class="good-txt">${esc(s.advice)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    })()}

    <div class="panel">
      <h2>Pacotes de Auric Cells (Steam BR)</h2>
      <div class="packs-grid">
        ${DATA.packs
          .map(
            (p) => `
            <div class="pack-box">
              <b>${fmtN(p.ac)} AC</b>
              <small>${fmtR(p.price)}${p.bonus ? ` · bônus ${Math.round(p.bonus * 1000) / 10}%` : ''}</small>
              <small>${fmtR((p.price / p.ac) * 1000)} / 1.000 AC</small>
            </div>`
          )
          .join('')}
      </div>
    </div>
  `;
}

/* ---------- Simulador de Compras (aba Compras da planilha) ---------- */
function renderCartView() {
  const availChars = getChars()
    .filter((c) => !isOwned(c) && c.avail && !c.base)
    .sort((a, b) => charName(a).localeCompare(charName(b), 'pt'));
  const availDlcs = getDlcs()
    .filter((d) => (d.type === 'Capítulo' || d.type === 'Histórico') && !state.dlcs[d.id] && d.avail)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'));

  let spentAC = 0;
  let spentIS = 0;
  let spentBRL = 0;

  const rows = state.cart
    .map((item, idx) => {
      if (item.kind === 'char') {
        const c = getById()[item.id];
        if (!c) return '';
        const ic = isCost(c);
        const cur = item.currency === 'IS' && ic != null ? 'IS' : 'AC';
        const price = cur === 'IS' ? ic : acCost(c);
        if (cur === 'IS') spentIS += price;
        else spentAC += price;

        return `
          <tr>
            <td><b>${esc(charName(c))}</b> <span class="chip">${c.type}</span></td>
            <td>Personagem</td>
            <td>
              <select class="filter-input" style="min-width:95px;padding:5px 8px" data-cart-cur="${idx}">
                <option value="AC" ${cur === 'AC' ? 'selected' : ''}>AC</option>
                ${ic != null ? `<option value="IS" ${cur === 'IS' ? 'selected' : ''}>IS</option>` : ''}
              </select>
            </td>
            <td class="num ${cur === 'AC' ? 'gold-txt' : 'iri-txt'}">${fmtN(price)} ${cur}</td>
            <td class="num"><button class="ghost-button small-btn danger-btn" data-cart-del="${idx}" type="button">Remover</button></td>
          </tr>
        `;
      }
      const d = getDlcById()[item.id];
      if (!d) return '';
      const price = d.final ?? d.price ?? 0;
      const numPrice = typeof price === 'number' ? price : 0;
      spentBRL += numPrice;
      const chNames = (d.chars || []).map((id) => getById()[id]).filter(Boolean).map(charName).join(', ');
      return `
        <tr>
          <td><b>${esc(d.name)}</b><div class="muted-txt" style="font-size:11px">${esc(chNames)}</div></td>
          <td>DLC (${esc(d.type)})</td>
          <td>BRL</td>
          <td class="num good-txt">${fmtR(numPrice)}</td>
          <td class="num"><button class="ghost-button small-btn danger-btn" data-cart-del="${idx}" type="button">Remover</button></td>
        </tr>
      `;
    })
    .join('');

  const remAC = S().ac - spentAC;
  const remIS = S().is_ - spentIS;
  const deficitAC = Math.max(0, Math.ceil(spentAC - S().ac));
  const packForDeficit = minPacks(deficitAC);

  return `
    <div class="stats">
      <article class="stat">
        <div class="stat-label">Saldo inicial</div>
        <div class="stat-value" style="font-size:20px"><span class="gold-txt">${fmtN(S().ac)} AC</span> · <span class="iri-txt">${fmtN(S().is_)} IS</span></div>
        <div class="stat-sub">${state.cart.length} itens no simulador</div>
      </article>
      <article class="stat">
        <div class="stat-label">Gasto simulado em AC</div>
        <div class="stat-value gold">${fmtN(spentAC)}</div>
        <div class="stat-sub ${remAC < 0 ? 'bad-txt' : 'good-txt'}">Saldo restante: ${fmtN(remAC)} AC</div>
      </article>
      <article class="stat">
        <div class="stat-label">Gasto simulado em IS</div>
        <div class="stat-value iri">${fmtN(spentIS)}</div>
        <div class="stat-sub ${remIS < 0 ? 'bad-txt' : 'good-txt'}">Saldo restante: ${fmtN(remIS)} IS</div>
      </article>
      <article class="stat">
        <div class="stat-label">Gasto em dinheiro (DLCs + AC)</div>
        <div class="stat-value good">${fmtR(spentBRL + packForDeficit.cost)}</div>
        <div class="stat-sub">DLCs: ${fmtR(spentBRL)} · Pacote AC p/ déficit: ${fmtR(packForDeficit.cost)}</div>
      </article>
    </div>

    <div class="panel">
      <h2>Adicionar ao simulador</h2>
      <div class="toolbar" style="margin-bottom:0">
        <select class="filter-input" id="sim-add-char" style="min-width:240px">
          <option value="">Selecionar personagem faltante…</option>
          ${availChars
            .map((c) => {
              const ic = isCost(c);
              return `<option value="${esc(c.id)}">${esc(charName(c))} (${c.type} · ${fmtN(acCost(c))} AC${ic != null ? ` / ${fmtN(ic)} IS` : ''})</option>`;
            })
            .join('')}
        </select>
        <button class="ghost-button" id="sim-btn-add-char" type="button">+ Adicionar personagem</button>

        <select class="filter-input" id="sim-add-dlc" style="min-width:240px">
          <option value="">Selecionar DLC disponível…</option>
          ${availDlcs
            .map((d) => {
              const p = d.final ?? d.price ?? 0;
              return `<option value="${esc(d.id)}">${esc(d.name)} (${typeof p === 'number' ? fmtR(p) : 'Gratuita'})</option>`;
            })
            .join('')}
        </select>
        <button class="ghost-button" id="sim-btn-add-dlc" type="button">+ Adicionar DLC</button>
      </div>
    </div>

    ${(() => {
      const cartCharIds = new Set(
        state.cart.flatMap((it) => (it.kind === 'char' ? [it.id] : (getDlcById()[it.id]?.chars || [])))
      );
      if (cartCharIds.size < 2) return '';
      const packs = getDlcs().filter((d) => (d.type === 'Expansão' || d.type === 'Edição especial') && d.avail && !state.dlcs[d.id]);
      const rate = bestRate();
      let bestPack = null;
      for (const pk of packs) {
        const eff = pk.final != null ? pk.final : (typeof pk.price === 'number' ? pk.price : null);
        if (!eff) continue;
        const overlap = (pk.chars || []).filter((cid) => cartCharIds.has(cid));
        if (overlap.length < 2) continue;
        const dm = getById();
        const equiv = overlap.reduce((s, cid) => s + acCost(dm[cid] || { avail: false, ac: 0 }), 0) * rate;
        if (equiv - eff > 1) {
          if (!bestPack || equiv - eff > bestPack.savings) {
            bestPack = { dlc: pk, eff, overlapCount: overlap.length, savings: equiv - eff };
          }
        }
      }
      if (!bestPack) return '';
      return `
        <div class="panel" style="border-color:var(--good);background:rgba(130,184,154,0.08)">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div>
              <strong class="good-txt">Dica de economia no Simulador: ${esc(bestPack.dlc.name)} (${fmtR(bestPack.eff)})</strong>
              <div class="muted-txt" style="font-size:12px;margin-top:3px">
                Inclui ${bestPack.overlapCount} personagens do seu carrinho e economiza cerca de ${fmtR(bestPack.savings)} em relação a comprá-los em AC.
              </div>
            </div>
            <button class="ghost-button primary-btn small-btn" data-swap-pack="${esc(bestPack.dlc.id)}" type="button">Trocar pelo pacote</button>
          </div>
        </div>
      `;
    })()}
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <h2 style="margin:0">Lista de compras simulada</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="ghost-button" id="sim-clear" type="button" ${state.cart.length ? '' : 'disabled'}>Limpar lista</button>
          <button class="ghost-button primary-btn" id="sim-apply" type="button" ${state.cart.length ? '' : 'disabled'}>Aplicar compras à coleção</button>
        </div>
      </div>
      ${
        state.cart.length
          ? `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Categoria</th><th>Moeda</th><th class="num">Custo</th><th class="num">Ação</th></tr></thead><tbody>${rows}</tbody></table></div>`
          : '<p class="muted-txt" style="margin:0">Nenhum item no simulador. Adicione personagens ou DLCs acima, ou clique em "+ Simulador" nos cards.</p>'
      }
    </div>
  `;
}

/* ---------- Catálogo de DLCs ---------- */
function renderDLCsView() {
  const q = dlcFilters.q.trim().toLowerCase();
  const ft = dlcFilters.type;
  const fo = dlcFilters.owned;
  const fd = dlcFilters.deal;
  const rate = bestRate();
  const catalogDlcs = getDlcs().filter((d) => d.type === 'Capítulo' || d.type === 'Histórico');
  const types = [...new Set(catalogDlcs.map((d) => d.type))];

  const list = catalogDlcs.filter((d) => {
    const a = !!state.dlcs[d.id];
    if (ft !== 'all' && d.type !== ft) return false;
    if (fo === 'owned' && !a) return false;
    if (fo === 'missing' && a) return false;
    if (fo === 'unavail' && d.avail) return false;

    const effPrice = d.avail ? (d.final != null ? d.final : (typeof d.price === 'number' ? d.price : null)) : null;
    const ch = (d.chars || []).map((id) => getById()[id]).filter(Boolean);
    const hasWish = ch.some((c) => !!state.wishlist[c.id]);
    if (dlcFilters.wishOnly && !hasWish) return false;
    const miss = ch.filter((c) => !isOwned(c));
    const eq = miss.reduce((s, c) => s + acCost(c), 0) * rate;
    const isCheaper = d.avail && effPrice != null && miss.length > 0 && (effPrice === 0 || effPrice < eq);
    const isHistMin = d.avail && d.final != null && d.minPrice != null && d.final <= d.minPrice + 0.01;
    if (fd === 'cheaper' && !isCheaper) return false;
    if (fd === 'hist' && !isHistMin) return false;

    if (!q) return true;
    const hay = [d.name, d.type, d.notes || '', ...ch.map(charName)].join(' ').toLowerCase();
    return hay.includes(q);
  });

  const dlcHasWish = (dl) => (dl.chars || []).some((id) => !!state.wishlist[id]);
  if (fo !== 'unavail') {
    list.sort((a, b) => {
      if (a.avail !== b.avail) return a.avail ? -1 : 1;
      const wa = dlcHasWish(a);
      const wb = dlcHasWish(b);
      if (wa !== wb) return wa ? -1 : 1;
      return a.id.localeCompare(b.id);
    });
  }

  const cards = list
    .map((d) => {
      const a = !!state.dlcs[d.id];
      const effPrice = d.avail ? (d.final != null ? d.final : (typeof d.price === 'number' ? d.price : null)) : null;
      const ch = (d.chars || []).map((id) => getById()[id]).filter(Boolean);
      const miss = ch.filter((c) => !isOwned(c));
      const eq = miss.reduce((s, c) => s + acCost(c), 0) * rate;
      const inc = (d.includes || []).map((id) => getDlcById()[id]?.name).filter(Boolean);
      const inCart = state.cart.some((x) => x.kind === 'dlc' && x.id === d.id);
      const hasWish = ch.some((c) => !!state.wishlist[c.id]);

      let verdict = '<span class="muted-txt">—</span>';
      if (a) verdict = '<span class="good-txt">Adquirida</span>';
      else if (!d.avail || effPrice == null) {
        verdict = d.price === 0 ? '<span class="good-txt">Gratuita</span>' : '<span class="muted-txt">Indisponível</span>';
      } else if (!miss.length) verdict = '<span class="muted-txt">Sem personagens faltando</span>';
      else if (effPrice === 0) verdict = '<span class="good-txt">Gratuita</span>';
      else if (effPrice < eq) verdict = '<span class="good-txt">Mais barata que AC</span>';
      else verdict = '<span class="bad-txt">AC compensa mais</span>';

      const priceText =
        d.final != null && d.avail
          ? `${fmtR(d.final)}${d.disc ? ` (-${Math.round(d.disc * 100)}%)` : ''}`
          : typeof d.price === 'number' && d.avail
          ? fmtR(d.price)
          : d.price === 0
          ? 'Gratuita'
          : 'Indisponível';

      const histText =
        d.minPrice != null
          ? `Menor desde 09/2025: ${fmtR(d.minPrice)}${d.maxDisc ? ` (-${Math.round(d.maxDisc * 100)}%)` : ''}${d.minDate ? ` em ${d.minDate}` : ''}`
          : '';

      return `
        <article class="panel dlc-card ${a ? 'owned' : ''} ${!d.avail ? 'na' : ''} ${hasWish ? 'has-wish' : ''}" data-dlc-id="${esc(d.id)}">
          <div>
            <div class="dlc-head">
              <strong>${esc(d.name)}</strong>
              <span class="chip">${esc(d.type)}</span>
              ${d.kind ? `<span class="chip">${esc(d.kind)}</span>` : ''}
              ${hasWish ? '<span class="chip wish">★ Contém desejado</span>' : ''}
              ${d.avail && d.final != null && d.minPrice != null && d.final <= d.minPrice + 0.01 ? '<span class="chip hist">Menor preço histórico ★</span>' : ''}
              ${d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">SteamDB ↗</a>` : ''}
            </div>
            ${inc.length ? `<div class="muted-txt" style="font-size:12px">Inclui DLCs: ${esc(inc.join(', '))}</div>` : ''}
            <div class="dlc-chars">
              ${ch.map((c) => `<span class="chip ${isOwned(c) ? 'base' : state.wishlist[c.id] ? 'wish' : ''}">${state.wishlist[c.id] ? '★ ' : ''}${esc(charName(c))}</span>`).join('')}
            </div>
            <div class="dlc-metrics">
              <span>Preço: <b>${priceText}</b></span>
              <span>Faltam: <b>${miss.length}/${ch.length}</b></span>
              ${effPrice && miss.length && d.avail ? `<span>R$/faltante: <b>${fmtR(effPrice / miss.length)}</b></span>` : ''}
              ${miss.length && eq ? `<span>Equiv. AC: <b>${fmtR(eq)}</b></span>` : ''}
              <span>Veredito: ${verdict}</span>
            </div>
            ${histText ? `<div class="muted-txt" style="font-size:11px;margin-top:4px">${esc(histText)}</div>` : ''}
            ${d.notes ? `<div class="muted-txt" style="font-size:11px;margin-top:4px">${esc(d.notes)}</div>` : ''}
          </div>
          <div class="dlc-actions">
            <label class="chk-label">
              <input type="checkbox" data-act="dlc-own" ${a ? 'checked' : ''}>
              Adquirida
            </label>
            ${
              !a && d.avail
                ? `<button class="ghost-button small-btn" data-cart-dlc="${esc(d.id)}" type="button">${inCart ? 'No simulador ✓' : '+ Simulador'}</button>`
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  return `
    <div class="toolbar">
      <input class="filter-input" id="dlc-q" type="search" placeholder="Buscar DLC ou personagem…" value="${esc(dlcFilters.q)}">
      <select class="filter-input" id="dlc-type">
        <option value="all" ${ft === 'all' ? 'selected' : ''}>Todos os tipos</option>
        ${types.map((t) => `<option value="${esc(t)}" ${ft === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
      </select>
      <select class="filter-input" id="dlc-owned">
        <option value="all" ${fo === 'all' ? 'selected' : ''}>Todas</option>
        <option value="missing" ${fo === 'missing' ? 'selected' : ''}>Não adquiridas</option>
        <option value="owned" ${fo === 'owned' ? 'selected' : ''}>Adquiridas</option>
        <option value="unavail" ${fo === 'unavail' ? 'selected' : ''}>Só indisponíveis</option>
      </select>
      <select class="filter-input" id="dlc-deal">
        <option value="all" ${fd === 'all' ? 'selected' : ''}>Qualquer custo-benefício</option>
        <option value="cheaper" ${fd === 'cheaper' ? 'selected' : ''}>Mais barata que AC</option>
        <option value="hist" ${fd === 'hist' ? 'selected' : ''}>No menor preço histórico</option>
      </select>
      <label class="owned-toggle" style="margin:0">
        <input type="checkbox" id="dlc-wish" ${dlcFilters.wishOnly ? 'checked' : ''}>
        ★ Só com desejados
      </label>
      <span class="muted-txt" style="font-size:13px">${list.length} DLCs</span>
    </div>
    <div class="dlc-list">${cards || '<p class="muted-txt">Nenhuma DLC encontrada.</p>'}</div>
  `;
}

/* ---------- Configurações ---------- */
function renderConfigView() {
  return `
    <div class="panel">
      <h2>Saldo e descontos</h2>
      <div class="config-grid">
        <label class="config-field">
          Saldo de Auric Cells
          <input class="filter-input" id="cfg-ac" type="number" min="0" value="${S().ac}">
        </label>
        <label class="config-field">
          Saldo de Iridescent Shards
          <input class="filter-input" id="cfg-is" type="number" min="0" value="${S().is_}">
        </label>
        <label class="config-field">
          Desconto em Auric Cells (%)
          <input class="filter-input" id="cfg-dac" type="number" min="0" max="100" value="${Math.round((S().discAC || 0) * 100)}">
        </label>
        <label class="config-field">
          Desconto em Iridescent Shards (%)
          <input class="filter-input" id="cfg-dis" type="number" min="0" max="100" value="${Math.round((S().discIS || 0) * 100)}">
        </label>
        <label class="config-field">
          Idioma dos nomes
          <select class="filter-input" id="cfg-lang">
            <option value="pt" ${S().lang === 'pt' ? 'selected' : ''}>Português (PT-BR)</option>
            <option value="en" ${S().lang === 'en' ? 'selected' : ''}>Inglês (EN)</option>
          </select>
        </label>
        <label class="config-field">
          Retratos dos personagens
          <select class="filter-input" id="cfg-img">
            <option value="1" ${S().img ? 'selected' : ''}>Exibir retratos</option>
            <option value="0" ${!S().img ? 'selected' : ''}>Ocultar retratos</option>
          </select>
        </label>
      </div>
      <div style="display:grid;gap:10px;margin-top:16px">
        <label class="chk-label">
          <input type="checkbox" id="cfg-perks" ${S().perksAuto ? 'checked' : ''}>
          Marcar automaticamente as 3 perks ao marcar o personagem como adquirido
        </label>
        <label class="chk-label">
          <input type="checkbox" id="cfg-base" ${S().hasBase ? 'checked' : ''}>
          Possuo o jogo base na Steam (inclui personagens iniciais)
        </label>
      </div>
    </div>

    <div class="panel">
      <h2>Backup e restauração</h2>
      <p class="muted-txt" style="font-size:13px;margin-top:0">
        Seu progresso fica salvo apenas neste navegador. Exporte um JSON para guardar ou transferir para outro dispositivo.
      </p>
      <div class="toolbar" style="margin-bottom:0">
        <button class="ghost-button" id="cfg-export" type="button">Exportar JSON</button>
        <button class="ghost-button" id="cfg-import" type="button">Importar JSON</button>
        <button class="ghost-button danger-btn" id="cfg-reset" type="button">Zerar progresso</button>
        <input id="file-import" type="file" accept="application/json" hidden>
      </div>
    </div>

  `;
}

/* ---------- Navegação e Render ---------- */
const PAGE_TITLES = {
  inicio: 'Visão geral',
  survivors: 'Survivors',
  killers: 'Killers',
  perks: 'Perks & Santuário',
  builds: 'Builds & Randomizador',
  catalog: 'Explorar — Itens, Poderes, Complementos & Oferendas',
  codes: 'Códigos Ativos',
  precos: 'Calculadora AC / IS',
  compras: 'Simulador de Compras',
  dlcs: 'Catálogo de DLCs',
  config: 'Configurações',
};

function setPage(p) {
  currentPage = PAGE_TITLES[p] ? p : 'inicio';
  document.querySelectorAll('.nav-link').forEach((a) => {
    a.classList.toggle('active', a.dataset.page === currentPage);
  });
  document.querySelectorAll('.nav-sub-link').forEach((a) => {
    a.classList.toggle('active', currentPage === 'catalog' && a.dataset.catTab === catalogFilters.tab);
  });
  $('#page-title').textContent = PAGE_TITLES[currentPage];
  render();
}

function render() {
  const app = $('#app');
  try {
    if (currentPage === 'inicio') app.innerHTML = renderOverview();
    else if (currentPage === 'survivors') app.innerHTML = renderCharactersView('Survivor');
    else if (currentPage === 'killers') app.innerHTML = renderCharactersView('Killer');
    else if (currentPage === 'perks') app.innerHTML = renderPerksView();
    else if (currentPage === 'builds') app.innerHTML = renderBuildsView();
    else if (currentPage === 'catalog') app.innerHTML = renderCatalogView();
    else if (currentPage === 'codes') app.innerHTML = renderCodesView();
    else if (currentPage === 'precos') app.innerHTML = renderPricesView();
    else if (currentPage === 'compras') app.innerHTML = renderCartView();
    else if (currentPage === 'dlcs') app.innerHTML = renderDLCsView();
    else if (currentPage === 'config') app.innerHTML = renderConfigView();
  } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="panel"><h2>Erro ao renderizar esta tela</h2><p class="muted-txt">${esc(err.message)}</p><button class="ghost-button danger-btn" id="cfg-reset" type="button">Restaurar estado padrão</button></div>`;
  }
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dbd-collection-tracker-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup JSON exportado!');
}

/* ---------- Eventos Globais ---------- */
document.addEventListener('click', (e) => {
  const nav = e.target.closest('[data-page]');
  if (nav) {
    e.preventDefault();
    const grp = $('#nav-catalog-group');
    if (nav.id === 'nav-catalog-toggle') {
      if (grp) {
        if (currentPage === 'catalog') {
          grp.classList.toggle('open');
          return;
        }
        grp.classList.add('open');
      }
    } else if (nav.dataset.catTab) {
      catalogFilters = { ...catalogFilters, tab: nav.dataset.catTab, q: '', role: 'all', origin: 'all', rarity: 'all', page: 1 };
      if (grp) grp.classList.add('open');
    }
    location.hash = nav.dataset.page;
    setPage(nav.dataset.page);
    return;
  }

  const go = e.target.closest('[data-go]');
  if (go) {
    location.hash = go.dataset.go;
    setPage(go.dataset.go);
    return;
  }

  if (e.target.id === 'export-btn' || e.target.id === 'cfg-export') {
    exportBackup();
    return;
  }

  if (e.target.id === 'lang-toggle-btn') {
    S().lang = S().lang === 'pt' ? 'en' : 'pt';
    saveState();
    render();
    showToast(`Idioma dos nomes: ${S().lang === 'pt' ? 'Português' : 'Inglês'}`);
    return;
  }

  if (e.target.id === 'save-balances') {
    S().ac = Math.max(0, Number($('#balance-ac').value) || 0);
    S().is_ = Math.max(0, Number($('#balance-is').value) || 0);
    saveState();
    render();
    showToast('Saldos atualizados!');
    return;
  }

  if (e.target.id === 'toggle-is-promo') {
    S().discIS = S().discIS >= 0.5 ? 0 : 0.5;
    saveState();
    render();
    showToast(S().discIS >= 0.5 ? 'Promoção de 50% em IS ativada!' : 'Promoção em IS desativada.');
    return;
  }

  const togglePerk = e.target.dataset.togglePerk;
  if (togglePerk) {
    const [cid, idxStr] = togglePerk.split(':');
    const idx = Number(idxStr);
    if (!Array.isArray(state.perks[cid])) state.perks[cid] = [false, false, false];
    state.perks[cid][idx] = !state.perks[cid][idx];
    saveState();
    render();
    return;
  }

  const wishId = e.target.dataset.wish;
  if (wishId) {
    state.wishlist[wishId] = !state.wishlist[wishId];
    saveState();
    render();
    showToast(state.wishlist[wishId] ? `${charName(getById()[wishId])} marcado como desejado ★` : 'Removido dos desejados.');
    return;
  }

  const scopeBtn = e.target.closest('[data-price-scope]');
  if (scopeBtn) {
    priceFilters.scope = scopeBtn.dataset.priceScope;
    render();
    return;
  }

  const cartCharId = e.target.dataset.cartChar;
  if (cartCharId) {
    const idx = state.cart.findIndex((x) => x.kind === 'char' && x.id === cartCharId);
    if (idx >= 0) {
      state.cart.splice(idx, 1);
      showToast('Removido do simulador.');
    } else {
      const c = getById()[cartCharId];
      const cur = isCost(c) != null ? 'IS' : 'AC';
      state.cart.push({ kind: 'char', id: cartCharId, currency: cur });
      showToast(`${charName(c)} adicionado ao simulador (${cur}).`);
    }
    saveState();
    render();
    return;
  }

  const cartDlcId = e.target.dataset.cartDlc;
  if (cartDlcId) {
    const idx = state.cart.findIndex((x) => x.kind === 'dlc' && x.id === cartDlcId);
    if (idx >= 0) {
      state.cart.splice(idx, 1);
      showToast('DLC removida do simulador.');
    } else {
      state.cart.push({ kind: 'dlc', id: cartDlcId, currency: 'BRL' });
      showToast(`${getDlcById()[cartDlcId]?.name} adicionada ao simulador.`);
    }
    saveState();
    render();
    return;
  }

  if (e.target.id === 'sim-btn-add-char') {
    const id = $('#sim-add-char')?.value;
    if (!id) return;
    if (!state.cart.some((x) => x.kind === 'char' && x.id === id)) {
      const c = getById()[id];
      state.cart.push({ kind: 'char', id, currency: isCost(c) != null ? 'IS' : 'AC' });
      saveState();
      render();
      showToast(`${charName(c)} adicionado ao simulador.`);
    }
    return;
  }

  if (e.target.id === 'sim-btn-add-dlc') {
    const id = $('#sim-add-dlc')?.value;
    if (!id) return;
    if (!state.cart.some((x) => x.kind === 'dlc' && x.id === id)) {
      state.cart.push({ kind: 'dlc', id, currency: 'BRL' });
      saveState();
      render();
      showToast(`${getDlcById()[id]?.name} adicionada ao simulador.`);
    }
    return;
  }

  const pStep = e.target.closest('[data-prestige-step]');
  if (pStep) {
    const cid = pStep.dataset.cid;
    const delta = Number(pStep.dataset.prestigeStep) || 0;
    const cur = Number(state.prestige[cid]) || 0;
    const val = Math.max(0, Math.min(100, cur + delta));
    state.prestige[cid] = val;
    if (val >= 1) {
      state.owned[cid] = true;
      if (!Array.isArray(state.perks[cid])) state.perks[cid] = [false, false, false];
      state.perks[cid] = [true, true, true];
    }
    saveState();
    render();
    return;
  }

  if (e.target.id === 'build-random-btn') {
    randomizeBuildDraft();
    render();
    return;
  }

  if (e.target.id === 'build-clear-btn') {
    buildDraft.name = '';
    buildDraft.charId = '';
    buildDraft.note = '';
    buildDraft.perks = ['', '', '', ''];
    render();
    return;
  }

  if (e.target.id === 'build-save-btn') {
    const chosen = buildDraft.perks.filter(Boolean);
    if (!chosen.length) {
      showToast('Escolha ou randomize pelo menos 1 perk antes de salvar.');
      return;
    }
    const id = 'B' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (!Array.isArray(state.builds)) state.builds = [];
    state.builds.unshift({
      id,
      name: buildDraft.name.trim() || `Build ${buildDraft.role} #${state.builds.length + 1}`,
      role: buildDraft.role,
      charId: buildDraft.charId || '',
      perks: [...chosen],
      note: buildDraft.note.trim(),
      createdAt: new Date().toISOString(),
    });
    saveState();
    render();
    showToast('Build salva!');
    return;
  }

  const loadBid = e.target.dataset.buildLoad;
  if (loadBid) {
    const b = (state.builds || []).find((x) => x.id === loadBid);
    if (b) {
      buildDraft.role = b.role || 'Survivor';
      buildDraft.name = b.name || '';
      buildDraft.charId = b.charId || '';
      buildDraft.note = b.note || '';
      buildDraft.perks = [b.perks?.[0] || '', b.perks?.[1] || '', b.perks?.[2] || '', b.perks?.[3] || ''];
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
  }

  const delBid = e.target.dataset.buildDel;
  if (delBid) {
    state.builds = (state.builds || []).filter((x) => x.id !== delBid);
    saveState();
    render();
    showToast('Build removida.');
    return;
  }

  const wishPerk = e.target.closest('[data-wish-perk]');
  if (wishPerk) {
    const pName = wishPerk.dataset.wishPerk;
    if (!state.perkWishlist) state.perkWishlist = {};
    state.perkWishlist[pName] = !state.perkWishlist[pName];
    saveState();
    render();
    return;
  }

  const copyCode = e.target.dataset.copyCode;
  if (copyCode) {
    copyText(copyCode);
    showToast(`Código ${copyCode} copiado!`);
    return;
  }

  const delIdx = e.target.dataset.cartDel;
  if (delIdx != null) {
    state.cart.splice(Number(delIdx), 1);
    saveState();
    render();
    return;
  }

  if (e.target.id === 'sim-clear') {
    state.cart = [];
    saveState();
    render();
    showToast('Lista do simulador limpa.');
    return;
  }

  if (e.target.id === 'sim-apply') {
    openModal({
      title: 'Aplicar compras à coleção',
      body: 'Isso marcará todos os personagens e DLCs do simulador como adquiridos e descontará os valores gastos do seu saldo de AC e IS.',
      confirmText: 'Aplicar compras',
      onConfirm: () => {
        let spentAC = 0;
        let spentIS = 0;
        const markDlc = (dl) => {
          state.dlcs[dl.id] = true;
          (dl.chars || []).forEach((cid) => {
            state.owned[cid] = true;
            if (S().perksAuto) state.perks[cid] = [true, true, true];
          });
          (dl.includes || []).forEach((incId) => {
            if (getDlcById()[incId] && !state.dlcs[incId]) markDlc(getDlcById()[incId]);
          });
        };
        state.cart.forEach((item) => {
          if (item.kind === 'char') {
            const c = getById()[item.id];
            if (!c) return;
            state.owned[c.id] = true;
            if (S().perksAuto) state.perks[c.id] = [true, true, true];
            if (item.currency === 'IS' && isCost(c) != null) spentIS += isCost(c);
            else spentAC += acCost(c);
          } else if (item.kind === 'dlc' && getDlcById()[item.id]) {
            markDlc(getDlcById()[item.id]);
          }
        });
        S().ac = Math.max(0, Math.round(S().ac - spentAC));
        S().is_ = Math.max(0, Math.round(S().is_ - spentIS));
        state.cart = [];
        saveState();
        render();
        showToast('Compras aplicadas à coleção!');
      },
    });
    return;
  }

  if (e.target.id === 'cfg-import') {
    $('#file-import')?.click();
    return;
  }

  if (e.target.id === 'cfg-reset') {
    openModal({
      title: 'Zerar progresso',
      body: 'Tem certeza que deseja apagar todo o progresso salvo neste navegador (personagens, perks, prestígios, DLCs e saldos)?',
      confirmText: 'Zerar tudo',
      danger: true,
      onConfirm: () => {
        state = defaults();
        saveState();
        render();
        showToast('Progresso zerado.');
      },
    });
  }
});

document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'char-q') {
    charFilters.q = e.target.value;
    const type = currentPage === 'killers' ? 'Killer' : 'Survivor';
    const list = getFilteredChars(type);
    const grid = $('#char-grid');
    if (grid) grid.innerHTML = list.map(characterCardHTML).join('') || '<p class="muted-txt">Nenhum personagem encontrado.</p>';
    const cnt = $('#char-count');
    if (cnt) cnt.textContent = `${list.length} exibidos`;
    return;
  }
  if (id === 'perk-q') {
    perkFilters.q = e.target.value;
    render();
    const inp = $('#perk-q');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    return;
  }
  if (id === 'price-q') {
    priceFilters.q = e.target.value;
    render();
    const inp = $('#price-q');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    return;
  }
  if (id === 'dlc-q') {
    dlcFilters.q = e.target.value;
    render();
    const inp = $('#dlc-q');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    return;
  }
  if (id === 'cat-q') {
    catalogFilters.q = e.target.value;
    catalogFilters.page = 1;
    render();
    const inp = $('#cat-q');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    return;
  }
  if (id === 'code-q') {
    codeFilters.q = e.target.value;
    render();
    const inp = $('#code-q');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    return;
  }
  if (id === 'build-name') { buildDraft.name = e.target.value; return; }
  if (id === 'build-note') { buildDraft.note = e.target.value; return; }
  if (id === 'build-list-q') {
    buildListFilter.q = e.target.value;
    render();
    const inp = $('#build-list-q');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
    return;
  }
  if (id === 'cfg-ac') { S().ac = Math.max(0, Number(e.target.value) || 0); saveState(); }
  if (id === 'cfg-is') { S().is_ = Math.max(0, Number(e.target.value) || 0); saveState(); }
  if (id === 'cfg-dac') { S().discAC = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100; saveState(); }
  if (id === 'cfg-dis') { S().discIS = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100; saveState(); }
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'char-owned') { charFilters.owned = t.value; render(); return; }
  if (t.id === 'char-lic') { charFilters.lic = t.value; render(); return; }
  if (t.id === 'char-prestige') { charFilters.prestige = t.value; render(); return; }
  if (t.id === 'char-sort') { charFilters.sort = t.value; render(); return; }
  if (t.id === 'price-wish') { priceFilters.wishOnly = t.checked; render(); return; }
  if (t.id === 'cat-origin') { catalogFilters.origin = t.value; catalogFilters.page = 1; render(); return; }
  if (t.id === 'cat-rarity') { catalogFilters.rarity = t.value; catalogFilters.page = 1; render(); return; }
  if (t.id === 'cat-per-page') { catalogFilters.perPage = t.value === 'all' ? 'all' : Number(t.value); catalogFilters.page = 1; render(); return; }
  if (t.id === 'code-cat') { codeFilters.cat = t.value; render(); return; }
  if (t.id === 'code-status') { codeFilters.status = t.value; render(); return; }
  if (t.id === 'code-expired') { codeFilters.showExpired = t.checked; render(); return; }
  if (t.dataset.redeemCode) {
    if (!state.redeemedCodes) state.redeemedCodes = {};
    state.redeemedCodes[t.dataset.redeemCode] = t.checked;
    saveState();
    render();
    return;
  }
  if (t.id === 'build-role') {
    buildDraft.role = t.value;
    buildDraft.charId = '';
    buildDraft.perks = ['', '', '', ''];
    render();
    return;
  }
  if (t.id === 'build-only-owned') { buildDraft.onlyOwned = t.checked; render(); return; }
  if (t.id === 'build-char') { buildDraft.charId = t.value; return; }
  if (t.id === 'build-list-role') { buildListFilter.role = t.value; render(); return; }
  if (t.dataset.buildSlot != null) {
    buildDraft.perks[Number(t.dataset.buildSlot)] = t.value;
    render();
    return;
  }
  if (t.id === 'perk-role') { perkFilters.role = t.value; render(); return; }
  if (t.id === 'perk-owned') { perkFilters.owned = t.value; render(); return; }
  if (t.id === 'perk-sort') { perkFilters.sort = t.value; render(); return; }
  if (t.dataset.togglePerkChk) {
    const [cid, idxStr] = t.dataset.togglePerkChk.split(':');
    const idx = Number(idxStr);
    if (!Array.isArray(state.perks[cid])) state.perks[cid] = [false, false, false];
    state.perks[cid][idx] = t.checked;
    saveState();
    render();
    return;
  }
  if (t.id === 'price-type') { priceFilters.type = t.value; render(); return; }
  if (t.id === 'price-status') { priceFilters.status = t.value; render(); return; }
  if (t.id === 'dlc-type') { dlcFilters.type = t.value; render(); return; }
  if (t.id === 'dlc-owned') { dlcFilters.owned = t.value; render(); return; }
  if (t.id === 'dlc-deal') { dlcFilters.deal = t.value; render(); return; }
  if (t.id === 'dlc-wish') { dlcFilters.wishOnly = t.checked; render(); return; }

  if (t.id === 'cfg-lang') { S().lang = t.value; saveState(); render(); return; }
  if (t.id === 'cfg-img') { S().img = t.value === '1'; saveState(); render(); return; }
  if (t.id === 'cfg-perks') { S().perksAuto = t.checked; saveState(); return; }
  if (t.id === 'cfg-base') { S().hasBase = t.checked; saveState(); render(); return; }

  if (t.id === 'file-import' && t.files?.[0]) {
    t.files[0]
      .text()
      .then((txt) => {
        const parsed = JSON.parse(txt);
        if (!parsed || typeof parsed !== 'object' || !parsed.owned) throw new Error('Formato inválido');
        state = normalizeState(parsed);
        saveState();
        render();
        showToast('Backup importado com sucesso!');
      })
      .catch(() => showToast('Arquivo JSON inválido.'))
      .finally(() => { t.value = ''; });
    return;
  }

  if (t.dataset.cartCur != null) {
    const idx = Number(t.dataset.cartCur);
    if (state.cart[idx]) {
      state.cart[idx].currency = t.value;
      saveState();
      render();
    }
    return;
  }

  const act = t.dataset.act;
  if (!act) return;

  if (act === 'dlc-own') {
    const dlcId = t.closest('[data-dlc-id]')?.dataset.dlcId;
    const d = getDlcById()[dlcId];
    if (!d) return;
    const on = t.checked;
    const mark = (dl) => {
      state.dlcs[dl.id] = on;
      if (!on) return;
      (dl.chars || []).forEach((cid) => {
        state.owned[cid] = true;
        if (S().perksAuto) state.perks[cid] = [true, true, true];
      });
      (dl.includes || []).forEach((incId) => {
        if (getDlcById()[incId] && !state.dlcs[incId]) mark(getDlcById()[incId]);
      });
    };
    mark(d);
    saveState();
    render();
    return;
  }

  const card = t.closest('.character-card');
  if (!card) return;
  const cid = card.dataset.id;
  if (!state.perks[cid]) state.perks[cid] = [false, false, false];

  if (act === 'own') {
    state.owned[cid] = t.checked;
    if (S().perksAuto) state.perks[cid] = [t.checked, t.checked, t.checked];
  } else if (act === 'perk') {
    state.perks[cid][Number(t.dataset.i)] = t.checked;
  } else if (act === 'prestige') {
    const val = Math.max(0, Math.min(100, Number(t.value) || 0));
    state.prestige[cid] = val;
    if (val >= 1) {
      state.owned[cid] = true;
      state.perks[cid] = [true, true, true];
    }
  }
  saveState();
  render();
});

const initialHash = location.hash.slice(1);
setPage(PAGE_TITLES[initialHash] ? initialHash : 'inicio');
loadShrine();
loadCodes();
loadCatalog();

/* ---------- Edição rápida de DLC, Resumo Discord & Custom Data ---------- */
let editingDlcId = null;

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast('Resumo copiado para a área de transferência!')).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('Resumo copiado!');
  } catch (e) {
    showToast('Não foi possível copiar.');
  }
  ta.remove();
}

$('#dlc-edit-backdrop')?.addEventListener('click', (e) => {
  if (e.target.id === 'dlc-edit-backdrop') { $('#dlc-edit-backdrop').hidden = true; editingDlcId = null; }
});
$('#dlc-edit-save')?.addEventListener('click', () => {
  if (!editingDlcId) return;
  const price = Math.max(0, Number($('#edit-dlc-price').value) || 0);
  const discPct = Math.max(0, Math.min(100, Number($('#edit-dlc-disc').value) || 0));
  const disc = discPct / 100;
  const final = Math.round(price * (1 - disc) * 100) / 100;
  const avail = !!$('#edit-dlc-avail').checked;
  state.dlcOverrides[editingDlcId] = { price, disc, final, avail };
  saveState();
  $('#dlc-edit-backdrop').hidden = true;
  editingDlcId = null;
  render();
  showToast('Preço da DLC atualizado!');
});
$('#dlc-edit-reset')?.addEventListener('click', () => {
  if (!editingDlcId) return;
  delete state.dlcOverrides[editingDlcId];
  saveState();
  $('#dlc-edit-backdrop').hidden = true;
  editingDlcId = null;
  render();
  showToast('Preço restaurado ao padrão da planilha.');
});

document.addEventListener('click', (e) => {
  const catTabBtn = e.target.closest('[data-cat-tab]');
  if (catTabBtn) {
    catalogFilters = { tab: catTabBtn.dataset.catTab, q: '', role: 'all', origin: 'all', rarity: 'all', page: 1, perPage: catalogFilters.perPage };
    document.querySelectorAll('.nav-sub-link').forEach((a) => {
      a.classList.toggle('active', currentPage === 'catalog' && a.dataset.catTab === catalogFilters.tab);
    });
    render();
    return;
  }
  if (e.target.id === 'cat-clear-filters') {
    catalogFilters = { ...catalogFilters, q: '', role: 'all', origin: 'all', rarity: 'all', page: 1 };
    render();
    return;
  }
  if (e.target.id === 'cat-prev-page') {
    catalogFilters.page = Math.max(1, (catalogFilters.page || 1) - 1);
    render();
    return;
  }
  if (e.target.id === 'cat-next-page') {
    catalogFilters.page = (catalogFilters.page || 1) + 1;
    render();
    return;
  }
  if (e.target.id === 'codes-mark-all' || e.target.id === 'codes-unmark-all') {
    const mark = e.target.id === 'codes-mark-all';
    const { list } = getFilteredCodes();
    if (!state.redeemedCodes) state.redeemedCodes = {};
    for (const c of list) {
      if (mark) state.redeemedCodes[c.code] = true;
      else delete state.redeemedCodes[c.code];
    }
    saveState();
    render();
    showToast(mark ? `${list.length} códigos marcados como resgatados!` : `${list.length} códigos desmarcados.`);
    return;
  }
  if (e.target.id === 'copy-summary-btn') {
    const t = computeTotals('all');
    const pct = t.total ? Math.round((t.ownedCount / t.total) * 100) : 0;
    const msg = [
      `**Dead by Daylight — Collection Tracker**`,
      `• Coleção: **${t.ownedCount}/${t.total}** (${pct}%)`,
      `• Survivors: **${t.surOwned}/${t.surTotal}** | Killers: **${t.kilOwned}/${t.kilTotal}**`,
      `• Prestígio: **${t.p1Count}** em P1+ | **${t.p3Count}** em P3+`,
      `• Perks marcadas: **${t.perksUnlocked}/${t.perksTotal}**`,
      `• Faltam (estratégia mista): **${fmtN(t.faltaAcMixed)} AC** + **${fmtN(t.faltaIS)} IS** (~${fmtR(t.packsMixed.cost)})`,
    ].join('\n');
    copyText(msg);
    return;
  }

  const swapId = e.target.dataset.swapPack;
  if (swapId) {
    const pk = getDlcById()[swapId];
    if (!pk) return;
    const pkSet = new Set(pk.chars || []);
    state.cart = state.cart.filter((it) => {
      if (it.kind === 'char') return !pkSet.has(it.id);
      const d = getDlcById()[it.id];
      return !d || !(d.chars || []).some((cid) => pkSet.has(cid));
    });
    state.cart.push({ kind: 'dlc', id: swapId, currency: 'BRL' });
    saveState();
    render();
    showToast(`Carrinho atualizado para ${pk.name}!`);
    return;
  }




});

document.addEventListener('change', (e) => {
  if (e.target.id === 'bp-daily-input') {
    S().bpDaily = Math.max(1000, Number(e.target.value) || 250000);
    saveState();
    render();
  }
});
