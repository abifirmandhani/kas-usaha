{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0}),kc=new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1});
const rp=n=>(n<0?'−':'')+'Rp'+num.format(Math.abs(n)),pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>iso(new Date());
const tgl=(t,o)=>{const [y,m,d]=t.split('-').map(Number);return new Date(y,m-1,d||1).toLocaleDateString('id-ID',o)};
const bln=m=>tgl(m,{month:'long',year:'numeric'}),shift=(m,n)=>{const [y,b]=m.split('-').map(Number);return iso(new Date(y,b-1+n,1)).slice(0,7)};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const COL=['#0a7350','#d9541e','#2f6fdb','#b0308a','#c79400','#5b4bc4','#0b8a99','#8a5a34'];
const KAT={masuk:['Penjualan','Jasa','Pendapatan lain'],keluar:['Bahan baku','Gaji','Transport','Kemasan','Sewa & listrik','Peralatan','Promosi','Biaya lain','Ambil pribadi']};
// Kategori yang mengubah kas tetapi bukan laba/rugi
const NP=new Set(['Modal masuk','Modal dikembalikan','Ambil pribadi','Pinjaman diterima','Uang dipinjamkan','Cicilan pinjaman','Pinjaman kembali']);
const S={v:'ringkasan',u:'',m:today().slice(0,7),j:'',uj:'piutang',ps:'aktif',lm:'bulan',q:''};
try{const o=JSON.parse(localStorage.getItem('kas-ui')||'{}');for(const k of['v','u','uj','lm'])if(typeof o[k]==='string')S[k]=o[k]}catch{}
const SEMUA=['usaha','buku','menu','utang','pesanan','jam','rutin','modal'];
let sel=null,tampil=[]; // mode pilih beberapa pesanan
let db=null,dl=null,biz=[],menu=[],pesan=[],jam=[],rutin=[],modal=[],debts=[],books=[],all=[],got={},sheet=null,undo=null,tt=0;

/* ---------- hitungan ---------- */
const M=id=>menu.find(m=>m.id===id);
const qf=new Intl.NumberFormat('id-ID',{maximumFractionDigits:2}),isi=x=>(x.it||[]).map(i=>i.nama+' ×'+qf.format(i.q)).join(', ');
const O=id=>pesan.find(o=>o.id===id),lunas=o=>all.find(x=>x.pes===o.id),ST={baru:'Belum dibuat',dibuat:'Lagi dibuat',diantar:'Sudah diantar',batal:'Batal'};
// Cara terima: '' diantar sendiri, 'ambil' pembeli datang, 'ojol' dijemput ojek online. o.ambil = format lama.
const cara=o=>o?.cara||(o?.ambil?'ambil':''),CARA={ambil:'Ambil sendiri',ojol:'Ojek online'};
const stx=(o,k=o.st)=>k==='diantar'?{'':ST[k],ambil:'Sudah diambil',ojol:'Diambil ojek'}[cara(o)]:ST[k];
const kini=()=>{const d=new Date();return iso(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())},pukul=j=>j.replace(':','.');
const aktif=o=>o.st==='baru'||o.st==='dibuat',telat=o=>aktif(o)&&(o.t+'T'+(o.jam||'23:59'))<kini(),urut=(a,b)=>(a.t+(a.jam||'99'))<(b.t+(b.jam||'99'))?-1:1;
const harian=t=>t===today()?'Hari ini':tgl(t,{weekday:'long',day:'numeric',month:'short'});
const B=id=>biz.find(b=>b.id===id);
const mine=(l,u=S.u)=>u?l.filter(x=>x.u===u):l;
const sum=(l,f=()=>true)=>l.reduce((a,x)=>f(x)?a+x.n:a,0);
const io=l=>{const op=l.filter(x=>!NP.has(x.k)),i=sum(op,x=>x.j==='masuk'),o=sum(op,x=>x.j==='keluar');return{i,o,p:i-o}};
const net=l=>l.reduce((a,x)=>a+(x.j==='masuk'?x.n:-x.n),0);
const awal=u=>biz.filter(b=>!u||b.id===u).reduce((a,b)=>a+(+b.saldo||0),0);
const saldo=u=>awal(u)+net(mine(all,u));
const paid=id=>sum(all,x=>x.ref===id),left=d=>Math.max(0,d.n-paid(d.id));
const rebuild=()=>{const ids=new Set(biz.map(b=>b.id));all=[];
 for(const b of books)if(ids.has(b.usaha))for(const [id,x] of Object.entries(b.items||{}))if(x&&x.t)all.push({...x,id,n:+x.n||0,u:b.usaha});
 all.sort((a,b)=>a.t<b.t?1:a.t>b.t?-1:(b.w||0)-(a.w||0))};

/* ---------- simpan ---------- */
// Satu dokumen per usaha per bulan; tiap transaksi satu kunci, jadi dua HP bisa mencatat bersamaan.
const chain={};
const queue=(k,f)=>chain[k]=(chain[k]||Promise.resolve()).catch(()=>{}).then(f);
const put=(u,m,items)=>{const ref=db.doc('buku/'+u+'_'+m);return queue(ref.path,()=>ref.items({usaha:u,bulan:m,items}))};
const body=x=>({j:x.j,n:x.n,k:x.k,c:x.c||'',t:x.t,m:x.m||'Cash',w:x.w||Date.now(),ref:x.ref||'',asal:x.asal||'',it:x.it||[],pes:x.pes||'',rt:x.rt||'',md:x.md||''});
const saveTrx=async(x,old)=>{const m=x.t.slice(0,7);await put(x.u,m,{[x.id]:body(x)});
 if(old&&(old.u!==x.u||old.t.slice(0,7)!==m))await put(old.u,old.t.slice(0,7),{[old.id]:null})};
const saveMenu=({id,...r})=>queue('menu/'+id,()=>db.doc('menu/'+id).set(r));
const simpan=(k,{id,...r})=>queue(k+'/'+id,()=>db.doc(k+'/'+id).set(r));
const delTrx=x=>put(x.u,x.t.slice(0,7),{[x.id]:null});
const saveDebt=d=>{const{id,...r}=d;return queue('utang/'+id,()=>db.doc('utang/'+id).set(r))};
const msg=e=>e?.status===401?'Sesi habis. Masuk lagi lalu simpan ulang.':'Gagal menyimpan. Cek koneksi lalu coba lagi.';
const toast=(t,f,pesan)=>{clearTimeout(tt);undo=f?{f,pesan}:null;$('toast').innerHTML='<span>'+esc(t)+'</span>'+(f?'<button data-a="undo">Urungkan</button>':'');($('dlg').open?$('dlg'):document.body).append($('toast'));$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,f?8000:3500)};

/* ---------- tampilan ---------- */
const ic=n=>`<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`,dot=b=>`<i class="dot" style="background:${COL[b.warna%8]}"></i>`;
const nmU=u=>S.u?'':esc(B(u)?.nama)+' · ',kosong=(t,b='')=>`<div class="empty"><p>${t}</p>${b}</div>`;
const card=(h,j='',a='')=>`<section class="blk">${j?`<div class="sp"><h2>${j}</h2>${a}</div>`:''}<div class="card">${h}</div></section>`;
const trxRow=x=>`<button class="row" data-a="${x.asal?'debt':x.pes?'detail':x.md?'modal':'trx'}" data-id="${esc(x.asal||x.pes||x.md||x.id)}"><span>${esc(x.c||isi(x)||x.k)}<small>${nmU(x.u)}${x.c&&isi(x)?esc(isi(x)):esc(x.k)} · ${esc(x.m)}</small></span><b class="${x.j==='masuk'?'in':''}">${x.j==='masuk'?'+':'−'}${rp(x.n)}</b></button>`;
const debtRow=d=>{const s=left(d),lt=d.tempo&&s>0&&d.tempo<today();return`<button class="row" data-a="debt" data-id="${esc(d.id)}"><span>${esc(d.nama)}<small>${nmU(d.u)}${d.j==='piutang'?'Piutang':'Utang'}${s<=0?', lunas':d.tempo?` · <span class="${lt?'out':''}">${lt?'lewat tempo ':'tempo '}${tgl(d.tempo,{day:'numeric',month:'short'})}</span>`:''}</small></span><span><b>${rp(s>0?s:d.n)}</b>${s>0&&s<d.n?`<small>dari ${rp(d.n)}</small>`:''}</span></button>`};
const press=(id,v)=>{for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset.v===v)};
// 0812… / 812… / +62812… menjadi 62812… untuk wa.me
const nomorWa=h=>{let d=String(h||'').replace(/\D/g,'').replace(/^00/,'');if(d.startsWith('0'))d='62'+d.slice(1);else if(d.startsWith('8'))d='62'+d;return d.length>=10&&d.length<=15?d:''};
const wa=o=>{const n=nomorWa(o.hp);return n?`<a class="wa" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(`Halo ${o.nama}, soal pesanan ${isi(o)||o.c||''} (${rp(o.n)})`)}">Chat WhatsApp</a>`:''};
// Pelanggan = pemesan yang pernah tercatat. Data terbaru dipakai, yang kosong dilengkapi dari pesanan lebih lama.
const kunci=n=>String(n||'').trim().toLowerCase().replace(/\s+/g,' ');
const pelanggan=()=>{const m=new Map(),urutan=[...pesan].sort((a,b)=>(b.dibuat||0)-(a.dibuat||0));
 for(const o of urutan.filter(o=>o.hp)){const k=kunci(o.nama)+'|'+(nomorWa(o.hp)||o.hp),c=m.get(k);if(!c)m.set(k,{nama:o.nama,hp:o.hp,alamat:o.alamat||'',w:o.dibuat||0});else c.alamat||=o.alamat||''}
 for(const o of urutan.filter(o=>!o.hp)){const sama=[...m.values()].filter(c=>kunci(c.nama)===kunci(o.nama));if(sama.length){if(sama.length===1){sama[0].alamat||=o.alamat||'';sama[0].w=Math.max(sama[0].w,o.dibuat||0)}}else m.set(kunci(o.nama)+'|',{nama:o.nama,hp:'',alamat:o.alamat||'',w:o.dibuat||0})}
 return[...m.values()].sort((a,b)=>b.w-a.w)};
