import { json, siap, q, sudahMasuk } from './_lib.js';

const PATH = /^(usaha|buku|utang|menu|pesanan|jam|rutin|modal)\/[\w.-]{1,80}$/;
const objek = x => x && typeof x === 'object' && !Array.isArray(x);
const jaga = f => async req => {
  const e = siap(); if (e) return json({ error: e }, 503);
  if (!sudahMasuk(req)) return json({ error: 'Belum masuk.' }, 401);
  try { return await f(req); } catch (err) { console.error(err); return json({ error: 'Database tidak bisa dihubungi.' }, 500); }
};

export const GET = jaga(async () => json({ docs: await q('select path, data from docs') }));

export const POST = jaga(async req => {
  const { op, path, data } = await req.json().catch(() => ({}));
  if (!PATH.test(path || '')) return json({ error: 'Path tidak valid.' }, 400);
  if (op === 'delete') { await q('delete from docs where path = $1', [path]); return json({ ok: true }); }
  if (!objek(data) || JSON.stringify(data).length > 200000) return json({ error: 'Data tidak valid.' }, 400);
  if (op === 'set') {
    await q('insert into docs (path, data) values ($1, $2::jsonb) on conflict (path) do update set data = excluded.data, updated_at = now()', [path, JSON.stringify(data)]);
    return json({ ok: true });
  }
  if (op === 'items' && path.startsWith('buku/') && objek(data.items)) {
    // Digabung di database dalam satu perintah, jadi dua perangkat bisa menyimpan bersamaan. Item null = dihapus.
    await q(`insert into docs (path, data) values ($1, jsonb_strip_nulls($2::jsonb))
      on conflict (path) do update set updated_at = now(),
      data = jsonb_set(docs.data, '{items}', jsonb_strip_nulls(coalesce(docs.data->'items', '{}'::jsonb) || $3::jsonb))`,
      [path, JSON.stringify(data), JSON.stringify(data.items)]);
    return json({ ok: true });
  }
  return json({ error: 'Perintah tidak dikenal.' }, 400);
});
