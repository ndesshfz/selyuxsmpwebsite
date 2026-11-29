import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieSession from 'cookie-session';
import { rateLimit } from 'express-rate-limit';

const app = express();
const backendRoot = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(backendRoot, '../selyuxfrontend');
const port = Number(process.env.PORT || 3000);
const apiBase = 'https://discord.com/api/v10';
const orderGuild = process.env.DISCORD_GUILD_ID;
const staffRole = process.env.DISCORD_STAFF_ROLE_ID;
const products = new Map([
  ['selyux', { name: 'SELYUX', price: 'Rp 21.000' }],
  ['selyux-plus', { name: 'SELYUX+', price: 'Rp 42.000' }],
  ['overlord', { name: 'OVERLORD', price: 'Rp 56.000' }],
  ['custom', { name: 'CUSTOM', price: 'Rp 98.000' }],
  ['donatur', { name: 'DONATUR', price: 'Rp 210.000' }],
  ['donatur-plus-plus', { name: 'DONATUR++', price: 'Rp 420.000' }],
  ['ultra-donatur', { name: 'ULTRA DONATUR', price: 'Rp 630.000' }],
  ['investor', { name: 'INVESTOR', price: 'Rp 4.900.000' }]
]);

const required = ['SESSION_SECRET','APP_BASE_URL','DISCORD_CLIENT_ID','DISCORD_CLIENT_SECRET','DISCORD_REDIRECT_URI','DISCORD_BOT_TOKEN','DISCORD_GUILD_ID','DISCORD_STAFF_ROLE_ID'];
const missing = required.filter(key => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment settings: ${missing.join(', ')}`);
  process.exit(1);
}

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.urlencoded({ extended: false, limit: '2kb' }));
app.use(express.json({
  limit: '8kb',
  verify(req, res, buffer) { req.rawBody = Buffer.from(buffer); }
}));
app.use(cookieSession({
  name: 'selyux_ticket',
  keys: [process.env.SESSION_SECRET],
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 10 * 60 * 1000
}));

const startLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });
const callbackLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });

function page(title, message, action = '') {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#090607">
  <title>${safeTitle} — Selyux SMP</title>
  <style>
    * { box-sizing: border-box; }
    :root { color-scheme: dark; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body {
      margin: 0;
      min-height: 100vh;
      color: #f7f3f4;
      background:
        radial-gradient(ellipse at 50% 0%, rgba(125, 18, 28, .28), transparent 55%),
        radial-gradient(circle at 85% 80%, rgba(73, 8, 16, .2), transparent 32%),
        #090607;
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      opacity: .12;
      background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);
      background-size: 42px 42px;
      mask-image: linear-gradient(to bottom, black, transparent 82%);
    }
    .shell { position: relative; min-height: 100vh; display: grid; place-items: center; padding: 24px; }
    .community-card {
      width: min(100%, 680px);
      display: block;
      padding: clamp(26px, 6vw, 52px);
      border: 1px solid rgba(248, 53, 69, .3);
      border-radius: 24px;
      background: linear-gradient(145deg, rgba(31, 12, 15, .96), rgba(15, 9, 11, .97));
      box-shadow: 0 28px 90px rgba(0,0,0,.5), 0 0 46px rgba(168, 20, 34, .12), inset 0 1px rgba(255,255,255,.04);
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 9px 13px;
      border: 1px solid rgba(248, 53, 69, .25);
      border-radius: 999px;
      background: rgba(110, 15, 26, .2);
      color: #ff737d;
      font-size: 11px;
      font-weight: 750;
      letter-spacing: .16em;
      text-transform: uppercase;
    }
    .eyebrow::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #f04452; box-shadow: 0 0 12px rgba(240,68,82,.8); }
    h1 { margin: 24px 0 14px; font-size: clamp(32px, 6vw, 48px); line-height: 1.08; letter-spacing: -.045em; }
    .message { margin: 0; color: #b9b0b2; font-size: clamp(15px, 2.2vw, 17px); line-height: 1.75; }
    .actions { margin-top: 26px; }
    .button {
      display: inline-flex;
      min-height: 48px;
      align-items: center;
      justify-content: center;
      gap: 9px;
      padding: 13px 19px;
      border: 1px solid rgba(255, 111, 122, .45);
      border-radius: 12px;
      color: white;
      background: linear-gradient(110deg, #d92d3b, #76121d);
      box-shadow: 0 8px 24px rgba(184, 22, 37, .22);
      font-size: 14px;
      font-weight: 750;
      text-decoration: none;
      transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
    }
    .button:hover { transform: translateY(-1px); border-color: #ff737d; box-shadow: 0 12px 30px rgba(184, 22, 37, .34); }
    .button:focus-visible { outline: 3px solid #ff9aa1; outline-offset: 3px; }
    .note { margin: 28px 0 0; padding-top: 18px; border-top: 1px solid rgba(255,255,255,.08); color: #81777a; font-size: 12px; line-height: 1.6; }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; animation-duration: .01ms !important; } }
  </style>
</head>
<body>
  <main class="shell">
    <section class="community-card" aria-labelledby="page-title">
      <div class="eyebrow">SELYUX SMP / RANK SUPPORT</div>
      <h1 id="page-title">${safeTitle}</h1>
      <p class="message">${safeMessage}</p>
      ${action ? `<div class="actions">${action}</div>` : ''}
      <p class="note">Selyux SMP Network · Rank orders are handled manually by staff. This page does not confirm payment.</p>
    </section>
  </main>
</body>
</html>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function discordRequest(route, options = {}) {
  const response = await fetch(`${apiBase}${route}`, {
    ...options,
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json', ...options.headers }
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(`Discord API request failed (${response.status})`);
    error.status = response.status;
    console.error('Discord API error', response.status, body?.message || 'No response details');
    throw error;
  }
  return body;
}

function htmlError(res, status, title, message) {
  return res.status(status).type('html').send(page(title, message, '<a class="button button-primary" href="/rank.html" style="margin-top:20px">Back to ranks →</a>'));
}

function verifyDiscordInteraction(req) {
  const signature = req.get('x-signature-ed25519');
  const timestamp = req.get('x-signature-timestamp');
  if (!process.env.DISCORD_PUBLIC_KEY || !signature || !timestamp || !req.rawBody || !/^\d{10,}$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  try {
    const key = Buffer.from(`302a300506032b6570032100${process.env.DISCORD_PUBLIC_KEY}`, 'hex');
    return crypto.verify(null, Buffer.concat([Buffer.from(timestamp), req.rawBody]), { key, format: 'der', type: 'spki' }, Buffer.from(signature, 'hex'));
  } catch { return false; }
}

function discordButton(customId, label, style = 1) {
  return { type: 2, style, label, custom_id: customId };
}

async function discordUpload(route, payload, filename, contents) {
  const form = new FormData();
  form.set('payload_json', JSON.stringify(payload));
  form.set('files[0]', new Blob([contents], { type: 'text/html;charset=utf-8' }), filename);
  const response = await fetch(`${apiBase}${route}`, {
    method: 'POST',
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    body: form
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    console.error('Discord transcript upload error', response.status, body?.message || 'No response details');
    throw new Error(`Discord transcript upload failed (${response.status})`);
  }
  return body;
}

function transcriptHtml(messages, channel, handledBy) {
  const ownerId = channel.topic?.match(/owner=(\d+)/)?.[1] || 'Unknown';
  const itemId = channel.topic?.match(/item=([a-z0-9-]+)/i)?.[1];
  const ticketNumber = channel.topic?.match(/ticket=(\d+)/)?.[1] || channel.id;
  const product = products.get(itemId);
  const rows = [...messages].reverse().map(message => {
    const author = escapeHtml(message.author?.global_name || message.author?.username || 'Unknown user');
    const timestamp = escapeHtml(message.timestamp || '');
    const body = escapeHtml(message.content || '').replace(/\n/g, '<br>');
    const files = (message.attachments || []).map(file => {
      const url = String(file.url || '');
      if (!/^https:\/\/(cdn\.discordapp\.com|media\.discordapp\.net)\//i.test(url)) return '';
      return `<li><a href="${escapeHtml(url)}">${escapeHtml(file.filename || 'Attachment')}</a></li>`;
    }).join('');
    return `<article><header><strong>${author}</strong><time>${timestamp}</time></header><div>${body || '<em>(no text)</em>'}</div>${files ? `<ul>${files}</ul>` : ''}</article>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ticket Transcript #${escapeHtml(ticketNumber)}</title><style>body{margin:0;padding:24px;background:#10090b;color:#eee;font:15px/1.6 system-ui,sans-serif}.wrap{max-width:900px;margin:auto}h1{color:#ff5966}.summary{padding:18px;border:1px solid #382126;border-radius:12px;background:#190d10}.summary p{margin:5px 0;color:#d8cfd1}article{padding:14px 0;border-top:1px solid #382126;overflow-wrap:anywhere}header{display:flex;gap:14px;align-items:baseline;margin-bottom:6px}time{color:#95898c;font-size:12px}a{color:#ff818a}</style><main class="wrap"><h1>TICKET TRANSCRIPT</h1><section class="summary"><p><strong>Customer:</strong> ${ownerId === 'Unknown' ? ownerId : `@${escapeHtml(ownerId)}`}</p><p><strong>Category:</strong> Rank Purchase</p><p><strong>Product:</strong> ${escapeHtml(product?.name || 'Unknown')}</p><p><strong>Ticket ID:</strong> #${escapeHtml(ticketNumber)}</p><p><strong>Handled by:</strong> @${escapeHtml(handledBy?.global_name || handledBy?.username || 'staff')}</p><p><strong>Payment:</strong> <a href="https://sociabuzz.com/yuxxstar_1">https://sociabuzz.com/yuxxstar_1</a></p></section><p>━━━━━━━━━━━━━━━━━━━━</p><p>SelyuxSMP Ticket Purchase · ${messages.length} messages</p>${rows || '<p>No messages found.</p>'}</main></html>`;
}