const saran=()=>{const q=kunci($('f-nm').value),l=pelanggan().filter(c=>(!q||kunci(c.nama).includes(q))&&!(kunci(c.nama)===q&&c.hp===$('f-hp').value&&c.alamat===$('f-al').value)).slice(0,5);sheet.plg=l;$('f-plg').hidden=!l.length;
 $('f-plg').innerHTML=l.map((c,i)=>`<button type="button" class="row" data-a="plg" data-i="${i}"><span>${esc(c.nama)}${c.hp||c.alamat?`<small>${esc([c.hp,c.alamat].filter(Boolean).join(' · '))}</small>`:''}</span></button>`).join('')};
// Nama yang diketik persis sama dengan satu pelanggan: lengkapi HP dan alamat yang masih kosong
const isiPelanggan=()=>{const l=pelanggan().filter(c=>kunci(c.nama)===kunci($('f-nm').value));if(l.length!==1||$('f-hp').value||$('f-al').value)return;$('f-hp').value=l[0].hp;$('f-al').value=l[0].alamat;$('f-plg').hidden=true};
const jamAntar=o=>o.dt?(o.dt.slice(0,10)===o.t?'':tgl(o.dt.slice(0,10),{day:'numeric',month:'short'})+', ')+pukul(o.dt.slice(11)):'';
const kapan=o=>harian(o.t)+(o.jam?', '+pukul(o.jam):'');
// Satu tombol per kartu: langkah berikutnya. Sisanya ada di rincian.
const lanjut=(o,y)=>o.st==='batal'?'':S.ps!=='belum'&&o.st==='baru'?`<button class="mini" data-a="status" data-id="${esc(o.id)}" data-v="dibuat">Mulai buat</button>`:S.ps!=='belum'&&o.st==='dibuat'?`<button class="mini pri" data-a="status" data-id="${esc(o.id)}" data-v="diantar">${stx(o,'diantar')}</button>`:y?'':`<button class="mini pri" data-a="bayar" data-id="${esc(o.id)}">Sudah bayar</button>`;
const ordCard=o=>{const y=lunas(o),l=telat(o),t=sel?'div':'button';return`<article class="card ord" ${sel?`role="checkbox" tabindex="0" aria-checked="${sel.has(o.id)}" data-a="centang" data-id="${esc(o.id)}"`:''}><${t} class="buka" ${sel?'':`data-a="detail" data-id="${esc(o.id)}"`}><b>${esc(o.nama)}</b><b>${rp(o.n)}</b><span>${esc(isi(o)||o.c||'')}</span><span class="${l?'out':''}">${nmU(o.u)}${l?'Telat · ':''}${cara(o)?CARA[cara(o)]+' · ':''}${kapan(o)}${o.alamat&&cara(o)!=='ambil'?' · '+esc(o.alamat):''}</span></${t}>
 <div class="st"><div><span class="s-${o.st}">${stx(o)}${o.st==='diantar'&&o.dt?' '+jamAntar(o):''}</span>${o.st==='batal'?'':y?'<span class="s-diantar">Lunas</span>':'<span class="s-belum">Belum bayar</span>'}</div>${sel?'':lanjut(o,y)}</div></article>`};

