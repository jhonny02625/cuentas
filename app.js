'use strict';
/* =========================================================
   Cuentas del Negocio — control de ventas, gastos y ganancias
   Todo se guarda en el celular (localStorage). Sin internet,
   sin cuentas, sin costos.
   ========================================================= */

/* ---------- Utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(Math.round(n || 0)).toLocaleString('es-CO');
const parseMoney = s => Number(String(s ?? '').replace(/[^\d]/g, '')) || 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const longDate = k => { const d = parseDay(k); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const shortDate = k => { const d = parseDay(k); return `${DIAS_C[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };
const hora = ts => new Date(ts).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
const prevMonth = ym => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 2, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

/* ---------- Datos iniciales (se pueden cambiar en Ajustes) ---------- */
const DEFAULT_PRODUCTS = [
  { id: 'tinto', emoji: '☕', name: 'Tinto', price: 1000, cost: 0 },
  { id: 'aromatica', emoji: '🌿', name: 'Aromática', price: 1000, cost: 0 },
  { id: 'cigarrillo', emoji: '🚬', name: 'Cigarrillo', price: 1000, cost: 0 },
  { id: 'dulce', emoji: '🍬', name: 'Dulce', price: 500, cost: 0 },
  { id: 'galletas', emoji: '🍪', name: 'Galletas', price: 1500, cost: 0 },
  { id: 'liberal', emoji: '🥐', name: 'Liberal', price: 1500, cost: 0 },
  { id: 'calcomania', emoji: '⭐', name: 'Calcomanía', price: 1000, cost: 0 },
];

const CATEGORIAS = [
  { id: 'mercancia', emoji: '🛒', name: 'Mercancía', hint: 'Cigarrillos, dulces, galletas, liberales, calcomanías…' },
  { id: 'insumos', emoji: '☕', name: 'Café y aromáticas', hint: 'Café, azúcar, panela, aromáticas…' },
  { id: 'vasos', emoji: '🥤', name: 'Vasos y empaques', hint: 'Vasos, mezcladores, servilletas, bolsas…' },
  { id: 'gas', emoji: '🔥', name: 'Gas y agua' },
  { id: 'transporte', emoji: '🚌', name: 'Transporte' },
  { id: 'comida', emoji: '🍽️', name: 'Comida' },
  { id: 'otro', emoji: '📦', name: 'Otro' },
];
const CAT = Object.fromEntries(CATEGORIAS.map(c => [c.id, c]));

/* ---------- Guardado ---------- */
const KEY = 'cuentas-negocio-v1';

function estadoNuevo() {
  return { products: DEFAULT_PRODUCTS.map(p => ({ ...p })), movs: [], bases: {}, lastBackup: null };
}
function normalize(s) {
  const base = estadoNuevo();
  return {
    products: Array.isArray(s.products) ? s.products.filter(p => p && p.id && p.name) : base.products,
    movs: Array.isArray(s.movs) ? s.movs.filter(m => m && m.id && m.day && (m.type === 'venta' || m.type === 'gasto')) : [],
    bases: s.bases && typeof s.bases === 'object' ? s.bases : {},
    lastBackup: s.lastBackup || null,
  };
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.movs)) return normalize(s);
  } catch (e) { /* datos dañados: empezar de nuevo */ }
  return estadoNuevo();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { alert('No se pudo guardar. Puede que el celular esté sin espacio.'); }
}

/* ---------- Estado de la pantalla ---------- */
let S = load();
let view = 'vender';
let cart = [];                       // {key, pid, name, emoji, price, qty}
let G = gastoNuevo();                // formulario de gasto
let diaSel = dayKey();
let periodo = { tipo: 'mes', mes: dayKey().slice(0, 7) };
let chartDias = [];
let undoFn = null;
let toastTimer = null;

function gastoNuevo(method = 'efectivo') {
  return { cat: null, monto: 0, nota: '', fecha: dayKey(), method };
}

/* ---------- Cálculos ---------- */
function totals(movs) {
  const t = { vEf: 0, vNq: 0, gEf: 0, gNq: 0 };
  for (const m of movs) {
    const nq = m.method === 'nequi';
    if (m.type === 'venta') nq ? t.vNq += m.amount : t.vEf += m.amount;
    else nq ? t.gNq += m.amount : t.gEf += m.amount;
  }
  t.v = t.vEf + t.vNq; t.g = t.gEf + t.gNq; t.u = t.v - t.g;
  return t;
}
const movsDia = k => S.movs.filter(m => m.day === k);
const movsRango = (a, b) => S.movs.filter(m => m.day >= a && m.day <= b);

