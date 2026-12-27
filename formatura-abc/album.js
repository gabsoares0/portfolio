// Tudo em d/ esta criptografado (AES-256-GCM). A chave sai da senha, no aparelho de quem abre; a senha nao fica guardada no site.
const $ = (s, r = document) => r.querySelector(s), te = new TextEncoder(), td = new TextDecoder();
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { baixa: svg('M12 4v11m-5-5 5 5 5-5M5 20h14'), volta: svg('m15 5-7 7 7 7'), vai: svg('m9 5 7 7-7 7'), feito: svg('m5 13 5 5L20 7'), fecha: svg('M6 6l12 12M18 6 6 18'), toca: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>' };
const iphone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let chave, M, lista = [], atual = 0;
const limpa = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), em64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const abre = b => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, chave, b.slice(12));
async function pega(id, passo) {
  const r = await fetch('d/' + id); if (!r.ok) throw Error('rede');
  if (!passo || !r.body) return abre(await r.arrayBuffer());
  const total = +r.headers.get('content-length') || 0, l = r.body.getReader(), p = []; let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); n += value.length; if (total) passo(Math.min(99, Math.round(n / total * 100))); }
  return abre(await new Blob(p).arrayBuffer());
}
const url = async (id, tipo = 'image/jpeg', passo) => URL.createObjectURL(new Blob([await pega(id, passo)], { type: tipo }));
let tr; function recado(t, fica) { const r = $('#recado'), D = $('#aberta'); (D.open ? D : document.body).append(r); r.textContent = t; r.hidden = false; clearTimeout(tr); if (!fica) tr = setTimeout(() => r.hidden = true, 3500); }
function salva(blob, nome) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
async function ocupado(b, f) { if (b.disabled) return; b.disabled = true; try { await f(); } catch (e) { console.error(e); recado('Não baixou. Confira a internet e toque de novo.'); } b.disabled = false; }
const altas = new Map();
function alta(f) { // guarda as ultimas abertas, para baixar e passar sem esperar
  if (!altas.has(f.alta)) { const p = pega(f.alta).then(b => new Blob([b], { type: 'image/jpeg' })); p.catch(() => altas.delete(f.alta)); altas.set(f.alta, p); if (altas.size > 6) altas.delete(altas.keys().next().value); }
  return altas.get(f.alta);
}
const medias = new Map();
function media(f) { // versao de tela: leve para abrir e passar; a original so vem para baixar
  if (!medias.has(f.media)) { const p = pega(f.media).then(b => new Blob([b], { type: 'image/jpeg' })); p.catch(() => medias.delete(f.media)); medias.set(f.media, p); if (medias.size > 12) medias.delete(medias.keys().next().value); }
  return medias.get(f.media);
}
async function entrega(blob, nome) { // no iPhone abre a folha do sistema, que salva direto em Fotos; nos outros, baixa o arquivo
  if (iphone && navigator.canShare) { const a = new File([blob], nome, { type: blob.type }); if (navigator.canShare({ files: [a] })) try { await navigator.share({ files: [a] }); return false; } catch (e) { if (e.name === 'AbortError') return false; } }
  salva(blob, nome); return true;
}
const baixaFoto = (b, f) => ocupado(b, async () => {
  const rot = b.innerHTML; const lento = setTimeout(() => recado('Baixando a foto', 1), 400);
  try { const bl = await alta(f); clearTimeout(lento); $('#recado').hidden = true; if (await entrega(bl, f.nome)) { if (!D.open) recado('Foto baixada'); b.classList.add('feito'); b.innerHTML = I.feito + '<span>Baixada</span>'; setTimeout(() => { b.classList.remove('feito'); b.innerHTML = rot; }, 2600); } } finally { clearTimeout(lento); }
});