// Kantong modal bersama. salur/kembali juga punya transaksi di buku usaha (x.md = id catatan modal).
const MJ={setor:'Setor',salur:'Salurkan',kembali:'Dikembalikan',tarik:'Tarik'},tanda={setor:1,kembali:1,salur:-1,tarik:-1};
const kantong=lewat=>modal.reduce((a,m)=>m.id===lewat?a:a+tanda[m.j]*m.n,0),tersalur=u=>modal.reduce((a,m)=>m.u===u?a+(m.j==='salur'?m.n:m.j==='kembali'?-m.n:0):a,0);
const modalTrx=m=>({u:m.u,id:'m'+m.id,j:m.j==='salur'?'masuk':'keluar',n:m.n,k:m.j==='salur'?'Modal masuk':'Modal dikembalikan',c:m.c||'',t:m.t,m:m.m,w:m.w,md:m.id});
const simpanModal=async m=>{const old=all.find(x=>x.md===m.id),ke=m.j==='salur'||m.j==='kembali';await simpan('modal',m);if(ke&&B(m.u))await saveTrx(modalTrx(m),old);else if(old)await delTrx(old)};
const JUDUL={ringkasan:'Beranda',pesanan:'Pesanan',transaksi:'Kas',lain:'Lainnya',menu:'Menu',utang:'Utang piutang',laporan:'Laporan',usaha:'Usaha',jam:'Jam pengiriman',rutin:'Pengeluaran rutin',modal:'Modal'},SUB=new Set(['modal','menu','utang','laporan','usaha','jam','rutin']);
const V={
ringkasan(){
 const m=today().slice(0,7),l=mine(all),a=io(l.filter(x=>x.t.startsWith(m)));
 const ms=[-5,-4,-3,-2,-1,0].map(i=>{const k=shift(m,i);return{k,...io(l.filter(x=>x.t.startsWith(k)))}}),mx=Math.max(1,...ms.flatMap(x=>[x.i,x.o]));
 const jt=mine(debts).filter(d=>left(d)>0&&d.tempo).sort((p,q)=>p.tempo<q.tempo?-1:1).slice(0,3),psn=mine(pesan).filter(aktif).sort(urut),blm=sum(mine(pesan),o=>o.st!=='batal'&&!lunas(o));
 $('r-body').innerHTML=`<div class="key"><span>Saldo kas</span><b>${rp(saldo(S.u))}</b><div class="g2"><span>Masuk ${tgl(m,{month:'long'})}<strong>${rp(a.i)}</strong></span><span>Keluar ${tgl(m,{month:'long'})}<strong>${rp(a.o)}</strong></span></div></div>
 ${psn.length||blm?card(psn.slice(0,4).map(o=>`<button class="row" data-a="detail" data-id="${esc(o.id)}"><span>${esc(o.nama)}<small><span class="${telat(o)?'out':''}">${telat(o)?'Telat · ':''}${kapan(o)}</span></small></span><span class="s-${o.st}">${stx(o)}</span></button>`).join('')+(blm?`<button class="row" data-a="ke-belum"><span>Belum dibayar</span><b class="out">${rp(blm)}</b></button>`:''),'Pesanan berjalan','<button class="txt" data-a="view" data-v="pesanan">Semua</button>'):''}
 ${jt.length?card(jt.map(debtRow).join(''),'Jatuh tempo'):''}
 ${ms.some(x=>x.i||x.o)?card(`<p class="lab"><b class="${a.p<0?'out':''}">${rp(a.p)}</b><small>${a.p<0?'rugi':'laba'} ${tgl(m,{month:'long'})}</small></p><div class="bars">${ms.map(x=>`<div title="${bln(x.k)}: masuk ${rp(x.i)}, keluar ${rp(x.o)}"><div class="p"><i class="bin" style="height:${x.i/mx*100}%"></i><i class="bout" style="height:${x.o/mx*100}%"></i></div><small>${tgl(x.k,{month:'short'})}</small></div>`).join('')}</div><p class="ket"><small><i class="dot bin"></i>Pemasukan</small><small><i class="dot bout"></i>Pengeluaran</small></p>`,'6 bulan terakhir','<button class="txt" data-a="view" data-v="laporan">Laporan</button>'):''}
 ${!S.u&&(biz.length>1||modal.length)?card(biz.map(b=>`<button class="row" data-a="pilih" data-id="${esc(b.id)}"><span>${dot(b)}${esc(b.nama)}</span><b>${rp(saldo(b.id))}</b></button>`).join('')+(modal.length?`<button class="row" data-a="view" data-v="modal"><span>Modal belum disalurkan<small>Tidak termasuk saldo kas</small></span><b>${rp(kantong())}</b></button>`:''),'Saldo per usaha'):''}
 ${l.length?card(l.slice(0,5).map(trxRow).join(''),'Transaksi terbaru','<button class="txt" data-a="view" data-v="transaksi">Semua</button>'):kosong('Belum ada transaksi. Tekan tombol + di bawah untuk mulai mencatat.')}`;
},
pesanan(){
 press('p-seg',S.ps);const l=mine(pesan),ak=l.filter(aktif).sort(urut),bl=l.filter(o=>o.st!=='batal'&&!lunas(o)).sort(urut);
 let h='';tampil=S.ps==='aktif'?ak:S.ps==='belum'?bl:[];if(!tampil.length)sel=null;if(sel)sel=new Set(tampil.filter(o=>sel.has(o.id)).map(o=>o.id));
 $('bar').hidden=!sel;
 if(sel){const l=tampil.filter(o=>sel.has(o.id));$('bar-n').textContent=l.length+' dipilih';const [a,b,c]=$('bar').querySelectorAll('.foot button');a.disabled=!l.some(o=>o.st==='baru');b.disabled=!l.some(aktif);c.disabled=!l.some(o=>!lunas(o))}
 const pl=tampil.length>1&&!sel?'<button class="txt" data-a="pilih-mode">Pilih beberapa</button>':'';
 if(S.ps==='aktif'){const g={},buat={};for(const o of ak){(g[o.t]??=[]).push(o);if(o.t<=today())for(const i of o.it||[])(buat[i.id]??={nama:i.nama,q:0}).q+=i.q}
  const bt=Object.values(buat);
  h=(bt.length&&!sel?`<div class="siap"><span>Siapkan hari ini</span>${bt.map(i=>`<b>${qf.format(i.q)} ${esc(i.nama)}</b>`).join('')}</div>`:'')+(Object.entries(g).map(([t,r],i)=>`<div class="sp day"><h2>${harian(t)}</h2>${i?'':pl}</div>${r.map(ordCard).join('')}`).join('')||kosong('Tidak ada pesanan yang sedang berjalan.','<button class="pri" data-a="order">Catat pesanan</button>'))}
 else if(S.ps==='belum')h=bl.length?`<div class="sp day"><h2>${rp(sum(bl))}</h2>${pl}</div>${bl.map(ordCard).join('')}`:kosong('Semua pesanan sudah dibayar.');
 else{const z=l.filter(o=>!aktif(o)).sort((a,b)=>urut(b,a));h=z.slice(0,100).map(ordCard).join('')||kosong('Pesanan yang sudah diantar, diambil, atau batal muncul di sini.');if(z.length>100)h+='<p class="mut">Menampilkan 100 pesanan terakhir.</p>'}
 $('p-body').innerHTML=h;
},
transaksi(){
 $('t-bln').textContent=bln(S.m);press('t-seg',S.j);
 const q=S.q.trim().toLowerCase(),bl=mine(all).filter(x=>x.t.startsWith(S.m)),l=bl.filter(x=>(!S.j||x.j===S.j)&&(!q||(x.c+' '+isi(x)+' '+x.k+' '+x.m+' '+x.n).toLowerCase().includes(q)));
 const g={};for(const x of l)(g[x.t]??=[]).push(x);
 $('t-tot').innerHTML=`<span>Masuk<strong class="in">${rp(sum(bl,x=>x.j==='masuk'))}</strong></span><span>Keluar<strong>${rp(sum(bl,x=>x.j==='keluar'))}</strong></span>`;
 $('t-body').innerHTML=Object.entries(g).map(([t,r])=>card(r.map(trxRow).join(''),harian(t),`<span class="mut">${rp(net(r))}</span>`)).join('')||kosong(q||S.j?'Tidak ada transaksi yang cocok.':'Belum ada transaksi di '+bln(S.m)+'.');
},
lain(){
 const li=(v,i,t,k)=>`<button class="row" data-a="view" data-v="${v}">${ic(i)}<span>${t}<small>${k}</small></span>${ic('kanan')}</button>`,ut=mine(debts).filter(d=>left(d)>0),n=mine(menu).length;
 $('n-body').innerHTML=card(li('menu','menu','Menu',n?n+' item dijual':'Barang atau makanan yang dijual')+li('utang','utang','Utang piutang',ut.length?ut.length+' belum lunas':'Tidak ada yang belum lunas')+li('modal','modal','Modal',modal.length?rp(kantong())+' belum disalurkan':'Satu kantong untuk semua usaha')+li('rutin','rutin','Pengeluaran rutin',rutin.length?rutin.length+' pengeluaran':'Gaji, sewa, belanja langganan')+li('laporan','laporan','Laporan','Laba rugi, arus kas, item terlaris'))+card(li('usaha','usaha','Usaha',biz.length+' usaha')+li('jam','jam','Jam pengiriman',jam.length?jam.map(j=>pukul(j.jam)).join(', '):'Belum diatur'))+`<section class="blk"><div class="sp"><h2>Tema</h2></div><div class="seg" id="n-tema"><button data-a="tema" data-v="light">Terang</button><button data-a="tema" data-v="dark">Gelap</button><button data-a="tema" data-v="">Ikuti HP</button></div></section><button class="txt" data-a="keluar">Keluar dari aplikasi</button>`;press('n-tema',document.documentElement.dataset.theme||'');
},
menu(){
 const l=mine(menu),row=m=>`<button class="row" data-a="menu" data-id="${esc(m.id)}"><span>${esc(m.nama)}<small>${nmU(m.u)}${m.modal?'untung '+rp(m.harga-m.modal):'modal belum diisi'}</small></span><span><b>${rp(m.harga)}</b>${m.satuan?`<small>per ${esc(m.satuan)}</small>`:''}</span></button>`,on=l.filter(m=>!m.mati),off=l.filter(m=>m.mati);
 $('m-body').innerHTML=(on.length?card(on.map(row).join('')):off.length?'':kosong('Belum ada menu. Setelah ditambahkan, mencatat penjualan dan pesanan tinggal pilih jumlahnya.'))+(off.length?card(off.map(row).join(''),'Sedang tidak dijual'):'')+'<button class="pri lebar" data-a="menu">Tambah menu</button>';
},
utang(){
 press('u-seg',S.uj);const p=S.uj==='piutang',l=mine(debts).filter(d=>d.j===S.uj),a=l.filter(d=>left(d)>0).sort((p,q)=>(p.tempo||'9')<(q.tempo||'9')?-1:1),z=l.filter(d=>left(d)<=0);
 $('u-body').innerHTML=(a.length?card(a.map(debtRow).join(''),rp(a.reduce((s,d)=>s+left(d),0)),`<span class="mut">${p?'belum dibayar ke saya':'harus saya bayar'}</span>`):kosong(p?'Tidak ada yang berutang ke kamu.':'Kamu tidak punya utang usaha.'))+`<button class="pri lebar" data-a="debt">${p?'Tambah piutang':'Tambah utang'}</button>`+(z.length?card(z.map(debtRow).join(''),'Sudah lunas'):'');
},
laporan(){
 press('l-seg',S.lm);const y=S.lm==='tahun',k=y?S.m.slice(0,4):S.m;$('l-bln').textContent=y?k:bln(k);
 const L=mine(all),l=L.filter(x=>x.t.startsWith(k)),r=io(l),np=l.filter(x=>NP.has(x.k)),aw=awal(S.u)+net(L.filter(x=>x.t<k)),
 kat=(j,s)=>{const g={};for(const x of s)if(x.j===j)g[x.k]=(g[x.k]||0)+x.n;return Object.entries(g).sort((a,b)=>b[1]-a[1])},
 tr=(a,b,c='')=>`<div class="row ${c}"><span>${a}</span><b>${b}</b></div>`,
 bar=(j,t,c)=>kat(j,l.filter(x=>!NP.has(x.k))).map(([n,v])=>`<div class="row"><span>${esc(n)}<i class="hbar"><i class="${c}" style="width:${v/(t||1)*100}%"></i></i></span><b>${rp(v)}</b></div>`).join('')||'<p class="mut isi">Belum ada</p>';
 const g={};for(const x of l)for(const i of x.it||[]){const o=g[x.u+i.id]??={nama:i.nama,q:0,t:0};o.q+=i.q;o.t+=i.q*i.h}
 const laris=Object.values(g).sort((a,b)=>b.t-a.t).slice(0,10);
 $('l-body').innerHTML=!l.length?kosong('Belum ada transaksi di periode ini.'):`<div class="key"><span>${r.p<0?'Rugi bersih':'Laba bersih'}</span><b>${rp(r.p)}</b><div class="g2"><span>Pemasukan<strong>${rp(r.i)}</strong></span><span>Pengeluaran<strong>${rp(r.o)}</strong></span></div></div>
 ${card(bar('masuk',r.i,'bin'),'Pemasukan')}${card(bar('keluar',r.o,'bout'),'Pengeluaran')}
 ${laris.length?card(laris.map(i=>`<div class="row"><span>${esc(i.nama)}<small>${qf.format(i.q)} terjual</small></span><b>${rp(Math.round(i.t))}</b></div>`).join(''),'Item terlaris'):''}
 ${card(tr('Saldo awal',rp(aw))+tr('Laba rugi usaha',rp(r.p))+['masuk','keluar'].flatMap(j=>kat(j,np).map(([n,v])=>tr(esc(n),rp(j==='masuk'?v:-v)))).join('')+tr('Saldo akhir',rp(aw+net(l)),'tot'),'Arus kas')}
 <p class="mut"><small>Modal, ambil pribadi, dan pinjaman mengubah kas, tapi tidak dihitung sebagai laba atau rugi.</small></p>
 ${!S.u&&biz.length>1?card(biz.map(b=>{const c=io(l.filter(x=>x.u===b.id));return`<div class="row"><span>${dot(b)}${esc(b.nama)}<small>pemasukan ${rp(c.i)}</small></span><b class="${c.p<0?'out':'in'}">${rp(c.p)}</b></div>`}).join(''),'Laba per usaha'):''}
 <div class="g2"><button data-a="salin">Salin ringkasan</button><button data-a="csv">Unduh CSV</button></div>`;
},
usaha(){$('b-body').innerHTML=card(biz.map(b=>`<button class="row" data-a="biz" data-id="${esc(b.id)}"><span>${dot(b)}${esc(b.nama)}</span><b>${rp(saldo(b.id))}</b>${ic('kanan')}</button>`).join(''))+'<button class="pri lebar" data-a="biz">Tambah usaha</button>'},
modal(){
 const s=kantong(),st=sum(modal,m=>m.j==='setor')-sum(modal,m=>m.j==='tarik'),pakai=biz.map(b=>({b,n:tersalur(b.id)})).filter(x=>x.n);
 const nm=m=>({setor:'Setor modal',tarik:'Tarik modal',salur:'Ke '+(B(m.u)?.nama||m.un||'usaha'),kembali:'Kembali dari '+(B(m.u)?.nama||m.un||'usaha')})[m.j];
 $('d-body').innerHTML=(modal.length?`<div class="key"><span>Belum disalurkan</span><b>${rp(s)}</b><div class="g2"><span>Total modal<strong>${rp(st)}</strong></span><span>Dipakai usaha<strong>${rp(st-s)}</strong></span></div></div>`:kosong('Setor modal di sini sekali, lalu salurkan ke usaha yang butuh. Saldo tiap usaha tetap terpisah.'))
 +`<div class="g2" style="margin-top:16px"><button class="${modal.length?'':'pri'}" data-a="modal" data-j="setor">Setor</button><button class="${modal.length?'pri':''}" data-a="modal" data-j="salur" ${s>0?'':'disabled'}>Salurkan</button></div>`
 +(pakai.length?card(pakai.map(x=>`<div class="row"><span>${dot(x.b)}${esc(x.b.nama)}</span><b>${rp(x.n)}</b></div>`).join(''),'Modal per usaha'):'')
 +(modal.length?card(modal.slice(0,100).map(m=>`<button class="row" data-a="modal" data-id="${esc(m.id)}"><span>${esc(nm(m))}<small>${tgl(m.t,{day:'numeric',month:'short',year:'numeric'})}${m.c?' · '+esc(m.c):''}</small></span><b class="${tanda[m.j]>0?'in':''}">${tanda[m.j]>0?'+':'−'}${rp(m.n)}</b></button>`).join(''),'Riwayat'):'');
},
rutin(){
 const l=rutin.filter(x=>!S.u||!x.u||x.u===S.u),akhir=id=>all.find(x=>x.rt===id&&(!S.u||x.u===S.u));
 $('q-body').innerHTML=(l.length?card(l.map(x=>{const a=akhir(x.id);return`<button class="row" data-a="rutin" data-id="${esc(x.id)}"><span>${esc(x.nama)}<small>${x.u?nmU(x.u):'Semua usaha · '}${esc(x.k)}${a?' · terakhir '+tgl(a.t,{day:'numeric',month:'short'}):''}</small></span><b>${x.n?rp(x.n):'<small>Isi saat catat</small>'}</b></button>`}).join('')):kosong('Simpan pengeluaran yang sering berulang di sini, lalu saat mencatat tinggal ketuk namanya.'))+'<button class="pri lebar" data-a="rutin">Tambah pengeluaran rutin</button>'+(l.length?'<button class="lebar" style="margin-top:10px" data-a="trx" data-j="keluar">Catat pengeluaran</button>':'');
},
jam(){$('j-body').innerHTML=(jam.length?card(jam.map(j=>`<button class="row" data-a="jam" data-id="${esc(j.id)}"><span>${esc(j.nama||'Tanpa nama')}<small>${j.u?esc(B(j.u)?.nama):'Semua usaha'}</small></span><b>${pukul(j.jam)}</b></button>`).join('')):kosong('Tambahkan jadwal kirim, misalnya Pagi 07.00, lalu tinggal dipilih saat mencatat pesanan.'))+'<button class="pri lebar" data-a="jam">Tambah jam</button>'}
};
const render=()=>{
 if(!SEMUA.every(k=>got[k]))return;
 $('splash').classList.add('usai');
 if(S.u&&!B(S.u))S.u='';if(!V[S.v])S.v='ringkasan';
 const has=biz.length>0;$('mulai').hidden=has;$('nav').hidden=$('ganti').hidden=!has||S.v==='modal';
 for(const k in V)$('v-'+k).hidden=!has||k!==S.v;
 $('judul').textContent=has?JUDUL[S.v]:'Kas usaha';$('balik').hidden=!has||!SUB.has(S.v);
 if(!has)return;
 const b=B(S.u)||(biz.length===1?biz[0]:null);$('ganti').innerHTML=(b?dot(b):'')+`<span>${b?esc(b.nama):'Semua usaha'}</span>`+ic('bawah');
 const cur=SUB.has(S.v)?'lain':S.v;for(const b of $('nav').children)b.dataset.v===cur?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
 if(S.v!=='pesanan')sel=null;V[S.v]();$('nav').hidden=!!sel;
 if(sheet?.f==='detail')O(sheet.id)?open(sheet):close();
 try{localStorage.setItem('kas-ui',JSON.stringify({v:S.v,u:S.u,uj:S.uj,lm:S.lm}))}catch{}
};

