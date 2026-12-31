"use strict";
/* Mi Gym: todo se guarda en este navegador (localStorage). */
const $ = (q, el = document) => el.querySelector(q);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) && n >= 0 ? n : null; };
const fmt = (n, d = 1) => n.toLocaleString("es-ES", { maximumFractionDigits: d, useGrouping: "always" });
const day = (t, o = { day: "numeric", month: "short" }) => new Date(t).toLocaleDateString("es-ES", o);
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const plural = (n, a, b) => `${fmt(n)} ${n === 1 ? a : b}`;

const BY = new Map(DB.ex.map((e) => [e.s, e]));
DB.ex.forEach((e) => {
  e.k = norm([e.n, e.en, ...e.a].join(" "));
  const t = new Set(), has = (...x) => x.some((p) => e.p.includes(p));
  if (BOX.has(e.s)) t.add("boxeo");
  if (LONG.has(e.s)) t.add("fondo");
  if (has("Stretch", "Mobility") && !/(^|-)test(-|$)/.test(e.s)) t.add("estira");
  if ((has("Cardio", "Plyometric") && !LONG.has(e.s)) || BALLISTIC.has(e.s)) t.add("resistencia");
  if (!has("Cardio", "Stretch", "Mobility", "Plyometric")) t.add("fuerza");
  e.ty = [...t]; e.min = LONG.has(e.s); if (e.min) e.time = true;
});
const unit = (e) => (e.min ? "min" : e.time ? "s" : "reps"), Unit = (e) => (e.min ? "Minutos" : e.time ? "Segundos" : "Reps");
const icon = (t) => `<svg class="ti" viewBox="0 0 24 24" aria-hidden="true">${TYPES[t].i}</svg>`;
const mus = (e) => e.m.map((m) => DB.muscles[m] || m).join(", ");
const eq = (e) => e.q.map((m) => DB.equipment[m] || m).join(", ");

/* ---------- Estado ---------- */
const KEY = "mi-gym-v1";
const blank = () => ({ routines: [], sessions: [], active: null, favs: [], vids: {}, diary: {}, weeks: {}, shop: { people: 1.5, store: {}, price: {}, lists: {} }, books: [], rest: null, plan: null, work: null, settings: { name: "", media: !DB.nomedia, bar: 20, kbs: [8, 12, 16, 20, 24], hour: 19, sched: 2, goal: 12 } });
const inR = (v, a, b) => { const n = num(v); return n !== null && n >= a && n <= b ? n : null; };
function cleanDiary(o) {
  const out = {};
  for (const [k, v] of Object.entries(o && typeof o === "object" ? o : {})) {
    if (!/^\d{4}-\d\d-\d\d$/.test(k) || !v || typeof v !== "object") continue;
    const r = { food: [...new Set(Array.isArray(v.food) ? v.food : [])].filter((x) => Number.isInteger(x) && x >= 0 && x < 9), note: String(v.note || "").slice(0, 500) };
    for (const [f, a, b] of [["water", 0, 30], ["sleep", 0, 24], ["kg", 30, 250], ["waist", 50, 200], ["energy", 1, 5], ["knee", 0, 10], ["back", 0, 10]]) { const n = inR(v[f], a, b); if (n !== null) r[f] = n; }
    out[k] = r;
  }
  return out;
}
const ISO = /^\d{4}-\d\d-\d\d$/;
function cleanShop(o) {
  const ob = (v) => (v && typeof v === "object" ? v : {});
  const euros = (v) => Object.fromEntries(Object.entries(ob(v)).filter(([k, n]) => (Object.hasOwn(FOOD, k) || Object.hasOwn(SHOPS, k)) && inR(n, 0, 5000) !== null).map(([k, n]) => [k, num(n)]));
  return { people: Math.round((inR(o?.people, 1, 8) ?? 1.5) * 2) / 2, price: euros(o?.price), store: Object.fromEntries(Object.entries(ob(o?.store)).filter(([k, v]) => Object.hasOwn(FOOD, k) && Object.hasOwn(SHOPS, v))),
    lists: Object.fromEntries(Object.entries(ob(o?.lists)).filter(([k, v]) => ISO.test(k) && v).map(([k, v]) => [k, { paid: euros(v.paid), ticket: euros(v.ticket), done: (Array.isArray(v.done) ? v.done : []).map(String).filter((x) => Object.hasOwn(FOOD, x)), extra: (Array.isArray(v.extra) ? v.extra : []).filter((x) => x?.n).map((x) => ({ id: String(x.id || uid()), n: String(x.n).slice(0, 60), ok: !!x.ok, p: inR(x.p, 0, 5000) ?? 0 })) }])) };
}
const cleanBooks = (l) => (Array.isArray(l) ? l : []).filter((b) => b && String(b.t || "").trim()).map((b) => ({ id: String(b.id || uid()), t: String(b.t).slice(0, 120), a: String(b.a || "").slice(0, 80), st: ["leyendo", "leido", "quiero"].includes(b.st) ? b.st : "quiero", pages: Math.round(inR(b.pages, 1, 20000) ?? 0), page: Math.round(inR(b.page, 0, 20000) ?? 0), end: ISO.test(b.end) ? b.end : "", rate: Math.round(inR(b.rate, 0, 5) ?? 0), note: String(b.note || "").slice(0, 500) }));
function clean(o) { // valida lo que llega de una copia de seguridad
  if (!o || !Array.isArray(o.routines) || !Array.isArray(o.sessions)) throw new Error("formato");
  const pos = (v, d, min = 0) => Math.max(min, Math.round(num(v) ?? d));
  const base = (i) => ({ slug: i.slug, reps: pos(i.reps, 10, 1), rest: pos(i.rest, 90) });
  const val = (v) => (num(v) === null ? "" : String(v));
  const ok = (i) => i && BY.has(i.slug);
  const ses = (s) => ({ ...(Object.hasOwn(TPL, s.tpl) ? { tpl: s.tpl } : {}), id: String(s.id || uid()), name: String(s.name || "Entreno"), start: num(s.start) || Date.now(), end: num(s.end) || num(s.start) || Date.now(),
    items: (s.items || []).filter(ok).map((i) => ({ ...base(i), sets: (i.sets || []).map((x) => ({ w: val(x.w), r: val(x.r), done: !!x.done })) })) });
  const kbs = [...new Set((o.settings?.kbs || []).map(num).filter((x) => x > 0))].sort((a, b) => a - b);
  const ids = new Set(o.routines.map((r) => String(r.id))), pd = o.plan?.days;
  return {
    plan: Array.isArray(pd) && pd.length === 7 ? { key: Object.hasOwn(PLANS, o.plan.key) ? o.plan.key : "equilibrada", days: pd.map((d) => ({ t: !!d?.t, r: (d?.r || []).map(String).filter((x) => ids.has(x)) })) } : null,
    weeks: Object.fromEntries(Object.entries(o.weeks && typeof o.weeks === "object" ? o.weeks : {}).filter(([k, v]) => ISO.test(k) && Array.isArray(v) && v.length === 7).map(([k, v]) => [k, v.map((d) => ({ t: !!d?.t, r: (Array.isArray(d?.r) ? d.r : []).map(String).filter((x) => ids.has(x)) }))])),
    work: null,
    diary: cleanDiary(o.diary), shop: cleanShop(o.shop), books: cleanBooks(o.books),
    vids: Object.fromEntries(Object.entries(o.vids && typeof o.vids === "object" ? o.vids : {}).filter(([k, v]) => BY.has(k) && /^[\w-]{11}$/.test(v))),
    routines: o.routines.map((r) => ({ ...(Object.hasOwn(TPL, r.tpl) ? { tpl: r.tpl } : {}), id: String(r.id || uid()), name: String(r.name || ""), items: (r.items || []).filter(ok).map((i) => ({ ...base(i), sets: pos(i.sets, 3, 1) })) })),
    sessions: o.sessions.map(ses).sort((a, b) => b.start - a.start),
    active: o.active ? ses(o.active) : null,
    favs: (o.favs || []).filter((s) => BY.has(s)),
    rest: num(o.rest), settings: { name: String(o.settings?.name || "").slice(0, 30), media: !DB.nomedia && o.settings?.media !== false, bar: num(o.settings?.bar) ?? 20, kbs: kbs.length ? kbs : [8, 12, 16, 20, 24], sched: 2, hour: o.settings?.sched === 2 ? Math.round(inR(o.settings.hour, 8, 22) ?? 19) : 19, goal: Math.round(inR(o.settings?.goal, 1, 365) ?? 12) },
  };
}
let S, broken = false;
try { const raw = localStorage.getItem(KEY); S = raw ? clean(JSON.parse(raw)) : blank(); }
catch { S = blank(); broken = true; try { localStorage.setItem(KEY + "-danado", localStorage.getItem(KEY)); } catch {} }
for (const r of S.routines) { // actualiza las rutinas preparadas que no has tocado
  const now = r.items.map((i) => [i.slug, i.sets, i.reps, i.rest].join()).join(";");
  if (PREV[r.tpl]?.includes(now)) r.items = TPL[r.tpl].l.map(([slug, sets, reps, rest]) => ({ slug, sets, reps, rest }));
}
if (S.plan && S.plan.days.every((d) => !d.t && !d.r.length)) { // repara el plan vacío que creaba una versión anterior
  const w = Object.values(S.weeks).find((x) => x.some((d) => d.t || d.r.length)); S.plan = w ? { key: "gym3", days: JSON.parse(JSON.stringify(w)) } : null;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast("No se ha podido guardar. Exporta una copia desde Ajustes."); }
}
addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { try { S = clean(JSON.parse(e.newValue)); render(); } catch {} } });

let editing = null; // id de rutina en edición
let F = { t: "", q: "", m: "", e: "", l: "", fav: false, vid: false, n: 40 };
let pick = null;    // "routine" | "active" al elegir ejercicios
let chartEx = null;

function toast(msg, undo) {
  const t = $("#toast"); t.textContent = msg; t.className = "on";
  if (undo) { const b = document.createElement("button"); b.textContent = "Deshacer"; b.onclick = () => { undo(); save(); t.className = ""; render(); }; t.append(b); }
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ""), undo ? 7000 : 3000);
}
const undoable = (msg, fn) => { const old = JSON.stringify(S); fn(); save(); render(); toast(msg, () => { S = JSON.parse(old); }); };

/* ---------- Cálculos ---------- */
const doneSets = (i) => i.sets.filter((x) => x.done);
const last = (slug) => { for (const s of S.sessions) { const i = s.items.find((x) => x.slug === slug); if (i) return i; } return null; };
const volume = (s) => s.items.reduce((a, i) => a + (BY.get(i.slug).time ? 0 : doneSets(i).reduce((b, x) => b + (num(x.w) || 0) * (num(x.r) || 0), 0)), 0);
const nSets = (s) => s.items.reduce((a, i) => a + doneSets(i).length, 0);
function series(slug) { // mejor marca por sesión, siempre en una sola unidad
  const time = BY.get(slug).time, pts = [];
  const all = S.sessions.filter((s) => s.items.some((i) => i.slug === slug)).slice().reverse()
    .map((s) => ({ t: s.start, sets: s.items.filter((i) => i.slug === slug).flatMap(doneSets) }));
  const loaded = !time && all.some((s) => s.sets.some((x) => num(x.w) > 0));
  for (const s of all) {
    const v = s.sets.map((x) => { const w = num(x.w) || 0, r = num(x.r) || 0; return loaded ? (w && r ? (r === 1 ? w : w * (1 + r / 30)) : 0) : r; });
    const best = Math.max(0, ...v); if (best) pts.push({ t: s.t, v: best });
  }
  return { pts, unit: loaded ? "kg" : unit(BY.get(slug)), label: loaded ? "Repetición máxima estimada" : time ? "Mejor tiempo" : "Más repeticiones en una serie" };
}
const PL = [[25, "#c8202f", 40], [20, "#1f4fd1", 40], [15, "#f0b90b", 36], [10, "#1f8f4d", 32], [5, "#f3f3f3", 24], [2.5, "#30343a", 20], [1.25, "#a7adb5", 16]];
function plates(total) {
  const bar = S.settings.bar; if (!total) return "";
  if (total < bar) return `<div class="plates">La barra sola pesa ${fmt(bar)} kg</div>`;
  let side = (total - bar) / 2, html = "", txt = [];
  for (const [w, c, h] of PL) while (side >= w - 1e-6) { side -= w; html += `<i style="height:${h}px;background:${c}"></i>`; txt.push(fmt(w, 2)); }
  if (txt.length > 9) html = "";
  const rest = side > .01 ? `, faltan ${fmt(side, 2)} kg` : "";
  return `<div class="plates"><span class="bar"><i class="rod"></i>${html}<i class="rod" style="width:10px"></i></span><span>${txt.length ? `Por lado: ${txt.join(" + ")}${rest}` : `Solo la barra${rest}`}</span></div>`;
}

/* ---------- Piezas ---------- */
const POST = new Set(TPL.po.l.map((x) => x[0])); // estiramientos de después del partido
const postTag = (e) => (POST.has(e.s) ? `<span class="chiptext c-estira">${icon("estira")}Después del partido</span>` : "");
const demo = (s) => (S.vids[s] ? [S.vids[s]] : VID[s]); // el tuyo manda sobre el elegido
const demoBox = (e) => { const v = demo(e.s); return DB.nomedia && v ? `<div class="demo"><button data-a="play" data-v="${e.s}" aria-label="Ver la demo de ${esc(e.n)}"><img alt="" src="https://i.ytimg.com/vi/${v[0]}/hqdefault.jpg"><span>▶ Ver demo${v[1] ? ` · ${v[1]} s` : ""}</span></button></div>` : ""; };
const pic = (e) => DB.nomedia && demo(e.s) ? `<img class="pic" loading="lazy" alt="" src="https://i.ytimg.com/vi/${demo(e.s)[0]}/mqdefault.jpg" data-s="${e.s}">` : pic0(e);
const pic0 = (e) => S.settings.media ? `<img class="pic" loading="lazy" alt="" src="${esc(e.img)}" data-l="${esc(e.n[0])}">` : `<span class="pic c-${e.ty[0] || "descanso"} plain" aria-hidden="true">${icon(e.ty[0] || "descanso")}</span>`;
document.addEventListener("error", (ev) => { const i = ev.target; if (i.matches?.("img.pic[data-s]")) { i.outerHTML = pic0(BY.get(i.dataset.s)); return; } if (i.matches?.(".demo img")) { i.remove(); return; } if (i.matches?.("img.pic")) { const n = +(i.dataset.re || 0); if (n < 3) { i.dataset.re = n + 1; setTimeout(() => { if (i.isConnected) i.src = i.src; }, [4000, 15000, 40000][n]); return; } /* el servidor limita las peticiones: espera cada vez más */ const s = document.createElement("span"); s.className = "pic"; s.textContent = i.dataset.l; i.replaceWith(s); } if (i.matches?.("video")) i.outerHTML = '<p class="soft">El vídeo no está disponible. Necesita conexión a internet.</p>'; }, true);
const opts = (o, sel, all) => `<option value="">${all}</option>` + Object.entries(o).sort((a, b) => a[1].localeCompare(b[1], "es")).map(([k, v]) => `<option value="${esc(k)}" ${k === sel ? "selected" : ""}>${esc(v)}</option>`).join("");