function resumenProductos(ms) {
  const map = new Map();
  for (const m of ms) {
    if (m.type !== 'venta') continue;
    for (const it of m.items || []) {
      const k = it.pid || 'otro:' + it.name;
      const r = map.get(k) || { name: it.name, emoji: it.emoji || '', qty: 0, total: 0, costo: 0, conCosto: true };
      r.qty += it.qty; r.total += it.price * it.qty;
      const p = S.products.find(p => p.id === it.pid);
      if (p && p.cost > 0) r.costo += p.cost * it.qty; else r.conCosto = false;
      map.set(k, r);
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/* ---------- Dibujar ---------- */
function render() {
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view));
  $('#hoyFecha').textContent = cap(longDate(dayKey()));
  const app = $('#app');
  const vistas = { vender: viewVender, gastos: viewGastos, dia: viewDia, informe: viewInforme, ajustes: viewAjustes };
  app.innerHTML = (vistas[view] || viewVender)();
  app.classList.toggle('con-carrito', view === 'vender' && cart.length > 0);
}

/* ===== Vender ===== */
function viewVender() {
  const t = totals(movsDia(dayKey()));
  const qty = pid => cart.filter(c => c.pid === pid).reduce((a, c) => a + c.qty, 0);
  let h = `<div class="resumen-mini"><span>Hoy llevas vendido</span><b>${money(t.v)}</b>
    <small>💵 ${money(t.vEf)} · 📱 ${money(t.vNq)}</small></div><div class="grid">`;
  for (const p of S.products) {
    const q = qty(p.id);
    h += `<button class="prod${q ? ' sel' : ''}" data-add="${esc(p.id)}" aria-label="${esc(p.name)} ${money(p.price)}">
      ${q ? `<span class="badge">${q}</span>` : ''}
      <span class="emo">${esc(p.emoji || '🛍️')}</span><span class="pn">${esc(p.name)}</span><span class="pp">${money(p.price)}</span></button>`;
  }
  const otros = cart.filter(c => !c.pid).length;
  h += `<button class="prod otro${otros ? ' sel' : ''}" data-otro>${otros ? `<span class="badge">${otros}</span>` : ''}
    <span class="emo">✏️</span><span class="pn">Otro valor</span><span class="pp">escribir</span></button></div>`;
  if (!cart.length) {
    h += `<p class="ayuda">👆 Toca lo que vendiste. Si fueron 2 tintos, toca 2 veces.<br>Luego escoge si te pagaron en <b>efectivo</b> o por <b>Nequi</b>.</p>`;
  } else {
    const total = cart.reduce((a, c) => a + c.price * c.qty, 0);
    const items = cart.map(c => `<span class="item">${c.qty}× ${esc(c.name)}
      <button data-menos="${esc(c.key)}" aria-label="Quitar un ${esc(c.name)}">−</button></span>`).join('');
    h += `<div class="carrito"><div class="items">${items}</div>
      <div class="total-row"><button class="link" data-vaciar>Borrar todo</button><span>Total</span><b>${money(total)}</b></div>
      <div class="pagos"><button class="pago ef" data-pagar="efectivo">💵 Efectivo</button>
      <button class="pago nq" data-pagar="nequi">📱 Nequi</button></div></div>`;
  }
  return h;
}

function agregar(pid) {
  const p = S.products.find(p => p.id === pid);
  if (!p) return;
  const c = cart.find(c => c.key === pid);
  if (c) c.qty++; else cart.push({ key: pid, pid, name: p.name, emoji: p.emoji, price: p.price, qty: 1 });
  vibrar();
  render();
}

function pagar(method) {
  if (!cart.length) return;
  const amount = cart.reduce((a, c) => a + c.price * c.qty, 0);
  const mov = {
    id: uid(), ts: Date.now(), day: dayKey(), type: 'venta', method, amount,
    items: cart.map(({ pid, name, emoji, price, qty }) => ({ pid, name, emoji, price, qty })),
  };
  S.movs.push(mov); save(); pedirGuardadoPersistente();
  const antes = cart; cart = [];
  render();
  toast(`✅ Venta de ${money(amount)} por ${method === 'nequi' ? 'Nequi' : 'efectivo'}`, () => {
    S.movs = S.movs.filter(m => m.id !== mov.id); save(); cart = antes; render();
  });
}

function modalOtro() {
  abrirModal(`<h3>✏️ Otro valor</h3>
    <label for="oMonto">¿Cuánto cobraste?</label>
    <input id="oMonto" class="monto" inputmode="numeric" autocomplete="off" placeholder="$0">
    <label for="oDesc">¿Qué fue? (opcional)</label>
    <input id="oDesc" autocomplete="off" placeholder="Ej: cajetilla, chicles">
    <div class="fila"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" data-otro-ok>Agregar</button></div>`, '#oMonto');
}
function otroOk() {
  const v = parseMoney($('#oMonto').value);
  if (!v) { toast('Escribe cuánto cobraste'); return; }
  const name = $('#oDesc').value.trim() || 'Otro';
  cart.push({ key: 'o' + uid(), pid: null, name, emoji: '✏️', price: v, qty: 1 });
  cerrarModal(); render();
}

/* ===== Gastos ===== */
function viewGastos() {
  const cats = CATEGORIAS.map(c => `<button class="cat${G.cat === c.id ? ' sel' : ''}" data-cat="${c.id}">
    <span class="emo">${c.emoji}</span>${c.name}</button>`).join('');
  const hint = G.cat && CAT[G.cat].hint ? `<p class="ayuda small">${CAT[G.cat].hint}</p>` : '';
  const chips = [1000, 2000, 5000, 10000, 20000, 50000].map(v => `<button class="chip" data-suma="${v}">+${money(v)}</button>`).join('');
  const hoy = movsDia(dayKey()).filter(m => m.type === 'gasto');
  const totHoy = hoy.reduce((a, m) => a + m.amount, 0);
  return `<h2>¿En qué gastaste?</h2>
    <div class="cats">${cats}</div>${hint}
    <label for="gMonto">¿Cuánto?</label>
    <input id="gMonto" class="monto" inputmode="numeric" autocomplete="off" placeholder="$0" value="${G.monto ? money(G.monto) : ''}">
    <div class="chips">${chips}<button class="chip" data-suma="0">Borrar</button></div>
    <label>¿Cómo pagaste?</label>
    <div class="seg"><button class="${G.method === 'efectivo' ? 'on' : ''}" data-gmetodo="efectivo">💵 Efectivo</button>
    <button class="${G.method === 'nequi' ? 'on' : ''}" data-gmetodo="nequi">📱 Nequi</button></div>
    <label for="gNota">Detalle (opcional)</label>
    <input id="gNota" autocomplete="off" value="${esc(G.nota)}" placeholder="Ej: 2 paquetes de galletas">
    <label for="gFecha">Fecha</label>
    <input id="gFecha" type="date" value="${G.fecha}" max="${dayKey()}">
    <button class="btn primary big" data-guardar-gasto>Guardar gasto</button>
    <h3>Gastos de hoy${totHoy ? ` · ${money(totHoy)}` : ''}</h3>
    ${listaMovs(hoy, 'Todavía no has anotado gastos hoy.')}`;
}

function guardarGasto() {
  if (!G.cat) { toast('👆 Escoge en qué gastaste'); return; }
  if (!G.monto) { toast('Escribe cuánto gastaste'); $('#gMonto')?.focus(); return; }
  const hoy = dayKey();
  const fecha = G.fecha && G.fecha <= hoy ? G.fecha : hoy;
  const ts = fecha === hoy ? Date.now() : parseDay(fecha).getTime() + 12 * 3600e3;
  const mov = { id: uid(), ts, day: fecha, type: 'gasto', method: G.method, amount: G.monto, cat: G.cat, note: G.nota.trim() };
  S.movs.push(mov); save(); pedirGuardadoPersistente();
  const antes = G; G = gastoNuevo(G.method);
  render();
  toast(`✅ Gasto de ${money(mov.amount)} guardado${fecha !== hoy ? ' (' + shortDate(fecha) + ')' : ''}`, () => {
    S.movs = S.movs.filter(m => m.id !== mov.id); save(); G = antes; render();
  });
}

/* ===== Lista de movimientos (ventas y gastos) ===== */
function listaMovs(ms, vacio) {
  if (!ms.length) return `<p class="vacio">${vacio}</p>`;
  return '<ul class="movs">' + [...ms].sort((a, b) => b.ts - a.ts).map(m => {
    const venta = m.type === 'venta';
    const desc = venta
      ? (m.items || []).map(i => `${i.qty}× ${i.name}`).join(', ')
      : (CAT[m.cat]?.name || 'Gasto') + (m.note ? ` · ${m.note}` : '');
    const emo = venta ? '🛒' : (CAT[m.cat]?.emoji || '💸');
    return `<li><span class="emo">${emo}</span>
      <div class="d"><span>${esc(desc)}</span><small>${venta ? 'Venta' : 'Gasto'} · ${hora(m.ts)} · ${m.method === 'nequi' ? '📱 Nequi' : '💵 Efectivo'}</small></div>
      <b class="${venta ? 'pos' : 'neg'}">${venta ? '+' : '−'}${money(m.amount)}</b>
      <button class="del" data-borrar="${m.id}" aria-label="Borrar este movimiento">🗑️</button></li>`;
  }).join('') + '</ul>';
}

function borrarMov(id) {
  const m = S.movs.find(m => m.id === id);
  if (!m) return;
  const que = m.type === 'venta' ? 'esta venta' : 'este gasto';
  if (!confirm(`¿Borrar ${que} de ${money(m.amount)}?`)) return;
  S.movs = S.movs.filter(x => x.id !== id); save(); render();
  toast('🗑️ Borrado', () => { S.movs.push(m); save(); render(); });
}

/* ===== Mi día ===== */
function resultado(u, quien) {
  const cls = u > 0 ? 'gan' : u < 0 ? 'per' : 'cero';
  const txt = u > 0 ? '▲ Ganancia' : u < 0 ? '▼ Pérdida' : 'Ni ganancia ni pérdida';
  return `<div class="resultado ${cls}"><span>${txt}</span><b>${money(Math.abs(u))}</b><small>${quien}: lo vendido − lo gastado</small></div>`;
}

function avisoRespaldo() {
  if (S.movs.length < 5) return '';
  const dias = S.lastBackup ? (Date.now() - S.lastBackup) / 864e5 : Infinity;
  if (dias < 7) return '';
  return `<div class="aviso">💾 <b>${S.lastBackup ? 'Hace más de una semana no guardas una copia.' : 'Aún no has guardado una copia de tus cuentas.'}</b>
    Si se pierde o se daña el celular, se pierden los datos.<br>
    <button class="btn" data-respaldo>Guardar copia ahora</button></div>`;
}

function viewDia() {
  const k = diaSel, ms = movsDia(k), t = totals(ms), hoy = dayKey(), esHoy = k === hoy;
  const base = S.bases[k] || 0;
  const prods = resumenProductos(ms);
  const comproMercancia = ms.some(m => m.type === 'gasto' && m.cat === 'mercancia');
  return `${avisoRespaldo()}
    <div class="nav-dia">
      <button data-dia="-1" aria-label="Día anterior">‹</button>
      <div><b>${esHoy ? 'Hoy' : cap(longDate(k))}</b>
        <input type="date" id="diaInput" value="${k}" max="${hoy}" aria-label="Escoger día"></div>
      <button data-dia="1" aria-label="Día siguiente" ${esHoy ? 'disabled' : ''}>›</button>
    </div>
    <div class="cards">
      <div class="card"><span class="lbl">Vendiste</span><b class="num">${money(t.v)}</b>
        <small>💵 Efectivo ${money(t.vEf)}<br>📱 Nequi ${money(t.vNq)}</small></div>
      <div class="card"><span class="lbl">Gastaste</span><b class="num">${money(t.g)}</b>
        <small>💵 Efectivo ${money(t.gEf)}<br>📱 Nequi ${money(t.gNq)}</small></div>
    </div>
    ${resultado(t.u, esHoy ? 'Hoy' : 'Ese día')}
    ${t.u < 0 && comproMercancia ? '<p class="nota">Ojo: este día compraste mercancía que vas a vender en varios días. Para saber si el negocio deja plata mira el <b>Informe</b> del mes.</p>' : ''}
    <section class="box"><h3>💰 Cuadre de caja</h3>
      <label for="baseInput" style="margin-top:0">¿Con cuánto sencillo (base) saliste?</label>
      <input id="baseInput" class="monto" data-base="${k}" inputmode="numeric" autocomplete="off" value="${base ? money(base) : ''}" placeholder="$0">
      <div class="cuadre">
        <div><span>💵 En efectivo deberías tener</span><b id="efEsperado">${money(base + t.vEf - t.gEf)}</b></div>
        <small>base + ventas en efectivo − gastos pagados en efectivo</small>
        <div><span>📱 Por Nequi te debió entrar</span><b>${money(t.vNq)}</b></div>
        ${t.gNq ? `<small>y pagaste por Nequi ${money(t.gNq)}</small>` : '<small>revisa que coincida con la app de Nequi</small>'}
      </div>
    </section>
    ${prods.length ? `<section class="box"><h3>Lo que vendiste</h3>${tablaProductos(prods, false)}</section>` : ''}
    <h3>Movimientos</h3>
    ${listaMovs(ms, esHoy ? 'Todavía no hay nada anotado hoy.' : 'No hay nada anotado este día.')}`;
}

function tablaProductos(rows, conGanancia) {
  const g = conGanancia && rows.some(r => r.costo > 0);
  return `<table class="tabla"><thead><tr><th>Producto</th><th class="r">Cant.</th><th class="r">Vendido</th>${g ? '<th class="r">Ganancia aprox.</th>' : ''}</tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r.emoji)} ${esc(r.name)}</td><td class="r">${r.qty}</td><td class="r">${money(r.total)}</td>
      ${g ? `<td class="r">${r.conCosto ? money(r.total - r.costo) : '—'}</td>` : ''}</tr>`).join('')}
    </tbody></table>`;
}

/* ===== Informe ===== */
function rango() {
  const hoy = dayKey();
  if (periodo.tipo === 'semana') return [addDays(hoy, -6), hoy, 'Últimos 7 días'];
  const mes = periodo.tipo === 'mesPasado' ? prevMonth(hoy.slice(0, 7)) : periodo.tipo === 'mes' ? hoy.slice(0, 7) : periodo.mes;
  const ult = new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate();
  let fin = `${mes}-${pad(ult)}`;
  if (fin > hoy) fin = hoy;
  return [`${mes}-01`, fin, `${cap(MESES[+mes.slice(5, 7) - 1])} ${mes.slice(0, 4)}`];
}

function viewInforme() {
  const [a, b, titulo] = rango();
  const ms = a <= b ? movsRango(a, b) : [];
  const t = totals(ms);
  const porDia = new Map();
  for (const m of ms) { if (!porDia.has(m.day)) porDia.set(m.day, []); porDia.get(m.day).push(m); }
  const dias = [];
  if (a <= b) for (let k = a; k <= b; k = addDays(k, 1)) dias.push({ k, ...totals(porDia.get(k) || []) });
  const trabajados = dias.filter(d => d.v > 0).length;

  const porCat = {};
  for (const m of ms) if (m.type === 'gasto') porCat[m.cat] = (porCat[m.cat] || 0) + m.amount;
  const cats = Object.entries(porCat).sort((x, y) => y[1] - x[1]);
  const maxCat = cats.length ? cats[0][1] : 1;
  const prods = resumenProductos(ms);
  const btn = (tipo, txt) => `<button class="${periodo.tipo === tipo ? 'on' : ''}" data-periodo="${tipo}">${txt}</button>`;

  let veredicto = '';
  if (ms.length) {
    veredicto = t.u > 0
      ? `✅ En este periodo el negocio <b>sí dejó plata</b>: vendió ${money(t.v)}, gastó ${money(t.g)} y quedaron <b class="pos">${money(t.u)}</b> de ganancia.`
      : t.u < 0
        ? `⚠️ En este periodo se gastó <b>más de lo que se vendió</b>: faltaron <b class="neg">${money(-t.u)}</b>. Si compraste mercancía que todavía no has vendido, es normal; si no, revisa precios y gastos.`
        : `En este periodo lo vendido y lo gastado quedaron iguales.`;
  }

  return `<div class="periodos">${btn('semana', '7 días')}${btn('mes', 'Este mes')}${btn('mesPasado', 'Mes pasado')}</div>
    <div class="mes-elegir"><span>u otro mes:</span><input type="month" id="mesInput" value="${periodo.tipo === 'custom' ? periodo.mes : ''}" max="${dayKey().slice(0, 7)}" aria-label="Escoger mes"></div>
    <div class="titulo-periodo">${titulo}</div>
    ${!ms.length ? '<p class="vacio">No hay ventas ni gastos anotados en este periodo.</p>' : `
    <div class="cards">
      <div class="card"><span class="lbl">Vendiste</span><b class="num">${money(t.v)}</b>
        <small>💵 Efectivo ${money(t.vEf)}<br>📱 Nequi ${money(t.vNq)}</small></div>
      <div class="card"><span class="lbl">Gastaste</span><b class="num">${money(t.g)}</b>
        <small>💵 Efectivo ${money(t.gEf)}<br>📱 Nequi ${money(t.gNq)}</small></div>
    </div>
    ${resultado(t.u, 'En el periodo')}
    <div class="veredicto">${veredicto}</div>
    <div class="stats">
      <div><small>Días con ventas</small><b>${trabajados}</b></div>
      <div><small>Venta promedio por día</small><b>${money(trabajados ? t.v / trabajados : 0)}</b></div>
      <div><small>Ganancia promedio por día</small><b class="${t.u < 0 ? 'neg' : ''}">${money(trabajados ? t.u / trabajados : 0)}</b></div>
    </div>
    <section class="box"><h3>Ganancia o pérdida de cada día</h3>${grafica(dias)}</section>
    ${cats.length ? `<section class="box"><h3>¿En qué se fue la plata?</h3>
      ${cats.map(([c, v]) => `<div class="hbar"><span>${CAT[c]?.emoji || '📦'} ${CAT[c]?.name || 'Otro'}</span><b>${money(v)}</b>
        <span class="track"><span class="fill" style="width:${Math.max(2, v / maxCat * 100)}%"></span></span></div>`).join('')}</section>` : ''}
    ${prods.length ? `<section class="box"><h3>Lo que más se vendió</h3>${tablaProductos(prods, true)}
      ${prods.some(r => r.costo > 0) ? '' : '<p class="nota">Tip: en ⚙️ Ajustes puedes poner cuánto te cuesta cada producto y aquí verás cuánto te deja cada uno.</p>'}</section>` : ''}
    <section class="box"><h3>Detalle por día</h3>${tablaDias(dias)}</section>`}`;
}

function grafica(dias) {
  chartDias = dias;
  const vals = dias.map(d => d.u);
  const maxP = Math.max(0, ...vals), maxN = Math.max(0, ...vals.map(v => -v));
  const tot = maxP + maxN;
  if (!tot) return '<p class="vacio">Todavía no hay datos para la gráfica.</p>';
  const H = 170, zero = Math.round(H * maxP / tot);
  const cols = dias.map((d, i) => {
    const h = d.u ? Math.max(3, Math.abs(d.u) / tot * H) : 0;
    const style = d.u >= 0 ? `bottom:${H - zero}px;height:${h}px` : `top:${zero}px;height:${h}px`;
    return `<button class="col" data-col="${i}" aria-label="${shortDate(d.k)}: ${d.u >= 0 ? 'ganancia' : 'pérdida'} ${money(Math.abs(d.u))}">
      ${h ? `<span class="bar ${d.u >= 0 ? 'up' : 'down'}" style="${style}"></span>` : ''}</button>`;
  }).join('');
  const n = dias.length, paso = n > 10 ? 5 : 1;
  const conEtiqueta = i => i === n - 1 || (i % paso === 0 && (paso === 1 || n - 1 - i >= 3));
  const xl = dias.map((d, i) => `<span>${conEtiqueta(i) ? parseDay(d.k).getDate() : ''}</span>`).join('');
  return `<div class="chart-info" id="chartInfo">Toca una barra para ver el detalle de ese día.</div>
    <div class="plot-wrap">
      <div class="ylabs" style="height:${H}px">
        ${maxP ? `<span style="top:0">${money(maxP)}</span>` : ''}
        <span style="top:${zero}px">$0</span>
        ${maxN ? `<span style="top:${H}px">${money(-maxN)}</span>` : ''}
      </div>
      <div class="plot" style="height:${H}px"><span class="gl" style="top:${zero}px"></span><div class="cols">${cols}</div></div>
    </div>
    <div class="xlabs">${xl}</div>
    <div class="leyenda"><span><i class="up"></i>▲ Ganancia</span><span><i class="down"></i>▼ Pérdida</span></div>`;
}

function mostrarDiaGrafica(i) {
  const d = chartDias[i];
  if (!d) return;
  document.querySelectorAll('.col').forEach((c, j) => c.classList.toggle('act', j === i));
  const info = $('#chartInfo');
  if (info) info.innerHTML = `<b>${cap(shortDate(d.k))}</b> · vendiste ${money(d.v)} · gastaste ${money(d.g)}<br>
    <b class="${d.u < 0 ? 'neg' : 'pos'}">${d.u < 0 ? '▼ Pérdida' : '▲ Ganancia'} ${money(Math.abs(d.u))}</b>`;
}

function tablaDias(dias) {
  const conDatos = dias.filter(d => d.v || d.g).reverse();
  return `<table class="tabla"><thead><tr><th>Día</th><th class="r">Vendido</th><th class="r">Gastado</th><th class="r">Resultado</th></tr></thead><tbody>
    ${conDatos.map(d => `<tr><td><button class="link" style="color:inherit" data-ir-dia="${d.k}">${shortDate(d.k)}</button></td>
      <td class="r">${money(d.v)}</td><td class="r">${money(d.g)}</td>
      <td class="r ${d.u < 0 ? 'neg' : 'pos'}">${money(d.u)}</td></tr>`).join('')}
    </tbody></table>`;
}

/* ===== Ajustes ===== */
function viewAjustes() {
  const rows = S.products.map((p, i) => `<div class="prow" data-pid="${esc(p.id)}">
    <div class="top-row">
      <input class="pe" data-f="emoji" value="${esc(p.emoji)}" aria-label="Dibujo del producto" maxlength="4">
      <input data-f="name" value="${esc(p.name)}" aria-label="Nombre del producto" autocomplete="off">
    </div>
    <div class="pnums">
      <label>Precio de venta<input class="monto" data-f="price" inputmode="numeric" autocomplete="off" value="${money(p.price)}"></label>
      <label>A mí me cuesta<input class="monto" data-f="cost" inputmode="numeric" autocomplete="off" value="${p.cost ? money(p.cost) : ''}" placeholder="(opcional)"></label>
    </div>
    <div class="pacc">
      <button data-mover="-1" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button data-mover="1" aria-label="Bajar" ${i === S.products.length - 1 ? 'disabled' : ''}>↓</button>
      <button data-quitar aria-label="Quitar producto">🗑️</button>
    </div></div>`).join('');
  const ultima = S.lastBackup ? `Última copia: ${shortDate(dayKey(new Date(S.lastBackup)))}` : 'Todavía no has guardado ninguna copia.';
  return `<h2>⚙️ Productos y precios</h2>
    <p class="texto">Cambia nombres y precios cuando quieras. Los cambios se guardan solos.
    “A mí me cuesta” es lo que pagas por cada unidad (opcional): sirve para ver cuánto te deja cada producto.</p>
    ${rows}
    <button class="btn full" data-nuevo-prod>➕ Agregar producto</button>

    <h2 style="margin-top:28px">💾 Copia de seguridad</h2>
    <p class="texto">Las cuentas se guardan <b>solo en este celular</b>. Guarda una copia cada semana
    (puedes enviártela por WhatsApp o guardarla en Drive). ${ultima}</p>
    <button class="btn full" data-respaldo>💾 Guardar copia de seguridad</button>
    <button class="btn full" data-restaurar>📂 Recuperar desde una copia</button>
    <button class="btn full" data-csv>📄 Exportar para Excel</button>
    <input type="file" id="archivo" accept=".txt,.json,application/json,text/plain" hidden>

    <h2 style="margin-top:28px">📲 Tenerla como app</h2>
    <ul class="texto">
      <li><b>Android (Chrome):</b> menú ⋮ → <i>Agregar a la pantalla principal</i> o <i>Instalar app</i>.</li>
      <li><b>iPhone (Safari):</b> botón Compartir → <i>Agregar a inicio</i>.</li>
      <li>Después funciona sin internet y sin gastar datos.</li>
    </ul>`;
}

function editarProducto(input) {
  const row = input.closest('.prow');
  const p = S.products.find(p => p.id === row?.dataset.pid);
  if (!p) return;
  const f = input.dataset.f;
  if (f === 'price' || f === 'cost') p[f] = parseMoney(input.value);
  else if (f === 'name') p.name = input.value.trim() || 'Producto';
  else if (f === 'emoji') p.emoji = input.value.trim();
  save();
}

/* ---------- Copias de seguridad ---------- */
async function compartirArchivo(nombre, contenido, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  try {
    const file = new File([blob], nombre, { type: tipo });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: nombre });
      return true;
    }
  } catch (e) {
    if (e.name === 'AbortError') return false;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return true;
}

async function respaldo() {
  const ok = await compartirArchivo(`cuentas-negocio-copia-${dayKey()}.txt`, JSON.stringify({ app: 'cuentas-negocio', version: 1, ...S }), 'text/plain');
  if (ok) { S.lastBackup = Date.now(); save(); render(); toast('💾 Copia guardada'); }
}

function exportarCSV() {
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const filas = [['Fecha', 'Hora', 'Tipo', 'Medio de pago', 'Categoría', 'Detalle', 'Valor']];
  for (const m of [...S.movs].sort((a, b) => a.ts - b.ts)) {
    const venta = m.type === 'venta';
    filas.push([m.day, hora(m.ts), venta ? 'Venta' : 'Gasto', m.method === 'nequi' ? 'Nequi' : 'Efectivo',
      venta ? '' : (CAT[m.cat]?.name || ''),
      venta ? (m.items || []).map(i => `${i.qty}x ${i.name}`).join(', ') : (m.note || ''),
      venta ? m.amount : -m.amount]);
  }
  const csv = '﻿' + filas.map(f => f.map(q).join(';')).join('\r\n');
  compartirArchivo(`ventas-y-gastos-${dayKey()}.csv`, csv, 'text/csv');
}

async function restaurar(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.movs) || !Array.isArray(data.products)) throw new Error('formato');
    const n = data.movs.length;
    if (!confirm(`Esta copia tiene ${n} movimientos.\n\nSe van a REEMPLAZAR las cuentas que hay ahora en este celular. ¿Continuar?`)) return;
    S = normalize(data); save(); render();
    toast('✅ Cuentas recuperadas');
  } catch (e) {
    alert('Ese archivo no es una copia válida de Cuentas del Negocio.');
  }
}

/* ---------- Mensajes y ventanas ---------- */
function toast(msg, deshacer) {
  const el = $('#toast');
  el.innerHTML = `<span>${msg}</span>${deshacer ? '<button data-deshacer>Deshacer</button>' : ''}`;
  el.hidden = false;
  undoFn = deshacer || null;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; undoFn = null; }, deshacer ? 6000 : 2500);
}
function abrirModal(html, foco) {
  const m = $('#modal');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  if (foco) setTimeout(() => $(foco)?.focus(), 50);
}
function cerrarModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
function vibrar() { try { navigator.vibrate?.(15); } catch (e) { } }
function pedirGuardadoPersistente() { try { navigator.storage?.persist?.(); } catch (e) { } }

/* ---------- Eventos ---------- */
document.addEventListener('click', e => {
  if (e.target.id === 'modal') { cerrarModal(); return; }
  const t = e.target.closest('button');
  if (!t) return;
  const d = t.dataset;

  if (d.view) { view = d.view; if (view === 'dia') diaSel = dayKey(); render(); window.scrollTo(0, 0); return; }
  if (d.add) return agregar(d.add);
  if ('otro' in d) return modalOtro();
  if ('otroOk' in d) return otroOk();
  if ('cerrar' in d) return cerrarModal();
  if (d.menos) {
    const c = cart.find(c => c.key === d.menos);
    if (c && --c.qty <= 0) cart = cart.filter(x => x !== c);
    return render();
  }
  if ('vaciar' in d) { cart = []; return render(); }
  if (d.pagar) return pagar(d.pagar);
  if ('deshacer' in d) { const f = undoFn; undoFn = null; $('#toast').hidden = true; f?.(); return; }

  if (d.cat) { G.cat = d.cat; return render(); }
  if (d.suma !== undefined) {
    const v = Number(d.suma);
    G.monto = v ? G.monto + v : 0;
    const inp = $('#gMonto'); if (inp) inp.value = G.monto ? money(G.monto) : '';
    return;
  }
  if (d.gmetodo) { G.method = d.gmetodo; return render(); }
  if ('guardarGasto' in d) return guardarGasto();
  if (d.borrar) return borrarMov(d.borrar);

  if (d.dia) { const k = addDays(diaSel, Number(d.dia)); if (k <= dayKey()) { diaSel = k; render(); } return; }
  if (d.irDia) { diaSel = d.irDia; view = 'dia'; render(); window.scrollTo(0, 0); return; }
  if (d.periodo) { periodo = { tipo: d.periodo, mes: periodo.mes }; return render(); }
  if (d.col !== undefined) return mostrarDiaGrafica(Number(d.col));

  if ('nuevoProd' in d) {
    S.products.push({ id: 'p' + uid(), emoji: '🛍️', name: 'Nuevo producto', price: 1000, cost: 0 });
    save(); render();
    const ins = document.querySelectorAll('.prow input[data-f="name"]');
    const ultimo = ins[ins.length - 1];
    ultimo?.scrollIntoView({ block: 'center' }); ultimo?.select();
    return;
  }
  if (d.mover) {
    const i = S.products.findIndex(p => p.id === t.closest('.prow').dataset.pid), j = i + Number(d.mover);
    if (i < 0 || j < 0 || j >= S.products.length) return;
    [S.products[i], S.products[j]] = [S.products[j], S.products[i]];
    save(); return render();
  }
  if ('quitar' in d) {
    const p = S.products.find(p => p.id === t.closest('.prow').dataset.pid);
    if (p && confirm(`¿Quitar "${p.name}" de los productos?\n(Las ventas que ya anotaste no se borran.)`)) {
      S.products = S.products.filter(x => x !== p); cart = cart.filter(c => c.pid !== p.id); save(); render();
    }
    return;
  }
  if ('respaldo' in d) return respaldo();
  if ('restaurar' in d) return $('#archivo')?.click();
  if ('csv' in d) return exportarCSV();
});

// Escritura en los campos (sin redibujar, para no cerrar el teclado)
document.addEventListener('input', e => {
  const el = e.target;
  if (el.classList.contains('monto')) {
    const v = parseMoney(el.value);
    el.value = v ? money(v) : '';
  }
  if (el.id === 'gMonto') G.monto = parseMoney(el.value);
  else if (el.id === 'gNota') G.nota = el.value;
  else if (el.id === 'baseInput') {
    const k = el.dataset.base, v = parseMoney(el.value);
    if (v) S.bases[k] = v; else delete S.bases[k];
    save();
    const t = totals(movsDia(k));
    const out = $('#efEsperado'); if (out) out.textContent = money(v + t.vEf - t.gEf);
  } else if (el.closest('.prow')) editarProducto(el);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'gFecha') G.fecha = el.value || dayKey();
  else if (el.id === 'diaInput' && el.value) { diaSel = el.value > dayKey() ? dayKey() : el.value; render(); }
  else if (el.id === 'mesInput' && el.value) { periodo = { tipo: 'custom', mes: el.value }; render(); }
  else if (el.id === 'archivo' && el.files[0]) { restaurar(el.files[0]); el.value = ''; }
  else if (el.closest('.prow') && el.dataset.f === 'name') render();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'oMonto') { $('#oDesc')?.focus(); }
  else if (e.key === 'Enter' && e.target.id === 'oDesc') otroOk();
  else if (e.key === 'Escape') cerrarModal();
});

// En computador: pasar el mouse sobre la gráfica también muestra el detalle
document.addEventListener('mouseover', e => {
  const c = e.target.closest?.('.col');
  if (c) mostrarDiaGrafica(Number(c.dataset.col));
});

// Si la app queda abierta y cambia el día, refrescar al volver
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

// Funcionar sin internet (cuando se abre desde una página web)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}

render();