/* ---------- formulir ---------- */
const uang=(id,l,v)=>`<label>${l}<input id="${id}" class="uang" inputmode="numeric" autocomplete="off" placeholder="0" value="${v?num.format(v):''}"></label>`;
const val=id=>+$(id).value.replace(/\D/g,'')||0;
const pilUsaha=(v,dis)=>`<label>Usaha<select id="f-u" ${dis?'disabled':''}>${v?'':'<option value="">Pilih usaha</option>'}${biz.map(b=>`<option value="${esc(b.id)}" ${b.id===v?'selected':''}>${esc(b.nama)}</option>`).join('')}</select></label>`;
const segm=(id,o,v)=>`<div class="seg" id="${id}">${o.map(([k,t])=>`<button type="button" data-a="fseg" data-v="${k}" aria-pressed="${k===v}">${t}</button>`).join('')}</div>`;
const segv=id=>$(id)?.querySelector('[aria-pressed=true]')?.dataset.v;
const kats=()=>{const j=sheet.j,u=$('f-u').value,seen=[...new Set(all.filter(x=>x.j===j&&(!u||x.u===u)&&!x.ref&&!x.asal&&!x.md).map(x=>x.k))],l=[...new Set([...KAT[j],...seen])];
 $('f-kp').innerHTML=l.map(k=>`<button type="button" data-a="kat" data-v="${esc(k)}" aria-pressed="${k===$('f-k').value}">${esc(k)}</button>`).join('')};
const stok=()=>{const u=$('f-u').value,m=new Map(menu.filter(m=>m.u===u&&!m.mati).map(m=>[m.id,{id:m.id,nama:m.nama,h:m.harga,s:m.satuan}]));for(const i of sheet.it||[])m.set(i.id,{...m.get(i.id),...i});return m};
const items=()=>{const b=$('f-it');if(!b)return;const m=sheet.j==='masuk'?[...stok().values()]:[];b.hidden=!m.length;sheet.q??={};
 b.innerHTML=(sheet.f==='order'?'Item pesanan':'Item yang terjual')+'<div>'+m.map(i=>`<div class="row"><span>${esc(i.nama)}<small>${rp(i.h)}${i.s?' per '+esc(i.s):''}</small></span><span class="qty"><button type="button" data-a="qty" data-id="${esc(i.id)}" data-d="-1" aria-label="Kurangi ${esc(i.nama)}">−</button><input data-q="${esc(i.id)}" inputmode="decimal" autocomplete="off" aria-label="Jumlah ${esc(i.nama)}" placeholder="0" value="${sheet.q[i.id]?String(sheet.q[i.id]).replace('.',','):''}"><button type="button" data-a="qty" data-id="${esc(i.id)}" data-d="1" aria-label="Tambah ${esc(i.nama)}">+</button></span></div>`).join('')+'</div>'};
const pilihan=()=>{const m=stok();return sheet.j!=='masuk'?[]:Object.entries(sheet.q||{}).filter(([id,q])=>q>0&&m.has(id)).map(([id,q])=>({id,nama:m.get(id).nama,h:m.get(id).h,q}))};
const total=()=>{const l=pilihan(),t=Math.round(l.reduce((a,i)=>a+i.q*i.h,0))+(l.length&&$('f-ok')&&segv('f-am')!=='ambil'?val('f-ok'):0);$('f-n').value=t?num.format(t):'';if(l.length&&$('f-k')&&!$('f-k').value){$('f-k').value='Penjualan';kats()}};
const jamPil=v=>{const u=$('f-u').value,l=jam.filter(j=>!j.u||j.u===u),e=$('f-jm'),ada=!v||l.some(j=>j.jam===v);
 e.innerHTML='<option value="">Tanpa jam</option>'+l.map(j=>`<option value="${esc(j.jam)}">${pukul(j.jam)}${j.nama?' '+esc(j.nama):''}</option>`).join('')+'<option value="lain">Jam lain</option>';e.value=ada?v||'':'lain';$('f-jl').value=ada?'':v;$('f-jl').parentElement.hidden=ada;
 $('f-kos').hidden=!u||!$('f-it').hidden;if(!$('f-kos').hidden)$('f-det').open=true};
const ambilUi=()=>{const v=segv('f-am'),a=v==='ambil';$('f-lt').textContent='Tanggal '+(v?'ambil':'kirim');$('f-lj').textContent='Jam '+(v?'ambil':'kirim');$('f-al').parentElement.hidden=$('f-ok').parentElement.hidden=a;$('f-det').firstElementChild.textContent=a?'Catatan':'Ongkir dan catatan'};
const rutinPil=()=>{const b=$('f-rp');if(!b)return;const u=$('f-u').value,l=sheet.j==='keluar'?rutin.filter(x=>!u||!x.u||x.u===u):[];b.hidden=!l.length;$('f-rs').hidden=sheet.j!=='keluar'||!!sheet.rt;
 b.lastElementChild.innerHTML=l.map(x=>`<button type="button" data-a="pakai" data-id="${esc(x.id)}" aria-pressed="${sheet.rt===x.id}">${esc(x.nama)}${x.n?' '+kc.format(x.n):''}</button>`).join('')};
