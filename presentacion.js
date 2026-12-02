// Motor de la presentación: un lienzo con cámara que se acerca, se aleja y gira (al estilo Prezi).
// No usa librerías. Cada elemento .pos se ubica por su centro (data-x, data-y), su tamaño (data-k) y su giro (data-r).
// Cada .step es una parada; la cámara la encuadra con el acercamiento data-s (si no existe, usa data-k).
{
const BW = 1600, BH = 900;                      // tamaño de referencia de una parada
const world = document.getElementById('world');
const vp = document.getElementById('vp');
const num = (el, k, d) => el.dataset[k] !== undefined ? parseFloat(el.dataset[k]) : d;

// ---------- Ubicar los elementos en el lienzo ----------
const pos = [...document.querySelectorAll('.pos')];
pos.forEach(el => {
  const x = num(el, 'x', 0), y = num(el, 'y', 0), k = num(el, 'k', 1), r = num(el, 'r', 0);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.style.transform = `translate(-50%,-50%) rotate(${r}deg) scale(${k})`;
});

// ---------- Paradas ----------
const real = [...document.querySelectorAll('.step')].map(el => ({
  el, x: num(el, 'x', 0), y: num(el, 'y', 0), s: num(el, 's', num(el, 'k', 1)), r: num(el, 'r', 0),
  t: el.dataset.t || '', n: (el.querySelector('.nota') || {}).textContent || ''
}));
// Vista general: encuadra todo el lienzo
let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
pos.forEach(el => {
  const k = num(el, 'k', 1), w = el.offsetWidth * k / 2, h = el.offsetHeight * k / 2, x = num(el, 'x', 0), y = num(el, 'y', 0);
  x0 = Math.min(x0, x - w); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y - h); y1 = Math.max(y1, y + h);
});
const vista = (t, n) => ({ el: null, x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: Math.max((x1 - x0) / BW, (y1 - y0) / BH) * 1.06, r: 0, t, n });
const S = [real[0],
  vista('Vista general', 'Este es el recorrido completo: parto de la pregunta, entro al marco teórico, paso a la metodología y llego al análisis. La línea punteada es el orden en que lo voy a contar.'),
  ...real.slice(1),
  vista('Vista general', 'Vuelvo a la vista completa. Cada decisión del método y cada categoría del análisis está dentro del mismo recorrido que empezó en la pregunta.')];