function found() {
  const w = norm(F.q).split(/\s+/).filter(Boolean);
  const vid = (e) => (DB.nomedia && demo(e.s) ? 0 : 1); // los que tienen demo, primero
  const r = DB.ex.filter((e) => (!F.vid || demo(e.s)) && (!F.t || (F.t === "kb" ? e.q.includes("Kettlebell") : e.ty.includes(F.t))) && (!F.m || e.m.includes(F.m)) && (!F.e || e.q.includes(F.e)) && (!F.l || e.l === F.l) && (!F.fav || S.favs.includes(e.s)) && w.every((x) => e.k.includes(x)));
  if (!w.length) return F.t === "estira" ? r.sort((a, b) => POST.has(b.s) - POST.has(a.s) || vid(a) - vid(b)) : r.sort((a, b) => vid(a) - vid(b));
  const full = w.join(" "), score = (e) => { const n = norm(e.n); return n === full || e.a.some((x) => norm(x) === full) ? -1 : n.startsWith(w[0]) ? 0 : w.every((x) => n.includes(x)) ? 1 : 2; };
  return r.map((e) => [score(e), e]).sort((a, b) => a[0] - b[0] || vid(a[1]) - vid(b[1]) || a[1].n.length - b[1].n.length).map((x) => x[1]);
}
const target = () => (pick === "routine" ? S.routines.find((r) => r.id === editing) : S.active);
function results() {
  const r = found();
  const star = (e) => `<button class="icon star ${S.favs.includes(e.s) ? "on" : ""}" data-a="fav" data-v="${e.s}" aria-pressed="${S.favs.includes(e.s)}" aria-label="Favorito: ${esc(e.n)}">${S.favs.includes(e.s) ? "★" : "☆"}</button>`;
  const add = (e) => { const on = target()?.items.some((i) => i.slug === e.s); return `<button class="btn ${on ? "" : "main"}" data-a="add" data-v="${e.s}" aria-label="${on ? "Ya añadido" : "Añadir"}: ${esc(e.n)}" ${on ? "disabled" : ""}>${on ? "Añadido" : "Añadir"}</button>`; };
  return `<p class="soft">${plural(r.length, "ejercicio", "ejercicios")}</p>` + (r.length ? `<div class="grid2">${r.slice(0, F.n).map((e) => `<div class="tile"><button class="go" data-a="detail" data-v="${e.s}">${pic(e)}<b>${esc(e.n)}</b><span class="soft">${esc(mus(e))}</span>${postTag(e)}</button>${pick ? add(e) : star(e)}</div>`).join("")}</div>` : `<div class="card"><p>Ningún ejercicio coincide. Prueba con otra palabra o quita algún filtro.</p><div><button class="btn" data-a="clear">Quitar filtros</button></div></div>`) + (r.length > F.n ? `<button class="btn wide" data-a="more">Ver más</button>` : "");
}
const typeTiles = () => `<div class="types" role="group" aria-label="Tipo de ejercicio">${[...["fuerza", "resistencia", "fondo", "estira", "boxeo"].map((k) => [k, TYPES[k].n, TYPES[k].img, k]), ["kb", "Pesas rusas", "kettlebell-gorilla-row", "fuerza"]].map(([k, n, img, c]) => `<button class="type c-${c}" data-a="type" data-v="${k}" aria-pressed="${F.t === k}">${S.settings.media ? `<img alt="" src="${BY.get(img).img}">` : ""}<span>${icon(c)}${n}</span></button>`).join("")}</div>`;
const browser = () => `${typeTiles()}<input type="search" id="q" data-f="q" value="${esc(F.q)}" placeholder="Buscar: press banca, squat…" aria-label="Buscar ejercicios" autocomplete="off">
<div class="filters"><select data-f="m" aria-label="Músculo">${opts(DB.muscles, F.m, "Todos los músculos")}</select><select data-f="e" aria-label="Material">${opts(DB.equipment, F.e, "Todo el material")}</select><select data-f="l" aria-label="Nivel">${opts(DB.levels, F.l, "Cualquier nivel")}</select></div>
<label class="sw"><input type="checkbox" data-f="fav" ${F.fav ? "checked" : ""}>Solo favoritos</label>${DB.nomedia ? `<label class="sw"><input type="checkbox" data-f="vid" ${F.vid ? "checked" : ""}>Solo con vídeo</label>` : ""}<div id="res" style="display:grid;gap:12px;grid-template-columns:minmax(0,1fr)">${results()}</div>`;

/* ---------- Pantallas ---------- */
const V = {
  entrenar() {
    if (S.active) return training();
    if (editing) return editor();
    return home();
  },
  diario: () => calendar(), compra: () => compra(), lectura: () => lectura(), mas: () => mas(),
  ejercicios: () => `<header><h1>Ejercicios</h1></header>${browser()}`,
  progreso() {
    if (!S.sessions.length) return `<header><h1>Progreso</h1></header><section class="card"><h2>Aquí verás tu evolución</h2><p>Termina un entreno y aparecerán tus series semanales, tus marcas y el historial.</p><div><a href="#entrenar">Ir a entrenar</a></div></section>`;
    const mon = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
    const w0 = mon(Date.now()), weeks = [];
    for (let k = 7; k >= 0; k--) { const a = new Date(w0); a.setDate(a.getDate() - 7 * k); const b = new Date(a); b.setDate(b.getDate() + 7); weeks.push({ t: +a, ss: S.sessions.filter((s) => s.start >= +a && s.start < +b) }); }
    const cur = weeks[7].ss, by = {};
    cur.forEach((s) => s.items.forEach((i) => BY.get(i.slug).m.forEach((m) => { by[m] = (by[m] || 0) + doneSets(i).length; })));
    const ms = Object.entries(by).filter((x) => x[1]).sort((a, b) => b[1] - a[1]), mx = ms[0]?.[1];
    const used = [...new Set(S.sessions.flatMap((s) => s.items.map((i) => i.slug)))];
    if (!used.includes(chartEx)) chartEx = used[0];
    const se = series(chartEx);
    return `<header><h1>Progreso</h1></header>
${medals()}
<section class="card"><h2>Esta semana</h2><div class="stats"><div><b>${cur.length}</b><span class="soft">${cur.length === 1 ? "entreno" : "entrenos"}</span></div><div><b>${cur.reduce((a, s) => a + nSets(s), 0)}</b><span class="soft">${cur.reduce((a, s) => a + nSets(s), 0) === 1 ? "serie" : "series"}</span></div><div><b>${fmt(cur.reduce((a, s) => a + volume(s), 0), 0)}</b><span class="soft">kg levantados</span></div></div>
${ms.length ? `<h3>Series por músculo principal</h3>${ms.map(([m, n]) => `<div class="mus"><span>${esc(DB.muscles[m])}</span><i style="width:${n / mx * 100}%"></i><span>${n}</span></div>`).join("")}` : ""}</section>
<section class="card"><h2>Series por semana</h2>${bars(weeks.map((w) => ({ l: day(w.t), v: w.ss.reduce((a, s) => a + nSets(s), 0) })))}</section>
<section class="card"><label class="f">Ejercicio<select data-f="chart">${used.map((s) => `<option value="${s}" ${s === chartEx ? "selected" : ""}>${esc(BY.get(s).n)}</option>`).join("")}</select></label><div><h2>${se.label}</h2><p class="soft">${se.unit === "kg" ? "Fórmula de Epley, a partir de tu mejor serie de cada día. Es orientativa." : "Mejor serie de cada día."}</p></div>${line(se)}</section>
<section class="card"><h2>Historial</h2><div>${S.sessions.slice(0, 100).map((s) => `<details><summary>${esc(s.name)} <span class="soft">${day(s.start, { day: "numeric", month: "short", year: "numeric" })} · ${Math.max(1, Math.round((s.end - s.start) / 6e4))} min · ${plural(nSets(s), "serie", "series")}</span></summary><table>${s.items.map((i) => `<tr><td>${esc(BY.get(i.slug).n)}</td><td>${esc(setText(i))}</td></tr>`).join("")}</table><button class="btn text bad" data-a="delSession" data-v="${esc(s.id)}">Borrar entreno</button></details>`).join("")}</div></section>`;
  },
  ajustes: () => `<header><h1>Ajustes</h1></header>
<section class="card"><h2>Preferencias</h2><label class="f">Tu nombre<input data-f="name" maxlength="30" autocomplete="given-name" value="${esc(S.settings.name)}"></label><label class="sw" ${DB.nomedia ? "hidden" : ""}><input type="checkbox" data-f="media" ${S.settings.media ? "checked" : ""}><span>Mostrar imágenes y vídeos<br><span class="soft">Se cargan desde internet y consumen datos.</span></span></label>
<label class="f">Hora a la que entrenas<select data-f="hour">${Array.from({ length: 15 }, (_, i) => i + 8).map((h) => `<option value="${h}" ${h === S.settings.hour ? "selected" : ""}>${h}:00</option>`).join("")}</select></label><label class="f">Peso de tu barra (kg)<input inputmode="decimal" data-f="bar" value="${esc(fmt(S.settings.bar, 2))}"></label><label class="f">Tus pesas rusas, en kg y separadas por espacios<input data-f="kbs" value="${esc(S.settings.kbs.map((x) => fmt(x, 2)).join("  "))}"></label></section>
<section class="card"><h2>Copia de seguridad</h2><p class="soft">Tus datos viven solo en este navegador. Si borras sus datos, se pierden. Guarda una copia de vez en cuando o úsala para pasar a otro dispositivo.</p><div class="row"><button class="btn main" data-a="export">Exportar copia</button><button class="btn" data-a="import">Importar copia</button></div><input type="file" id="file" accept=".json,application/json" hidden></section>
<section class="card"><h2>Créditos</h2><p class="soft">Datos de ejercicios de <a href="https://movekit.com" target="_blank" rel="noopener">MoveKit</a>, con licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noopener">CC BY 4.0</a>. Cambios: datos reducidos al español e inglés y 153 nombres traducidos para esta app. ${DB.nomedia ? "Las demos son vídeos de YouTube de sus autores, reproducidos con el reproductor de YouTube. Las animaciones se abren en la web de MoveKit." : "Los vídeos e imágenes son vistas previas de MoveKit, solo para evaluación, y no están incluidos en esa licencia."}</p></section>`,
};
const setText = (i) => { const t = BY.get(i.slug).time; return doneSets(i).map((x) => { const w = num(x.w), r = x.r + (t ? " " + unit(BY.get(i.slug)) : ""); return w ? `${fmt(w, 2)} kg × ${r}` : t ? r : `${r} reps`; }).join(", "); };

/* ---------- Motivación ---------- */
const GOAL = 3; // días entrenados para que una semana cuente en la racha
const MEDALS = [[1, "Primer entreno"], [5, "5 entrenos"], [10, "10 entrenos"], [25, "25 entrenos"], [50, "50 entrenos"], [100, "100 entrenos"], [200, "200 entrenos"]];
const monday = (t, off = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + off * 7); return d; };
const daysIn = (off) => { const a = +monday(Date.now(), off), b = +monday(Date.now(), off + 1); return new Set(S.sessions.filter((s) => s.start >= a && s.start < b).map((s) => new Date(s.start).toDateString())).size; };
function streak() { let n = daysIn(0) >= GOAL ? 1 : 0; for (let k = -1; daysIn(k) >= GOAL; k--) n++; return n; } // la semana en curso suma, pero nunca rompe la racha
const hey = (t) => (S.settings.name ? `${t}, ${S.settings.name}` : t);
const pickLine = (l) => l[new Date().getDate() % l.length];
function records(ses) { // mejoras frente a cualquier entreno anterior
  const i = S.sessions.indexOf(ses), out = [];
  for (const slug of new Set(ses.items.map((x) => x.slug))) {
    if (BY.get(slug).ty.includes("estira") || BY.get(slug).min) continue;
    const se = series(slug), here = se.pts.find((p) => p.t === ses.start), before = se.pts.filter((p) => p.t < ses.start);
    if (i >= 0 && here && before.length && here.v > Math.max(...before.map((p) => p.v)) + .01) out.push({ n: BY.get(slug).n, v: here.v, d: here.v - Math.max(...before.map((p) => p.v)), u: se.unit });
  }
  return out;
}
function cheer() {
  const h = new Date().getHours(), hi = h < 6 ? "Buenas noches" : h < 13 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
  const d = wkDays()[today()], goal = wkDays().filter((x) => x.t || x.r.length).length, done = daysIn(0), st = streak();
  const doneToday = S.sessions.some((s) => new Date(s.start).toDateString() === new Date().toDateString());
  const line = doneToday ? pickLine(["Lo de hoy ya está hecho. Disfrútalo.", "Trabajo hecho. Ahora agua, comida y a dormir bien.", "Un día más que suma."])
    : d.t ? pickLine(["Hoy hay partido. Calienta bien y a competir.", "Día de pista. Piernas activas y cabeza tranquila.", "Hoy se juega. Lo que haces en el gym se nota aquí."])
    : d.r.length ? pickLine(["Hoy toca gym. Los primeros 7 minutos son los que más cuestan.", "Una serie detrás de otra. Empieza por la primera.", "Lo que entrenes hoy lo notarás en la pista.", "No hace falta un día perfecto, basta con empezar."])
    : pickLine(["Hoy se descansa, y te lo has ganado.", "Descansar también te hace más fuerte."]);
  const left = Math.max(0, goal - done);
  const n = S.settings.name;
  return { sub: n ? `${n}, ${line[0].toLowerCase()}${line.slice(1)}` : line, foot: [done >= goal && goal ? "Semana completa" : `${done} de ${goal} días hechos${done && left ? `, te ${left === 1 ? "queda 1" : "quedan " + left}` : ""}`, st ? `Racha de ${plural(st, "semana", "semanas")}` : ""].filter(Boolean).join(" · "), form: `${S.settings.name ? "" : `<form class="card" id="nameform"><label class="f">¿Cómo te llamas?<input id="nm" autocomplete="given-name" maxlength="30" placeholder="Tu nombre"></label><button class="btn main">Guardar</button></form>`}` };
}
let before = null, party = null;
function celebrate(ses) {
  const t = ses.tpl ? TPL[ses.tpl].t : "", rec = records(ses), n = S.sessions.length, medal = MEDALS.find((m) => m[0] === n), st = streak(), v = volume(ses);
  const title = t === "calienta" ? hey("Listo para jugar") : t === "estira" ? hey("Bien cerrado") : hey(pickLine(["Bien hecho", "Gran trabajo", "Así se hace"]));
  const sub = t === "calienta" ? "Ya estás caliente. A por el partido." : t === "estira" ? "Tu cuerpo te lo agradecerá mañana. Ahora agua y, si te apetece, sauna." : rec.length ? `Hoy has superado ${rec.length === 1 ? "una marca" : rec.length + " marcas"}.` : "Otra sesión en el bolsillo. La constancia es lo que cuenta.";
  const col = ["#a8452a", "#d9e84a", "#34302d", "#d08a6c", "#d9e84a", "#a8452a"];
  open(`<div class="party"><div class="conf" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${col[i % 6]};animation-delay:${(i % 9) * 90}ms;--r:${(i * 67) % 360}deg"></i>`).join("")}</div>