const modalUi=()=>{const j=segv('f-mj'),ke=j==='salur'||j==='kembali';$('f-u').parentElement.hidden=!ke;$('f-mi').textContent={setor:'Uang kamu masuk ke kantong modal.',salur:'Dari kantong modal ke kas usaha. Tersedia '+rp(kantong(sheet.id))+'.',kembali:'Dari kas usaha kembali ke kantong modal.',tarik:'Uang keluar dari kantong modal untuk kamu. Tersedia '+rp(kantong(sheet.id))+'.'}[j]};
const defU=()=>S.u||(biz.length===1?biz[0].id:'');
const F={
tambah(){return`<h2 id="dlg-h">Catat apa?</h2><div class="pilihan fl"><button type="button" data-a="order">${ic('pesanan')}Pesanan baru</button><button type="button" data-a="trx" data-j="masuk"><span class="in">${ic('masuk')}</span>Pemasukan</button><button type="button" data-a="trx" data-j="keluar"><span class="out">${ic('keluar')}</span>Pengeluaran</button></div>`},
ganti(){return`<h2 id="dlg-h">Pilih usaha</h2><div>${biz.length>1?`<button type="button" class="row" data-a="pilih" data-id=""><span>Semua usaha</span><b>${rp(saldo(''))}</b></button>`:''}${biz.map(b=>`<button type="button" class="row" data-a="pilih" data-id="${esc(b.id)}"><span>${dot(b)}${esc(b.nama)}</span><b>${rp(saldo(b.id))}</b></button>`).join('')}</div><button type="button" class="lebar" style="background:var(--soft);margin:0" data-a="biz">Tambah usaha</button>`},
detail(){const o=O(sheet.id),y=lunas(o),i=o.it||[];return`<h2 id="dlg-h">${esc(o.nama)}</h2><p class="mut">${esc(B(o.u)?.nama)} · ${cara(o)?CARA[cara(o)].toLowerCase():'kirim'} ${kapan(o).toLowerCase()}${o.alamat&&cara(o)!=='ambil'?'<br>'+esc(o.alamat):''}${o.hp?'<br>'+esc(o.hp):''}</p>
 ${o.st==='batal'?'<p class="s-batal">Pesanan dibatalkan</p>':`<div class="fl"><div class="seg">${['baru','dibuat','diantar'].map(k=>`<button type="button" data-a="status" data-id="${esc(o.id)}" data-v="${k}" aria-pressed="${o.st===k}">${{baru:'Belum',dibuat:'Dibuat',diantar:cara(o)?'Diambil':'Diantar'}[k]}</button>`).join('')}</div>${o.st==='diantar'&&o.dt?`<span class="mut">${{'':'Diantar',ambil:'Diambil',ojol:'Diambil ojek'}[cara(o)]} ${jamAntar(o)}</span>`:''}</div>`}
 <div>${i.map(x=>`<div class="row"><span>${esc(x.nama)}<small>${qf.format(x.q)} × ${rp(x.h)}</small></span><b>${rp(Math.round(x.q*x.h))}</b></div>`).join('')}${o.ongkir?`<div class="row"><span>Ongkir</span><b>${rp(o.ongkir)}</b></div>`:''}${o.c?`<div class="row"><span>${esc(o.c)}</span></div>`:''}<div class="row tot"><span>Total</span><b>${rp(o.n)}</b></div><div class="row"><span>Pembayaran</span><span class="${y?'s-diantar':'s-belum'}">${y?'Lunas, '+esc(y.m):'Belum bayar'}</span></div></div>
 ${wa(o)}<div class="foot"><button type="button" data-a="order" data-id="${esc(o.id)}">Ubah</button>${y||o.st==='batal'?'':`<button type="button" class="pri" data-a="bayar" data-id="${esc(o.id)}">Sudah bayar</button>`}</div>`},
trx(){const x=all.find(x=>x.id===sheet.id);sheet.j=sheet.j||x?.j||'keluar';sheet.it=x?.it||[];sheet.q=Object.fromEntries(sheet.it.map(i=>[i.id,i.q]));const lock=!!x?.ref;
 return`<h2 id="dlg-h">${x?'Ubah transaksi':'Catat transaksi'}</h2>${lock?`<p class="mut"><small>Pembayaran ${x.j==='masuk'?'piutang':'utang'}. Usaha dan kategorinya mengikuti catatan utang.</small></p>`:segm('f-j',[['masuk','Pemasukan'],['keluar','Pengeluaran']],sheet.j)}
 ${pilUsaha(x?.u||defU(),lock)}${lock?'':'<div class="fl" id="f-it" hidden></div>'}${x?'':'<div class="fl" id="f-rp" hidden>Pengeluaran rutin<div class="pil"></div></div>'}${uang('f-n','Jumlah (Rp)',x?.n)}
 <div class="fl" ${lock?'hidden':''}><label for="f-k">Kategori</label><div class="pil" id="f-kp"></div><input id="f-k" placeholder="Pilih di atas atau tulis kategori baru" maxlength="40" value="${esc(x?.k)}"></div>
 <label>Catatan<input id="f-c" maxlength="120" placeholder="Opsional, misalnya kangkung 20 ikat" value="${esc(x?.c)}"></label>
 <div class="g2"><label>Tanggal<input id="f-t" type="date" value="${x?.t||today()}"></label><label>Bayar lewat<select id="f-m">${['Cash','Transfer','QRIS'].map(m=>`<option ${m===x?.m?'selected':''}>${m}</option>`).join('')}</select></label></div>
 ${x?'':'<label class="cek" id="f-rs" hidden><input id="f-rt" type="checkbox">Simpan sebagai pengeluaran rutin</label>'}<p class="err" id="f-e" role="alert"></p><div class="foot">${x?'<button type="button" class="del" data-a="hapus-trx">Hapus</button>':'<button data-lagi="1">Simpan & tambah lagi</button>'}<button class="pri">Simpan</button></div>${x?'':''}`},
debt(){const d=debts.find(d=>d.id===sheet.id);sheet.j=d?.j||sheet.j||S.uj;const p=sheet.j==='piutang';
 if(d&&!sheet.edit){const s=left(d),pay=all.filter(x=>x.ref===d.id);return`<h2 id="dlg-h">${esc(d.nama)}</h2><div class="key"><div>${s>0?(p?'Sisa piutang':'Sisa utang'):'Sudah lunas'}<b>${rp(s)}</b><small>dari ${rp(d.n)}${d.tempo?', tempo '+tgl(d.tempo,{day:'numeric',month:'long',year:'numeric'}):''}</small></div></div>
 <p class="mut">${esc(B(d.u)?.nama)} · ${d.tipe==='uang'?'pinjaman uang':p?'penjualan belum dibayar':'belanja belum dibayar'}${d.c?' · '+esc(d.c):''}</p>
 ${s>0?`${uang('f-n',p?'Terima pembayaran (Rp)':'Bayar (Rp)',s)}<div class="g2"><label>Tanggal<input id="f-t" type="date" value="${today()}"></label><label>Lewat<select id="f-m"><option>Cash</option><option>Transfer</option><option>QRIS</option></select></label></div><p class="err" id="f-e" role="alert"></p><button class="pri">${p?'Catat pembayaran masuk':'Catat pembayaran keluar'}</button>`:''}
 ${pay.length?`<div><h3>Riwayat pembayaran</h3>${pay.map(x=>`<div class="row"><span>${tgl(x.t,{day:'numeric',month:'long',year:'numeric'})}<small>${esc(x.m)}</small></span><b>${rp(x.n)}</b></div>`).join('')}</div>`:''}
 <div class="foot"><button type="button" class="del" data-a="tanya-debt">Hapus</button><button type="button" data-a="edit-debt">Ubah</button></div>`}
 return`<h2 id="dlg-h">${d?'Ubah':'Tambah'} ${p?'piutang':'utang'}</h2><label>${p?'Siapa yang berutang?':'Utang ke siapa?'}<input id="f-nm" maxlength="60" value="${esc(d?.nama)}"></label>${uang('f-n','Jumlah (Rp)',d?.n)}
 ${d?'':`<div class="fl">Ini untuk apa?${segm('f-tp',p?[['dagang','Belum bayar jualan'],['uang','Pinjam uang']]:[['dagang','Belanja tempo'],['uang','Pinjam uang']],'dagang')}<small class="mut">${p?'Pinjam uang: kas langsung berkurang sebesar jumlah ini.':'Pinjam uang: kas langsung bertambah sebesar jumlah ini.'}</small></div>`}
 ${pilUsaha(d?.u||defU(),!!d)}<div class="g2"><label>Tanggal<input id="f-t" type="date" value="${d?.t||today()}"></label><label>Jatuh tempo<input id="f-tm" type="date" value="${esc(d?.tempo)}"></label></div>
 <label>Catatan<input id="f-c" maxlength="120" placeholder="Opsional" value="${esc(d?.c)}"></label><p class="err" id="f-e" role="alert"></p><div class="foot"><button class="pri">Simpan</button></div>`},
order(){const o=O(sheet.id);sheet.j='masuk';sheet.it=o?.it||[];sheet.q=Object.fromEntries(sheet.it.map(i=>[i.id,i.q]));const y=o&&lunas(o);
 return`<h2 id="dlg-h">${o?'Ubah pesanan':'Pesanan baru'}</h2>${y?`<p class="mut">Lunas lewat ${esc(y.m)}, ${tgl(y.t,{day:'numeric',month:'long',year:'numeric'})}. <button type="button" data-a="batal-bayar">Batalkan pembayaran</button></p>`:''}
 ${o?`<div class="g2"><label>Status<select id="f-st">${Object.keys(ST).map(k=>`<option value="${k}" ${k===o.st?'selected':''}>${stx(o,k)}</option>`).join('')}</select></label><label ${o.st==='diantar'?'':'hidden'}>Selesai jam<input id="f-dt" type="datetime-local" value="${esc(o.dt)}"></label></div>`:''}
 <label>Nama pemesan<input id="f-nm" maxlength="60" autocomplete="off" value="${esc(o?.nama)}"></label><div id="f-plg" hidden aria-label="Pelanggan sebelumnya"></div>${pilUsaha(o?.u||defU(),!!o)}
 <div class="fl" id="f-it" hidden></div><p class="mut" id="f-kos" hidden><small>Usaha ini belum punya menu. Tulis pesanannya di catatan dan isi totalnya, atau tambahkan dulu di tab Menu.</small></p>
 <div class="fl">Cara terima${segm('f-am',[['','Diantar'],['ambil','Ambil sendiri'],['ojol','Ojek online']],cara(o))}</div>
 <div class="g2"><label><span id="f-lt">Tanggal kirim</span><input id="f-t" type="date" value="${o?.t||today()}"></label><label><span id="f-lj">Jam kirim</span><select id="f-jm"></select></label></div><label hidden>Jam lain<input id="f-jl" type="time"></label>
 <label>Nomor HP<input id="f-hp" type="tel" maxlength="20" placeholder="Opsional" value="${esc(o?.hp)}"></label><label>Alamat<input id="f-al" maxlength="160" placeholder="Opsional" value="${esc(o?.alamat)}"></label>
 <details id="f-det" ${o?.ongkir||o?.c?'open':''}><summary>Ongkir dan catatan</summary><div><label>Ongkir (Rp)<input id="f-ok" class="uang" style="font-size:18px;min-height:50px" inputmode="numeric" autocomplete="off" placeholder="0" value="${o?.ongkir?num.format(o.ongkir):''}"></label><label>Catatan<input id="f-c" maxlength="160" placeholder="Misalnya jangan pedas" value="${esc(o?.c)}"></label></div></details>
 ${uang('f-n','Total (Rp)',o?.n)}
 ${o?'':`<div class="fl">Pembayaran${segm('f-by',[['','Belum'],['Cash','Cash'],['Transfer','Transfer'],['QRIS','QRIS']],'')}</div>`}
 <p class="err" id="f-e" role="alert"></p><div class="foot">${o?'<button type="button" class="del" data-a="tanya-order">Hapus</button>':''}<button class="pri">Simpan</button></div>`},
bayar(){const l=(sheet.ids||[sheet.id]).map(O).filter(Boolean),o={nama:l.length>1?l.length+' pesanan':l[0].nama,n:sum(l)};return`<h2 id="dlg-h">Pembayaran ${esc(o.nama)}</h2>${l.length>1?`<p class="mut">${esc(l.map(o=>o.nama).join(', '))}</p>`:''}<div class="key"><div>Total<b>${rp(o.n)}</b></div></div><div class="fl">Bayar lewat${segm('f-by',[['Cash','Cash'],['Transfer','Transfer'],['QRIS','QRIS']],'Cash')}</div><label>Tanggal bayar<input id="f-t" type="date" value="${today()}"></label><p class="mut"><small>Otomatis masuk ke kas sebagai Penjualan.</small></p><p class="err" id="f-e" role="alert"></p><div class="foot"><button class="pri">Tandai lunas</button></div>`},
jam(){const j=jam.find(j=>j.id===sheet.id);return`<h2 id="dlg-h">${j?'Ubah':'Tambah'} jam pengiriman</h2><div class="g2"><label>Jam<input id="f-jl" type="time" value="${esc(j?.jam)}"></label><label>Nama<input id="f-nm" maxlength="30" placeholder="Misalnya Pagi" value="${esc(j?.nama)}"></label></div><label>Berlaku untuk<select id="f-u"><option value="">Semua usaha</option>${biz.map(b=>`<option value="${esc(b.id)}" ${b.id===j?.u?'selected':''}>${esc(b.nama)}</option>`).join('')}</select></label><p class="err" id="f-e" role="alert"></p><div class="foot">${j?'<button type="button" class="del" data-a="hapus-jam">Hapus</button>':''}<button class="pri">Simpan</button></div>`},
rutin(){const x=rutin.find(x=>x.id===sheet.id);sheet.j='keluar';return`<h2 id="dlg-h">${x?'Ubah':'Tambah'} pengeluaran rutin</h2><label>Nama<input id="f-nm" maxlength="60" placeholder="Misalnya Gaji Budi" value="${esc(x?.nama)}"></label>${uang('f-n','Jumlah (Rp), kosongkan kalau berubah-ubah',x?.n)}
 <label>Berlaku untuk<select id="f-u"><option value="">Semua usaha</option>${biz.map(b=>`<option value="${esc(b.id)}" ${b.id===(x?x.u:S.u)?'selected':''}>${esc(b.nama)}</option>`).join('')}</select></label>
 <div class="fl"><label for="f-k">Kategori</label><div class="pil" id="f-kp"></div><input id="f-k" placeholder="Pilih di atas atau tulis kategori baru" maxlength="40" value="${esc(x?.k)}"></div>
 <label>Biasanya bayar lewat<select id="f-m">${['Cash','Transfer','QRIS'].map(m=>`<option ${m===x?.m?'selected':''}>${m}</option>`).join('')}</select></label>
 <p class="err" id="f-e" role="alert"></p><div class="foot">${x?'<button type="button" class="del" data-a="hapus-rutin">Hapus</button>':''}<button class="pri">Simpan</button></div>`},
modal(){const m=modal.find(m=>m.id===sheet.id),j=m?.j||sheet.mj||'setor';return`<h2 id="dlg-h">${m?'Ubah catatan modal':'Catat modal'}</h2><div class="fl">${segm('f-mj',[['setor','Setor'],['salur','Salurkan'],['kembali','Kembali'],['tarik','Tarik']],j)}<small class="mut" id="f-mi" style="font-weight:400"></small></div>
 ${uang('f-n','Jumlah (Rp)',m?.n)}${pilUsaha(m?.u||defU(),false)}<div class="g2"><label>Tanggal<input id="f-t" type="date" value="${m?.t||today()}"></label><label>Lewat<select id="f-m">${['Cash','Transfer','QRIS'].map(k=>`<option ${k===m?.m?'selected':''}>${k}</option>`).join('')}</select></label></div>
 <label>Catatan<input id="f-c" maxlength="120" placeholder="Opsional" value="${esc(m?.c)}"></label><p class="err" id="f-e" role="alert"></p><div class="foot">${m?'<button type="button" class="del" data-a="hapus-modal">Hapus</button>':''}<button class="pri">Simpan</button></div>`},
menu(){const m=M(sheet.id);return`<h2 id="dlg-h">${m?'Ubah menu':'Tambah menu'}</h2><label>Nama menu atau barang<input id="f-nm" maxlength="60" placeholder="Misalnya Kangkung" value="${esc(m?.nama)}"></label>${pilUsaha(m?.u||defU(),!!m)}
 ${uang('f-n','Harga jual (Rp)',m?.harga)}<div class="g2"><label>Modal per item (Rp)<input id="f-md" class="uang" style="font-size:18px;min-height:46px" inputmode="numeric" autocomplete="off" placeholder="Opsional" value="${m?.modal?num.format(m.modal):''}"></label><label>Satuan<input id="f-s" maxlength="15" placeholder="ikat, porsi, kg" value="${esc(m?.satuan)}"></label></div>
 ${m?segm('f-st',[['','Dijual'],['1','Tidak dijual']],m.mati?'1':''):''}<p class="err" id="f-e" role="alert"></p><div class="foot">${m?'<button type="button" class="del" data-a="hapus-menu">Hapus</button>':'<button data-lagi="1">Simpan & tambah lagi</button>'}<button class="pri">Simpan</button></div>`},
biz(){const b=B(sheet.id);return`<h2 id="dlg-h">${b?'Ubah usaha':'Tambah usaha'}</h2><label>Nama usaha<input id="f-nm" maxlength="40" placeholder="Misalnya Sayur" value="${esc(b?.nama||sheet.nama)}"></label>
 <label>Saldo kas awal (Rp)<input id="f-n" inputmode="numeric" autocomplete="off" placeholder="0" class="uang" value="${b?.saldo?num.format(b.saldo):''}"></label><small class="mut">Uang usaha yang sudah ada sebelum mulai mencatat. Boleh dikosongkan.</small>
 <div class="fl">Warna<div class="pil" id="f-w">${COL.map((c,i)=>`<button type="button" data-a="fseg" data-v="${i}" aria-label="Warna ${i+1}" aria-pressed="${i===(b?b.warna%8:biz.length%8)}" style="width:44px;display:grid;place-items:center"><i class="dot" style="background:${c};margin:0;width:18px;height:18px"></i></button>`).join('')}</div></div>
 <p class="err" id="f-e" role="alert"></p><div class="foot">${b?'<button type="button" class="del" data-a="tanya-biz">Hapus</button>':''}<button class="pri">Simpan</button></div>`},
tanya(){const b=sheet.biz&&B(sheet.biz),d=sheet.debt?debts.find(d=>d.id===sheet.debt):O(sheet.order),n=b?all.filter(x=>x.u===b.id).length:all.filter(x=>d&&(x.ref===d.id||x.asal===d.id||x.pes===d.id)).length;
 return`<h2 id="dlg-h">Hapus ${esc(b?b.nama:d?.nama)}?</h2><p>${b?`Semua ${num.format(n)} transaksi, menu, pesanan, dan catatan utang usaha ini ikut terhapus dan tidak bisa dikembalikan.`:n?`${n} transaksi yang terkait ikut terhapus dari kas dan tidak bisa dikembalikan.`:'Catatan ini tidak bisa dikembalikan.'}</p><p class="err" id="f-e" role="alert"></p><div class="foot"><button type="button" data-a="tutup">Batal</button><button class="del" style="flex:1">Hapus</button></div>`}};
