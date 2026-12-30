import { json, siap, q, passwordBenar, cookieMasuk, cookieKeluar } from './_lib.js';

export async function POST(req) {
  const e = siap(); if (e) return json({ error: e }, 503);
  try {
    const { password } = await req.json().catch(() => ({}));
    const [{ n }] = await q("select count(*)::int as n from login_gagal where at > now() - interval '15 minutes'");
    if (n >= 10) return json({ error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.' }, 429);
    if (typeof password !== 'string' || !passwordBenar(password)) {
      await q('insert into login_gagal default values');
      return json({ error: 'Kata sandi salah.' }, 401);
    }
    await q('delete from login_gagal');
    return json({ ok: true }, 200, { 'set-cookie': cookieMasuk() });
  } catch (err) { console.error(err); return json({ error: 'Database tidak bisa dihubungi.' }, 500); }
}

export const DELETE = () => json({ ok: true }, 200, { 'set-cookie': cookieKeluar() });
