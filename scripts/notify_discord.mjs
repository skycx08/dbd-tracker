import fs from 'node:fs';

const mode = process.argv[2]; // 'shrine' | 'dlcs'
const webhook = (process.env.DISCORD_WEBHOOK_URL || '').trim();
const userId = (process.env.DISCORD_USER_ID || '').trim();
const repo = process.env.GITHUB_REPOSITORY || '';
const [owner, repoName] = repo.split('/');
const pagesUrl = owner && repoName ? `https://${owner}.github.io/${repoName}/` : '';

if (!webhook) {
  console.log('DISCORD_WEBHOOK_URL não configurado; pulando notificação no Discord.');
  process.exit(0);
}

const mention = userId ? `<@${userId}> ` : '';

async function sendDiscord(payload) {
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Discord webhook HTTP ${res.status}: ${txt}`);
  }
}

if (mode === 'shrine') {
  const shrine = JSON.parse(fs.readFileSync('shrine.json', 'utf8'));
  const perks = Array.isArray(shrine.perks) ? shrine.perks : [];
  if (!perks.length) process.exit(0);

  const endTxt = shrine.end
    ? new Date(shrine.end * 1000).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    : '—';

  const fields = perks.map((p, idx) => {
    const name = p.name || p.id || `Perk ${idx + 1}`;
    const shards = p.shards || 2000;
    const wiki = `https://deadbydaylight.wiki.gg/wiki/${encodeURIComponent(String(name).replace(/ /g, '_'))}`;
    return {
      name: `${idx + 1}. ${name}`,
      value: `💎 ${shards} IS · [Wiki](${wiki})`,
      inline: true,
    };
  });

  await sendDiscord({
    content: `${mention}🔔 **Novo Santuário dos Segredos disponível!**`,
    allowed_mentions: userId ? { users: [userId] } : { parse: [] },
    embeds: [
      {
        title: 'Santuário da Semana — Dead by Daylight',
        url: pagesUrl ? `${pagesUrl}#perks` : undefined,
        color: 0xb94b60,
        description: `Rotação válida até **${endTxt}**.`,
        fields,
        footer: { text: 'DBD Collection Tracker' },
        timestamp: new Date().toISOString(),
      },
    ],
  });
  console.log('Notificação do Santuário enviada ao Discord.');
} else if (mode === 'dlcs') {
  const report = JSON.parse(fs.readFileSync('missing_dlcs_report.json', 'utf8'));
  if (!report.missingCount) process.exit(0);

  const lines = report.missing
    .map((id) => `• AppID **${id}** — https://store.steampowered.com/app/${id}/`)
    .join('\n');

  await sendDiscord({
    content: `${mention}🆕 **Novas DLCs detectadas na Steam (${report.missingCount})!**`,
    allowed_mentions: userId ? { users: [userId] } : { parse: [] },
    embeds: [
      {
        title: `Verificador Semanal — ${report.missingCount} nova(s) DLC(s)`,
        url: repo ? `https://github.com/${repo}/issues` : undefined,
        color: 0xd7ad68,
        description: `${lines}\n\nUse o \`dbd-admin-editor.html\` localmente para adicionar no \`data.js\` ou ignore o AppID em \`scripts/check_new_dlcs.mjs\`.`,
        footer: { text: 'DBD Collection Tracker' },
        timestamp: new Date().toISOString(),
      },
    ],
  });
  console.log('Notificação de novas DLCs enviada ao Discord.');
}