<h2>${esc(title)}</h2><p>${sub}</p>
<div class="stats"><div><b>${nSets(ses)}</b><span class="soft">${nSets(ses) === 1 ? "serie" : "series"}</span></div><div><b>${Math.max(1, Math.round((ses.end - ses.start) / 6e4))}</b><span class="soft">min</span></div>${v ? `<div><b>${fmt(v, 0)}</b><span class="soft">kg levantados</span></div>` : `<div><b>${daysIn(0)}</b><span class="soft">${daysIn(0) === 1 ? "día" : "días"} esta semana</span></div>`}</div>
${rec.length ? `<div class="recs"><h3>Marcas superadas</h3>${rec.map((r) => `<p><span>${esc(r.n)}</span><b>${fmt(r.v)} ${r.u} (+${fmt(r.d)})</b></p>`).join("")}${rec.some((r) => r.u === "kg") ? '<p class="soft">En kg: repetición máxima estimada.</p>' : ""}</div>` : ""}
${medal ? `<p class="medal">${medal[1]}. ${n === 1 ? "El más difícil ya está hecho." : "Medalla conseguida."}</p>` : ""}${st > 1 ? `<p><b>${st} semanas seguidas</b> entrenando.</p>` : ""}
<button class="btn main wide" data-a="close">Seguir</button><button class="btn text" data-a="unfinish">Volver al entreno</button></div>`, title);
}
const medals = () => { const n = S.sessions.length, next = MEDALS.find((m) => m[0] > n); return `<section class="card"><h2>${esc(hey("Tus medallas"))}</h2><div class="medals">${MEDALS.map(([k, l]) => `<div class="${n >= k ? "got" : ""}"><b>${k}</b><span>${n >= k ? "Conseguida" : "Faltan " + (k - n)}</span></div>`).join("")}</div><p class="soft">${next ? `Llevas ${plural(n, "entreno", "entrenos")}. La próxima, a los ${next[0]}.` : "Las tienes todas."} ${streak() ? `Racha actual: ${plural(streak(), "semana", "semanas")}.` : `Entrena ${GOAL} días en una semana para empezar una racha.`}</p></section>`; };

/* ---------- Diario de salud ---------- */
let dOff = 0; // 0 = hoy, -1 = ayer...
const dDate = (off = dOff) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d; };
const dKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dRead = (off = dOff) => S.diary[dKey(dDate(off))] || { food: [], note: "" };
const dEdit = () => (S.diary[dKey(dDate())] ??= { food: [], note: "" });
const dWd = (off = dOff) => (dDate(off).getDay() + 6) % 7;
const monOff = (off) => off - dWd(off);
const wkKey = (off) => dKey(dDate(monOff(off)));
const wkDays = (off = 0) => S.weeks[wkKey(off)] || S.plan?.days || null; // la semana elegida manda sobre el plan
const WEEKS = { lxv: ["L · X · V", [0, 2, 4], [1, 3, 6]], mjv: ["M · J · V", [1, 3, 4], [0, 2, 6]] }; // tenis, gym
function ensureTpl() { // crea las rutinas preparadas que falten y devuelve sus ids
  const id = {};
  for (const [key, t] of Object.entries(TPL)) { if (t.old) continue;
    let r = S.routines.find((x) => x.tpl === key);
    if (!r) { r = { id: uid(), tpl: key, name: t.n, items: t.l.map((x) => item(...x)) }; S.routines.push(r); }
    id[key] = r.id;
  }
  return id;
}
function setDay(off, type) {
  const id = ensureTpl(), days = (S.weeks[wkKey(off)] ??= JSON.parse(JSON.stringify(wkDays(off) || WD.map(() => ({ t: false, r: [] })))));
  const free = [id.g1, id.g2, id.g3].find((g) => !days.some((d, i) => i !== dWd(off) && d.r.includes(g))) || id.g3;
  days[dWd(off)] = type === "tenis" ? { t: true, r: [id.pr, id.po] } : type === "gym" ? { t: false, r: [free] } : { t: false, r: [] };
}
const basePlan = (off) => { S.plan ??= { key: "gym3", days: JSON.parse(JSON.stringify(S.weeks[wkKey(off)])) }; }; // la primera semana que eliges sirve de base para las demás
function weekPick(m) { // m: lunes de la semana, en días desde hoy
  const ty = [0, 1, 2, 3, 4, 5, 6].map((i) => dLoad(m + i)), on = (w) => w[1].every((i) => ty[i] === "tenis") && ty.filter((x) => x === "tenis").length === 3;
  return `<section class="card"><h2>¿Cuándo juegas la semana ${weekNo(dDate(m))}?</h2><div class="row">${Object.entries(WEEKS).map(([k, w]) => `<button class="btn" data-a="wset" data-v="${k}" data-i="${m}" aria-pressed="${on(w)}">Tenis ${w[0]}</button>`).join("")}</div>