// ---------- Ruta punteada entre las paradas principales ----------
{
  const ids = [0, 2, 3, 4, 11, 15, 19].map(i => S[i]).filter(Boolean);
  let d = `M${ids[0].x} ${ids[0].y}`;
  for (let i = 1; i < ids.length; i++) {
    const p0 = ids[Math.max(0, i - 2)], p1 = ids[i - 1], p2 = ids[i], p3 = ids[Math.min(ids.length - 1, i + 1)];
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6, c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x} ${c1y} ${c2x} ${c2y} ${p2.x} ${p2.y}`;
  }
  document.getElementById('rutap').setAttribute('d', d);
}

// ---------- Cámara ----------
let cam = { x: S[0].x, y: S[0].y, s: S[0].s, r: 0 }, anim = null, cur = 0, over = false;
function apply(c) {
  const W = vp.clientWidth, H = vp.clientHeight, fit = Math.min(W / BW, H / BH), z = fit / c.s;
  world.style.transform = `translate(${W / 2}px,${H / 2}px) scale(${z}) rotate(${-c.r}deg) translate(${-c.x}px,${-c.y}px)`;
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// Las transiciones van siempre activas: GNOME con «animaciones desactivadas» hace que Chrome pida menos movimiento,
// y en una presentación tipo Prezi el vuelo de la cámara es parte del contenido. La tecla M las apaga o las enciende.
let reduce = false;
function fly(to) {
  if (anim) cancelAnimationFrame(anim.id);
  const from = { ...cam };
  if (reduce) { cam = { ...to }; apply(cam); return; }
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const big = BW * Math.max(from.s, to.s);
  const bump = dist > big * .6 ? Math.log(dist / big + 1) * .9 : 0;          // alejarse a mitad de camino en saltos largos
  let dr = to.r - from.r; dr = ((dr + 540) % 360) - 180;
  const dur = 1100 + 500 * Math.min(1, bump);
  const t0 = performance.now();
  world.classList.add('moving');
  const step = now => {
    const p = Math.min(1, (now - t0) / dur), e = ease(p);
    const ls = Math.log(from.s) + (Math.log(to.s) - Math.log(from.s)) * e + bump * Math.sin(Math.PI * p);
    cam = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, s: Math.exp(ls), r: from.r + dr * e };
    apply(cam);
    if (p < 1) anim.id = requestAnimationFrame(step);
    else { anim = null; cam = { ...to }; apply(cam); world.classList.remove('moving'); }
  };
  anim = { id: requestAnimationFrame(step) };
}

// ---------- Navegación ----------
const barra = document.getElementById('barra'), cont = document.getElementById('cont');
const notas = document.getElementById('notas'), notast = document.getElementById('notast'), notasx = document.getElementById('notasx');
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('marco-teorico') : null;
function go(i) {
  cur = Math.max(0, Math.min(S.length - 1, i)); over = false;
  const s = S[cur];
  fly({ x: s.x, y: s.y, s: s.s, r: s.r });
  barra.style.width = (cur / (S.length - 1) * 100) + '%';
  cont.textContent = `${cur + 1} / ${S.length}`;
  notast.textContent = s.t; notasx.textContent = s.n;
  try { history.replaceState(null, '', '#' + (cur + 1)); } catch (e) {}
  if (canal) canal.postMessage({ i: cur });
}
function overview() {
  if (over) { go(cur); return; }
  over = true; const v = S[1]; fly({ x: v.x, y: v.y, s: v.s, r: 0 });
}
const next = () => go(cur + 1), prev = () => go(cur - 1);

if (location.search.includes('presentador')) presenter();
else {
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0);
    else if (k === 'End') go(S.length - 1);
    else if (k === 'o' || k === 'O' || k === 'Escape') overview();
    else if (k === 'n' || k === 'N') notas.hidden = !notas.hidden;
    else if (k === 'm' || k === 'M') reduce = !reduce;
    else if (k === 'f' || k === 'F') { const d = document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => {}); }
    else if (k === 'p' || k === 'P') window.open(location.pathname + '?presentador', 'presentador', 'width=1000,height=700');
  });
  // Clic: en un círculo, va a su contenido; en una parada, va a ella; en el fondo, avanza
  vp.addEventListener('click', e => {
    const c = e.target.closest('[data-goto]');
    if (c) { const i = S.findIndex(s => s.el && s.el.id === c.dataset.goto); if (i >= 0) return go(i); }
    const st = e.target.closest('.step');
    const i = st ? S.findIndex(s => s.el === st) : -1;
    if (i >= 0 && i !== cur) go(i); else next();
  });
  // Deslizar en pantallas táctiles
  let tx = null;
  vp.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  vp.addEventListener('touchend', e => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); tx = null; });
  if (canal) canal.onmessage = m => { if (m.data.cmd === 'next') next(); else if (m.data.cmd === 'prev') prev(); else if (m.data.cmd === 'hola') canal.postMessage({ i: cur }); };
  const ro = new ResizeObserver(() => apply(cam)); ro.observe(vp);
  setTimeout(() => document.getElementById('ayuda').classList.add('off'), 7000);
  const h = parseInt(location.hash.slice(1), 10);
  const start = h >= 1 && h <= S.length ? h - 1 : 0;
  cam = { x: S[start].x, y: S[start].y, s: S[start].s, r: S[start].r }; apply(cam); go(start);
  document.fonts && document.fonts.ready.then(() => apply(cam));
}

// ---------- Ventana del presentador ----------
function presenter() {
  document.body.className = 'pres';
  document.body.innerHTML = `<h1>Vista del presentador · <span id="pc"></span></h1><div id="pt"></div><div id="pn"></div>
    <div id="ps"></div><div id="pr">00:00</div><p><button id="bp">Anterior</button><button id="bn">Siguiente</button></p>`;
  const $ = id => document.getElementById(id);
  const show = i => {
    $('pc').textContent = `${i + 1} de ${S.length}`; $('pt').textContent = S[i].t; $('pn').textContent = S[i].n;
    $('ps').textContent = S[i + 1] ? 'Sigue: ' + S[i + 1].t : 'Fin del recorrido';
  };
  show(0);
  const t0 = Date.now();
  setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $('pr').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
  if (!canal) { $('pn').textContent = 'Este navegador no permite sincronizar ventanas. Abre la presentación desde servir.sh (http://localhost:8000).'; return; }
  canal.onmessage = m => { if (typeof m.data.i === 'number') show(m.data.i); };
  $('bn').onclick = () => canal.postMessage({ cmd: 'next' });
  $('bp').onclick = () => canal.postMessage({ cmd: 'prev' });
  addEventListener('keydown', e => {
    if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); canal.postMessage({ cmd: 'next' }); }
    if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); canal.postMessage({ cmd: 'prev' }); }
  });
  canal.postMessage({ cmd: 'hola' });
}
}
