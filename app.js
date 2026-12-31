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
const blank = () => ({ routines: [], sessions: [], active: null, favs: [], rest: null, plan: null, work: null, settings: { name: "", media: !DB.nomedia, bar: 20, kbs: [8, 12, 16, 20, 24] } });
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
    work: null,
    routines: o.routines.map((r) => ({ ...(Object.hasOwn(TPL, r.tpl) ? { tpl: r.tpl } : {}), id: String(r.id || uid()), name: String(r.name || ""), items: (r.items || []).filter(ok).map((i) => ({ ...base(i), sets: pos(i.sets, 3, 1) })) })),
    sessions: o.sessions.map(ses).sort((a, b) => b.start - a.start),
    active: o.active ? ses(o.active) : null,
    favs: (o.favs || []).filter((s) => BY.has(s)),
    rest: num(o.rest), settings: { name: String(o.settings?.name || "").slice(0, 30), media: !DB.nomedia && o.settings?.media !== false, bar: num(o.settings?.bar) ?? 20, kbs: kbs.length ? kbs : [8, 12, 16, 20, 24] },
  };
}
let S, broken = false;
try { const raw = localStorage.getItem(KEY); S = raw ? clean(JSON.parse(raw)) : blank(); }
catch { S = blank(); broken = true; try { localStorage.setItem(KEY + "-danado", localStorage.getItem(KEY)); } catch {} }
for (const r of S.routines) { // actualiza las rutinas preparadas que no has tocado
  const now = r.items.map((i) => [i.slug, i.sets, i.reps, i.rest].join()).join(";");
  if (PREV[r.tpl]?.includes(now)) r.items = TPL[r.tpl].l.map(([slug, sets, reps, rest]) => ({ slug, sets, reps, rest }));
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast("No se ha podido guardar. Exporta una copia desde Ajustes."); }
}
addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { try { S = clean(JSON.parse(e.newValue)); render(); } catch {} } });

let editing = null; // id de rutina en edición
let F = { t: "", q: "", m: "", e: "", l: "", fav: false, n: 40 };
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
const yt = (e, cls = "") => `<a class="btn ytlink ${cls}" href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.en.replace(/\(.*?\)/g, "") + " exercise how to")}" target="_blank" rel="noopener" aria-label="Buscar en YouTube: ${esc(e.n)}">YouTube</a>`;
const pic = (e) => S.settings.media ? `<img class="pic" loading="lazy" alt="" src="${esc(e.img)}" data-l="${esc(e.n[0])}">` : `<span class="pic c-${e.ty[0] || "descanso"} plain" aria-hidden="true">${icon(e.ty[0] || "descanso")}</span>`;
document.addEventListener("error", (ev) => { const i = ev.target; if (i.matches?.("img.pic")) { const n = +(i.dataset.re || 0); if (n < 3) { i.dataset.re = n + 1; setTimeout(() => { if (i.isConnected) i.src = i.src; }, [4000, 15000, 40000][n]); return; } /* el servidor limita las peticiones: espera cada vez más */ const s = document.createElement("span"); s.className = "pic"; s.textContent = i.dataset.l; i.replaceWith(s); } if (i.matches?.("video")) i.outerHTML = '<p class="soft">El vídeo no está disponible. Necesita conexión a internet.</p>'; }, true);
const opts = (o, sel, all) => `<option value="">${all}</option>` + Object.entries(o).sort((a, b) => a[1].localeCompare(b[1], "es")).map(([k, v]) => `<option value="${esc(k)}" ${k === sel ? "selected" : ""}>${esc(v)}</option>`).join("");