const open=s=>{sheet=s;$('isi').innerHTML='<button type="button" id="x" data-a="tutup" aria-label="Tutup"><span>'+ic('x')+'</span></button>'+F[s.f]();$('dlg').scrollTop=0;if(s.f==='trx'){kats();items();rutinPil()}if(s.f==='rutin')kats();if(s.f==='modal')modalUi();if(s.f==='order'){items();jamPil(O(s.id)?.jam);ambilUi()}if(!$('dlg').open)$('dlg').showModal();if(s.f==='trx'&&!s.id&&$('f-it').hidden)$('f-n').focus()};
const close=()=>$('dlg').close();
const stop=t=>{$('f-e').textContent=t;return null};
const tanggal=()=>{const e=$('f-t');return e.dataset.ubah||sheet.id&&sheet.f==='trx'?e.value:today()};

// Id transaksi diturunkan dari id pesanan supaya satu pesanan tidak tercatat dua kali.
const bayarOrder=(o,m,t)=>saveTrx({id:'p'+o.id,u:o.u,j:'masuk',n:o.n,k:'Penjualan',c:o.nama,t,m,it:o.it||[],pes:o.id});
const SAVE={
async trx(lagi){const old=all.find(x=>x.id===sheet.id),u=$('f-u').value,n=val('f-n'),k=$('f-k').value.trim(),t=tanggal();
 if(!n)return stop('Isi jumlahnya dulu.');if(!u)return stop('Pilih usahanya dulu.');if(!t)return stop('Isi tanggalnya dulu.');
 if(old?.ref){const d=debts.find(d=>d.id===old.ref);if(d&&n>left(d)+old.n)return stop('Lebih besar dari sisa utang, maksimal '+rp(left(d)+old.n)+'.')}
 let rt=sheet.j==='keluar'?sheet.rt||'':'';
 if(!old&&!rt&&sheet.j==='keluar'&&$('f-rt').checked){const nama=$('f-c').value.trim()||k;if(!nama)return stop('Isi catatan atau kategorinya dulu, dipakai sebagai nama pengeluaran rutin.');const ada=rutin.find(x=>x.u===u&&x.nama.toLowerCase()===nama.toLowerCase());rt=ada?.id||newId();if(!ada)await simpan('rutin',{id:rt,u,nama,n,k:k||'Biaya lain',m:$('f-m').value})}
 await saveTrx({...old,id:old?.id||newId(),u,j:sheet.j,n,k:k||(sheet.j==='masuk'?'Pendapatan lain':'Biaya lain'),c:$('f-c').value.trim(),t,m:$('f-m').value,it:old?.ref?[]:pilihan(),rt:old?old.rt:rt},old);
 if(lagi){$('f-n').value='';$('f-c').value='';sheet.q={};sheet.rt='';if($('f-rt'))$('f-rt').checked=false;items();rutinPil();toast('Tersimpan. Lanjut catat berikutnya.');kats();return}
 close();toast('Transaksi tersimpan.')},
async debt(){const d=debts.find(d=>d.id===sheet.id),n=val('f-n');if(!n)return stop('Isi jumlahnya dulu.');
 if(d&&!sheet.edit){const s=left(d);if(n>s)return stop('Lebih besar dari sisa, maksimal '+rp(s)+'.');const p=d.j==='piutang',t=tanggal();if(!t)return stop('Isi tanggalnya dulu.');
  await saveTrx({id:newId(),u:d.u,j:p?'masuk':'keluar',n,k:d.tipe==='uang'?(p?'Pinjaman kembali':'Cicilan pinjaman'):p?'Pelunasan piutang':'Bayar utang belanja',c:d.nama,t,m:$('f-m').value,ref:d.id});
  close();return toast(n===s?'Lunas. Pembayaran masuk ke buku kas.':'Pembayaran tersimpan.')}
 const nama=$('f-nm').value.trim(),u=$('f-u').value,t=$('f-t').value;if(!nama)return stop('Isi namanya dulu.');if(!u)return stop('Pilih usahanya dulu.');if(!t)return stop('Isi tanggalnya dulu.');
 if(d&&n<paid(d.id))return stop('Sudah dibayar '+rp(paid(d.id))+', jumlahnya tidak bisa lebih kecil.');
 const e={id:d?.id||newId(),u,j:sheet.j,nama,n,t,tempo:$('f-tm').value,c:$('f-c').value.trim(),tipe:d?.tipe||segv('f-tp')},o=d&&all.find(x=>x.asal===d.id);
 await saveDebt(e);
 if(e.tipe==='uang'){const p=e.j==='piutang';await saveTrx({...o,id:o?.id||'a'+e.id,u,j:p?'keluar':'masuk',n,k:p?'Uang dipinjamkan':'Pinjaman diterima',c:nama,t,asal:e.id},o)}
 close();toast('Tersimpan.')},
async order(){const o=O(sheet.id),y=o&&lunas(o),nama=$('f-nm').value.trim(),u=$('f-u').value,n=val('f-n'),t=$('f-t').value,it=pilihan(),c=$('f-c').value.trim(),st=o?$('f-st').value:'baru',jl=$('f-jm').value==='lain'?$('f-jl').value:$('f-jm').value;
 if(!nama)return stop('Isi nama pemesannya dulu.');if(!u)return stop('Pilih usahanya dulu.');if(!it.length&&!c)return stop('Pilih itemnya atau tulis pesanannya di catatan.');if(!n)return stop('Isi totalnya dulu.');if(!t)return stop('Isi tanggalnya dulu.');
 if($('f-jm').value==='lain'&&!jl)return stop('Isi jamnya dulu.');if(st==='batal'&&y)return stop('Pesanan ini sudah dibayar. Batalkan pembayarannya dulu.');
 const e={id:o?.id||newId(),u,nama,hp:$('f-hp').value.trim(),alamat:$('f-al').value.trim(),cara:segv('f-am'),it,ongkir:segv('f-am')==='ambil'?0:val('f-ok'),n,t,jam:jl,c,st,dt:st==='diantar'?$('f-dt').value||kini():'',dibuat:o?.dibuat||Date.now()},by=o?'':segv('f-by');
 await simpan('pesanan',e);if(y)await saveTrx({...y,n,it,c:nama},y);else if(by)await bayarOrder(e,by,today());
 close();toast(o?'Pesanan tersimpan.':by?'Pesanan tersimpan, pembayarannya masuk ke kas.':'Pesanan tersimpan.')},
async bayar(){const l=(sheet.ids||[sheet.id]).map(O).filter(Boolean),t=$('f-t').value,m=segv('f-by');if(!t)return stop('Isi tanggalnya dulu.');await Promise.all(l.filter(o=>!lunas(o)).map(o=>bayarOrder(o,m,t)));sel=null;close();render();toast('Lunas. Pembayaran masuk ke kas.')},
async jam(){const j=jam.find(j=>j.id===sheet.id),v=$('f-jl').value,u=$('f-u').value;if(!v)return stop('Isi jamnya dulu.');if(jam.some(x=>x.id!==j?.id&&x.jam===v&&(x.u||'')===u))return stop('Jam ini sudah ada.');
 await simpan('jam',{id:j?.id||newId(),jam:v,nama:$('f-nm').value.trim(),u});close();toast('Jam pengiriman tersimpan.')},
async rutin(){const x=rutin.find(x=>x.id===sheet.id),nama=$('f-nm').value.trim(),u=$('f-u').value;if(!nama)return stop('Isi namanya dulu.');
 if(rutin.some(y=>y.id!==x?.id&&(y.u||'')===u&&y.nama.toLowerCase()===nama.toLowerCase()))return stop('Pengeluaran rutin ini sudah ada.');
 await simpan('rutin',{id:x?.id||newId(),u,nama,n:val('f-n'),k:$('f-k').value.trim()||'Biaya lain',m:$('f-m').value});close();toast('Pengeluaran rutin tersimpan.')},
async modal(){const o=modal.find(m=>m.id===sheet.id),j=segv('f-mj'),n=val('f-n'),t=$('f-t').value,ke=j==='salur'||j==='kembali',u=ke?$('f-u').value:'';if(!n)return stop('Isi jumlahnya dulu.');if(ke&&!u)return stop('Pilih usahanya dulu.');if(!t)return stop('Isi tanggalnya dulu.');
 if(tanda[j]<0&&n>kantong(o?.id))return stop('Modal yang tersedia '+rp(Math.max(0,kantong(o?.id)))+'. Setor dulu kalau kurang.');
 if(j==='kembali'){const s=tersalur(u)+(o?.u===u?(o.j==='kembali'?o.n:-o.n):0);if(n>s)return stop('Modal yang dipakai usaha ini '+rp(Math.max(0,s))+'.')}
 await simpanModal({id:o?.id||newId(),j,n,u,un:u?B(u).nama:'',t,m:$('f-m').value,c:$('f-c').value.trim(),w:o?.w||Date.now()});close();toast('Catatan modal tersimpan.')},
async menu(lagi){const m=M(sheet.id),nama=$('f-nm').value.trim(),u=$('f-u').value,harga=val('f-n');if(!nama)return stop('Isi nama menunya dulu.');if(!u)return stop('Pilih usahanya dulu.');if(!harga)return stop('Isi harga jualnya dulu.');
 if(menu.some(x=>x.id!==m?.id&&x.u===u&&x.nama.toLowerCase()===nama.toLowerCase()))return stop('Menu ini sudah ada.');
 await saveMenu({id:m?.id||newId(),u,nama,harga,modal:val('f-md'),satuan:$('f-s').value.trim(),mati:segv('f-st')==='1',dibuat:m?.dibuat||Date.now()});
 if(lagi){for(const i of['f-nm','f-n','f-md'])$(i).value='';$('f-nm').focus();return toast(nama+' tersimpan. Lanjut menu berikutnya.')}close();toast('Menu tersimpan.')},
async biz(){const b=B(sheet.id),nama=$('f-nm').value.trim();if(!nama)return stop('Isi nama usahanya dulu.');
 if(biz.some(x=>x.id!==b?.id&&x.nama.toLowerCase()===nama.toLowerCase()))return stop('Nama ini sudah dipakai.');
 const id=b?.id||newId();await queue('usaha/'+id,()=>db.doc('usaha/'+id).set({nama,saldo:val('f-n'),warna:+segv('f-w')||0,dibuat:b?.dibuat||Date.now()}));
 if(!b)S.u=id;close();toast(b?'Tersimpan.':'Usaha '+nama+' ditambahkan.');render()},
async tanya(){if(sheet.order){for(const x of all.filter(x=>x.pes===sheet.order))await delTrx(x);await db.doc('pesanan/'+sheet.order).delete()}
 else if(sheet.debt){for(const x of all.filter(x=>x.ref===sheet.debt||x.asal===sheet.debt))await delTrx(x);await db.doc('utang/'+sheet.debt).delete()}
 else{const u=sheet.biz;for(const b of books.filter(b=>b.usaha===u))await db.doc('buku/'+b.id).delete();for(const [k,l] of [['pesanan',pesan],['jam',jam],['rutin',rutin]])for(const x of l.filter(x=>x.u===u))await db.doc(k+'/'+x.id).delete();for(const m of menu.filter(m=>m.u===u))await db.doc('menu/'+m.id).delete();for(const d of debts.filter(d=>d.u===u))await db.doc('utang/'+d.id).delete();await db.doc('usaha/'+u).delete()}
 close();toast('Sudah dihapus.')}};