// zip simples, sem compressao (jpg ja e comprimido)
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(arqs) {
  const p = [], c = []; let pos = 0, tc = 0;
  for (const { nome, dados } of arqs) {
    const n = te.encode(nome), k = crc(dados), h = (cent) => { const v = new DataView(new ArrayBuffer(cent ? 46 : 30)); let o = 0; const s = x => { v.setUint16(o, x, 1); o += 2; }, l = x => { v.setUint32(o, x, 1); o += 4; };
      l(cent ? 0x02014b50 : 0x04034b50); if (cent) s(20); s(20); s(0x800); s(0); s(0); s(0x5D93); l(k); l(dados.length); l(dados.length); s(n.length); s(0); if (cent) { s(0); s(0); s(0); l(0); l(pos); } return new Uint8Array(v.buffer); };
    c.push(h(1), n); tc += 46 + n.length; p.push(h(0), n, dados); pos += 30 + n.length + dados.length;
  }
  const v = new DataView(new ArrayBuffer(22)); v.setUint32(0, 0x06054b50, 1); v.setUint16(8, arqs.length, 1); v.setUint16(10, arqs.length, 1); v.setUint32(12, tc, 1); v.setUint32(16, pos, 1);
  return new Blob([...p, ...c, v.buffer], { type: 'application/zip' });
}

// ---------- tinta ----------
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, CORES = ['#f4b71a', '#1a93ab', '#d7262e', '#1f5bb8', '#ee7a1c', '#3c9a3f', '#6a3aa0', '#d63384'];
const carrega = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; }), espera = ms => new Promise(r => setTimeout(r, ms));
const texturas = {}; let potes = {};
async function carimbo(tipo, cor) { // a mancha ja colorida, pronta para desenhar
  const k = tipo + cor; if (potes[k]) return potes[k]; const im = await (texturas[tipo] ||= carrega(tipo + '.webp')); if (!im) return null;
  const c = document.createElement('canvas'); c.width = c.height = 480; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 480, 480); x.globalCompositeOperation = 'source-in'; x.fillStyle = cor; x.fillRect(0, 0, 480, 480);
  if (tipo === 'mancha') { const t = await (texturas.tinta ||= carrega('tinta.webp')); if (t) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,.34)'; x.fillRect(0, 0, 480, 480); x.globalCompositeOperation = 'multiply'; x.drawImage(await carimbo('tinta', cor), 0, 0); } } // agua clara, pigmento por cima
  return potes[k] = c;
}
const solta = t => 1 - Math.pow(1 - t, 3);
function tela(cv, teto) { const d = Math.min(devicePixelRatio || 1, teto), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * d; cv.height = h * d; const x = cv.getContext('2d'); x.scale(d, d); return [x, w, h]; }
function gota(x, c, px, py, r, g) { x.save(); x.translate(px, py); x.rotate(g); x.drawImage(c, -r, -r, r * 2, r * 2); x.restore(); }

// a folha da entrada: tres gotas caem sozinhas e cada toque no papel pinta mais uma
const gotas = []; let pintando = 0;
function folha() {
  const cv = $('#folha'); if ($('#entrada').hidden) return; const [x, w, h] = tela(cv, 1.5), agora = performance.now(); let vivo = false;
  x.globalCompositeOperation = 'multiply';
  for (const g of gotas) { const t = calmo ? 1 : Math.min(1, Math.max(0, (agora - g.t) / g.d)); if (t < 1) vivo = true; if (t > 0) { x.globalAlpha = g.a * Math.min(1, t * 4); gota(x, g.c, g.x * w, g.y * h, g.r * solta(t), g.g); } }
  pintando = vivo ? requestAnimationFrame(folha) : 0;
}
async function pinga(x, y, r, cor, a, atraso = 0, d = 1100) { const c = await carimbo('tinta', cor); if (!c) return; gotas.push({ x, y, r, c, a, d, t: performance.now() + atraso, g: Math.random() * 6.3 }); if (gotas.length > 40) gotas.splice(3, 1); if (!pintando) folha(); }
let nc = 0;
$('#entrada').addEventListener('pointerdown', e => { if (e.target.closest('form')) return; pinga(e.clientX / innerWidth, e.clientY / $('#folha').clientHeight, 34 + Math.random() * 46, CORES[nc++ % 8], .6, 0, 800); });
addEventListener('resize', () => { if (!pintando) folha(); });

