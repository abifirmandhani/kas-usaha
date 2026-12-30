import { neon } from '@neondatabase/serverless';
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const URL_DB = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const PASS = process.env.APP_PASSWORD || '';
const UMUR = 90 * 86400;

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

export const siap = () =>
  !URL_DB ? 'Database belum dihubungkan (DATABASE_URL kosong).'
  : PASS.length < 8 ? 'APP_PASSWORD belum diisi atau kurang dari 8 karakter.' : null;

let sql, init;
export const q = async (text, params = []) => {
  sql ??= neon(URL_DB);
  init ??= (async () => {
    await sql.query('create table if not exists docs (path text primary key, data jsonb not null, updated_at timestamptz not null default now())');
    await sql.query('create table if not exists login_gagal (at timestamptz not null default now())');
  })().catch(e => { init = null; throw e; });
  await init;
  return sql.query(text, params);
};

const hash = s => createHash('sha256').update(s).digest();
export const passwordBenar = p => timingSafeEqual(hash(String(p)), hash(PASS));

// Ganti APP_PASSWORD = semua sesi lama otomatis keluar.
const tanda = exp => createHmac('sha256', PASS + '|' + URL_DB).update('kas:' + exp).digest('hex');
const cookie = (v, umur) => `kas=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${umur}`;
export const cookieMasuk = () => { const exp = Math.floor(Date.now() / 1000) + UMUR; return cookie(exp + '.' + tanda(exp), UMUR); };
export const cookieKeluar = () => cookie('', 0);
export const sudahMasuk = req => {
  const m = /(?:^|;\s*)kas=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  return !!m && +m[1] > Date.now() / 1000 && timingSafeEqual(Buffer.from(m[2]), Buffer.from(tanda(m[1])));
};