/* ---------- ekspor ---------- */
const periode=()=>S.v==='laporan'&&S.lm==='tahun'?S.m.slice(0,4):S.m;
const csv=async()=>{const k=periode(),c=s=>{s=String(s??'');if(/^[=+\-@\t]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
 const l=mine(all).filter(x=>x.t.startsWith(k)).reverse(),t='\ufeffTanggal;Usaha;Jenis;Kategori;Catatan;Item;Bayar lewat;Masuk;Keluar\r\n'+l.map(x=>[x.t,c(B(x.u)?.nama),x.j==='masuk'?'Pemasukan':'Pengeluaran',c(x.k),c(x.c),c(isi(x)),c(x.m),x.j==='masuk'?x.n:'',x.j==='keluar'?x.n:''].join(';')).join('\r\n');
 try{await dl.save({filename:'kas-'+(S.u?B(S.u).nama.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-':'')+k+'.csv',data:new Blob([t],{type:'text/csv'})})}catch{toast('File tidak jadi diunduh.')}};
const salin=async()=>{const k=periode(),l=mine(all).filter(x=>x.t.startsWith(k)),r=io(l);
 try{await navigator.clipboard.writeText(`Laporan ${S.u?B(S.u).nama:'semua usaha'}, ${k.length>4?bln(k):k}\nPemasukan: ${rp(r.i)}\nPengeluaran: ${rp(r.o)}\n${r.p<0?'Rugi':'Laba'} bersih: ${rp(Math.abs(r.p))}\nSaldo kas akhir: ${rp(awal(S.u)+net(mine(all).filter(x=>x.t.slice(0,k.length)<=k)))}`);toast('Ringkasan disalin, tinggal tempel di WhatsApp.')}catch{toast('Tidak bisa menyalin di perangkat ini.')}};

/* ---------- aksi ---------- */
const A={
view(d){S.v=d.v;render();scrollTo(0,0)},pilih(d){if($('dlg').open)close();S.u=d.id;render()},
geser(d){S.m=shift(S.m,+d.d*(S.v==='laporan'&&S.lm==='tahun'?12:1));render()},
jenis(d){S.j=d.v;render()},ujenis(d){S.uj=d.v;render()},lmode(d){S.lm=d.v;render()},
trx(d){open({f:'trx',id:d.id,j:d.j})},tambah(){open({f:'tambah'})},ganti(){open({f:'ganti'})},detail(d){open({f:'detail',id:d.id})},'ke-belum'(){S.v='pesanan';S.ps='belum';render();scrollTo(0,0)},debt(d){open({f:'debt',id:d.id})},biz(d){open({f:'biz',id:d.id,nama:d.nama})},
tutup:close,'edit-debt'(){open({...sheet,edit:1})},'tanya-debt'(){open({f:'tanya',debt:sheet.id})},'tanya-biz'(){open({f:'tanya',biz:sheet.id})},
fseg(d,b){for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);if(b.parentElement.id==='f-mj')modalUi();if(b.parentElement.id==='f-am'){ambilUi();if(pilihan().length&&val('f-ok'))total()}if(b.parentElement.id==='f-j'){sheet.j=d.v;$('f-k').value='';sheet.rt='';kats();items();rutinPil();if(d.v==='masuk')total()}},
qty(d){const q=Math.max(0,Math.round(((sheet.q[d.id]||0)+ +d.d)*100)/100);sheet.q[d.id]=q;$('f-it').querySelector('[data-q="'+CSS.escape(d.id)+'"]').value=q?String(q).replace('.',','):'';total()},
order(d){open({f:'order',id:d.id})},plg(d){const c=sheet.plg?.[d.i];if(!c)return;$('f-nm').value=c.nama;$('f-hp').value=c.hp;$('f-al').value=c.alamat;$('f-plg').hidden=true},bayar(d){open({f:'bayar',id:d.id})},jam(d){open({f:'jam',id:d.id})},pseg(d){S.ps=d.v;sel=null;render()},'pilih-mode'(){sel=sel?null:new Set();render()},'pilih-semua'(){sel=new Set(sel.size===tampil.length?[]:tampil.map(o=>o.id));render()},
centang(d){sel.has(d.id)?sel.delete(d.id):sel.add(d.id);render();document.querySelector('.ord[data-id="'+CSS.escape(d.id)+'"]')?.focus({preventScroll:true})},
async massal(d,b){const l=tampil.filter(o=>sel.has(o.id)&&(d.v==='dibuat'?o.st==='baru':aktif(o)));if(!l.length)return;b.disabled=true;
 try{await Promise.all(l.map(o=>simpan('pesanan',{...o,st:d.v,dt:d.v==='diantar'?kini():''})))}finally{b.disabled=false}
 sel=null;render();toast(l.length+' pesanan: '+(d.v==='diantar'?'selesai':ST[d.v].toLowerCase())+'.',()=>Promise.all(l.map(o=>simpan('pesanan',{...(O(o.id)||o),st:o.st,dt:o.dt||''}))),'Status dikembalikan.')},
'massal-bayar'(){const ids=tampil.filter(o=>sel.has(o.id)&&!lunas(o)).map(o=>o.id);if(ids.length)open({f:'bayar',ids})},'tanya-order'(){open({f:'tanya',order:sheet.id})},
async status(d,b){const o=O(d.id);if(!o)return;b.disabled=true;try{await simpan('pesanan',{...o,st:d.v,dt:d.v==='diantar'?kini():''})}finally{b.disabled=false}if(sheet)return;toast(o.nama+': '+stx(o,d.v).toLowerCase()+(d.v==='diantar'?' jam '+pukul(kini().slice(11)):'')+'.',()=>simpan('pesanan',{...(O(o.id)||o),st:o.st,dt:o.dt||''}),'Status dikembalikan.')},
async 'batal-bayar'(){const y=lunas(O(sheet.id));if(y)await delTrx(y);close();toast('Pembayaran dibatalkan dan dihapus dari kas.',y&&(()=>saveTrx(y)),'Pembayaran dikembalikan.')},
modal(d){open({f:'modal',id:d.id,mj:d.j})},
async 'hapus-modal'(){const m=modal.find(m=>m.id===sheet.id);if(!m)return close();const x=all.find(x=>x.md===m.id);if(x)await delTrx(x);await db.doc('modal/'+m.id).delete();close();toast('Catatan modal dihapus.',()=>simpanModal(m),'Catatan modal dikembalikan.')},
tema(d){pasangTema(d.v);press('n-tema',d.v);try{localStorage.setItem('kas-tema',d.v)}catch{toast('Tema tidak bisa diingat di HP ini.')}},
rutin(d){open({f:'rutin',id:d.id})},
pakai(d){const x=rutin.find(x=>x.id===d.id);if(!x)return;sheet.rt=x.id;if(x.u&&!$('f-u').value)$('f-u').value=x.u;$('f-n').value=x.n?num.format(x.n):'';$('f-k').value=x.k;$('f-c').value=x.nama;$('f-m').value=x.m||'Cash';kats();rutinPil();if(!x.n)$('f-n').focus()},
async 'hapus-rutin'(){const x=rutin.find(x=>x.id===sheet.id);if(!x)return close();await db.doc('rutin/'+x.id).delete();close();toast('Dihapus dari daftar rutin. Transaksi lama tetap ada.',()=>simpan('rutin',x),'Pengeluaran rutin dikembalikan.')},
async 'hapus-jam'(){const j=jam.find(j=>j.id===sheet.id);if(!j)return close();await db.doc('jam/'+j.id).delete();close();toast('Jam dihapus. Pesanan lama tidak berubah.',()=>simpan('jam',j),'Jam dikembalikan.')},
menu(d){open({f:'menu',id:d.id})},jual(){open({f:'trx',j:'masuk'})},
async 'hapus-menu'(){const m=M(sheet.id);if(!m)return close();await db.doc('menu/'+m.id).delete();close();toast('Menu dihapus. Penjualan lama tetap ada.',()=>saveMenu(m),'Menu dikembalikan.')},
kat(d){$('f-k').value=d.v;kats()},
async 'hapus-trx'(){const x=all.find(x=>x.id===sheet.id);if(!x)return close();await delTrx(x);close();toast('Transaksi dihapus.',()=>saveTrx(x))},
async undo(){const u=undo;undo=null;$('toast').hidden=true;if(u){await u.f();toast(u.pesan||'Transaksi dikembalikan.')}},csv,salin,keluar:()=>window.kas.keluar()};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b)return;try{await A[b.dataset.a](b.dataset,b)}catch(x){toast(msg(x))}});
document.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.matches('.ord[aria-checked]')){e.preventDefault();e.target.click()}});
document.addEventListener('focusin',e=>{if(e.target.id==='f-nm'&&sheet?.f==='order'&&!sheet.id)saran()});
document.addEventListener('change',e=>{if(e.target.id==='f-nm'&&sheet?.f==='order'&&!sheet.id)isiPelanggan()});
let busy=false;
$('dlg').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const bs=[...e.target.querySelectorAll('button')];$('f-e').textContent='';
 const lagi=!!e.submitter?.dataset.lagi;bs.forEach(b=>b.disabled=true);
 try{await SAVE[sheet.f](lagi)}catch(x){const m=msg(x);$('f-e')?stop(m):toast(m)}busy=false;bs.forEach(b=>b.disabled=false)});