// senha certa: a tinta sai do botao, cobre a tela e abre no album
async function onda(px, py, troca) {
  const cv = $('#onda'); if (calmo || !(await carimbo('mancha', CORES[0]))) { await troca(); return; }
  const tons = await Promise.all(CORES.map(c => carimbo('mancha', c))); cv.hidden = false; const [x, w, h] = tela(cv, 1), lado = Math.max(w, h), pas = lado / 5, M_ = [];
  for (let i = 0; i <= Math.ceil(w / pas); i++) for (let j = 0; j <= Math.ceil(h / pas); j++) { const mx = i * pas + (Math.random() - .5) * pas * .4, my = j * pas + (Math.random() - .5) * pas * .4; M_.push({ x: mx, y: my, d: Math.hypot(mx - px, my - py) / lado, r: pas * 1.35, c: tons[(i * 3 + j * 2) % 8], g: Math.random() * 6 }); }
  M_.sort((a, b) => a.d - b.d);
  const anima = (dur, f) => new Promise(ok => { const t0 = performance.now(), q = () => { const t = Math.min(1, (performance.now() - t0) / dur); f(t); t < 1 ? requestAnimationFrame(q) : ok(); }; q(); });
  await anima(850, t => { x.clearRect(0, 0, w, h); for (const m of M_) { const k = solta(Math.min(1, Math.max(0, (t * 1.45 - m.d) / .45))); if (k > 0) gota(x, m.c, m.x, m.y, m.r * k, m.g); } });
  await troca();
  const cheia = document.createElement('canvas'); cheia.width = cv.width; cheia.height = cv.height; cheia.getContext('2d').drawImage(cv, 0, 0);
  await anima(950, t => { x.globalCompositeOperation = 'copy'; x.drawImage(cheia, 0, 0, w, h); x.globalCompositeOperation = 'destination-out'; const k = t * t * (3 - 2 * t); gota(x, tons[0], w / 2, h * .42, lado * 1.25 * k, 1 + k * .5); });
  cv.hidden = true; cv.width = cv.height = 0;
}

// ---------- album ----------
const TONS = ['#c81f28', '#bd4f08', '#2b7a35', '#1f5bb8', '#6a3aa0'], minis = new Map();
const mini = f => { if (!minis.has(f.mini)) { const p = url(f.mini); p.catch(() => minis.delete(f.mini)); minis.set(f.mini, p); } return minis.get(f.mini); };
// busca a foto um pouco antes; a mancha so abre quando ela entra na tela
const olho = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; const i = e.target; olho.unobserve(i); try { i.src = await mini(lista[i.dataset.k]); await i.decode().catch(() => {}); ve.observe(i); } catch { setTimeout(() => olho.observe(i), 3000); } }), { rootMargin: '900px' });
let molhando = 0;
const ve = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; const i = e.target, r = i.getBoundingClientRect(); ve.unobserve(i); i.classList.add('ja'); if (calmo || molhando > 2) return; molhando++; // rolando rapido, as demais so aparecem
  i.style.setProperty('--m', Math.ceil(Math.hypot(r.width, r.height) * 1.75) + 'px'); i.classList.add('molha'); setTimeout(() => { molhando--; i.classList.remove('molha'); }, 1250);
}), { threshold: .12 });
const pincel = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { pincel.unobserve(e.target); pinta(e.target); } }), { threshold: .3 });

