import PostalMime from 'postal-mime';

export interface Env {
  DB: D1Database;
  MAIL_BUCKET: R2Bucket;
  ASSETS: Fetcher;
  APP_ORIGIN: string;
  SESSION_COOKIE?: string;
  VERIFY_SECRET?: string;
}

const enc = new TextEncoder();
const now = () => Math.floor(Date.now() / 1000);
const uid = () => crypto.randomUUID();
const emailNorm = (s: unknown) => String(s || '').trim().toLowerCase();
const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const rand = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));
const json = (o: unknown, status = 200, extra: HeadersInit = {}) => {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  const source = new Headers(extra);
  const cookies = (source as any).getSetCookie?.() as string[] | undefined;
  if (cookies?.length) cookies.forEach((value) => headers.append('set-cookie', value));
  else source.forEach((value, key) => key.toLowerCase() === 'set-cookie' ? headers.append(key, value) : headers.set(key, value));
  return new Response(JSON.stringify(o), { status, headers });
};
const cookieName = (e: Env) => e.SESSION_COOKIE || 'fm_session';
const cookie = (token: string, e: Env, age = 2592000, name = cookieName(e)) => name + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + age;
async function digest(s: string) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }
async function hmac(s: string, e: Env) {
  if (!e.VERIFY_SECRET) throw new Error('VERIFY_SECRET não configurado');
  const key = await crypto.subtle.importKey('raw', enc.encode(e.VERIFY_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(s)));
}
async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 60000, hash: 'SHA-256' }, key, 256));
}
async function parse<T>(req: Request): Promise<T> { try { return await req.json() as T; } catch { return {} as T; } }
function getCookie(req: Request, name: string) {
  const prefix = name + '=';
  return (req.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(prefix))?.slice(prefix.length) || '';
}
function getToken(req: Request, e: Env) { return getCookie(req, cookieName(e)); }
function sameOrigin(req: Request, e: Env) {
  const origin = req.headers.get('origin');
  return !origin || origin === e.APP_ORIGIN || origin === new URL(req.url).origin;
}
async function auth(req: Request, e: Env) {
  const token = getToken(req, e);
  if (!token) return null;
  return e.DB.prepare('SELECT u.id,u.email_address,u.display_name,u.alias,u.domain,u.status FROM mail_sessions s JOIN mail_users u ON u.id=s.user_id WHERE s.id_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status=\'active\'').bind(await digest(token), now()).first<{ id: string; email_address: string; display_name: string; alias: string; domain: string; status: string }>();
}
function codeGen() { return String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000000).padStart(8, '0'); }
function constantEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function api(req: Request, e: Env): Promise<Response> {
  const url = new URL(req.url), path = url.pathname, method = req.method;
  if (method === 'GET' && path === '/api/health') return json({ ok: true, service: 'FrontMK Mail', status: 'ready' });
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && !sameOrigin(req, e)) return json({ error: 'Origem não autorizada' }, 403);

  if (method === 'GET' && path === '/api/domains') {
    const rows = await e.DB.prepare('SELECT domain FROM mail_domains WHERE enabled=1 ORDER BY domain').all<{ domain: string }>();
    return json({ domains: rows.results || [] });
  }

  if (method === 'POST' && path === '/api/register') {
    const d = await parse<{ alias: string; domain: string; secondaryEmail: string; password: string }>(req);
    const alias = String(d.alias || '').trim().toLowerCase(), domain = emailNorm(d.domain), secondary = emailNorm(d.secondaryEmail), password = String(d.password || '');
    if (!/^[a-z0-9._-]{3,30}$/.test(alias) || ['verify', 'postmaster', 'abuse', 'mailer-daemon', 'admin'].includes(alias)) return json({ error: 'Alias inválido. Use 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.' }, 400);
    if (!validEmail(secondary)) return json({ error: 'Informe um e-mail secundário válido.' }, 400);
    if (password.length < 10 || password.length > 1024) return json({ error: 'A senha precisa ter pelo menos 10 caracteres.' }, 400);
    const dom = await e.DB.prepare('SELECT domain FROM mail_domains WHERE domain=? AND enabled=1').bind(domain).first();
    if (!dom) return json({ error: 'Este domínio não está habilitado para cadastro.' }, 400);
    const email = alias + '@' + domain;
    if (await e.DB.prepare('SELECT id FROM mail_users WHERE email_address=?').bind(email).first()) return json({ error: 'Este endereço já está cadastrado.' }, 409);
    const id = uid(), salt = rand(16), hash = await passwordHash(password, salt), code = codeGen(), expires = now() + 900;
    const codeHash = await hmac(id + ':' + code + ':' + expires, e);
    await e.DB.prepare('INSERT INTO mail_users(id,email_address,alias,domain,secondary_email,password_hash,password_salt,verified_at,created_at,status,display_name) VALUES(?,?,?,?,?,?,?,NULL,?,\'pending\',?)').bind(id, email, alias, domain, secondary, hash, salt, new Date().toISOString(), alias).run();
    await e.DB.prepare('INSERT INTO mail_verification_codes(user_id,code_hmac,expires_at,last_sent_at,attempts,used_at) VALUES(?,?,?,?,0,NULL)').bind(id, codeHash, expires, now()).run();
    return json({ ok: true, pending: true, email, secondaryEmail: secondary, code, verifyAddress: 'verify@' + domain, subject: 'FrontMK Verify ' + code, expiresAt: expires });
  }

  if (method === 'POST' && path === '/api/verification/status') {
    const d = await parse<{ email: string; password: string }>(req), email = emailNorm(d.email), password = String(d.password || '');
    const u = await e.DB.prepare('SELECT id,email_address,password_hash,password_salt,status FROM mail_users WHERE email_address=?').bind(email).first<any>();
    if (!u || !constantEqual(await passwordHash(password, u.password_salt), u.password_hash)) return json({ error: 'E-mail ou senha incorretos.' }, 401);
    return json({ active: u.status === 'active', email: u.email_address });
  }

  if (method === 'POST' && path === '/api/verification/resend') {
    const d = await parse<{ email: string; password: string }>(req), email = emailNorm(d.email), password = String(d.password || '');
    const u = await e.DB.prepare('SELECT id,email_address,domain,password_hash,password_salt,status FROM mail_users WHERE email_address=?').bind(email).first<any>();
    if (!u || !constantEqual(await passwordHash(password, u.password_salt), u.password_hash)) return json({ error: 'E-mail ou senha incorretos.' }, 401);
    if (u.status === 'active') return json({ error: 'Conta já verificada.' }, 400);
    const old = await e.DB.prepare('SELECT last_sent_at FROM mail_verification_codes WHERE user_id=?').bind(u.id).first<{ last_sent_at: number }>();
    if (old && now() - old.last_sent_at < 60) return json({ error: 'Aguarde ' + (60 - (now() - old.last_sent_at)) + ' segundos para gerar outro código.' }, 429);
    const code = codeGen(), expires = now() + 900, codeHash = await hmac(u.id + ':' + code + ':' + expires, e);
    await e.DB.prepare('UPDATE mail_verification_codes SET code_hmac=?,expires_at=?,last_sent_at=?,attempts=0,used_at=NULL WHERE user_id=?').bind(codeHash, expires, now(), u.id).run();
    return json({ code, subject: 'FrontMK Verify ' + code, verifyAddress: 'verify@' + u.domain, expiresAt: expires });
  }

  if (method === 'POST' && path === '/api/login') {
    const d = await parse<{ email: string; password: string }>(req), email = emailNorm(d.email), password = String(d.password || '');
    const u = await e.DB.prepare('SELECT id,email_address,display_name,password_hash,password_salt,status FROM mail_users WHERE email_address=?').bind(email).first<any>();
    if (!u || !constantEqual(await passwordHash(password, u.password_salt), u.password_hash)) return json({ error: 'E-mail ou senha incorretos.' }, 401);
    if (u.status !== 'active') return json({ error: 'Sua conta ainda não foi verificada. Envie a mensagem de confirmação do e-mail secundário.' }, 403);
    const token = rand(32), hash = await digest(token), accountSlot = rand(8);
    await e.DB.prepare('INSERT INTO mail_sessions(id_hash,user_id,created_at,expires_at,revoked_at) VALUES(?,?,?,?,NULL)').bind(hash, u.id, now(), now() + 2592000).run();
    const headers = new Headers();
    headers.append('set-cookie', cookie(token, e));
    headers.append('set-cookie', cookie(token, e, 2592000, 'fm_account_' + accountSlot));
    return json({ user: { id: u.id, email: u.email_address, display_name: u.display_name || u.email_address.split('@')[0] }, accountSlot }, 200, headers);
  }

  if (method === 'POST' && path === '/api/account/switch') {
    const d = await parse<{ accountSlot: string }>(req), slot = String(d.accountSlot || '');
    if (!/^[a-f0-9]{16}$/.test(slot)) return json({ error: 'Conta salva inválida' }, 400);
    const token = getCookie(req, 'fm_account_' + slot);
    if (!token) return json({ error: 'Sessão salva indisponível. Entre novamente nessa conta.' }, 401);
    const u = await e.DB.prepare('SELECT u.id,u.email_address,u.display_name FROM mail_sessions s JOIN mail_users u ON u.id=s.user_id WHERE s.id_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status=\'active\'').bind(await digest(token), now()).first<any>();
    if (!u) return json({ error: 'Sessão salva expirada. Entre novamente nessa conta.' }, 401);
    return json({ user: { id: u.id, email: u.email_address, display_name: u.display_name || u.email_address.split('@')[0] } }, 200, { 'set-cookie': cookie(token, e) });
  }
  if (method === 'GET' && path === '/api/session') { const u = await auth(req, e); return json({ user: u ? { id: u.id, email: u.email_address, display_name: u.display_name || u.email_address.split('@')[0] } : null }); }
  if (method === 'POST' && path === '/api/logout') {
    const token = getToken(req, e);
    if (token) await e.DB.prepare('UPDATE mail_sessions SET revoked_at=? WHERE id_hash=?').bind(now(), await digest(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': cookie('', e, 0) });
  }

  const user = await auth(req, e);
  if (!user) return json({ error: 'Sessão expirada. Entre novamente.' }, 401);
  if (method === 'POST' && path === '/api/account/slot') {
    const token = getToken(req, e), accountSlot = rand(8);
    return json({ accountSlot }, 200, { 'set-cookie': cookie(token, e, 2592000, 'fm_account_' + accountSlot) });
  }

  if (method === 'GET' && path === '/api/messages') {
    const folder = url.searchParams.get('folder') || 'inbox', q = (url.searchParams.get('q') || '').slice(0, 180);
    const allowed = ['inbox', 'starred', 'sent', 'drafts', 'spam', 'trash'];
    if (!allowed.includes(folder)) return json({ error: 'Pasta inválida' }, 400);
    if (folder === 'drafts') {
      const rows = await e.DB.prepare('SELECT id,to_field,subject,substr(body,1,180) preview,updated_at received_at FROM mail_drafts WHERE user_id=? ORDER BY updated_at DESC LIMIT 100').bind(user.id).all<any>();
      return json({ messages: (rows.results || []).map(x => ({ id: x.id, from_name: 'Rascunho', from_email: '', to_email: x.to_field, subject: x.subject, preview: x.preview, received_at: x.received_at, is_read: 1, is_starred: 0, labels: [], mailbox: 'drafts' })) });
    }
    let where = 'user_id=? AND is_deleted=0 AND is_spam=0', args: any[] = [user.id];
    if (folder === 'trash') { where = 'user_id=? AND is_deleted=1'; }
    else if (folder === 'spam') { where = 'user_id=? AND is_spam=1 AND is_deleted=0'; }
    else if (folder === 'starred') { where = 'user_id=? AND is_starred=1 AND is_deleted=0 AND is_spam=0'; }
    else { where += ' AND mailbox=?'; args.push(folder); }
    if (q) { where += ' AND (subject LIKE ? OR from_name LIKE ? OR from_email LIKE ? OR preview LIKE ?)'; const like = '%' + q.replace(/[%_]/g, '') + '%'; args.push(like, like, like, like); }
    const rows = await e.DB.prepare('SELECT id,from_name,from_email,to_email,subject,preview,received_at,is_read,is_starred,labels,mailbox,(SELECT COUNT(*) FROM mail_attachments a WHERE a.message_id=mail_messages.id AND a.user_id=mail_messages.user_id) AS attachment_count FROM mail_messages WHERE ' + where + ' ORDER BY received_at DESC LIMIT 100').bind(...args).all<any>();
    return json({ messages: (rows.results || []).map(m => ({ ...m, labels: JSON.parse(m.labels || '[]') })) });
  }

  const read = path.match(/^\/api\/messages\/([\w-]+)$/);
  if (method === 'GET' && read) {
    const m = await e.DB.prepare('SELECT id,from_name,from_email,to_email,subject,preview,received_at,is_read,is_starred,labels,mailbox,body_text,body_html FROM mail_messages WHERE id=? AND user_id=?').bind(read[1], user.id).first<any>();
    if (!m) return json({ error: 'Mensagem não encontrada' }, 404);
    const prefetch = url.searchParams.get('prefetch') === '1';
    const attachmentsQuery = e.DB.prepare('SELECT id,filename,mime_type,size_bytes,expires_at FROM mail_attachments WHERE message_id=? AND user_id=? ORDER BY filename').bind(m.id, user.id).all();
    const [, attachments] = await Promise.all([
      prefetch ? Promise.resolve(null) : e.DB.prepare('UPDATE mail_messages SET is_read=1 WHERE id=? AND user_id=?').bind(m.id, user.id).run(),
      attachmentsQuery
    ]);
    return json({ message: { ...m, labels: JSON.parse(m.labels || '[]'), is_read: prefetch ? m.is_read : 1 }, body: m.body_text || m.preview || '', bodyHtml: m.body_html || '', attachments: attachments.results || [] });
  }

  const markRead = path.match(/^\/api\/messages\/([\w-]+)\/read$/);
  if (method === 'PATCH' && markRead) {
    const r = await e.DB.prepare('UPDATE mail_messages SET is_read=1 WHERE id=? AND user_id=?').bind(markRead[1], user.id).run();
    return r.meta.changes ? json({ ok: true }) : json({ error: 'Mensagem não encontrada' }, 404);
  }
  const star = path.match(/^\/api\/messages\/([\w-]+)\/star$/);
  if (method === 'PATCH' && star) {
    const d = await parse<{ starred: boolean }>(req);
    const r = await e.DB.prepare('UPDATE mail_messages SET is_starred=? WHERE id=? AND user_id=?').bind(d.starred ? 1 : 0, star[1], user.id).run();
    return r.meta.changes ? json({ ok: true }) : json({ error: 'Mensagem não encontrada' }, 404);
  }
  const move = path.match(/^\/api\/messages\/([\w-]+)\/move$/);
  if (method === 'PATCH' && move) {
    const d = await parse<{ mailbox: string }>(req);
    if (!['inbox', 'trash', 'spam'].includes(d.mailbox)) return json({ error: 'Destino inválido' }, 400);
    const r = await e.DB.prepare('UPDATE mail_messages SET mailbox=?,is_deleted=?,is_spam=? WHERE id=? AND user_id=?').bind(d.mailbox, d.mailbox === 'trash' ? 1 : 0, d.mailbox === 'spam' ? 1 : 0, move[1], user.id).run();
    return r.meta.changes ? json({ ok: true }) : json({ error: 'Mensagem não encontrada' }, 404);
  }
  if (method === 'PUT' && path === '/api/drafts') {
    const d = await parse<{ id: string; to: string; subject: string; body: string }>(req);
    if (String(d.to || '').length > 320 || String(d.subject || '').length > 998 || String(d.body || '').length > 200000) return json({ error: 'Rascunho excede o limite' }, 413);
    const id = d.id || uid();
    await e.DB.prepare('INSERT INTO mail_drafts(id,user_id,to_field,subject,body,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET to_field=excluded.to_field,subject=excluded.subject,body=excluded.body,updated_at=excluded.updated_at WHERE mail_drafts.user_id=excluded.user_id').bind(id, user.id, d.to || '', d.subject || '', d.body || '', Date.now()).run();
    return json({ id });
  }
  if (method === 'GET' && path === '/api/events') {
    const stream = new ReadableStream({ start(controller) { controller.enqueue(enc.encode('retry: 5000\n: connected\n\n')); let count = 0; const timer = setInterval(() => { controller.enqueue(enc.encode('event: refresh\ndata: ' + JSON.stringify({ at: Date.now() }) + '\n\n')); if (++count >= 40) { clearInterval(timer); controller.close(); } }, 5000); req.signal.addEventListener('abort', () => { clearInterval(timer); try { controller.close(); } catch {} }); } });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'connection': 'keep-alive' } });
  }
  const attachment = path.match(/^\/api\/attachments\/([\w-]+)$/);
  if (method === 'GET' && attachment) {
    const a = await e.DB.prepare('SELECT r2_key,filename,mime_type,size_bytes,expires_at FROM mail_attachments WHERE id=? AND user_id=?').bind(attachment[1], user.id).first<any>();
    if (!a) return json({ error: 'Anexo não encontrado' }, 404);
    if (a.expires_at && a.expires_at <= now()) return json({ error: 'Este arquivo expirou e foi removido da nuvem' }, 410);
    const obj = await e.MAIL_BUCKET.get(a.r2_key);
    if (!obj) return json({ error: 'Arquivo não encontrado' }, 404);
    const mime = String(a.mime_type || 'application/octet-stream').toLowerCase();
    const inlineAllowed = /^(image\/(jpeg|png|gif|webp|avif|bmp)|application\/pdf|video\/[a-z0-9.+-]+|audio\/[a-z0-9.+-]+)$/.test(mime);
    const inline = url.searchParams.get('inline') === '1' && inlineAllowed;
    const safeName = String(a.filename || 'attachment').replace(/[\r\n"\\]/g, '_');
    const disposition = inline ? 'inline' : 'attachment';
    return new Response(obj.body, { headers: { 'content-type': mime, 'content-disposition': disposition + '; filename="' + safeName + '"; filename*=UTF-8\'\'' + encodeURIComponent(String(a.filename || 'attachment')), 'content-length': String(a.size_bytes), 'cache-control': 'private, max-age=300', 'accept-ranges': 'none', 'x-content-type-options': 'nosniff' } });
  }
  return json({ error: 'Rota não encontrada' }, 404);
}
function secure(res: Response) {
  const h = new Headers(res.headers);
  h.set('x-content-type-options', 'nosniff'); h.set('x-frame-options', 'DENY'); h.set('referrer-policy', 'strict-origin-when-cross-origin');
  h.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  h.set('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
export default {
  async fetch(req: Request, e: Env) {
    const url = new URL(req.url); let res: Response;
    if (url.pathname.startsWith('/api/')) {
      if (req.method === 'OPTIONS') res = new Response(null, { status: 204, headers: { 'access-control-allow-methods': 'GET,POST,PUT,PATCH,OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-allow-origin': e.APP_ORIGIN, 'vary': 'Origin' } });
      else { try { res = await api(req, e); } catch (err) { console.error('api error', err); res = json({ error: 'Erro interno do servidor' }, 500); } }
    } else res = await e.ASSETS.fetch(req);
    return secure(res);
  },
  async scheduled(_controller: ScheduledController, e: Env) {
    const timestamp = now();
    const expiredAttachments = await e.DB.prepare('SELECT id,r2_key FROM mail_attachments WHERE expires_at IS NOT NULL AND expires_at<=?').bind(timestamp).all<{id:string;r2_key:string}>();
    for (const a of expiredAttachments.results || []) {
      await e.MAIL_BUCKET.delete(a.r2_key);
      await e.DB.prepare('DELETE FROM mail_attachments WHERE id=?').bind(a.id).run();
    }
    const expiredRaw = await e.DB.prepare('SELECT id,r2_key FROM mail_messages WHERE raw_expires_at IS NOT NULL AND raw_expires_at<=? AND r2_key IS NOT NULL').bind(timestamp).all<{id:string;r2_key:string}>();
    for (const m of expiredRaw.results || []) {
      await e.MAIL_BUCKET.delete(m.r2_key);
      await e.DB.prepare('UPDATE mail_messages SET r2_key=NULL,raw_expires_at=NULL WHERE id=?').bind(m.id).run();
    }
  },
  async email(message: ForwardableEmailMessage, e: Env) {
    const to = emailNorm(message.to), from = emailNorm(message.from), domain = to.split('@')[1] || '';
    try {
      const dom = await e.DB.prepare('SELECT domain FROM mail_domains WHERE domain=? AND enabled=1').bind(domain).first();
      if (!dom) { message.setReject('Recipient domain not configured'); return; }
      if (message.rawSize > 25 * 1024 * 1024) { message.setReject('Message exceeds Cloudflare Email Routing 25 MiB limit'); return; }
      const bytes = await new Response(message.raw).arrayBuffer(), parsed = await PostalMime.parse(bytes);
      if (to === 'verify@' + domain) {
        const code = String(parsed.subject || '').match(/FrontMK Verify\s+(\d{8})/i)?.[1];
        if (!code) { message.setReject('Verification subject is invalid'); return; }
        const u = await e.DB.prepare("SELECT id,email_address FROM mail_users WHERE secondary_email=? AND domain=? AND status='pending'").bind(from, domain).first<{ id: string; email_address: string }>();
        if (!u) { message.setReject('No pending account matches this sender'); return; }
        const v = await e.DB.prepare('SELECT code_hmac,expires_at,attempts,used_at FROM mail_verification_codes WHERE user_id=?').bind(u.id).first<any>();
        if (!v || v.used_at || v.expires_at < now() || v.attempts >= 5) { message.setReject('Verification code expired or locked'); return; }
        const candidate = await hmac(u.id + ':' + code + ':' + v.expires_at, e);
        if (!constantEqual(candidate, v.code_hmac)) { await e.DB.prepare('UPDATE mail_verification_codes SET attempts=attempts+1 WHERE user_id=?').bind(u.id).run(); message.setReject('Verification code does not match'); return; }
        await e.DB.prepare("UPDATE mail_users SET status='active',verified_at=? WHERE id=?").bind(new Date().toISOString(), u.id).run();
        await e.DB.prepare('UPDATE mail_verification_codes SET used_at=? WHERE user_id=?').bind(now(), u.id).run();
        return;
      }
      const user = await e.DB.prepare("SELECT id FROM mail_users WHERE email_address=? AND status='active'").bind(to).first<{ id: string }>();
      if (!user) { message.setReject('Mailbox does not exist or is not verified'); return; }
      const id = uid();
      const fromAddress = parsed.from?.address || from, fromName = parsed.from?.name || fromAddress, preview = String(parsed.text || '').replace(/\s+/g, ' ').slice(0, 240);
      await e.DB.prepare('INSERT INTO mail_messages(id,user_id,mailbox,from_name,from_email,to_email,subject,preview,received_at,is_read,is_starred,labels,r2_key,size_bytes,body_text,body_html,is_spam,is_deleted) VALUES(?,?,?,?,?,?,?,?,?,0,0,?,?,?,?,?,0,0)') .bind(id, user.id, 'inbox', fromName, fromAddress, to, parsed.subject || '(sem assunto)', preview, Date.now(), '[]', null, bytes.byteLength, parsed.text || '', parsed.html || '').run();
      await Promise.all((parsed.attachments || []).map(async (a: any) => {
        const aid = uid(), objectKey = 'attachments/' + id + '/' + aid;
        const size = a.content.byteLength, expiresAt = size > 1024 * 1024 * 1024 ? now() + 172800 : null;
        await e.MAIL_BUCKET.put(objectKey, a.content, { httpMetadata: { contentType: a.mimeType || 'application/octet-stream' } });
        await e.DB.prepare('INSERT INTO mail_attachments(id,user_id,message_id,r2_key,filename,mime_type,size_bytes,expires_at) VALUES(?,?,?,?,?,?,?,?)').bind(aid, user.id, id, objectKey, a.filename || 'attachment', a.mimeType || 'application/octet-stream', size, expiresAt).run();
      }));
      await e.DB.prepare('INSERT INTO mail_event_log(user_id,message_id,event_type,created_at) VALUES(?,?,?,?)').bind(user.id, id, 'received', Date.now()).run();
      if (to === 'pix@cysmk.online') await message.forward('frontmk.gmx@gmail.com');
    } catch (err) { console.error('FrontMK inbound mail error', err); try { message.setReject('FrontMK Mail could not process message'); } catch {} }
  }
};