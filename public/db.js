// Penghubung halaman dengan /api. Bentuknya: collection(n).onSnapshot, doc(p).set / items / delete.
{
const D = new Map(), L = [];
const el = i => document.getElementById(i);
const snap = n => { const docs = [...D].filter(([p]) => p.startsWith(n + '/')).map(([p, v]) => ({ id: p.slice(n.length + 1), data: () => v })); return { docs, size: docs.length, metadata: { fromCache: false } }; };
const kabari = () => L.forEach(([n, f]) => f(snap(n)));
const api = async (url, opt) => {
  const r = await fetch(url, opt), b = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && url === '/api/data') masuk(); throw Object.assign(new Error(b.error || 'Gagal'), { status: r.status }); }
  return b;
};
const kirim = b => api('/api/data', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
let tulis = 0, versi = 0, akhir = '';
const muat = async signal => {
  const v = versi, { docs } = await api('/api/data', { signal });
  if (v !== versi || tulis) return; // ada simpanan baru selama memuat
  const s = JSON.stringify(docs); if (s === akhir) return; akhir = s;
  D.clear(); for (const d of docs) D.set(d.path, d.data); kabari();
};
const ubah = async (b, lokal) => { tulis++; try { await kirim(b); versi++; akhir = ''; lokal(); } finally { tulis--; } kabari(); };
const db = {
  doc: path => ({ path,
    set: data => ubah({ op: 'set', path, data }, () => D.set(path, data)),
    items: data => ubah({ op: 'items', path, data }, () => { const o = D.get(path) || data; D.set(path, { ...o, items: { ...o.items, ...data.items } }); }),
    delete: () => ubah({ op: 'delete', path }, () => D.delete(path)) }),
  collection: n => ({ onSnapshot: f => { L.push([n, f]); setTimeout(() => f(snap(n))); } })
};
let beres; const siap = new Promise(r => beres = r);
let ulang;
const mulai = async () => {
  clearTimeout(ulang); el('note').hidden = false; el('note').textContent = 'Memuat data…';
  try { await muat(AbortSignal.timeout(15000)); el('masuk').hidden = true; beres(db); }
  catch (e) {
    if (e.status === 401) return; // layar masuk sudah dibuka oleh api()
    // Offline atau server bermasalah: tetap di splash dan coba lagi sendiri
    el('masuk').hidden = true; el('note').textContent = (e.status ? e.message : 'Tidak ada koneksi internet.') + ' Mencoba lagi…'; ulang = setTimeout(mulai, 4000);
  }
};
const masuk = () => { el('masuk').hidden = false; };
el('masuk').addEventListener('submit', async e => {
  e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true; el('m-e').textContent = '';
  try { await api('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: el('m-p').value }) }); el('m-p').value = ''; await mulai(); }
  catch (x) { el('m-e').textContent = x.message; } b.disabled = false;
});
const segar = () => { if (!document.hidden && el('masuk').hidden) muat().catch(() => {}); };
document.addEventListener('visibilitychange', segar); setInterval(segar, 30000);
window.kas = {
  use: async n => n === 'db' ? siap : { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } },
  keluar: async () => { await api('/api/login', { method: 'DELETE' }); location.reload(); }
};
mulai();
}