function found() {
  const w = norm(F.q).split(/\s+/).filter(Boolean);
  const r = DB.ex.filter((e) => (!F.t || (F.t === "kb" ? e.q.includes("Kettlebell") : e.ty.includes(F.t))) && (!F.m || e.m.includes(F.m)) && (!F.e || e.q.includes(F.e)) && (!F.l || e.l === F.l) && (!F.fav || S.favs.includes(e.s)) && w.every((x) => e.k.includes(x)));
  if (!w.length) return F.t === "estira" ? r.sort((a, b) => POST.has(b.s) - POST.has(a.s)) : r;
  const full = w.join(" "), score = (e) => { const n = norm(e.n); return n === full || e.a.some((x) => norm(x) === full) ? -1 : n.startsWith(w[0]) ? 0 : w.every((x) => n.includes(x)) ? 1 : 2; };
  return r.map((e) => [score(e), e]).sort((a, b) => a[0] - b[0] || a[1].n.length - b[1].n.length).map((x) => x[1]);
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
<label class="sw"><input type="checkbox" data-f="fav" ${F.fav ? "checked" : ""}>Solo favoritos</label><div id="res" style="display:grid;gap:12px;grid-template-columns:minmax(0,1fr)">${results()}</div>`;

/* ---------- Pantallas ---------- */
const V = {
  entrenar() {
    if (S.active) return training();
    if (editing) return editor();
    return home();
  },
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
<label class="f">Peso de tu barra (kg)<input inputmode="decimal" data-f="bar" value="${esc(fmt(S.settings.bar, 2))}"></label><label class="f">Tus pesas rusas, en kg y separadas por espacios<input data-f="kbs" value="${esc(S.settings.kbs.map((x) => fmt(x, 2)).join("  "))}"></label></section>
<section class="card"><h2>Copia de seguridad</h2><p class="soft">Tus datos viven solo en este navegador. Si borras sus datos, se pierden. Guarda una copia de vez en cuando o úsala para pasar a otro dispositivo.</p><div class="row"><button class="btn main" data-a="export">Exportar copia</button><button class="btn" data-a="import">Importar copia</button></div><input type="file" id="file" accept=".json,application/json" hidden></section>
<section class="card"><h2>Créditos</h2><p class="soft">Datos de ejercicios de <a href="https://movekit.com" target="_blank" rel="noopener">MoveKit</a>, con licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noopener">CC BY 4.0</a>. Cambios: datos reducidos al español e inglés y 153 nombres traducidos para esta app. ${DB.nomedia ? "Los vídeos se abren en la web de MoveKit." : "Los vídeos e imágenes son vistas previas de MoveKit, solo para evaluación, y no están incluidos en esa licencia."}</p></section>`,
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
  const d = S.plan.days[today()], goal = S.plan.days.filter((x) => x.t || x.r.length).length, done = daysIn(0), st = streak();
  const doneToday = S.sessions.some((s) => new Date(s.start).toDateString() === new Date().toDateString());
  const line = doneToday ? pickLine(["Lo de hoy ya está hecho. Disfrútalo.", "Trabajo hecho. Ahora agua, comida y a dormir bien.", "Un día más que suma."])
    : d.t ? pickLine(["Hoy hay partido. Calienta bien y a competir.", "Día de pista. Piernas activas y cabeza tranquila.", "Hoy se juega. Lo que haces en el gym se nota aquí."])
    : d.r.length ? pickLine(["Hoy toca gym. Los primeros 7 minutos son los que más cuestan.", "Una serie detrás de otra. Empieza por la primera.", "Lo que entrenes hoy lo notarás en la pista.", "No hace falta un día perfecto, basta con empezar."])
    : pickLine(["Hoy se descansa, y te lo has ganado.", "Descansar también te hace más fuerte."]);
  const left = Math.max(0, goal - done);
  return `<section class="cheer"><p class="hi">${esc(hey(hi))}</p><p class="ln2">${line}</p>
${goal ? `<div class="prog" role="img" aria-label="${done} de ${goal} días de esta semana hechos">${Array.from({ length: goal }, (_, i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")}</div>` : ""}
<div class="between"><span>${done >= goal && goal ? "Semana completa" : `${done} de ${goal} días esta semana${done && left ? `, te ${left === 1 ? "queda 1" : "quedan " + left}` : ""}`}</span>${st ? `<b>Racha: ${plural(st, "semana", "semanas")}</b>` : ""}</div></section>
${S.settings.name ? "" : `<form class="card" id="nameform"><label class="f">¿Cómo te llamas?<input id="nm" autocomplete="given-name" maxlength="30" placeholder="Tu nombre"></label><button class="btn main">Guardar</button></form>`}`;
}
let before = null, party = null;
function celebrate(ses) {
  const t = ses.tpl ? TPL[ses.tpl].t : "", rec = records(ses), n = S.sessions.length, medal = MEDALS.find((m) => m[0] === n), st = streak(), v = volume(ses);
  const title = t === "calienta" ? hey("Listo para jugar") : t === "estira" ? hey("Bien cerrado") : hey(pickLine(["Bien hecho", "Gran trabajo", "Así se hace"]));
  const sub = t === "calienta" ? "Ya estás caliente. A por el partido." : t === "estira" ? "Tu cuerpo te lo agradecerá mañana. Ahora agua y, si te apetece, sauna." : rec.length ? `Hoy has superado ${rec.length === 1 ? "una marca" : rec.length + " marcas"}.` : "Otra sesión en el bolsillo. La constancia es lo que cuenta.";
  const col = ["#1f4fd1", "#cfe34a", "#b81f35", "#14703f", "#f0b90b", "#6b3fb5"];
  open(`<div class="party"><div class="conf" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${col[i % 6]};animation-delay:${(i % 9) * 90}ms;--r:${(i * 67) % 360}deg"></i>`).join("")}</div>
<h2>${esc(title)}</h2><p>${sub}</p>
<div class="stats"><div><b>${nSets(ses)}</b><span class="soft">${nSets(ses) === 1 ? "serie" : "series"}</span></div><div><b>${Math.max(1, Math.round((ses.end - ses.start) / 6e4))}</b><span class="soft">min</span></div>${v ? `<div><b>${fmt(v, 0)}</b><span class="soft">kg levantados</span></div>` : `<div><b>${daysIn(0)}</b><span class="soft">${daysIn(0) === 1 ? "día" : "días"} esta semana</span></div>`}</div>
${rec.length ? `<div class="recs"><h3>Marcas superadas</h3>${rec.map((r) => `<p><span>${esc(r.n)}</span><b>${fmt(r.v)} ${r.u} (+${fmt(r.d)})</b></p>`).join("")}${rec.some((r) => r.u === "kg") ? '<p class="soft">En kg: repetición máxima estimada.</p>' : ""}</div>` : ""}
${medal ? `<p class="medal">${medal[1]}. ${n === 1 ? "El más difícil ya está hecho." : "Medalla conseguida."}</p>` : ""}${st > 1 ? `<p><b>${st} semanas seguidas</b> entrenando.</p>` : ""}
<button class="btn main wide" data-a="close">Seguir</button><button class="btn text" data-a="unfinish">Volver al entreno</button></div>`, title);
}
const medals = () => { const n = S.sessions.length, next = MEDALS.find((m) => m[0] > n); return `<section class="card"><h2>${esc(hey("Tus medallas"))}</h2><div class="medals">${MEDALS.map(([k, l]) => `<div class="${n >= k ? "got" : ""}"><b>${k}</b><span>${n >= k ? "Conseguida" : "Faltan " + (k - n)}</span></div>`).join("")}</div><p class="soft">${next ? `Llevas ${plural(n, "entreno", "entrenos")}. La próxima, a los ${next[0]}.` : "Las tienes todas."} ${streak() ? `Racha actual: ${plural(streak(), "semana", "semanas")}.` : `Entrena ${GOAL} días en una semana para empezar una racha.`}</p></section>`; };

/* ---------- Semana ---------- */
let selDay = null, tdays = null;
const today = () => (new Date().getDay() + 6) % 7;
const rType = (r) => { if (r.tpl) return TPL[r.tpl].t; const c = {}; r.items.forEach((i) => { const t = BY.get(i.slug).ty[0] || "fuerza"; c[t] = (c[t] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || "fuerza"; };
const mins = (r) => Math.max(1, Math.round(r.items.reduce((a, i) => { const e = BY.get(i.slug); return a + i.sets * ((e.min ? i.reps * 60 : e.time ? i.reps : i.reps * 4) * (e.u && !e.min ? 2 : 1) + i.rest) + (e.time || rType(r) === "calienta" ? 15 : 45); }, 0) / 60)); // incluye cambiar de ejercicio
const film = (r) => S.settings.media && r.items.length ? `<div class="film" tabindex="0" role="group" aria-label="Ejercicios de ${esc(r.name)}">${r.items.map((i) => { const e = BY.get(i.slug); return `<button data-a="detail" data-v="${e.s}">${pic(e)}<span>${esc(e.n)}</span><small>${i.sets} × ${i.reps} ${unit(e)}</small></button>`; }).join("")}</div>` : `<p class="soft pad">${r.items.length ? esc(r.items.map((i) => BY.get(i.slug).n).join(", ")) : "Todavía sin ejercicios"}</p>`;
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
function home() {
  const own = `<div class="between"><h2>Todas mis rutinas</h2></div>${S.routines.map((r) => rCard(r)).join("")}<div class="row"><button class="btn" data-a="new">Nueva rutina</button><button class="btn" data-a="free">Entreno libre</button></div>`;
  if (!S.plan) return `<header><h1>Prepara tu semana</h1><p class="soft">Elige un plan. Se reparte solo alrededor de tus días de tenis.</p></header>${planner()}${own}`;
  const n = selDay ?? today(), d = S.plan.days[n], mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - today());
  const at = (i) => { const x = new Date(mon); x.setDate(x.getDate() + i); return x; };
  const did = (i) => S.sessions.some((s) => s.start >= +at(i) && s.start < +at(i + 1));
  const rs = d.r.map(byId).filter(Boolean), other = S.routines.filter((r) => !d.r.includes(r.id));
  const pre = rs.filter((r) => d.t && rType(r) === "calienta");
  return `${cheer()}<div class="between"><h1>${n === today() ? "Hoy, " + WD[n].toLowerCase() : WD[n]}</h1><button class="btn" data-a="planner">Cambiar plan</button></div>
<div class="days week">${S.plan.days.map((x, i) => { const t = dayTypes(x, (id) => byId(id) && rType(byId(id))); return `<button data-a="day" data-v="${i}" aria-pressed="${i === n}" aria-label="${WD[i]}: ${t.map((k) => TYPES[k].n).join(", ")}${did(i) ? ". Entreno hecho" : ""}"><b>${i === 2 ? "X" : WD[i][0]}</b><small>${at(i).getDate()}</small>${chips(t)}${did(i) ? '<em>✓</em>' : ""}</button>`; }).join("")}</div>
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
    return `<section class="card ${now ? "now" : ""}">${now && S.settings.media ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" muted loop playsinline ${still ? "controls" : "autoplay"} aria-label="Demostración de ${esc(e.n)}"></video>` : ""}<div class="between"><button class="go" data-a="detail" data-v="${e.s}" style="border:0;background:none;padding:0;display:flex;gap:12px;align-items:center;text-align:left">${now && S.settings.media ? "" : pic(e)}<span><h2>${esc(e.n)}</h2><span class="soft">${ps.length ? `Última vez: ${esc(setText(p))}` : `Objetivo: ${i.reps} ${unit(e)}`}</span></span></button><button class="icon" data-a="rmActive" data-v="${n}" aria-label="Quitar ${esc(e.n)}">×</button></div>
<div class="sets"><div class="set head"><span>Serie</span><span>kg</span><span>${Unit(e)}</span><span>Hecha</span></div>
${i.sets.map((x, k) => { const h = hint(i, k, ps); return `<div class="set ${x.done ? "done" : ""}"><span>${k + 1}</span><input inputmode="decimal" data-f="w" data-i="${n}" data-k="${k}" value="${esc(x.w)}" placeholder="${esc(h.w || "0")}" aria-label="Kilos, serie ${k + 1}, ${esc(e.n)}"><input inputmode="numeric" data-f="r" data-i="${n}" data-k="${k}" value="${esc(x.r)}" placeholder="${esc(h.r)}" aria-label="${Unit(e)}, serie ${k + 1}, ${esc(e.n)}"><button class="check" data-a="done" data-i="${n}" data-k="${k}" aria-pressed="${x.done}" aria-label="Serie ${k + 1} hecha, ${esc(e.n)}">✓</button></div>`; }).join("")}</div>
${e.time && next >= 0 ? `<button class="btn main wide" data-a="work" data-i="${n}" data-k="${next}">Iniciar ${e.s === "shadow-boxing" ? "asalto" : "serie"} ${next + 1}</button>` : ""}${kbRow(n)}
<div data-plates="${n}">${platesFor(n)}</div>
<div class="row">${!S.settings.media ? `<a class="btn vlink" href="https://movekit.com/exercises/${e.s}" target="_blank" rel="noopener">▶ Ver vídeo</a>` : !now ? `<button class="btn" data-a="detail" data-v="${e.s}" aria-label="Ver vídeo: ${esc(e.n)}">▶ Ver vídeo</button>` : ""}${yt(e)}<button class="btn text" data-a="addSet" data-v="${n}" aria-label="Añadir serie">+ Serie</button>${i.sets.length > 1 ? `<button class="btn text" data-a="rmSet" data-v="${n}" aria-label="Quitar la última serie">− Serie</button>` : ""}</div></section>`;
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
sheet.addEventListener("close", () => { sheet.innerHTML = ""; document.body.style.overflow = ""; if (pick) { pick = null; F = { ...F, q: "", n: 40 }; } render(); });
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
const X = (back) => `<button class="icon" data-a="${back ? "back" : "close"}" aria-label="${back ? "Volver a la lista" : "Cerrar"}">${back ? "←" : "×"}</button>`;
function detail(s) {
  const e = BY.get(s), fav = S.favs.includes(s), se = series(s), best = se.pts.length ? Math.max(...se.pts.map((p) => p.v)) : 0, p = last(s);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  open(`<div class="top between"><h2>${esc(e.n)}</h2>${X(!!pick)}</div>
${S.settings.media ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" muted loop playsinline controls ${still ? "" : "autoplay"} aria-label="Demostración de ${esc(e.n)}"></video>` : `<a class="btn main wide vlink" href="https://movekit.com/exercises/${e.s}" target="_blank" rel="noopener">▶ Ver vídeo en MoveKit</a>`}
${yt(e, "wide").replace(">YouTube<", ">Buscar otra demo en YouTube<")}
${postTag(e)}${e.d ? `<p>${esc(e.d)}</p>` : ""}
<div><h3>Músculos</h3><div class="tags" style="margin-top:8px">${e.m.map((m) => `<span class="tag hi">${esc(DB.muscles[m])}</span>`).join("")}${e.m2.map((m) => `<span class="tag">${esc(DB.muscles[m])} (secundario)</span>`).join("")}</div></div>
<table><tr><td>Material</td><td>${esc(eq(e))}${e.two ? " (necesitas dos)" : ""}</td></tr><tr><td>Nivel</td><td>${esc(DB.levels[e.l])}</td></tr><tr><td>Movimiento</td><td>${esc(e.p.map((x) => DB.patterns[x]).join(", "))}${e.u ? ", un lado cada vez" : ""}</td></tr><tr><td>En inglés</td><td>${esc(e.en)}</td></tr>${best ? `<tr><td>${se.label}</td><td>${fmt(best)} ${se.unit}</td></tr>` : ""}${p ? `<tr><td>Última vez</td><td>${esc(setText(p))}</td></tr>` : ""}</table>
${pick ? "" : `<div class="row"><button class="btn" data-a="favD" data-v="${s}">${fav ? "Quitar de favoritos" : "Añadir a favoritos"}</button></div>
${S.routines.length ? `<label class="f">Añadir a una rutina<select data-f="toRoutine" data-v="${s}"><option value="">Elige una rutina</option>${S.routines.map((r) => `<option value="${esc(r.id)}">${esc(r.name || "Rutina sin nombre")}</option>`).join("")}</select></label>` : ""}`}`, e.n);
}
const picker = () => open(`<div class="top between"><h2>Añadir ejercicios</h2><button class="btn main" data-a="close">Listo</button></div>${browser()}`, "Añadir ejercicios");

/* ---------- Acciones ---------- */
const item = (slug, sets, reps, rest) => { const t = BY.get(slug).time; return { slug, sets: sets || 3, reps: reps || (BY.get(slug).min ? 20 : t ? 30 : 10), rest: rest ?? (t ? 60 : 90) }; };
const live = (i) => ({ slug: i.slug, reps: i.reps, rest: i.rest, sets: Array.from({ length: i.sets }, () => ({ w: "", r: "", done: false })) });
const start = (name, items, tpl) => { S.active = { id: uid(), name, ...(tpl ? { tpl } : {}), start: Date.now(), items: items.map(live) }; editing = null; scrollTo(0, 0); };
const rt = () => S.routines.find((r) => r.id === editing);
const A = {
  detail, close: () => sheet.close(), back: picker,
  clear() { F = { t: "", q: "", m: "", e: "", l: "", fav: false, n: 40 }; pick ? picker() : render(); },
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
      const id = {};
      for (const [key, t] of Object.entries(TPL)) { if (t.old) continue; // reutiliza la rutina si ya existe, con tus cambios
        let r = S.routines.find((x) => x.tpl === key);
        if (!r) { r = { id: uid(), tpl: key, name: t.n, items: t.l.map((x) => item(...x)) }; S.routines.push(r); }
        id[key] = r.id;
      }
      S.plan = { key: k, days: days.map((d) => ({ t: d.t, r: d.r.map((x) => id[x]) })) };
    });
    tdays = null;
  },
  unplan: (id) => undoable("Quitada de este día", () => { const d = S.plan.days[selDay ?? today()]; d.r = d.r.filter((x) => x !== id); }),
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
  if (["q", "m", "e", "l", "fav"].includes(d.f)) { F[d.f] = d.f === "fav" ? t.checked : v; F.n = 40; $("#res").innerHTML = results(); return; }
  if (d.f === "w" || d.f === "r") { const x = S.active.items[d.i].sets[d.k]; x[d.f] = v.trim(); const p = $(`[data-plates="${d.i}"]`); p.innerHTML = platesFor(+d.i); }
  else if (d.f === "rname") rt().name = v;
  else if (["sets", "reps", "resto"].includes(d.f)) { const n = num(v); if (n === null) return; rt().items[d.i][d.f === "resto" ? "rest" : d.f] = Math.min(d.f === "sets" ? 20 : 3600, Math.max(d.f === "resto" ? 0 : 1, Math.round(n))); }
  else if (d.f === "name") S.settings.name = v.trim();
  else if (d.f === "bar") { const n = num(v); if (n !== null) S.settings.bar = n; }
  else if (d.f === "kbs") { const l = [...new Set(v.split(/[\s;]+/).map(num).filter((x) => x > 0 && x <= 100))].sort((a, b) => a - b); if (l.length) S.settings.kbs = l; }
  else return;
  save();
});
document.addEventListener("submit", (ev) => { ev.preventDefault(); if (ev.target.id === "nameform") { const v = $("#nm").value.trim(); if (v) { S.settings.name = v; save(); render(); scrollTo(0, 0); } } });
document.addEventListener("change", async (ev) => {
  const t = ev.target, d = t.dataset;
  if (d.f === "chart") { chartEx = t.value; render(); }
  else if (d.f === "media") { S.settings.media = t.checked; save(); }
  else if (["sets", "reps", "resto", "bar", "kbs"].includes(d.f)) render();
  else if (d.f === "toDay" && t.value) { S.plan.days[selDay ?? today()].r.unshift(t.value); save(); render(); }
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
const NAV = [["entrenar", "Entrenar", "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"], ["ejercicios", "Ejercicios", "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"], ["progreso", "Progreso", "M3 20h18M6 16v-5M12 16V5M18 16V9"], ["ajustes", "Ajustes", "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"]];
const view = () => { const h = location.hash.slice(1); return Object.hasOwn(V, h) ? h : "entrenar"; };
function keep(fn) { // repinta sin perder el foco del teclado
  const a = document.activeElement, d = a?.dataset; fn();
  if (d && !a.isConnected) { const q = ["a", "f", "v", "i", "k"].filter((k) => d[k] !== undefined).map((k) => `[data-${k}="${CSS.escape(d[k])}"]`).join(""); if (q) $(q)?.focus({ preventScroll: true }); }
}
function render() {
  const v = view(); $("#tip").hidden = true;
  keep(() => {
    const old = $("#view video"); $("#view").innerHTML = V[v]();
    const nw = $("#view video"); if (old && nw && old.src === nw.src) { nw.replaceWith(old); if (old.autoplay) old.play().catch(() => {}); }
    $("#nav").innerHTML = NAV.map(([k, l, p]) => `<a href="#${k}" ${k === v ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${l}</a>`).join("");
  });
  tick();
}
addEventListener("hashchange", () => { if (sheet.open) sheet.close(); render(); scrollTo(0, 0); showParty(); });
function showParty() { const x = S.sessions.find((z) => z.id === party); party = null; if (x) celebrate(x); }
if ("serviceWorker" in navigator && isSecureContext && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
let lastW = innerWidth;
addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; if (view() === "progreso") render(); } });
render();
if (broken) toast("Los datos guardados estaban dañados. He empezado de cero y conservado una copia.");