async function editInteractionReply(interaction, content) {
  return fetch(`${apiBase}/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content })
  });
}

function modalInput(customId, label, style, required, placeholder, value = '') {
  const input = { type: 4, custom_id: customId, style, label, required, max_length: style === 2 ? 300 : 16, placeholder };
  if (required) input.min_length = 3;
  if (value) input.value = value;
  return { type: 1, components: [input] };
}

app.post('/api/discord/interactions', async (req, res) => {
  if (!verifyDiscordInteraction(req)) return res.sendStatus(401);
  const interaction = req.body;
  if (interaction?.type === 1) return res.json({ type: 1 });

  const customId = interaction?.data?.custom_id || '';
  if (interaction?.type === 3 && customId.startsWith('rankform:')) {
    const [, itemId, ownerId, minecraftUsername] = customId.split(':');
    if (!products.has(itemId) || interaction.member?.user?.id !== ownerId || !/^[A-Za-z0-9_]{3,16}$/.test(minecraftUsername || '')) {
      return res.json({ type: 4, data: { content: 'Form ini hanya bisa dibuka oleh pemilik tiket. Silakan hubungi staf jika perlu bantuan.', flags: 64 } });
    }
    return res.json({
      type: 9,
      data: {
        custom_id: `ranksubmit:${itemId}:${ownerId}`,
        title: 'Detail Pesanan Rank',
        components: [
          modalInput('minecraft_username', 'Username Minecraft', 1, true, 'Contoh: SelyuxPlayer', minecraftUsername),
          modalInput('staff_note', 'Catatan untuk staf (opsional)', 2, false, 'Tulis catatan tambahan di sini')
        ]
      }
    });
  }

  if (interaction?.type === 5 && customId.startsWith('ranksubmit:')) {
    const [, itemId, ownerId] = customId.split(':');
    if (!products.has(itemId) || interaction.member?.user?.id !== ownerId) {
      return res.json({ type: 4, data: { content: 'Form ini bukan milik tiketmu.', flags: 64 } });
    }
    const fields = interaction.data?.components || [];
    const values = Object.fromEntries(fields.flatMap(row => row.components || []).map(field => [field.custom_id, field.value || '']));
    const minecraftUsername = String(values.minecraft_username || '').trim();
    const staffNote = String(values.staff_note || '').trim().slice(0, 300);
    if (!/^[A-Za-z0-9_]{3,16}$/.test(minecraftUsername)) {
      return res.json({ type: 4, data: { content: 'Username Minecraft harus 3–16 karakter: huruf, angka, atau underscore.', flags: 64 } });
    }
    const product = products.get(itemId);
    const content = `<@&${staffRole}> <@${ownerId}> **Detail pesanan ${product.name} (${product.price})**\nUsername Minecraft: **${escapeHtml(minecraftUsername)}**${staffNote ? `\nCatatan: ${escapeHtml(staffNote)}` : ''}\n
Staf akan mengonfirmasi pesanan secara manual. Pesan ini bukan konfirmasi pembayaran.`;
    const message = { content, allowed_mentions: { parse: [], users: [ownerId], roles: [staffRole] }, components: [] };
    res.json({ type: 5, data: { flags: 64 } });
    try {
      await discordRequest(`/channels/${interaction.channel_id}/messages`, { method: 'POST', body: JSON.stringify(message) });
      await fetch(`${apiBase}/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Form berhasil dikirim ke staf. Kamu bisa lanjut ngobrol di tiket ini.' })
      });
    } catch (error) {
      console.error('Could not post submitted rank form:', error.message);
      await fetch(`${apiBase}/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Form belum berhasil dikirim. Coba tekan Isi Form lagi atau hubungi staf.' })
      }).catch(() => {});
    }
    return;
  }

  if (interaction?.type === 3 && customId.startsWith('rankclose:')) {
    const [, ownerId] = customId.split(':');
    const member = interaction.member;
    const isOwner = member?.user?.id === ownerId;
    const isStaff = Array.isArray(member?.roles) && member.roles.includes(staffRole);
    if (!isOwner && !isStaff) return res.json({ type: 4, data: { content: 'Hanya pemilik tiket atau staf yang bisa menutup tiket ini.', flags: 64 } });

    res.json({ type: 5, data: { flags: 64 } });
    try {
      const channelId = interaction.channel_id;
      const channel = await discordRequest(`/channels/${channelId}`);
      const messages = [];
      let before;
      for (let page = 0; page < 10; page++) {
        const query = new URLSearchParams({ limit: '100' });
        if (before) query.set('before', before);
        const batch = await discordRequest(`/channels/${channelId}/messages?${query}`);
        if (!Array.isArray(batch) || !batch.length) break;
        messages.push(...batch);
        before = batch[batch.length - 1].id;
        if (batch.length < 100) break;
      }
      const html = transcriptHtml(messages, channel, member.user);
      const ticketNumber = channel.topic?.match(/ticket=(\d+)/)?.[1] || channel.id;
      await discordUpload(`/channels/${channelId}/messages`, {
        content: `Transcript tiket #${ticketNumber} sudah dibuat otomatis saat tiket ditutup.`,
        allowed_mentions: { parse: [], users: [], roles: [] }
      }, `ticket-${ticketNumber}-transcript.html`, html);

      const sendMessages = 1n << 11n;
      const overwrites = (channel.permission_overwrites || []).map(overwrite => overwrite.type === 1 && overwrite.id === ownerId
        ? { ...overwrite, allow: String(BigInt(overwrite.allow || '0') & ~sendMessages), deny: String(BigInt(overwrite.deny || '0') | sendMessages) }
        : overwrite);
      await discordRequest(`/channels/${channelId}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: channel.name.startsWith('closed-') ? channel.name : `closed-${channel.name}`.slice(0, 100), permission_overwrites: overwrites })
      });
      if (interaction.message?.id) await discordRequest(`/channels/${channelId}/messages/${interaction.message.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: 'Tiket ditutup. Transcript HTML sudah dilampirkan di channel.', components: [{ type: 1, components: [{ ...discordButton('rankclosed', 'Tiket ditutup', 2), disabled: true }] }] })
      });
      await editInteractionReply(interaction, `Tiket ditutup. Transcript ${messages.length} pesan sudah dilampirkan di channel.`);
    } catch (error) {
      console.error('Could not close ticket or create transcript:', error.message);
      await editInteractionReply(interaction, 'Transcript atau penutupan tiket gagal. Coba lagi atau minta bantuan staf.').catch(() => {});
    }
    return;
  }

  return res.json({ type: 4, data: { content: 'Interaksi tidak dikenali.', flags: 64 } });
});