<div class="days wp">${ty.map((l, i) => `<button data-a="wday" data-v="${m + i}" aria-label="${WD[i]}: ${dayName[l]}. Cambiar"><b>${i === 2 ? "X" : WD[i][0]}</b>${dayIcon(l)}</button>`).join("")}</div><p class="soft">Toca un día para cambiarlo entre tenis, gym y descanso.</p></section>`;
}
function dLoad(off = dOff) { // qué entreno toca: tenis, gym o descanso
  const d = wkDays(off)?.[dWd(off)]; if (!d) return "descanso";
  return d.t ? "tenis" : d.r.some((id) => byId(id) && !["estira", "calienta"].includes(rType(byId(id)))) ? "gym" : "descanso";
}
const dSessions = (off = dOff) => S.sessions.filter((x) => new Date(x.start).toDateString() === dDate(off).toDateString());
const NM = 5; // ingestas al día
function meals(off = dOff) { // en orden de reloj; i es la posición con la que se guarda
  const w = dWd(off), h = S.settings.hour, load = dLoad(off), hard = load !== "descanso", D = DIETA[w], [sb, sl, sn, pl, pn] = DIETA_CORTA[w];
  const snack = { h: `${h - 1} h`, n: "Merienda", ...(hard ? { l: ["Un plátano", "200 g de queso fresco batido o skyr"], m: ["Merienda nueva, no está en tu hoja. Te da energía para entrenar y proteína."] } : { l: ["200 g de queso fresco batido o skyr", "Opcional: 12-15 pistachos o una fruta"], m: ["Merienda nueva: proteína para mantener músculo mientras pierdes grasa."] }) };
  const first = w < 5 ? [{ ...D[1], i: 1, s: sb }, { i: 5, h: "Media mañana", n: "Bocadillo de " + BOCATA[w][0], l: ["Unos 90 g de pan integral con AOVE", BOCATA[w][1]], s: "Bocadillo de " + BOCATA[w][0] }] : [{ ...D[0], i: 0, s: "Café solo" }, { ...D[1], i: 1, s: sb }];
  const list = [...first, { ...D[2], i: 2, s: sl, p: hard && pl }, { ...snack, i: 4, s: hard ? "Plátano y queso batido" : "Queso batido" }, { ...D[3], h: `${Math.min(23, h + 2)} h`, i: 3, s: sn, p: hard && pn }];
  return h >= 15 ? list : list.map((x) => (x.i === 4 ? { ...x, h: "Antes de entrenar" } : x.i === 3 ? { ...x, h: "Noche" } : x));
}
function diaryWarn() {
  const x = dRead(), out = [], load = dLoad();
  if (x.knee >= 5) out.push("Rodilla cargada: hoy evita saltos y prensa pesada. Si no baja en unos días, que te la vea un fisio.");
  if (x.back >= 5) out.push("Lumbares cargadas: hoy deja el peso muerto y el swing. Si el dolor baja por la pierna o no mejora, consulta.");
  if (x.sleep !== undefined && x.sleep < 6 && load !== "descanso") out.push("Has dormido poco: entrena más suave y quita una serie por ejercicio.");
  return out.map((t) => `<p class="warn">${t}</p>`).join("");
}
function timeline() { // días laborables
  const h = S.settings.hour, l = dLoad(), w = dWd(); if (w > 4 || h < 19) return "";
  const r = [["6 h", "Desayuno en casa"], ["7-15 h", "Trabajo, con el bocadillo a media mañana"], ["15 h", "Comida"], ["16-19 h", `Trabajo, con la merienda a las ${h - 1} h`], ...(l === "descanso" ? [] : [[`${h} h`, l === "tenis" ? "Tenis" : "Gym"]]), [`${Math.min(23, h + 2)} h`, w < 4 ? "Cena. Pasa el bocadillo de mañana a la nevera" : "Cena"]];
  return `<section class="card"><h2>Tu horario</h2><dl class="hours">${r.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></section>`;
}
const sandwiches = () => dWd() !== 6 ? "" : `<section class="card"><h2>Hoy, los 5 bocadillos de la semana</h2><dl class="hours">${BOCATA.map((b, i) => `<dt>${WD[i]}</dt><dd>${b[1]}</dd>`).join("")}</dl><ul class="tipsl">${BOCATA_TIPS.map((x) => `<li>${x}</li>`).join("")}</ul></section>`;
function dayView() {
  const x = dRead(), wd = dWd(), load = dLoad(), did = dSessions(), hard = load !== "descanso", name = { tenis: "Día de tenis", gym: "Día de gym", descanso: "Día de descanso" }[load];
  const rs = (wkDays(dOff)?.[wd].r || []).map(byId).filter(Boolean), t = dOff === 0 ? "Hoy" : dOff === -1 ? "Ayer" : dOff === 1 ? "Mañana" : WD[wd];
  const scale = (f, l) => `<label class="f">${l}<select data-f="dv" data-v="${f}"><option value="">Sin apuntar</option>${Array.from({ length: 11 }, (_, i) => `<option value="${i}" ${x[f] === i ? "selected" : ""}>${i}${i === 0 ? ", nada" : i === 10 ? ", máximo" : ""}</option>`).join("")}</select></label>`;
  const fut = dOff > 0;
  return `<div class="top between"><button class="icon" data-a="dday" data-v="-1" aria-label="Día anterior">←</button><div style="text-align:center"><h2>${t}</h2><p class="soft">${dDate().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</p></div><div class="row" style="gap:0;flex-wrap:nowrap"><button class="icon" data-a="dday" data-v="1" aria-label="Día siguiente">→</button>${X()}</div></div>
<section class="rc c-${load === "gym" ? "fuerza" : load}"><div class="band">${icon(load === "gym" ? "fuerza" : load)}<div><h2>${name}</h2><span>${did.length ? "Hecho: " + esc(did.map((s) => s.name).join(", ")) : rs.length ? esc(rs.map((r) => r.name).join(", ")) : S.plan ? "Recuperar también es entrenar" : "Elige un plan en Entrenar para adaptar la comida"}</span></div></div>
<dl class="fuel">${FUEL(S.settings.hour)[load].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></section>
${timeline()}${sandwiches()}${rs.length ? `<h2>Entreno</h2>${rs.map((r) => `<details class="card rout"><summary>${esc(r.name)} <span class="soft">unos ${mins(r)} min</span></summary><ul>${r.items.map((z) => { const e = BY.get(z.slug); return `<li>${esc(e.n)} <span class="soft">${z.sets} × ${z.reps} ${unit(e)}</span></li>`; }).join("")}</ul></details>`).join("")}${dOff === 0 ? '<a class="btn main" href="#entrenar">Ir a entrenar</a>' : ""}` : ""}
<h2>Qué comer</h2>${wd === 5 ? '<a class="btn" href="#compra">Hoy toca compra: ver la lista</a>' : ""}
${meals().map((c) => { const i = c.i, m = [...(hard && c.c ? [c.c] : []), ...(c.m || [])]; return `<section data-m="${i}" class="card meal ${x.food.includes(i) ? "ate" : ""}"><div class="between"><div><h3>${c.n}</h3><p class="soft">${c.h}</p></div>${fut ? "" : `<button class="check" data-a="ate" data-v="${i}" aria-pressed="${x.food.includes(i)}" aria-label="${c.n}: hecho">✓</button>`}</div><ul>${c.l.map((z) => `<li>${z}</li>`).join("")}</ul>${m.length ? `<div class="adj"><b>Ajuste propuesto</b>${m.map((z) => `<p>${z}</p>`).join("")}</div>` : ""}</section>`; }).join("")}
<details><summary>Consejos de tu hoja</summary><ul class="tipsl">${DIETA_TIPS.map((z) => `<li>${z}</li>`).join("")}</ul></details>
${fut ? '<p class="soft">Podrás apuntar cómo estás cuando llegue el día.</p>' : `<section class="card"><h2>Cómo estás</h2><div id="dwarn">${diaryWarn()}</div>
<div class="between"><div><h3>Agua</h3><p class="soft">${plural(x.water || 0, "vaso", "vasos")} de 250 ml</p></div><div class="row"><button class="btn" data-a="water" data-v="-1" aria-label="Quitar un vaso" ${x.water ? "" : "disabled"}>−</button><button class="btn main" data-a="water" data-v="1" aria-label="Añadir un vaso">+ Vaso</button></div></div>
<div><h3>Energía</h3><div class="energy" role="group" aria-label="Energía, de 1 a 5">${["Muy baja", "Baja", "Normal", "Buena", "Muy buena"].map((l, i) => `<button data-a="energy" data-v="${i + 1}" aria-pressed="${x.energy === i + 1}" aria-label="${l}">${i + 1}</button>`).join("")}</div></div>
<div class="two"><label class="f">Horas de sueño<input inputmode="decimal" data-f="dv" data-v="sleep" value="${x.sleep === undefined ? "" : esc(fmt(x.sleep))}"></label><label class="f">Peso (kg)<input inputmode="decimal" data-f="dv" data-v="kg" value="${x.kg === undefined ? "" : esc(fmt(x.kg))}"></label><label class="f">Cintura (cm)<input inputmode="decimal" data-f="dv" data-v="waist" value="${x.waist === undefined ? "" : esc(fmt(x.waist))}"></label>${scale("knee", "Molestia de rodilla")}${scale("back", "Molestia lumbar")}</div>
<label class="f">Notas<textarea data-f="dnote" rows="3" maxlength="500">${esc(x.note)}</textarea></label></section>`}
<p class="soft">Los ajustes son orientativos y no sustituyen a tu nutricionista. Consúltalos si tomas medicación o tienes alguna enfermedad.</p>`;
}

let calOff = 0, calMode = "sem"; // semanas o meses respecto a hoy
function weekNo(d) { // semana ISO: de lunes a domingo, manda el jueves
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
const offOf = (d) => Math.round((d - dDate(0)) / 864e5);
const dayName = { tenis: "Tenis", gym: "Gym", descanso: "Descanso" };
const dayIcon = (l) => `<span class="chip c-${l === "gym" ? "fuerza" : l}">${icon(l === "gym" ? "fuerza" : l)}</span>`;
function week() {
  const mon = calOff * 7 - dWd(0), days = [0, 1, 2, 3, 4, 5, 6].map((i) => mon + i), M = days.map(meals), h = S.settings.hour;
  const go = (o, i, cls, html, lab) => `<button class="wc ${cls} ${o === 0 ? "hoy" : ""}" data-a="dopen" data-v="${o}" data-i="${i}" aria-label="${WD[dWd(o)]}, ${lab}">${html}</button>`;
  const row = (label, hour, cells) => `<div class="wl"><b>${label}</b>${hour ? `<span>${hour}</span>` : ""}</div>${cells.join("")}`;
  const food = (k, label, hour) => row(label, hour, days.map((o, d) => { const c = M[d].find((x) => x.i === k); if (!c) return '<div class="wc none">–</div>'; const ate = dRead(o).food.includes(c.i); return go(o, c.i, ate ? "ate" : "", `${c.s}${c.p ? `<strong>+ ${c.p}</strong>` : ""}${ate ? "<em>✓</em>" : ""}`, `${label}: ${c.s}${c.p ? " más " + c.p : ""}${ate ? ", hecho" : ""}`); }));
  const train = row("Entreno", `${h} h`, days.map((o) => { const l = dLoad(o), did = dSessions(o).length > 0, r = (wkDays(o)?.[dWd(o)].r || []).map(byId).find((x) => x && !["estira", "calienta"].includes(rType(x))), t = l === "gym" ? r.name.replace(/:.*/, "") : dayName[l]; return go(o, "", "tr c-" + (l === "gym" ? "fuerza" : l), `${icon(l === "gym" ? "fuerza" : l)}<b>${esc(t)}</b>${did ? "<em>✓</em>" : ""}`, `entreno: ${esc(t)}${did ? ", hecho" : ""}`); }));
  const d0 = dDate(days[0]), d6 = dDate(days[6]), f = (d) => day(d);
  return { title: (calOff === 0 ? "Esta semana, " : calOff === 1 ? "Semana que viene, " : "") + `${f(d0)} al ${f(d6)}`, html: `<div class="wg" tabindex="0" role="group" aria-label="Semana con tus ingestas"><div class="wl"></div>${days.map((o) => { const x = dRead(o); return `<button class="wh ${o === 0 ? "hoy" : ""}" data-a="dopen" data-v="${o}">${WD[dWd(o)].slice(0, 3)} ${dDate(o).getDate()}${x.knee >= 5 || x.back >= 5 ? '<em class="k pain" aria-label="Con molestias">!</em>' : ""}</button>`; }).join("")}${food(1, "Desayuno", "6 h")}${food(5, "Bocadillo", "Media mañana")}${food(2, "Comida", "15 h")}${food(4, "Merienda", h >= 15 ? `${h - 1} h` : "")}${h >= 15 ? train : ""}${food(3, "Cena", h >= 15 ? `${Math.min(23, h + 2)} h` : "")}${h >= 15 ? "" : train}</div>
<p class="soft">Desliza para ver los demás días y toca una casilla para abrirla. En color arcilla y con un +, lo que añadiría a tu hoja por entrenar ese día.</p>` };
}
const calTabs = () => `<div class="seg" role="group" aria-label="Vista">${[["sem", "Semana"], ["mes", "Mes"]].map(([k, l]) => `<button data-a="cmode" data-v="${k}" aria-pressed="${calMode === k}">${l}</button>`).join("")}</div>`;
function calendar() {
  if (calMode === "sem") {
    const w = week();
    return `${calTabs()}${court({ m: calOff * 7 - dWd(0), act: "dopen", head: `<div class="between"><div><h1>Semana ${weekNo(dDate(calOff * 7 - dWd(0)))}</h1><p>${w.title}</p></div><div class="row"><button class="icon" data-a="cmon" data-v="-1" aria-label="Semana anterior">←</button><button class="icon" data-a="cmon" data-v="1" aria-label="Semana siguiente">→</button></div></div>` })}${S.weeks[wkKey(calOff * 7 - dWd(0))] ? w.html + weekPick(calOff * 7 - dWd(0)) : weekPick(calOff * 7 - dWd(0)) + w.html}${calOff ? '<button class="btn" data-a="cmon" data-v="0">Volver a esta semana</button>' : ""}${last7()}`;
  }
  const now = dDate(0), first = new Date(now.getFullYear(), now.getMonth() + calOff, 1, 12), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const cell = (i) => {
    const off = offOf(new Date(first.getFullYear(), first.getMonth(), i, 12)), x = dRead(off), l = dLoad(off), did = dSessions(off).length > 0, bad = x.knee >= 5 || x.back >= 5, tot = NM;
    return `<button data-a="dopen" data-v="${off}" class="${off === 0 ? "hoy" : ""}" aria-label="${i}, ${dayName[l]}${did ? ", entreno hecho" : ""}${x.food.length ? `, ${x.food.length} de ${tot} comidas` : ""}${bad ? ", con molestias" : ""}"><b>${i}</b>${dayIcon(l)}<span class="pips">${meals(off).map((m) => `<i class="${x.food.includes(m.i) ? "on" : ""}"></i>`).join("")}</span>${did ? '<em>✓</em>' : ""}${bad ? '<em class="pain">!</em>' : ""}</button>`;
  };
  const title = first.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
  return `${calTabs()}<div class="between"><button class="icon" data-a="cmon" data-v="-1" aria-label="Mes anterior">←</button><h1 class="mon">${title[0].toUpperCase() + title.slice(1)}</h1><button class="icon" data-a="cmon" data-v="1" aria-label="Mes siguiente">→</button></div>
<section class="cal"><div class="dow" aria-hidden="true"><span></span>${WD.map((w, i) => `<span>${i === 2 ? "X" : w[0]}</span>`).join("")}</div><div class="cells">${[...Array(lead).fill("<span></span>"), ...Array.from({ length: n }, (_, i) => cell(i + 1))].map((c, k) => (k % 7 ? "" : `<span class="wn" aria-label="Semana ${weekNo(new Date(first.getFullYear(), first.getMonth(), k - lead + 1, 12))}">${weekNo(new Date(first.getFullYear(), first.getMonth(), k - lead + 1, 12))}</span>`) + c).join("")}</div></section>
<div class="legend">${["gym", "tenis", "descanso"].map((l) => `<span>${dayIcon(l)}${dayName[l]}</span>`).join("")}<span><span class="pips key"><i class="on"></i><i class="on"></i><i></i></span>Ingestas</span><span><em class="k">✓</em>Entrenado</span><span><em class="k pain">!</em>Molestias</span></div>
<p class="soft">Los números de la izquierda son las semanas del año.</p>
${calOff ? '<button class="btn" data-a="cmon" data-v="0">Volver a este mes</button>' : ""}
${last7()}`;
}
const trend = (k) => Object.entries(S.diary).filter((x) => x[1][k]).sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ t: +new Date(d + "T12:00"), v: v[k] }));
const weight = () => { const kg = trend("kg"), cm = trend("waist"); return `${kg.length ? `<section class="card"><h2>Tu peso</h2>${line({ pts: kg, unit: "kg", label: "Peso" })}<p class="soft">Mira la tendencia, no el dato de un día. Entre 0,2 y 0,5 kg menos por semana es un buen ritmo para perder grasa sin perder músculo.</p></section>` : ""}<section class="card"><h2>Tu cintura</h2>${cm.length ? line({ pts: cm, unit: "cm", label: "Cintura" }) : ""}<p class="soft">Mídela cada domingo en ayunas, a la altura del ombligo y sin meter barriga. Apúntala en el día, en «Cómo estás». Los abdominales fortalecen, pero no queman la grasa de esa zona: baja con la comida, la fuerza y moverte más.</p><ul class="tipsl"><li>Camina 30 minutos el día de descanso y 10 o 15 después de comer, si puedes.</li><li>El alcohol, los refrescos y el picoteo son lo primero que conviene recortar.</li><li>Si en 3 o 4 semanas no baja, quita media ración de pan, arroz o patata en la cena de los días sin deporte.</li></ul></section>`; };
const last7 = () => `<section class="card"><h2>Últimos 7 días</h2><table class="wk7"><tr><th>Día</th><th>Comidas</th><th>Agua</th><th>Sueño</th><th>Energía</th><th>Rodilla</th><th>Lumbar</th></tr>${[0, 1, 2, 3, 4, 5, 6].map((k) => { const y = dRead(-k), v = (n) => (n === undefined ? "–" : fmt(n)); return `<tr><td>${WD[dWd(-k)].slice(0, 3)}${dSessions(-k).length ? " ✓" : ""}</td><td>${y.food.length}/${NM}</td><td>${v(y.water)}</td><td>${v(y.sleep)}</td><td>${v(y.energy)}</td><td>${v(y.knee)}</td><td>${v(y.back)}</td></tr>`; }).join("")}</table><p class="soft">✓ Día con entreno registrado.</p></section>${weight()}`;
const openDay = () => { open(dayView(), "Detalle del día"); sheet.dataset.day = "1"; };
function dayRefresh() { save(); if (!sheet.open || !sheet.dataset.day) return render(); const y = sheet.scrollTop, op = [...sheet.querySelectorAll("details")].map((d) => d.open); keep(openDay); sheet.querySelectorAll("details").forEach((d, i) => (d.open = !!op[i])); sheet.scrollTop = y; }

/* ---------- Compra ---------- */
let shopOff = 0, shopEdit = ""; // "", "store" o "price"
const shopMon = () => 7 - dWd(0) + 7 * shopOff; // lunes de la semana que se compra
const shopKey = () => dKey(dDate(shopMon()));
const shopList = () => S.shop.lists[shopKey()] || { done: [], extra: [] };
const shopMut = () => (S.shop.lists[shopKey()] ??= { done: [], extra: [], paid: {}, ticket: {} });
const qty = (n, u) => { if (!u) return ""; if (u === "g") { n = Math.ceil(n / 50) * 50; return n >= 1000 ? fmt(n / 1000, 2) + " kg" : n + " g"; } if (u === "ml") return n >= 1000 ? fmt(n / 1000, 1) + " l" : n + " ml"; n = Math.ceil(n); return n + " " + (n === 1 ? { piezas: "pieza", latas: "lata" }[u] || u : { manojo: "manojos", bote: "botes" }[u] || u); };
const eur = (n) => n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const MEAL = { 1: "desayuno", 2: "comida", 3: "cena", 4: "merienda", 5: "bocadillo" };
function shopItems() {
  const m0 = shopMon(), month = dDate(m0 - 2).getMonth() + 1, sum = {}, use = {};
  const add = (o, i, meal) => { for (const [k, v] of Object.entries(o || {})) { sum[k] = (sum[k] || 0) + v; const t = `${WD[i].slice(0, 3)} ${MEAL[meal]}`; if (!(use[k] ??= []).includes(t)) use[k].push(t); } };
  for (let i = 0; i < 7; i++) {
    const hard = dLoad(m0 + i) !== "descanso";
    for (const k of [1, 5, 2, 3]) { add(NEED[i][k]?.a, i, k); if (hard) add(NEED[i][k]?.e, i, k); }
    add(hard ? { platano: 1, batido: 200 } : { batido: 200, pistacho: 15 }, i, 4);
  }
  return Object.entries(FOOD).filter(([k]) => sum[k]).map(([k, f]) => {
    const sw = f.s?.(month), n = sum[k] * (f.f ? S.shop.people : Math.floor(S.shop.people)), div = f.u === "g" || f.u === "ml" ? 1000 : 1, real = f.u === "g" ? Math.ceil(n / 50) * 50 : Math.ceil(n), mine = S.shop.price[k];
    return { id: k, n: sw?.[0] || f.n, why: [sw?.[1], f.k2?.(month), f.k].filter(Boolean).join(". "), q: qty(n, f.u), units: real / div, est: real / div * (mine ?? f.e ?? 0), mine: mine !== undefined, use: k === "basicos" ? "Toda la semana" : use[k].join(", "), cold: f.c, extra: f.f && S.shop.people % 1 > 0, t: S.shop.store[k] || f.t };
  });
}
function spent(L) { // por tienda manda el total del tique; si no, la suma de lo apuntado
  const its = Object.entries(L.paid || {}), st = (k) => S.shop.store[k] || FOOD[k].t; let sum = L.extra.reduce((a, x) => a + (x.p || 0), 0);
  for (const k of Object.keys(SHOPS)) sum += L.ticket?.[k] ?? its.filter(([i]) => st(i) === k).reduce((a, x) => a + x[1], 0);
  return sum;
}
function compra() {
  const L = { paid: {}, ticket: {}, ...shopList() }, its = shopItems(), m0 = shopMon(), sat = dDate(m0 - 2), done = its.filter((x) => L.done.includes(x.id)).length + L.extra.filter((x) => x.ok).length, tot = its.length + L.extra.length;
  const est = its.filter((x) => x.t !== "des").reduce((a, x) => a + x.est, 0), sp = spent(L), pr = shopEdit === "price";
  const money = (f, v, val, lab) => `<label class="eur"><input inputmode="decimal" data-f="${f}" data-v="${esc(v)}" value="${val ? esc(fmt(val, 2)) : ""}" placeholder="0" aria-label="${esc(lab)}">€</label>`;
  const row = (x) => `<div class="buy ${L.done.includes(x.id) ? "ok" : ""}"><label><input type="checkbox" data-f="buy" data-v="${x.id}" ${L.done.includes(x.id) ? "checked" : ""}><span><b>${x.n}</b><span class="use">${x.use}</span>${x.why ? `<span class="soft">${x.why}</span>` : ""}${x.cold ? '<span class="chiptext c-calienta">Congela al llegar</span>' : ""}</span></label>${shopEdit === "store" ? `<select data-f="store" data-v="${x.id}" aria-label="Tienda para ${x.n}">${Object.entries(SHOPS).map(([k, n]) => `<option value="${k}" ${k === x.t ? "selected" : ""}>${n.split(/[:,]/)[0]}</option>`).join("")}</select>` : pr ? money("paid", x.id, L.paid[x.id], "Pagado por " + x.n) : `<span class="qp"><strong>${x.q}</strong>${L.paid[x.id] ? `<span>${eur(L.paid[x.id])}</span>` : x.est ? `<span>≈ ${eur(x.est)}</span>` : ""}</span>`}</div>`;
  const past = Object.entries(S.shop.lists).map(([k, l]) => [k, spent({ paid: {}, ticket: {}, ...l })]).filter((x) => x[1]).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
  return `<div class="between"><button class="icon" data-a="smove" data-v="-1" aria-label="Semana anterior">←</button><div style="text-align:center"><h1 class="mon">Compra</h1><p class="soft">Sábado ${day(sat)}, para la semana ${weekNo(dDate(m0))}<br>del ${day(dDate(m0))} al ${day(dDate(m0 + 6))}</p></div><button class="icon" data-a="smove" data-v="1" aria-label="Semana siguiente">→</button></div>
${weekPick(m0)}
<section class="card"><div class="stats two2"><div><b>≈ ${fmt(est, 0)} €</b><span class="soft">estimado</span></div><div><b>${sp ? eur(sp) : "–"}</b><span class="soft">pagado</span></div></div><div class="between"><b>${done} de ${tot} en el carro</b><label class="ppl">Raciones<select data-f="people">${[1, 1.5, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${n === S.shop.people ? "selected" : ""}>${fmt(n)}</option>`).join("")}</select></label></div><div class="load"><i style="width:${tot ? 100 * done / tot : 0}%"></i></div>
${S.shop.people % 1 ? '<p class="soft">La media ración extra es solo de lo que se congela o se guarda. Lo fresco, como ensaladas y fruta, va para una persona.</p>' : ""}
<div class="row"><button class="btn ${pr ? "main" : ""}" data-a="sedit" data-v="price" aria-pressed="${pr}">${pr ? "Listo" : "Apuntar precios"}</button><button class="btn" data-a="sedit" data-v="store" aria-pressed="${shopEdit === "store"}">${shopEdit === "store" ? "Listo" : "Cambiar tiendas"}</button><button class="btn" data-a="sshare">Compartir</button></div>${pr ? '<p class="soft">Con el tique en la mano, escribe lo que has pagado por cada producto, o solo el total de cada tienda. La próxima estimación usará tus precios.</p>' : ""}</section>
${Object.entries(SHOPS).map(([k, n]) => { const l = its.filter((x) => x.t === k), e = l.reduce((a, x) => a + x.est, 0), p = L.ticket[k] ?? l.reduce((a, x) => a + (L.paid[x.id] || 0), 0); return l.length ? `<section class="card shop"><div class="between"><h2>${n}</h2>${pr ? money("ticket", k, L.ticket[k], "Total del tique de " + n) : k === "des" ? "" : `<span class="soft">${p ? eur(p) : "≈ " + eur(e)}</span>`}</div>${pr ? '<p class="soft">Arriba, el total del tique. Debajo, cada producto si quieres detallarlo.</p>' : ""}<div>${l.map(row).join("")}</div></section>` : ""; }).join("")}
<section class="card shop"><h2>Otras cosas</h2>${L.extra.length ? `<div>${L.extra.map((x) => `<div class="buy ${x.ok ? "ok" : ""}"><label><input type="checkbox" data-f="buyx" data-v="${esc(x.id)}" ${x.ok ? "checked" : ""}><span><b>${esc(x.n)}</b></span></label>${pr ? money("paidx", x.id, x.p, "Pagado por " + x.n) : `${x.p ? `<strong>${eur(x.p)}</strong>` : ""}<button class="icon" data-a="sdel" data-v="${esc(x.id)}" aria-label="Quitar ${esc(x.n)}">×</button>`}</div>`).join("")}</div>` : ""}<form id="extraform" class="addx"><input aria-label="Añadir a la lista" placeholder="Por ejemplo, papel de cocina" maxlength="60" autocomplete="off"><button class="btn main">Añadir</button></form></section>
${past.length ? `<section class="card"><h2>Gasto por semana</h2><table>${past.map(([k, v]) => { const d = new Date(k + "T12:00"); return `<tr><td>Semana ${weekNo(d)}, ${day(d)}</td><td style="text-align:right">${eur(v)}</td></tr>`; }).join("")}</table></section>` : ""}
<p class="soft">Los precios con ≈ son una estimación propia, no los de cada tienda, hasta que apuntes los tuyos. El estimado no incluye la despensa.</p>`;
}

/* ---------- Lectura ---------- */
let bookYear = new Date().getFullYear();
const SPINE = ["#a8452a", "#34302d", "#5f6d45", "#8f6425", "#6f3b2c", "#46585f", "#74634e"];
const stars = (n) => (n ? `<span class="stars" aria-label="${n} de 5">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>` : "");
function lectura() {
  const read = S.books.filter((b) => b.st === "leido" && b.end.startsWith(String(bookYear))).sort((a, b) => b.end.localeCompare(a.end)), goal = S.settings.goal, pg = read.reduce((a, b) => a + b.pages, 0);
  const now = S.books.filter((b) => b.st === "leyendo"), want = S.books.filter((b) => b.st === "quiero"), nod = S.books.filter((b) => b.st === "leido" && !b.end), cur = bookYear === new Date().getFullYear();
  const line = (b) => `<button class="bk" data-a="bedit" data-v="${esc(b.id)}"><span><b>${esc(b.t)}</b><span class="soft">${[esc(b.a), b.end ? day(b.end + "T12:00") : ""].filter(Boolean).join(" · ")}</span></span>${stars(b.rate)}</button>`;
  return `<div class="between"><h1>Lectura</h1><button class="btn main" data-a="bnew">Añadir libro</button></div>
<section class="card"><div class="between"><button class="icon" data-a="byear" data-v="-1" aria-label="Año anterior">←</button><h2>${bookYear}</h2><button class="icon" data-a="byear" data-v="1" aria-label="Año siguiente">→</button></div>
<div class="stats"><div><b>${read.length}</b><span class="soft">${read.length === 1 ? "libro leído" : "libros leídos"}</span></div><div><b>${fmt(pg)}</b><span class="soft">páginas</span></div><div><b>${Math.max(0, goal - read.length)}</b><span class="soft">para tu meta</span></div></div>
<div class="load"><i style="width:${Math.min(100, 100 * read.length / goal)}%"></i></div>
${read.length ? `<div class="shelf" role="img" aria-label="Estantería con ${plural(read.length, "libro", "libros")}">${read.slice().reverse().map((b, i) => `<i style="background:${SPINE[i % 7]};height:${Math.round(84 + Math.min(36, b.pages / 18))}px;width:${Math.round(24 + Math.min(16, b.pages / 50))}px"><span>${esc(b.t)}</span></i>`).join("")}</div>` : `<p class="soft">${cur || bookYear > new Date().getFullYear() ? "Cada libro que termines aparecerá aquí, en tu estantería." : "No hay libros apuntados este año."}</p>`}
<label class="ppl">Meta de libros al año<input inputmode="numeric" data-f="goal" value="${goal}"></label></section>
${now.length ? `<h2>Leyendo ahora</h2>${now.map((b) => `<section class="card"><div><h3>${esc(b.t)}</h3><p class="soft">${esc(b.a)}</p></div>${b.pages ? `<div class="load"><i style="width:${Math.min(100, 100 * b.page / b.pages)}%"></i></div>` : ""}<label class="ppl">Página<input inputmode="numeric" data-f="bpage" data-v="${esc(b.id)}" value="${b.page || ""}">${b.pages ? `<span>de ${b.pages}</span>` : ""}</label><div class="row"><button class="btn main" data-a="bdone" data-v="${esc(b.id)}">Lo he terminado</button><button class="btn" data-a="bedit" data-v="${esc(b.id)}">Editar</button></div></section>`).join("")}` : ""}
${read.length ? `<h2>Leídos en ${bookYear}</h2><div class="list">${read.map(line).join("")}</div>` : ""}
${nod.length ? `<h2>Leídos, sin fecha</h2><div class="list">${nod.map(line).join("")}</div>` : ""}
${want.length ? `<h2>Quiero leer</h2><div class="list">${want.map(line).join("")}</div>` : ""}`;
}
function bookForm(b) {
  const n = !b.id, v = (k) => esc(b[k] || "");
  open(`<div class="top between"><h2>${n ? "Añadir libro" : "Editar libro"}</h2>${X()}</div><form id="bookform" class="stack" data-v="${esc(b.id || "")}"><label class="f">Título<input name="t" required maxlength="120" autocomplete="off" value="${v("t")}"></label><label class="f">Autor o autora<input name="a" maxlength="80" autocomplete="off" value="${v("a")}"></label>
<div class="two"><label class="f">Estado<select name="st">${[["leyendo", "Leyendo ahora"], ["leido", "Leído"], ["quiero", "Quiero leer"]].map(([k, l]) => `<option value="${k}" ${b.st === k ? "selected" : ""}>${l}</option>`).join("")}</select></label><label class="f">Páginas<input name="pages" inputmode="numeric" value="${v("pages")}"></label><label class="f">Terminado el<input name="end" type="date" value="${v("end")}"></label><label class="f">Valoración<select name="rate"><option value="0">Sin valorar</option>${[5, 4, 3, 2, 1].map((x) => `<option value="${x}" ${b.rate === x ? "selected" : ""}>${"★".repeat(x)}</option>`).join("")}</select></label></div>
<label class="f">Notas<textarea name="note" rows="3" maxlength="500">${v("note")}</textarea></label><button class="btn main wide">Guardar</button>${n ? "" : `<button type="button" class="btn text bad" data-a="bdel" data-v="${esc(b.id)}">Borrar libro</button>`}</form>`, n ? "Añadir libro" : "Editar libro");
}
const mas = () => `<header><h1>Más</h1></header><div class="list">${NAV.filter((x) => x[3]).map(([k, l, p]) => `<a class="mlink" href="#${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${l}<span aria-hidden="true">›</span></a>`).join("")}</div>`;

/* ---------- Semana ---------- */
let selDay = null, tdays = null;
const today = () => (new Date().getDay() + 6) % 7;
const rType = (r) => { if (r.tpl) return TPL[r.tpl].t; const c = {}; r.items.forEach((i) => { const t = BY.get(i.slug).ty[0] || "fuerza"; c[t] = (c[t] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || "fuerza"; };
const mins = (r) => Math.max(1, Math.round(r.items.reduce((a, i) => { const e = BY.get(i.slug); return a + i.sets * ((e.min ? i.reps * 60 : e.time ? i.reps : i.reps * 4) * (e.u && !e.min ? 2 : 1) + i.rest) + (e.time || rType(r) === "calienta" ? 15 : 45); }, 0) / 60)); // incluye cambiar de ejercicio
const film = (r) => r.items.length ? `<div class="film" tabindex="0" role="group" aria-label="Ejercicios de ${esc(r.name)}">${r.items.map((i) => { const e = BY.get(i.slug); return `<button data-a="detail" data-v="${e.s}">${pic(e)}<span>${esc(e.n)}</span><small>${i.sets} × ${i.reps} ${unit(e)}</small></button>`; }).join("")}</div>` : `<p class="soft pad">${r.items.length ? esc(r.items.map((i) => BY.get(i.slug).n).join(", ")) : "Todavía sin ejercicios"}</p>`;
const rCard = (r, day) => `<section class="rc c-${rType(r)}"><div class="band">${icon(rType(r))}<div><h2>${esc(r.name || "Rutina sin nombre")}</h2><span>${TYPES[rType(r)].n} · unos ${mins(r)} min</span></div></div>${r.tpl && TPL[r.tpl].tip ? `<p class="pad tip">${TPL[r.tpl].tip}</p>` : ""}${film(r)}<div class="row pad"><button class="btn main" data-a="start" data-v="${esc(r.id)}" ${r.items.length ? "" : "disabled"}>Empezar</button><button class="btn" data-a="edit" data-v="${esc(r.id)}">Editar</button>${day == null ? "" : `<button class="btn text" data-a="unplan" data-v="${esc(r.id)}" aria-label="Quitar ${esc(r.name)} de este día">Quitar del día</button>`}</div></section>`;
const dayTypes = (d, get) => { const t = [...d.r.map(get).filter(Boolean)]; if (d.t) { t.splice(t[0] === "calienta" ? 1 : 0, 0, "tenis"); t.push("sauna"); } return t.length ? t : ["descanso"]; };
const chips = (t) => t.map((k) => `<span class="chip c-${k}">${icon(k)}</span>`).join("");
const byId = (id) => S.routines.find((r) => r.id === id);
function planner() {
  tdays ??= S.plan ? S.plan.days.flatMap((d, i) => (d.t ? [i] : [])) : [1, 3, 5];
  return `<div><h3>¿Qué días juegas a tenis?</h3><div class="days pickd">${WD.map((w, i) => `<button data-a="tday" data-v="${i}" aria-pressed="${tdays.includes(i)}" aria-label="${w}">${w.slice(0, 1) === "M" && i === 2 ? "X" : w[0]}${icon("tenis")}</button>`).join("")}</div></div>
${tdays.length === 7 ? '<p class="soft">Sin ningún día libre no queda hueco para descansar. Conviene dejar al menos uno.</p>' : ""}
${Object.entries(PLANS).map(([k, p]) => `<section class="pc"><h2>${p.n}</h2><p class="soft">${p.d}</p><div class="days mini">${layout(k, tdays).map((d, i) => { const t = dayTypes(d, (x) => TPL[x].t); return `<div role="img" aria-label="${WD[i]}: ${t.map((x) => TYPES[x].n).join(", ")}"><b>${i === 2 ? "X" : WD[i][0]}</b>${chips(t)}</div>`; }).join("")}</div><button class="btn main" data-a="plan" data-v="${k}" aria-label="Usar el plan ${p.n}">Usar este plan</button></section>`).join("")}
<div class="legend">${Object.entries(TYPES).map(([k, t]) => `<span><span class="chip c-${k}">${icon(k)}</span>${t.n}</span>`).join("")}</div>`;
}
const BALL = '<svg class="mk ball" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#d9e84a"/><path d="M12 23A11 11 0 0 0 21.500 6.500 13 13 0 0 1 4.500 20 11 11 0 0 0 12 23z" fill="#b9c92f"/><path d="M4.500 4.500c4.500 3.500 4.500 11.500 0 15M19.500 4.500c-4.500 3.500-4.500 11.500 0 15" fill="none" stroke="#fff" stroke-width="1.6"/></svg>';
const BELL = '<svg class="mk bell" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.200 11a5 5 0 1 1 7.600 0" fill="none" stroke="#211c19" stroke-width="3"/><path d="M8 9.500h8a7 7 0 0 1 1 12H7a7 7 0 0 1 1-12z" fill="#211c19"/><path d="M7.500 13.500a4.500 4.500 0 0 0-1.200 4" fill="none" stroke="#7a6f69" stroke-width="1.4" stroke-linecap="round"/></svg>';
const MARK = { tenis: BALL, gym: BELL, descanso: '<i class="mk mark"></i>' };
/* Pista de tierra vista desde arriba, con la semana encima. m: lunes, en días desde hoy */
function court({ m, title, sub, foot, act, sel, head = "" }) {
  return `<section class="court"><div class="ct">${head || `<h1>${title}</h1>`}${sub ? `<p>${esc(sub)}</p>` : ""}</div>
<div class="cf"><svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect x=".4" y="1" width="99.200" height="98"/><path d="M0 13h100M0 87h100M23 13v74M77 13v74M23 50h54"/><path class="net" d="M50-4v108"/></svg>
<div class="cd">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const o = m + i, l = dLoad(o), did = dSessions(o).length > 0; return `<button data-a="${act}" data-v="${act === "day" ? i : o}" class="${o === 0 ? "hoy" : ""}" ${act === "day" ? `aria-pressed="${i === sel}"` : ""} aria-label="${WD[i]}: ${dayName[l]}${did ? ", hecho" : ""}">${MARK[l]}<span>${i === 2 ? "X" : WD[i][0]}<b>${dDate(o).getDate()}</b></span><em>${did ? "✓" : ""}</em></button>`; }).join("")}</div></div>
${foot ? `<p class="cfoot">${foot}</p>` : ""}</section>`;
}
function home() {
  const own = `<div class="between"><h2>Todas mis rutinas</h2></div>${S.routines.map((r) => rCard(r)).join("")}<div class="row"><button class="btn" data-a="new">Nueva rutina</button><button class="btn" data-a="free">Entreno libre</button></div>`;
  if (!S.plan) return `<header><h1>Prepara tu semana</h1><p class="soft">Elige un plan. Se reparte solo alrededor de tus días de tenis.</p></header>${planner()}${own}`;
  const n = selDay ?? today(), d = wkDays()[n];
  const rs = d.r.map(byId).filter(Boolean), other = S.routines.filter((r) => !d.r.includes(r.id));
  const pre = rs.filter((r) => d.t && rType(r) === "calienta");
  const ch = cheer();
  return `${court({ m: -today(), title: n === today() ? "Hoy, " + WD[n].toLowerCase() : WD[n], sub: ch.sub, foot: ch.foot, act: "day", sel: n })}${ch.form}<div class="row"><button class="btn" data-a="planner">Cambiar plan</button><a class="btn" href="#diario">Cambiar días de tenis</a></div>
${pre.map((r) => '<h2 class="when">Antes del partido</h2>' + rCard(r, n)).join("")}
${d.t ? `<section class="band solo c-tenis">${icon("tenis")}<div><h2>Día de tenis</h2><span>${rs.some((r) => !["estira", "calienta"].includes(rType(r))) ? "Juega primero y entrena después, con pesos cómodos." : "Calienta antes de jugar y estira al terminar."}</span></div></section>` : ""}
${!d.t && !rs.length ? `<section class="band solo c-descanso">${icon("descanso")}<div><h2>Descanso</h2><span>Recuperar también es entrenar. Un paseo es suficiente.</span></div></section>` : ""}
${rs.filter((r) => !pre.includes(r)).map((r) => (d.t && rType(r) === "estira" ? '<h2 class="when">Después del partido</h2>' : "") + rCard(r, n)).join("")}
${d.t ? `<section class="rc c-sauna"><div class="band">${icon("sauna")}<div><h2>Sauna</h2><span>Al final, después de estirar y beber</span></div></div><ul class="pad"><li>Bebe agua y espera a que baje el pulso antes de entrar.</li><li>De 10 a 15 minutos, y sal antes si te mareas.</li><li>Dentro, solo movimientos suaves de cuello, hombros y muñecas, sentado.</li><li>Sal despacio y vuelve a beber.</li></ul></section>` : ""}
${other.length ? `<label class="f">Añadir una rutina a este día<select data-f="toDay"><option value="">Elige una rutina</option>${other.map((r) => `<option value="${esc(r.id)}">${esc(r.name || "Rutina sin nombre")}</option>`).join("")}</select></label>` : ""}
<details><summary>Todas mis rutinas</summary><div class="stack">${own.replace('<div class="between"><h2>Todas mis rutinas</h2></div>', "")}</div></details>`;
}
const KBC = { 4: "#8fa3b0", 6: "#8fa3b0", 8: "#e58ab0", 12: "#2f6fd6", 16: "#f0b90b", 20: "#7b4bb3", 24: "#1f8f4d", 28: "#e0701a", 32: "#c8202f" };
function kbRow(n) {
  const i = S.active.items[n]; if (!BY.get(i.slug).q.includes("Kettlebell")) return "";
  const k = i.sets.findIndex((x) => !x.done); if (k < 0) return "";
  const cur = num(i.sets[k].w || hint(i, k).w);
  return `<div class="kbs" role="group" aria-label="Elige tu pesa rusa">${S.settings.kbs.map((w) => `<button data-a="kb" data-i="${n}" data-v="${w}" aria-pressed="${w === cur}" aria-label="${fmt(w)} kilos"><svg viewBox="0 0 24 24" aria-hidden="true" style="color:${KBC[w] || "#8a929c"}">${TYPES.fuerza.i}</svg>${fmt(w)}</button>`).join("")}</div>`;
}

function editor() {
  const r = S.routines.find((x) => x.id === editing); if (!r) { editing = null; return V.entrenar(); }
  return `<div class="between"><h1>Editar rutina</h1><button class="btn main" data-a="doneEdit">Listo</button></div>
<label class="f">Nombre<input data-f="rname" value="${esc(r.name)}" placeholder="Por ejemplo, Pierna"></label>
${r.items.map((i, n) => { const e = BY.get(i.slug); return `<section class="card"><div class="between"><h2>${esc(e.n)}</h2><div class="row" style="gap:0;flex-wrap:nowrap"><button class="icon" data-a="up" data-v="${n}" aria-label="Subir ${esc(e.n)}" ${n ? "" : "disabled"}>↑</button><button class="icon" data-a="down" data-v="${n}" aria-label="Bajar ${esc(e.n)}" ${n < r.items.length - 1 ? "" : "disabled"}>↓</button><button class="icon" data-a="rm" data-v="${n}" aria-label="Quitar ${esc(e.n)}">×</button></div></div>
<div class="item3" style="grid-template-columns:repeat(3,minmax(0,1fr))"><label class="f">Series<input inputmode="numeric" data-f="sets" data-i="${n}" value="${i.sets}"></label><label class="f">${Unit(e)}<input inputmode="numeric" data-f="reps" data-i="${n}" value="${i.reps}"></label><label class="f">Descanso (s)<input inputmode="numeric" data-f="resto" data-i="${n}" value="${i.rest}"></label></div></section>`; }).join("")}
<button class="btn wide ${r.items.length ? "" : "main"}" data-a="pick" data-v="routine">Añadir ejercicios</button><div><button class="btn text bad" data-a="delRoutine">Borrar rutina</button></div>`;
}

function training() {
  const a = S.active;
  return `<div class="between"><div><h1>${esc(a.name)}</h1><p class="soft" id="elapsed"></p></div><button class="btn main" data-a="finish">Terminar</button></div>${a.tpl && TPL[a.tpl].tip ? `<p class="soft">${TPL[a.tpl].tip}</p>` : ""}
${a.items.map((i, n) => {
    const e = BY.get(i.slug), p = last(i.slug), ps = p ? doneSets(p) : [];
    const next = i.sets.findIndex((x) => !x.done), now = n === a.items.findIndex((z) => z.sets.some((x) => !x.done)), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    return `<section class="card ${now ? "now" : ""}">${now && S.settings.media ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" muted loop playsinline ${still ? "controls" : "autoplay"} aria-label="Demostración de ${esc(e.n)}"></video>` : now ? demoBox(e) : ""}<div class="between"><button class="go" data-a="detail" data-v="${e.s}" style="border:0;background:none;padding:0;display:flex;gap:12px;align-items:center;text-align:left">${now && S.settings.media ? "" : pic(e)}<span><h2>${esc(e.n)}</h2><span class="soft">${ps.length ? `Última vez: ${esc(setText(p))}` : `Objetivo: ${i.reps} ${unit(e)}`}</span></span></button><button class="icon" data-a="rmActive" data-v="${n}" aria-label="Quitar ${esc(e.n)}">×</button></div>
<div class="sets"><div class="set head"><span>Serie</span><span>kg</span><span>${Unit(e)}</span><span>Hecha</span></div>
${i.sets.map((x, k) => { const h = hint(i, k, ps); return `<div class="set ${x.done ? "done" : ""}"><span>${k + 1}</span><input inputmode="decimal" data-f="w" data-i="${n}" data-k="${k}" value="${esc(x.w)}" placeholder="${esc(h.w || "0")}" aria-label="Kilos, serie ${k + 1}, ${esc(e.n)}"><input inputmode="numeric" data-f="r" data-i="${n}" data-k="${k}" value="${esc(x.r)}" placeholder="${esc(h.r)}" aria-label="${Unit(e)}, serie ${k + 1}, ${esc(e.n)}"><button class="check" data-a="done" data-i="${n}" data-k="${k}" aria-pressed="${x.done}" aria-label="Serie ${k + 1} hecha, ${esc(e.n)}">✓</button></div>`; }).join("")}</div>
${e.time && next >= 0 ? `<button class="btn main wide" data-a="work" data-i="${n}" data-k="${next}">Iniciar ${e.s === "shadow-boxing" ? "asalto" : "serie"} ${next + 1}</button>` : ""}${kbRow(n)}
<div data-plates="${n}">${platesFor(n)}</div>
<div class="row">${DB.nomedia && demo(e.s) ? (now ? "" : `<button class="btn" data-a="detail" data-v="${e.s}" aria-label="Ver demo: ${esc(e.n)}">▶ Ver demo</button>`) : !S.settings.media ? `<a class="btn vlink" href="https://movekit.com/exercises/${e.s}" target="_blank" rel="noopener">▶ Ver vídeo</a>` : !now ? `<button class="btn" data-a="detail" data-v="${e.s}" aria-label="Ver vídeo: ${esc(e.n)}">▶ Ver vídeo</button>` : ""}<button class="btn text" data-a="addSet" data-v="${n}" aria-label="Añadir serie">+ Serie</button>${i.sets.length > 1 ? `<button class="btn text" data-a="rmSet" data-v="${n}" aria-label="Quitar la última serie">− Serie</button>` : ""}</div></section>`;
  }).join("")}
<button class="btn wide ${a.items.length ? "" : "main"}" data-a="pick" data-v="active">Añadir ejercicio</button><div><button class="btn text bad" data-a="discard">Descartar entreno</button></div>`;
}
function hint(i, k, ps = doneSets(last(i.slug) || { sets: [] })) {
  const prev = i.sets.slice(0, k).filter((x) => x.done).pop(), o = ps[k] || ps[ps.length - 1];
  return { w: ps[k]?.w ?? prev?.w ?? o?.w ?? "", r: ps[k]?.r || o?.r || String(i.reps) };
}
function platesFor(n) {
  const i = S.active.items[n]; if (!BY.get(i.slug).q.includes("Barbell")) return "";
  const k = i.sets.findIndex((x) => !x.done); if (k < 0) return "";
  return plates(num(i.sets[k].w || hint(i, k).w));
}

/* ---------- Gráficos ---------- */
function ticks(max) { const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw || 1)); const step = Math.max(1, [1, 2, 5, 10].map((x) => x * p).find((x) => x >= raw)); const t = []; for (let v = 0; v < max + step; v += step) t.push(v); return t; }
const chartW = () => Math.max(280, Math.min(696, $("#view").clientWidth - 64)); // 1 unidad = 1 px, texto legible en móvil
function bars(d) {
  const W = chartW(), H = 210, L = 34, B = 26, T = 18, t = ticks(Math.max(3, ...d.map((x) => x.v))), top = t[t.length - 1], y = (v) => T + (H - T - B) * (1 - v / top), bw = (W - L) / d.length;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="Series por semana, últimas 8 semanas">${t.map((v) => `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("")}
${d.map((p, i) => { const x = L + i * bw + bw / 2, h = y(0) - y(p.v), r = Math.min(4, h); return `<rect class="hit" tabindex="0" role="img" aria-label="Semana del ${p.l}: ${p.v} series" data-tip="${p.v} series" data-sub="Semana del ${p.l}" x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}"/>${p.v ? `<path class="mark" pointer-events="none" d="M${x - 12} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${24 - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : ""}${i === d.length - 1 && p.v ? `<text class="v" x="${x}" y="${y(p.v) - 6}" text-anchor="middle">${p.v}</text>` : ""}<text x="${x}" y="${H - 6}" text-anchor="middle">${i % 2 ? p.l : ""}</text>`; }).join("")}</svg>`;
}
function line({ pts, unit, label }) {
  if (!pts.length) return `<p>Todavía no hay series con datos suficientes.</p>`;
  const show = pts.slice(-30), W = chartW(), H = 220, L = 44, R = 66, B = 26, T = 14;
  const vs = show.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), raw = Math.max(hi - lo, hi * .1, 1) / 3, p10 = 10 ** Math.floor(Math.log10(raw)), st = Math.max(1, [1, 2, 5, 10].map((x) => x * p10).find((x) => x >= raw));
  const a = Math.max(0, Math.floor(lo / st) * st - st), t = []; for (let v = a; v < hi + st; v += st) t.push(v);
  const b = t[t.length - 1], y = (v) => T + (H - T - B) * (1 - (v - a) / (b - a)), t0 = show[0].t, dt = show[show.length - 1].t - t0;
  const x = (p) => dt ? L + 8 + (W - L - R - 8) * (p.t - t0) / dt : (L + W - R) / 2, end = show[show.length - 1];
  const edge = (i) => i < 0 ? L : i >= show.length - 1 ? W - R + 12 : (x(show[i]) + x(show[i + 1])) / 2;
  const f = (v) => `${fmt(v)} ${unit}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${label}">${t.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join("")}
<path class="ln" d="M${show.map((p) => `${x(p)} ${y(p.v)}`).join("L")}"/><line id="cross" y1="${T}" y2="${H - B}" stroke="var(--soft)" visibility="hidden"/>
${show.map((p, i) => `<circle class="dot" cx="${x(p)}" cy="${y(p.v)}" r="5"/>`).join("")}
${show.map((p, i) => `<rect class="hit" tabindex="0" role="img" aria-label="${day(p.t)}: ${f(p.v)}" data-tip="${f(p.v)}" data-sub="${day(p.t)}" data-x="${x(p)}" x="${edge(i - 1)}" width="${Math.max(1, edge(i) - edge(i - 1))}" y="${T}" height="${H - T - B}"/>`).join("")}
<text class="v" x="${x(end) + 10}" y="${y(end.v) + 4}">${f(end.v)}</text><text x="${x(show[0])}" y="${H - 6}" text-anchor="${dt ? "start" : "middle"}">${day(t0)}</text>${dt ? `<text x="${x(end)}" y="${H - 6}" text-anchor="end">${day(end.t)}</text>` : ""}</svg>
<details><summary>Ver como tabla</summary><table><tr><th>Fecha</th><th>${label}</th></tr>${pts.slice().reverse().map((p) => `<tr><td>${day(p.t, { day: "numeric", month: "short", year: "numeric" })}</td><td>${f(p.v)}</td></tr>`).join("")}</table></details>`;
}
function tip(ev) {
  const h = ev.target.closest?.("[data-tip]"), t = $("#tip"), c = $("#cross"); if (c) c.setAttribute("visibility", "hidden");
  t.hidden = !h; if (!h) return;
  t.replaceChildren(Object.assign(document.createElement("b"), { textContent: h.dataset.tip }), h.dataset.sub);
  const r = h.getBoundingClientRect(); let cx = r.left + r.width / 2;
  if (h.dataset.x && c) { c.setAttribute("x1", h.dataset.x); c.setAttribute("x2", h.dataset.x); c.setAttribute("visibility", "visible"); cx = c.getBoundingClientRect().left; }
  t.style.left = Math.min(innerWidth - 80, Math.max(80, cx)) + "px"; t.style.top = Math.max(50, ev.clientY || r.top + 40) + "px";
}
["pointermove", "pointerdown", "focusin"].forEach((n) => document.addEventListener(n, tip));

/* ---------- Ficha y selector ---------- */
const sheet = $("#sheet");
function open(html, label) { sheet.innerHTML = `<div class="sheet">${html}</div>`; sheet.setAttribute("aria-label", label); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; document.body.style.overflow = "hidden"; }
sheet.addEventListener("close", () => { sheet.innerHTML = ""; delete sheet.dataset.day; document.body.style.overflow = ""; if (pick) { pick = null; F = { ...F, q: "", n: 40 }; } render(); });
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
const X = (back) => `<button class="icon" data-a="${back ? "back" : "close"}" aria-label="${back ? "Volver a la lista" : "Cerrar"}">${back ? "←" : "×"}</button>`;
function detail(s) {
  const e = BY.get(s), fav = S.favs.includes(s), se = series(s), best = se.pts.length ? Math.max(...se.pts.map((p) => p.v)) : 0, p = last(s);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  open(`<div class="top between"><h2>${esc(e.n)}</h2>${X(!!pick)}</div>
${S.settings.media ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" muted loop playsinline controls ${still ? "" : "autoplay"} aria-label="Demostración de ${esc(e.n)}"></video>` : `${demoBox(e)}<div class="row links"><a class="btn vlink" href="https://movekit.com/exercises/${e.s}" target="_blank" rel="noopener">Animación en MoveKit</a></div>${ownForm(e)}`}
${postTag(e)}${e.d ? `<p>${esc(e.d)}</p>` : ""}
<div><h3>Músculos</h3><div class="tags" style="margin-top:8px">${e.m.map((m) => `<span class="tag hi">${esc(DB.muscles[m])}</span>`).join("")}${e.m2.map((m) => `<span class="tag">${esc(DB.muscles[m])} (secundario)</span>`).join("")}</div></div>
<table><tr><td>Material</td><td>${esc(eq(e))}${e.two ? " (necesitas dos)" : ""}</td></tr><tr><td>Nivel</td><td>${esc(DB.levels[e.l])}</td></tr><tr><td>Movimiento</td><td>${esc(e.p.map((x) => DB.patterns[x]).join(", "))}${e.u ? ", un lado cada vez" : ""}</td></tr><tr><td>En inglés</td><td>${esc(e.en)}</td></tr>${best ? `<tr><td>${se.label}</td><td>${fmt(best)} ${se.unit}</td></tr>` : ""}${p ? `<tr><td>Última vez</td><td>${esc(setText(p))}</td></tr>` : ""}</table>
${pick ? "" : `<div class="row"><button class="btn" data-a="favD" data-v="${s}">${fav ? "Quitar de favoritos" : "Añadir a favoritos"}</button></div>
${S.routines.length ? `<label class="f">Añadir a una rutina<select data-f="toRoutine" data-v="${s}"><option value="">Elige una rutina</option>${S.routines.map((r) => `<option value="${esc(r.id)}">${esc(r.name || "Rutina sin nombre")}</option>`).join("")}</select></label>` : ""}`}`, e.n);
}
const ownForm = (e) => `<details><summary>${demo(e.s) ? "Poner otro vídeo" : "Poner un vídeo dentro de la ficha"}</summary><form class="own" data-v="${e.s}"><label class="f">Pega un enlace de YouTube<input inputmode="url" autocomplete="off" placeholder="https://youtu.be/…"></label><div class="row"><button class="btn main">Guardar</button>${S.vids[e.s] ? `<button type="button" class="btn" data-a="ownDel" data-v="${e.s}">Quitar el mío</button>` : ""}</div></form></details>`;
const ytId = (u) => u.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/)([\w-]{11})(?![\w-])/)?.[1];
const picker = () => open(`<div class="top between"><h2>Añadir ejercicios</h2><button class="btn main" data-a="close">Listo</button></div>${browser()}`, "Añadir ejercicios");

/* ---------- Acciones ---------- */
const item = (slug, sets, reps, rest) => { const t = BY.get(slug).time; return { slug, sets: sets || 3, reps: reps || (BY.get(slug).min ? 20 : t ? 30 : 10), rest: rest ?? (t ? 60 : 90) }; };
const live = (i) => ({ slug: i.slug, reps: i.reps, rest: i.rest, sets: Array.from({ length: i.sets }, () => ({ w: "", r: "", done: false })) });
const start = (name, items, tpl) => { S.active = { id: uid(), name, ...(tpl ? { tpl } : {}), start: Date.now(), items: items.map(live) }; editing = null; scrollTo(0, 0); };
const rt = () => S.routines.find((r) => r.id === editing);
const A = {
  play(s) {
    const v = demo(s), box = event.target.closest(".demo"); if (!v || !box) return;
    if (!navigator.onLine) return toast("Para ver la demo necesitas internet.");
    const f = document.createElement("iframe"), clip = v[3] ? `&start=${v[2]}&end=${v[3]}` : `&loop=1&playlist=${v[0]}`;
    f.src = `https://www.youtube-nocookie.com/embed/${v[0]}?autoplay=1&mute=1&playsinline=1&rel=0${clip}`;
    f.title = "Demo de " + BY.get(s).n; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.referrerPolicy = "strict-origin-when-cross-origin"; box.replaceChildren(f);
  },
  ownDel(s) { delete S.vids[s]; save(); detail(s); },
  wset(k, d) { const m = +d.i, w = WEEKS[k]; for (let i = 0; i < 7; i++) setDay(m + i, "descanso"); w[1].forEach((i) => setDay(m + i, "tenis")); w[2].forEach((i) => setDay(m + i, "gym")); basePlan(m); save(); render(); },
  wday(o) { const l = dLoad(+o); setDay(+o, l === "tenis" ? "gym" : l === "gym" ? "descanso" : "tenis"); basePlan(+o); save(); render(); },
  smove(n) { shopOff = Math.max(-8, Math.min(8, shopOff + +n)); render(); },
  sedit(m) { shopEdit = shopEdit === m ? "" : m; render(); },
  sdel(id) { const l = shopMut(); l.extra = l.extra.filter((x) => x.id !== id); save(); render(); },
  async sshare() {
    const L = shopList(), its = shopItems().filter((x) => !L.done.includes(x.id)), ex = L.extra.filter((x) => !x.ok);
    const text = `Compra para la semana ${weekNo(dDate(shopMon()))}\n` + Object.entries(SHOPS).map(([k, n]) => { const l = its.filter((x) => x.t === k); return l.length ? `\n${n}\n${l.map((x) => `- ${x.n}${x.q ? ": " + x.q : ""} (${x.use})`).join("\n")}\n` : ""; }).join("") + (ex.length ? `\nOtras cosas\n${ex.map((x) => "- " + x.n).join("\n")}\n` : "");
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Lista copiada."); } } catch (e) { if (e.name !== "AbortError") toast("No se ha podido compartir."); }
  },
  byear(n) { bookYear += +n; render(); },
  bnew: () => bookForm({ st: "leyendo" }),
  bedit(id) { const b = S.books.find((x) => x.id === id); if (b) bookForm(b); },
  bdone(id) { undoable(hey("Libro terminado"), () => { const b = S.books.find((x) => x.id === id); b.st = "leido"; b.end = dKey(dDate(0)); b.page = b.pages; bookYear = dDate(0).getFullYear(); }); },
  bdel(id) { sheet.close(); undoable("Libro borrado", () => { S.books = S.books.filter((x) => x.id !== id); }); },
  dday(n) { dOff += +n; openDay(); },
  dopen(o, d) { dOff = +o; openDay(); if (d?.i) $(`[data-m="${d.i}"]`, sheet)?.scrollIntoView(); },
  cmode(m) { if (m !== calMode) { calMode = m; calOff = 0; render(); } },
  cmon(n) { calOff = +n ? calOff + +n : 0; render(); },
  ate(i) { const x = dEdit(); i = +i; x.food = x.food.includes(i) ? x.food.filter((z) => z !== i) : [...x.food, i]; dayRefresh(); },
  water(n) { const x = dEdit(); x.water = Math.min(30, Math.max(0, (x.water || 0) + +n)); dayRefresh(); },
  energy(n) { const x = dEdit(); if (x.energy === +n) delete x.energy; else x.energy = +n; dayRefresh(); },
  detail, close: () => sheet.close(), back: picker,
  clear() { F = { t: "", q: "", m: "", e: "", l: "", fav: false, vid: false, n: 40 }; pick ? picker() : render(); },
  more() { F.n += 40; $("#res").innerHTML = results(); },
  fav(s) { S.favs = S.favs.includes(s) ? S.favs.filter((x) => x !== s) : [...S.favs, s]; save(); keep(() => ($("#res").innerHTML = results())); },
  favD(s) { S.favs = S.favs.includes(s) ? S.favs.filter((x) => x !== s) : [...S.favs, s]; save(); detail(s); },
  type(t) { F.t = F.t === t ? "" : t; F.n = 40; keep(() => { $(".types").outerHTML = typeTiles(); $("#res").innerHTML = results(); }); },
  day(i) { selDay = +i; render(); },
  planner() { tdays = null; open(`<div class="top between"><h2>Tu plan semanal</h2>${X()}</div>${planner()}`, "Tu plan semanal"); },
  tday(i) { i = +i; tdays = tdays.includes(i) ? tdays.filter((x) => x !== i) : [...tdays, i].sort(); if (sheet.open) { const y = sheet.scrollTop; keep(() => open(`<div class="top between"><h2>Tu plan semanal</h2>${X()}</div>${planner()}`, "Tu plan semanal")); sheet.scrollTop = y; } else render(); },
  plan(k) {
    const days = layout(k, tdays);
    if (sheet.open) sheet.close();
    selDay = null; scrollTo(0, 0);
    undoable(`Plan listo: ${PLANS[k].n}`, () => {
      const id = ensureTpl(); S.weeks = {};
      S.plan = { key: k, days: days.map((d) => ({ t: d.t, r: d.r.map((x) => id[x]) })) };
    });
    tdays = null;
  },
  unplan: (id) => undoable("Quitada de este día", () => { const d = wkDays()[selDay ?? today()]; d.r = d.r.filter((x) => x !== id); }),
  kb(w, d) { const i = S.active.items[d.i], x = i.sets.find((z) => !z.done); if (x) { x.w = w.replace(".", ","); save(); render(); } },
  work(_, d) {
    const i = S.active.items[d.i], e = BY.get(i.slug), n = num(i.sets[d.k].r || hint(i, +d.k).r); if (!n) return toast("Escribe cuánto dura la serie.");
    unlock(); S.rest = null; const t0 = Date.now() + 5000; S.work = { i: +d.i, k: +d.k, t0, end: t0 + n * (e.min ? 60 : 1) * 1000 };
    W.innerHTML = `<div class="wk"><h2>${esc(e.n)}</h2>${S.settings.media ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" muted loop playsinline autoplay></video>` : ""}<div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle class="p" cx="60" cy="60" r="54" pathLength="100"/></svg><div><strong></strong><span id="phase"></span></div></div><p class="combo" aria-live="off"></p><div class="row"><button class="btn main" data-a="workEnd">Terminar ya</button><button class="btn" data-a="workStop">Cancelar</button></div></div>`;
    W.showModal(); tick();
  },
  workStop() { S.work = null; if (W.open) W.close(); W.innerHTML = ""; save(); tick(); },
  workEnd() {
    const w = S.work; if (!w) return; const i = S.active.items[w.i], x = i.sets[w.k], u = BY.get(i.slug).min ? 60000 : 1000;
    const el = Math.min(Date.now(), w.end) - w.t0; if (el < 1000) return A.workStop();
    x.r = String(Math.max(1, Math.round(el / u))); A.workStop(); if (!x.done) A.done(null, { i: w.i, k: w.k });
  },
  new() { const r = { id: uid(), name: "", items: [] }; S.routines.push(r); editing = r.id; save(); render(); scrollTo(0, 0); $('[data-f="rname"]').focus(); },
  edit(id) { editing = id; render(); scrollTo(0, 0); },
  doneEdit() { const r = rt(); if (!r.name.trim()) r.name = r.items.length ? "Mi rutina" : ""; if (!r.name && !r.items.length) S.routines = S.routines.filter((x) => x !== r); editing = null; save(); render(); scrollTo(0, 0); },
  delRoutine: () => undoable("Rutina borrada", () => { S.routines = S.routines.filter((r) => r.id !== editing); editing = null; }),
  up(n) { move(+n, -1); }, down(n) { move(+n, 1); },
  rm: (n) => undoable("Ejercicio quitado", () => rt().items.splice(+n, 1)),
  pick(t) { pick = t; F.n = 40; picker(); },
  add(s) { const t = target(), i = item(s); t.items.push(pick === "active" ? live(i) : i); save(); keep(() => ($("#res").innerHTML = results())); },
  start(id) { const r = S.routines.find((x) => x.id === id); start(r.name || "Entreno", r.items, r.tpl); save(); render(); },
  free() { start("Entreno libre", []); save(); render(); },
  done(_, d) {
    const i = S.active.items[d.i], k = +d.k, x = i.sets[k];
    if (x.done) x.done = false;
    else {
      const h = hint(i, k); if (x.w === "") x.w = h.w; if (x.r === "") x.r = h.r;
      if (!(num(x.r) > 0) || (x.w !== "" && num(x.w) === null)) return toast("Revisa los kilos y las repeticiones de esa serie.");
      x.w = x.w === "" ? "" : String(num(x.w)).replace(".", ","); x.r = String(num(x.r)); x.done = true;
      unlock(); if (i.rest) S.rest = Date.now() + i.rest * 1000;
    }
    save(); render();
  },
  addSet(n) { const i = S.active.items[n]; i.sets.push({ w: "", r: "", done: false }); save(); render(); },
  rmSet: (n) => undoable("Serie quitada", () => S.active.items[n].sets.pop()),
  rmActive: (n) => undoable("Ejercicio quitado", () => S.active.items.splice(+n, 1)),
  discard: () => undoable("Entreno descartado", () => { S.active = null; S.rest = null; }),
  finish() {
    const a = S.active, items = a.items.map((i) => ({ ...i, sets: doneSets(i) })).filter((i) => i.sets.length);
    if (!items.length) return toast("Marca al menos una serie como hecha antes de terminar.");
    before = JSON.stringify(S); const done = { ...a, items, end: Date.now() };
    S.sessions.unshift(done); S.active = null; S.rest = null; save(); party = done.id; unlock();
    if (view() === "progreso") { render(); showParty(); } else location.hash = "progreso";
  },
  unfinish() { if (!before) return; S = JSON.parse(before); before = null; save(); sheet.close(); location.hash = "entrenar"; },
  delSession: (id) => undoable("Entreno borrado", () => { S.sessions = S.sessions.filter((s) => s.id !== id); }),
  restMore() { S.rest = Math.max(S.rest, Date.now()) + 30000; save(); tick(); }, restEnd() { S.rest = null; save(); tick(); },
  export() {
    const u = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" })), a = document.createElement("a");
    const d = new Date(); a.href = u; a.download = `mi-gym-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  },
  import: () => $("#file").click(),
};
function move(n, d) { const l = rt().items, [x] = l.splice(n, 1); l.splice(n + d, 0, x); save(); render(); }

document.addEventListener("click", (ev) => { const b = ev.target.closest("[data-a]"); if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b.dataset); });
document.addEventListener("input", (ev) => {
  const t = ev.target, d = t.dataset, v = t.value; if (!d.f) return;
  if (["q", "m", "e", "l", "fav", "vid"].includes(d.f)) { F[d.f] = d.f === "fav" || d.f === "vid" ? t.checked : v; F.n = 40; $("#res").innerHTML = results(); return; }
  if (d.f === "w" || d.f === "r") { const x = S.active.items[d.i].sets[d.k]; x[d.f] = v.trim(); const p = $(`[data-plates="${d.i}"]`); p.innerHTML = platesFor(+d.i); }
  else if (d.f === "dnote") dEdit().note = v.slice(0, 500);
  else if (d.f === "dv") { const [a, b] = { sleep: [0, 24], kg: [30, 250], waist: [50, 200] }[d.v] || [0, 10], n = inR(v, a, b), x = dEdit(); if (n === null) delete x[d.v]; else x[d.v] = n; $("#dwarn").innerHTML = diaryWarn(); }
  else if (d.f === "rname") rt().name = v;
  else if (["sets", "reps", "resto"].includes(d.f)) { const n = num(v); if (n === null) return; rt().items[d.i][d.f === "resto" ? "rest" : d.f] = Math.min(d.f === "sets" ? 20 : 3600, Math.max(d.f === "resto" ? 0 : 1, Math.round(n))); }
  else if (d.f === "name") S.settings.name = v.trim();
  else if (d.f === "goal") { const n = inR(v, 1, 365); if (n) S.settings.goal = Math.round(n); }
  else if (d.f === "bpage") { const b = S.books.find((x) => x.id === d.v); b.page = Math.round(inR(v, 0, b.pages || 20000) ?? b.page); }
  else if (d.f === "hour") S.settings.hour = +v;
  else if (d.f === "bar") { const n = num(v); if (n !== null) S.settings.bar = n; }
  else if (d.f === "kbs") { const l = [...new Set(v.split(/[\s;]+/).map(num).filter((x) => x > 0 && x <= 100))].sort((a, b) => a - b); if (l.length) S.settings.kbs = l; }
  else return;
  save();
});
document.addEventListener("submit", (ev) => { ev.preventDefault(); if (ev.target.matches(".own")) { const id = ytId($("input", ev.target).value), s = ev.target.dataset.v; if (!id) return void ($("summary", ev.target.parentElement).textContent = "Ese enlace no es de un vídeo de YouTube. Prueba otro"); S.vids[s] = id; save(); detail(s); return; } if (ev.target.id === "extraform") { const v = $("input", ev.target).value.trim(); if (v) { shopMut().extra.push({ id: uid(), n: v, ok: false }); save(); render(); $("#extraform input").focus({ preventScroll: true }); } return; }
  if (ev.target.id === "bookform") { const o = Object.fromEntries(new FormData(ev.target)), id = ev.target.dataset.v, old = S.books.find((x) => x.id === id); if (o.st === "leido" && !o.end && !old) o.end = dKey(dDate(0)); const [b] = cleanBooks([{ ...old, ...o, id: id || uid() }]); if (!b) return toast("Escribe el título."); if (b.st !== "leido") b.end = ""; if (old) S.books[S.books.indexOf(old)] = b; else S.books.push(b); if (b.end) bookYear = +b.end.slice(0, 4); save(); sheet.close(); return; }
  if (ev.target.id === "nameform") { const v = $("#nm").value.trim(); if (v) { S.settings.name = v; save(); render(); scrollTo(0, 0); } } });
document.addEventListener("change", async (ev) => {
  const t = ev.target, d = t.dataset;
  if (d.f === "buy") { const l = shopMut(); l.done = l.done.filter((x) => x !== d.v); if (t.checked) l.done.push(d.v); save(); render(); }
  else if (d.f === "buyx") { shopMut().extra.find((x) => x.id === d.v).ok = t.checked; save(); render(); }
  else if (d.f === "paid" || d.f === "ticket") {
    const n = inR(t.value, 0, 5000), l = shopMut(), o = (l[d.f] ??= {}); if (n) o[d.v] = n; else { delete o[d.v]; if (t.value.trim() && n === null) toast("Revisa ese precio."); }
    if (n && d.f === "paid") { const x = shopItems().find((z) => z.id === d.v); if (x?.units) S.shop.price[d.v] = Math.round(n / x.units * 1000) / 1000; }
    save(); render();
  }
  else if (d.f === "paidx") { shopMut().extra.find((x) => x.id === d.v).p = inR(t.value, 0, 5000) ?? 0; save(); render(); }
  else if (d.f === "store") { S.shop.store[d.v] = t.value; save(); render(); }
  else if (d.f === "people") { S.shop.people = +t.value; save(); render(); }
  else if (d.f === "goal" || d.f === "bpage") render();
  else if (d.f === "dv") { if (t.value.trim() && dRead()[d.v] === undefined) toast("Revisa ese número."); dayRefresh(); }
  else if (d.f === "chart") { chartEx = t.value; render(); }
  else if (d.f === "media") { S.settings.media = t.checked; save(); }
  else if (["sets", "reps", "resto", "bar", "kbs"].includes(d.f)) render();
  else if (d.f === "toDay" && t.value) { wkDays()[selDay ?? today()].r.unshift(t.value); save(); render(); }
  else if ((d.f === "w" || d.f === "r") && S.active) { const x = S.active.items[d.i].sets[d.k]; if (x.done && (num(x.r) === null || !(num(x.r) > 0) || (x.w !== "" && num(x.w) === null))) { x.done = false; save(); render(); toast("Serie desmarcada: falta un valor válido."); } }
  else if (d.f === "toRoutine" && t.value) { const r = S.routines.find((x) => x.id === t.value); if (r.items.some((i) => i.slug === d.v)) toast("Ya está en esa rutina."); else { r.items.push(item(d.v)); save(); toast(`Añadido a ${r.name || "la rutina"}`); } sheet.close(); }
  else if (t.id === "file" && t.files[0]) {
    try { const n = clean(JSON.parse(await t.files[0].text())); undoable("Copia importada", () => { S = n; editing = null; }); }
    catch { toast("Ese archivo no es una copia válida de Mi Gym."); }
  }
});

/* ---------- Descanso ---------- */
let audio;
function unlock() { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {} }
function beep() { navigator.vibrate?.([200, 100, 200]); if (!audio) return; [0, .25, .5].forEach((d) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .2; o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .15); }); }
const W = $("#work"); W.addEventListener("cancel", (e) => { e.preventDefault(); A.workStop(); });
function tickWork() {
  const w = S.work, t = Date.now(); if (!w || !W.open) return;
  if (t >= w.end) { beep(); return A.workEnd(); }
  const pre = t < w.t0, s = Math.ceil(((pre ? w.t0 : w.end) - t) / 1000);
  if (!pre && !w.go) { w.go = true; beep(); }
  $("strong", W).textContent = pre ? s : clock(s); $("#phase").textContent = pre ? "Prepárate" : "Quedan";
  $(".p", W).style.strokeDashoffset = pre ? 0 : 100 * (t - w.t0) / (w.end - w.t0);
  const box = BY.get(S.active.items[w.i].slug).s === "shadow-boxing";
  $(".combo", W).textContent = box ? (pre ? "Guardia arriba" : COMBOS[Math.floor((t - w.t0) / 8000) % COMBOS.length]) : "";
}
let wake = null; // evita que la pantalla se apague entrenando (solo en https)
function awake() { const on = S.active && document.visibilityState === "visible"; if (on && !wake && navigator.wakeLock) { wake = "wait"; navigator.wakeLock.request("screen").then((l) => { wake = l; l.onrelease = () => (wake = null); }, () => {}); } else if (!on && wake?.release) wake.release(); }
function tick() {
  awake();
  tickWork();
  const r = $("#rest");
  if (S.rest) {
    const s = Math.ceil((S.rest - Date.now()) / 1000);
    if (s <= 0) { if (s > -5) { beep(); toast(S.active && S.active.items.reduce((q, i) => q + i.sets.filter((x) => !x.done).length, 0) === 1 ? hey("Última serie") + ". Dalo todo con buena técnica." : hey(["A por la siguiente", "Vamos", "Tu turno"][nSets(S.active || { items: [] }) % 3]) + "."); } S.rest = null; save(); r.hidden = true; }
    else { if (!r.firstChild) r.innerHTML = `<span>Descanso</span><strong></strong><button data-a="restMore">+30 s</button><button data-a="restEnd">Saltar</button>`; $("strong", r).textContent = clock(s); r.hidden = false; }
  } else r.hidden = true;
  const e = $("#elapsed"); if (e && S.active) e.textContent = `${Math.floor((Date.now() - S.active.start) / 6e4)} min · ${plural(nSets(S.active), "serie hecha", "series hechas")}`;
}
setInterval(tick, 500);

/* ---------- Navegación ---------- */
const NAV = [["diario","Diario","M6 3h12v18H6zM9.5 12l2 2 3.500-4M10 7h4"],["entrenar","Entreno","M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"],["ejercicios","Ejercicios","M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"],["compra","Compra","M3 4h2l2.500 11h10l2-8H6.500M9 20h.01M16 20h.01"],["lectura","Lectura","M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"],["progreso","Progreso","M3 20h18M6 16v-5M12 16V5M18 16V9",1],["ajustes","Ajustes","M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",1],["mas","Más","M5 12h.01M12 12h.01M19 12h.01"]];
const view = () => { const h = location.hash.slice(1); return Object.hasOwn(V, h) ? h : S.active ? "entrenar" : "diario"; }; // abre en el diario, salvo con un entreno a medias
function keep(fn) { // repinta sin perder el foco del teclado
  const a = document.activeElement, d = a?.dataset; fn();
  if (d && !a.isConnected) { const q = ["a", "f", "v", "i", "k"].filter((k) => d[k] !== undefined).map((k) => `[data-${k}="${CSS.escape(d[k])}"]`).join(""); if (q) $(q)?.focus({ preventScroll: true }); }
}
function render() {
  const v = view(); $("#tip").hidden = true;
  keep(() => {
    const old = $("#view video"), gx = $(".wg")?.scrollLeft; $("#view").innerHTML = V[v]();
    const g = $(".wg"); if (g) g.scrollLeft = gx ?? ($(".wh.hoy")?.offsetLeft ?? 0) - ($(".wl").offsetWidth + 8);
    const nw = $("#view video"); if (old && nw && old.src === nw.src) { nw.replaceWith(old); if (old.autoplay) old.play().catch(() => {}); }
    $("#nav").innerHTML = NAV.map(([k, l, p, x]) => `<a href="#${k}" class="${x ? "wide-only" : k === "mas" ? "small-only" : ""} ${k === "mas" && NAV.some((z) => z[3] && z[0] === v) ? "cur" : ""}" ${k === v ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${l}</a>`).join("");
  });
  tick();
}
addEventListener("hashchange", () => { if (sheet.open) sheet.close(); dOff = 0; calOff = 0; render(); scrollTo(0, 0); showParty(); });
function showParty() { const x = S.sessions.find((z) => z.id === party); party = null; if (x) celebrate(x); }
if ("serviceWorker" in navigator && isSecureContext && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
let lastW = innerWidth;
addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; if (view() === "progreso") render(); } });
render();
if (broken) toast("Los datos guardados estaban dañados. He empezado de cero y conservado una copia.");