$('dlg').addEventListener('close',()=>{sheet=null;$('isi').innerHTML='';document.body.append($('toast'))});
document.addEventListener('input',e=>{const t=e.target;
 if(t.id==='t-cari'){S.q=t.value;V.transaksi()}
 if(t.classList.contains('uang')){const r=t.value.length-t.selectionEnd,n=t.value.replace(/\D/g,'').slice(0,13);t.value=n?num.format(+n):'';const p=Math.max(0,t.value.length-r);t.setSelectionRange(p,p)}
 if(t.id==='f-t')t.dataset.ubah=1;if(t.dataset.q){sheet.q[t.dataset.q]=Math.min(99999,Math.round((parseFloat(t.value.replace(',','.'))||0)*100)/100);total()}
 if(t.id==='f-nm'&&sheet?.f==='order')saran();if(t.id==='f-ok'&&pilihan().length)total();if(t.id==='f-jm')$('f-jl').parentElement.hidden=t.value!=='lain';if(t.id==='f-st'&&sheet?.f==='order'){const d=$('f-dt');d.parentElement.hidden=t.value!=='diantar';if(t.value==='diantar'&&!d.value)d.value=kini()}
 if(t.id==='f-u'&&(sheet?.f==='trx'||sheet?.f==='order')){const ada=pilihan().length||Object.keys(sheet.q).length;sheet.q={};sheet.it=[];items();if(ada)total();if(sheet.f==='order')jamPil($('f-jm').value==='lain'?$('f-jl').value:$('f-jm').value)}if(t.id==='f-k'||(t.id==='f-u'&&(sheet?.f==='trx'||sheet?.f==='rutin')))kats();if(t.id==='f-u'&&sheet?.f==='trx')rutinPil()});

/* ---------- mulai ---------- */
const start=async()=>{
 const note=t=>{$('note').textContent=t||'';$('note').hidden=!t};
 try{db=await window.kas.use('db')}catch{}
 const timer=setTimeout(()=>note('Data belum bisa dijangkau. Cek koneksi internet, halaman ini akan terus mencoba.'),10000);
 const fresh={},sub=(n,f)=>db.collection(n).onSnapshot(s=>{
  f(s.docs.map(x=>({...x.data(),id:x.id})));if(!s.metadata.fromCache)fresh[n]=1;
  // Kosong dari cache belum tentu benar-benar kosong
  if(!s.metadata.fromCache||s.size)got[n]=1;
  if(SEMUA.every(k=>fresh[k])){clearTimeout(timer);for(const k of SEMUA)got[k]=1;note('')}
  rebuild();render()},
  ()=>{clearTimeout(timer);note('Koneksi ke data terputus. Tutup lalu buka lagi halaman ini.')});
 sub('usaha',l=>biz=l.sort((a,b)=>(a.dibuat||0)-(b.dibuat||0)));sub('buku',l=>books=l);sub('pesanan',l=>pesan=l);sub('modal',l=>modal=l.sort((a,b)=>a.t<b.t?1:a.t>b.t?-1:(b.w||0)-(a.w||0)));sub('rutin',l=>rutin=l.sort((a,b)=>String(a.nama).localeCompare(b.nama,'id')));sub('jam',l=>jam=l.sort((a,b)=>a.jam<b.jam?-1:1));sub('menu',l=>menu=l.sort((a,b)=>String(a.nama).localeCompare(b.nama,'id')));sub('utang',l=>debts=l.sort((a,b)=>a.t<b.t?1:-1));
 try{dl=await window.kas.use('downloads')}catch{}render()};
start();
}