const pinta = e => { e.classList.add('ja'); setTimeout(() => e.classList.remove('pinta'), 3500); }; // tira a mascara no fim: o texto nunca depende dela
async function monta() {
  const nav = $('nav');
  M.secoes.forEach((s, si) => {
    const a = document.createElement('a'); a.href = '#m' + si; a.className = 'cor'; a.style.setProperty('--c', TONS[si]); a.innerHTML = `<b></b><span>${s.nome}</span>`; nav.append(a);
    const sec = document.createElement('section'); sec.id = 'm' + si; sec.style.setProperty('--cor', TONS[si]);
    a.onclick = e => { e.preventDefault(); sec.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth' }); };
    sec.innerHTML = `<div class="cab"><h2 class="pinta">${s.nome}</h2><button class="todas">Baixar as ${s.fotos.length} fotos</button></div><div class="grade"></div>`; pincel.observe($('h2', sec));
    $('.todas', sec).onclick = e => { const b = e.currentTarget, t = b.textContent; ocupado(b, async () => { const q = []; for (const f of s.fotos) { b.textContent = `Preparando ${q.length + 1} de ${s.fotos.length}`; q.push({ nome: f.nome, dados: new Uint8Array(await pega(f.alta)) }); } salva(zip(q), `formatura-abc-${limpa(s.nome)}.zip`); recado('Fotos baixadas em um arquivo zip'); }).then(() => b.textContent = t); };
    s.fotos.forEach((f, i) => {
      const k = lista.push(Object.assign(f, { onde: s.nome, i: i + 1, n: s.fotos.length })) - 1, d = document.createElement('div'); d.className = 'foto' + (f.w > f.h ? ' deitada larga' : f.g ? ' larga' : '') + (!i && f.g && s.fotos.slice(1, 7).every(o => o.h > o.w) ? ' abre' : '');
      d.innerHTML = `<button aria-label="Abrir foto ${i + 1} de ${s.nome}"><img alt="" data-k="${k}"></button><button class="baixa" aria-label="Baixar foto ${i + 1} de ${s.nome}">${I.baixa}<span>Baixar</span></button>`;
      f.el = $('img', d); d.children[0].onclick = () => abreFoto(k); d.children[1].onclick = e => baixaFoto(e.currentTarget, f); $('.grade', sec).append(d); olho.observe(f.el);
    });
    $('#secoes').append(sec);
  });
  const onde = new IntersectionObserver(es => es.forEach(e => { const a = nav.children[e.target.id.slice(1)]; e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }), { rootMargin: '-45% 0px -54%' });
  document.querySelectorAll('section').forEach(s => onde.observe(s));
  const F = $('#filme'), t = $('.tocar', F), r = $('span', t), chama = I.toca + '<em style="font-style:normal">Assistir ao filme</em>'; r.innerHTML = chama;
  const pr = (b, p) => b.style.setProperty('--p', p / 100);
  t.onclick = () => ocupado(t, async () => {
    const u = await url(M.filme.web, 'video/mp4', p => { r.lastElementChild.textContent = `Abrindo ${p}%`; pr(r, p); }), v = document.createElement('video'); v.src = u; v.controls = v.playsInline = true; v.poster = $('img', F).src; F.replaceChildren(v); v.onplay = () => nav.classList.remove('ja'); v.onpause = v.onended = () => nav.classList.add('ja'); F.scrollIntoView({ block: 'center', behavior: calmo ? 'auto' : 'smooth' }); v.play().catch(() => {});
  }).then(() => { if (t.isConnected) { r.innerHTML = chama; pr(r, 0); } });
  const b = $('#baixarFilme'), rot = I.baixa + `<span>Baixar o filme (${M.filme.mb} MB)</span>`; b.innerHTML = rot;
  b.onclick = () => ocupado(b, async () => { salva(new Blob([await pega(M.filme.alta, p => { b.lastElementChild.textContent = `Baixando ${p}%`; pr(b, p); })], { type: 'video/mp4' }), 'formatura-abc-2026-filme.mp4'); recado('Filme baixado'); }).then(() => { b.innerHTML = rot; pr(b, 0); });
  // capa primeiro; a previa muda entra depois, sem segurar a abertura
  await Promise.race([url(M.filme.capa).then(u => { $('img', F).src = u; return $('img', F).decode(); }).catch(() => {}), espera(2500)]);
  $('#entrada').hidden = true; $('#album').hidden = false; scrollTo(0, 0); gotas.length = 0;
  setTimeout(() => { nav.classList.add('ja'); [...nav.children].forEach((a, i) => { a.style.transitionDelay = i * 70 + 'ms'; setTimeout(() => a.style.transitionDelay = '', 1200); }); }, calmo ? 0 : 700);
  setTimeout(() => $('header.topo').querySelectorAll('.pinta').forEach(pinta), calmo ? 0 : 350); document.querySelectorAll('.fim .pinta').forEach(e => pincel.observe(e));
  if (!calmo && !navigator.connection?.saveData) url(M.filme.previa, 'video/mp4').then(u => {
    if (!t.isConnected) return; const v = document.createElement('video'); v.className = 'previa'; v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.src = u; t.before(v);
    v.onplaying = () => v.classList.add('ja'); new IntersectionObserver(e => e[0].isIntersecting ? v.play().catch(() => {}) : v.pause()).observe(v);
  }).catch(() => {});
}

// ---------- foto aberta: sai da grade, segue o dedo e volta para o lugar ----------
const D = $('#aberta'), P = $('.palco', D), Tr = $('.trilho', D), Es = $('.escuro', D); let L = [], andando = false;
for (let i = 0; i < 3; i++) { const l = document.createElement('div'); l.className = 'lamina'; l.append(new Image()); Tr.append(l); L.push(l); }
const conta = k => (k + lista.length) % lista.length;
function medida(f) { const w = P.clientWidth, h = P.clientHeight, s = Math.min(w / f.w, h / f.h); return [f.w * s, f.h * s]; }
function veste(l, k) { // miniatura na hora, alta quando chegar
  const f = lista[conta(k)], im = l.firstChild, [w, h] = medida(f); im.style.width = w + 'px'; im.style.height = h + 'px'; if (l.k === f) return; l.k = f; im.alt = `${f.onde}, foto ${f.i} de ${f.n}`; im.removeAttribute('src');
  if (l.u) URL.revokeObjectURL(l.u); l.u = 0; mini(f).then(u => { if (l.k === f && !l.u) im.src = u; }).catch(() => {});
}
function nitida(l) { const f = l.k; media(f).then(async b => { if (l.k !== f || l.u) return; const u = URL.createObjectURL(b), t = new Image(); t.src = u; await t.decode().catch(() => {}); if (l.k !== f || l.u) return URL.revokeObjectURL(u); l.u = u; l.firstChild.src = u; }).catch(() => { if (l.k === f && D.open) recado('A foto não abriu inteira. Confira a internet.'); }); }
function arruma() { L.forEach((l, i) => { l.style.transform = `translateX(${(i - 1) * 104}%)`; veste(l, atual + i - 1); }); const f = lista[atual]; $('#conta').textContent = `${f.onde}, ${f.i} de ${f.n}`; nitida(L[1]); clearTimeout(parado); parado = setTimeout(() => { if (!D.open) return; nitida(L[0]); nitida(L[2]); if (iphone) alta(f).catch(() => {}); }, 500); }
let parado; // no iPhone a original vem antes, porque salvar em Fotos exige resposta imediata ao toque
const tempo = calmo ? 1 : 320, curva = 'cubic-bezier(.2,.7,.2,1)';
function deOnde(f, im) { // da moldura cortada da grade ate a foto inteira
  const a = f.el.getBoundingClientRect(), b = im.getBoundingClientRect(), s = Math.max(a.width / b.width, a.height / b.height), cx = (1 - a.width / (b.width * s)) / 2 * 100, cy = (1 - a.height / (b.height * s)) / 2 * 100;
  return { transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${s})`, clipPath: `inset(${cy}% ${cx}% round ${14 / s}px)` };
}
const inteira = { transform: 'none', clipPath: 'inset(0% 0% round 0px)' };
function abreFoto(k) {
  atual = k; D.showModal(); document.body.classList.add('preso'); history.pushState({ foto: 1 }, ''); arruma(); const im = L[1].firstChild; if (lista[k].el.src) im.src = lista[k].el.src;
  im.animate([deOnde(lista[k], im), inteira], { duration: tempo, easing: curva }); Es.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tempo }); D.querySelectorAll('.ui').forEach(u => u.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { duration: tempo * 1.4 }));
}
const fecha = () => { if (history.state?.foto) history.back(); else recolhe(); }; // o botao Voltar do celular tambem fecha a foto
let fechando = false;
async function recolhe() {
  if (!D.open || fechando) return; fechando = true; const f = lista[atual], im = L[1].firstChild, r = f.el.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight - 80) f.el.scrollIntoView({ block: 'center', behavior: 'instant' });
  D.classList.add('move'); const ty = new DOMMatrix(getComputedStyle(Tr).transform), op = Es.style.opacity || 1; f.el.classList.add('ja'); ve.unobserve(f.el);
  const alvo = deOnde(f, im); await Promise.all([im.animate([inteira, alvo], { duration: tempo, easing: curva, fill: 'forwards' }).finished, Es.animate([{ opacity: op }, { opacity: 0 }], { duration: tempo, fill: 'forwards' }).finished]).catch(() => {});
  D.close(); im.getAnimations().forEach(a => a.cancel()); Es.getAnimations().forEach(a => a.cancel()); Tr.style.transform = ''; Es.style.opacity = ''; D.classList.remove('move'); document.body.classList.remove('preso'); f.el.closest('button').focus({ preventScroll: true }); fechando = false;
}
addEventListener('popstate', () => { if (D.open) recolhe(); });
D.addEventListener('cancel', e => { e.preventDefault(); fecha(); });
async function passa(p, de = 0) {
  if (andando || fechando) return; andando = true; const w = P.clientWidth * 1.04;
  await Tr.animate([{ transform: `translateX(${de}px)` }, { transform: `translateX(${-p * w}px)` }], { duration: calmo ? 1 : Math.max(160, 300 * (1 - Math.abs(de) / w)), easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'forwards' }).finished.then(a => { if (p) { atual = conta(atual + p); p > 0 ? L.push(L.shift()) : L.unshift(L.pop()); } arruma(); Tr.style.transform = ''; a.cancel(); });
  andando = false;
}
D.querySelectorAll('[data-a]').forEach(b => { const a = b.dataset.a; b.innerHTML = I[a] + (a === 'baixa' ? '<span>Baixar foto</span>' : ''); b.onclick = { volta: () => passa(-1), vai: () => passa(1), fecha, baixa: () => baixaFoto(b, lista[atual]) }[a]; });
addEventListener('keydown', e => { if (D.open) { if (e.key === 'ArrowLeft') passa(-1); if (e.key === 'ArrowRight') passa(1); } });
addEventListener('resize', () => { if (D.open && !fechando) L.forEach(l => { const [w, h] = medida(l.k); l.firstChild.style.width = w + 'px'; l.firstChild.style.height = h + 'px'; }); });
// com zoom de pinca, o dedo passeia pela foto em vez de trocar
const VV = window.visualViewport, zoom = () => VV && VV.scale > 1.05; VV?.addEventListener('resize', () => P.style.touchAction = zoom() ? 'auto' : '');
let g = null; const dedos = new Set();
P.addEventListener('pointerdown', e => { dedos.add(e.pointerId); if (dedos.size > 1 || zoom() || andando || fechando) { if (g) { Tr.style.transform = ''; Es.style.opacity = ''; D.classList.remove('move'); } g = null; return; } g = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
P.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.e) { if (Math.hypot(dx, dy) < 8) return; g.e = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; try { P.setPointerCapture(g.id); } catch {} } if (g.e === 'x') Tr.style.transform = `translateX(${dx}px)`; else { const d = Math.max(0, dy); D.classList.toggle('move', d > 10); Tr.style.transform = `translate(${dx * .5}px,${d}px) scale(${1 - Math.min(.25, d / 1600)})`; Es.style.opacity = 1 - Math.min(.8, d / 420); } });
const solto = e => { dedos.delete(e.pointerId); if (!g || e.pointerId !== g.id) return; const { x, y, t, e: eixo } = g, dx = e.clientX - x, dy = e.clientY - y, v = Math.abs(dx) / Math.max(1, e.timeStamp - t); g = null; if (e.type === 'pointercancel') { Tr.style.transform = ''; Es.style.opacity = ''; D.classList.remove('move'); return; }
  if (eixo === 'x') passa(Math.abs(dx) > 90 || (v > .45 && Math.abs(dx) > 24) ? (dx < 0 ? 1 : -1) : 0, dx);
  if (eixo === 'y') { if (dy > 100) fecha(); else { Tr.animate([{ transform: Tr.style.transform }, { transform: 'none' }], { duration: 200, easing: curva }); Tr.style.transform = ''; Es.style.opacity = ''; D.classList.remove('move'); } } };
P.addEventListener('pointerup', solto); P.addEventListener('pointercancel', solto);
$('.dica').hidden = !(iphone && navigator.canShare);

// ---------- porta ----------
async function entra(bruta) { chave = await crypto.subtle.importKey('raw', bruta, 'AES-GCM', false, ['decrypt']); M = JSON.parse(td.decode(await pega('indice'))); }
$('#porta').onsubmit = async e => {
  e.preventDefault(); const b = $('#porta button'), av = $('#aviso'), fo = $('#porta'); av.textContent = ''; fo.classList.remove('erro'); b.disabled = true; b.firstChild.textContent = 'Abrindo';
  try {
    const c = await (await fetch('d/fechadura.json')).json(), m = await crypto.subtle.importKey('raw', te.encode(limpa($('#senha').value)), 'PBKDF2', false, ['deriveBits']);
    const abridor = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: de64(c.sal), iterations: c.voltas }, m, 256), ch = de64(c.chave);
    const bruta = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ch.slice(0, 12) }, await crypto.subtle.importKey('raw', abridor, 'AES-GCM', false, ['decrypt']), ch.slice(12)); await entra(bruta); try { sessionStorage.setItem('abc26', em64(bruta)); } catch {}
    const r = b.getBoundingClientRect(); $('#senha').blur(); await onda(r.left + r.width / 2, r.top + r.height / 2, monta);
  } catch (x) { console.error(x); const err = x.name === 'OperationError'; av.textContent = err ? 'Senha incorreta. Confira e tente de novo.' : 'O álbum não abriu. Confira a internet e tente de novo.'; if (err) fo.classList.add('erro'); b.disabled = false; b.firstChild.textContent = 'Entrar'; }
};
function abertura() {
  const lp = $('.lapis'), n = Math.ceil(innerWidth / (innerWidth < 760 ? 38 : 46)) + 1; lp.innerHTML = Array.from({ length: n }, (_, i) => `<i class="cor" style="--i:${i};--a:${[34, 8, 22, 0, 28, 14, 38, 4][i * 5 % 8]}px;--c:${CORES[i * 3 % 8]}"><b></b></i>`).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => { lp.classList.add('ja'); $('#entrada').querySelectorAll('.pinta').forEach(pinta); }));
  const p = innerWidth < 760; pinga(p ? .86 : .84, p ? .13 : .24, p ? 105 : 210, '#f4b71a', .5, 900, 2200); pinga(p ? .1 : .66, p ? .2 : .7, p ? 60 : 110, '#1a93ab', .28, 1300, 2000); pinga(p ? .9 : .93, p ? .74 : .62, p ? 70 : 120, '#d63384', .24, 1600, 2000);
}
(async () => { try { const s = sessionStorage.getItem('abc26'); if (s) { await entra(de64(s)); await monta(); return; } } catch { try { sessionStorage.removeItem('abc26'); } catch {} } abertura(); })();