app.post('/api/ticket/start', startLimit, (req, res) => {
  const itemId = String(req.body?.item || '');
  const minecraftUsername = String(req.body?.minecraftUsername || '').trim();
  if (!products.has(itemId)) return htmlError(res, 400, 'Rank not found', 'Choose a rank from the official store to start a support ticket.');
  if (!/^[A-Za-z0-9_]{3,16}$/.test(minecraftUsername)) return htmlError(res, 400, 'Check your Minecraft username', 'Enter a username with 3–16 letters, numbers, or underscores, then submit the form again.');

  const state = crypto.randomBytes(32).toString('hex');
  req.session = { oauthState: state, itemId, minecraftUsername, issuedAt: Date.now() };
  const authorize = new URL('https://discord.com/oauth2/authorize');
  authorize.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    redirect_uri: process.env.DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify guilds.members.read',
    state
  }).toString();
  res.redirect(authorize.toString());
});

app.get('/api/ticket/callback', callbackLimit, async (req, res) => {
  const session = req.session;
  req.session = null;
  if (!session?.oauthState || Date.now() - session.issuedAt > 10 * 60 * 1000 || typeof req.query.state !== 'string' || req.query.state !== session.oauthState) {
    return htmlError(res, 400, 'Please start again', 'The Discord sign-in link expired or could not be verified. Return to ranks and start a new ticket.');
  }
  if (req.query.error) return htmlError(res, 400, 'Discord sign-in cancelled', 'No ticket was created. Return to ranks if you want to start again.');
  if (typeof req.query.code !== 'string') return htmlError(res, 400, 'Sign-in incomplete', 'Discord did not return a sign-in code. Please start again from the ranks page.');

  try {
    const product = products.get(session.itemId);
    const minecraftUsername = String(session.minecraftUsername || '');
    if (!product) return htmlError(res, 400, 'Rank not found', 'Choose a rank from the official store to start a support ticket.');
    if (!/^[A-Za-z0-9_]{3,16}$/.test(minecraftUsername)) return htmlError(res, 400, 'Checkout details expired', 'Return to the ranks page and enter your Minecraft username again.');

    const tokenResponse = await fetch(`${apiBase}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: req.query.code,
        redirect_uri: process.env.DISCORD_REDIRECT_URI
      })
    });
    const token = await tokenResponse.json().catch(() => null);
    if (!tokenResponse.ok || !token?.access_token) throw new Error('Discord OAuth token exchange failed');

    const identityResponse = await fetch(`${apiBase}/users/@me`, { headers: { Authorization: `Bearer ${token.access_token}` } });
    const user = await identityResponse.json().catch(() => null);
    if (!identityResponse.ok || !user?.id) throw new Error('Could not read Discord identity');

    const memberResponse = await fetch(`${apiBase}/users/@me/guilds/${orderGuild}/member`, { headers: { Authorization: `Bearer ${token.access_token}` } });
    if (memberResponse.status === 404) return htmlError(res, 403, 'Join the Selyux SMP Discord first', 'You need to be a member of the Selyux SMP Discord server before a private ticket can be created. Join the server, then click the rank order button again.');
    if (!memberResponse.ok) throw new Error('Could not verify Discord server membership');

    const channels = await discordRequest(`/guilds/${orderGuild}/channels`);
    const ticketTopicPrefix = `selyux-rank-ticket owner=${user.id} item=${session.itemId}`;
    const current = channels.find(channel => channel.type === 0 && channel.topic?.startsWith(ticketTopicPrefix));
    const ticketNumber = current
      ? (current.topic.match(/ticket=(\d+)/)?.[1] || '001')
      : String(channels.filter(channel => channel.type === 0 && channel.topic?.startsWith('selyux-rank-ticket ')).length + 1).padStart(3, '0');
    const ticketTopic = `${ticketTopicPrefix} ticket=${ticketNumber}`;
    let ticket = current;
    if (!ticket) {
      const everyone = orderGuild;
      const botUser = await discordRequest('/users/@me');
      const viewSendHistory = String((1n << 10n) | (1n << 11n) | (1n << 16n) | (1n << 15n));
      const overwrites = [
        { id: everyone, type: 0, deny: String(1n << 10n) },
        { id: user.id, type: 1, allow: viewSendHistory },
        { id: botUser.id, type: 1, allow: viewSendHistory },
        { id: staffRole, type: 0, allow: viewSendHistory }
      ];
      if (process.env.DISCORD_BOT_ROLE_ID) overwrites.push({ id: process.env.DISCORD_BOT_ROLE_ID, type: 0, allow: viewSendHistory });
      const payload = {
        name: `rank-${ticketNumber}-${session.itemId}-${user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 90),
        type: 0,
        topic: ticketTopic,
        permission_overwrites: overwrites
      };
      if (process.env.DISCORD_TICKET_CATEGORY_ID) payload.parent_id = process.env.DISCORD_TICKET_CATEGORY_ID;
      ticket = await discordRequest(`/guilds/${orderGuild}/channels`, { method: 'POST', body: JSON.stringify(payload) });
    }

    const content = `━━━━━━━━━━━━━━━━━━━━\n**TICKET TRANSCRIPT**\n\n**Customer:** <@${user.id}>\n**Category:** Rank Purchase\n**Product:** ${product.name}\n**Ticket ID:** #${ticketNumber}\n**Handled by:** <@&${staffRole}>\n\n**Payment:** [https://sociabuzz.com/yuxxstar_1](https://sociabuzz.com/yuxxstar_1)\n\n━━━━━━━━━━━━━━━━━━━━\nSelyuxSMP Ticket Purchase\n\nTekan **Isi Form Pesanan** untuk memastikan username Minecraft dan menambahkan catatan.`;
    await discordRequest(`/channels/${ticket.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content,
        allowed_mentions: { parse: [], users: [user.id], roles: [staffRole] },
        components: [
          { type: 1, components: [discordButton(`rankform:${session.itemId}:${user.id}:${minecraftUsername}`, 'Isi Form Pesanan')] },
          { type: 1, components: [discordButton(`rankclose:${user.id}`, 'Tutup Tiket', 2)] }
        ]
      })
    });

    const link = `https://discord.com/channels/${orderGuild}/${ticket.id}`;
    const button = `<a class="button button-primary" href="${link}" style="margin-top:20px">Open your Discord ticket ↗</a>`;
    return res.type('html').send(page('Your rank ticket is ready', current ? `An open ticket already exists for ${product.name}. Your Minecraft username (${minecraftUsername}) has been added to the ticket.` : `A private ticket for ${product.name} has been created. Your Minecraft username (${minecraftUsername}) is included for staff. They will manually confirm the order.`, button));
  } catch (error) {
    console.error('Ticket creation failed:', error.message);
    return htmlError(res, 502, 'Ticket could not be created', 'The Discord connection is unavailable or the bot is missing a required permission. No payment has been made. Please try again later or contact staff in Discord.');
  }
});

app.use(express.static(frontendRoot, { extensions: ['html'], index: 'index.html' }));
app.listen(port, () => console.log(`Selyux SMP store listening on port ${port}`));
