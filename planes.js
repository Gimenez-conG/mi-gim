"use strict";
/* Tipos de ejercicio, rutinas preparadas y planes semanales. Edita aquí para cambiarlos. */
const TYPES = {
  fuerza: { n: "Fuerza", img: "kettlebell-goblet-squat", i: '<path d="M8.5 10a5 5 0 1 1 7 0"/><path d="M8 10h8a6 6 0 0 1 1 10H7a6 6 0 0 1 1-10z" fill="currentColor"/>' },
  resistencia: { n: "Resistencia", img: "kettlebell-swing", i: '<path d="M13 2 5 14h6l-1 8 9-13h-7z" fill="currentColor"/>' },
  fondo: { n: "Fondo", img: "trail-run", i: '<path d="M2 13h4l3-8 5 15 3-7h5"/>' },
  estira: { n: "Estiramientos", img: "worlds-greatest-stretch", i: '<circle cx="6" cy="8" r="2.2" fill="currentColor"/><path d="M8 12c3-4 8-4 9 1v8M8 12l-3 7M17 13l4 8"/>' },
  boxeo: { n: "Boxeo", img: "shadow-boxing", i: '<path d="M7 17V9a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v3a5 5 0 0 1-3 4v1zM7 13H5a2.5 2.5 0 0 1 0-5h5" fill="currentColor" stroke-width="1.5"/><path d="M8 21h9"/>' },
  calienta: { n: "Calentamiento", i: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-7 2 1 3 2.500 3 4 1-2 1.500-5 .5-9z" fill="currentColor"/>' },
  sauna: { n: "Sauna", i: '<path d="M4 20h16M7 16c-2-3 2-4 0-7s2-3 0-6M12 16c-2-3 2-4 0-7s2-3 0-6M17 16c-2-3 2-4 0-7s2-3 0-6"/>' },
  tenis: { n: "Tenis", i: '<circle cx="12" cy="12" r="9"/><path d="M6 5.5c4 3.500 4 9.500 0 13M18 5.500c-4 3.500-4 9.500 0 13"/>' },
  descanso: { n: "Descanso", i: '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>' },
};
// Cardio largo: se mide en minutos.
const LONG = new Set("arc-trainer cycling-warmup incline-treadmill-walk trail-run treadmill-run long-run tempo-run indoor-cycling-spin elliptical stair-climber rowing-machine-steady-state breaststroke-swim backstroke-swim freestyle-swim steady-state-ride hiking running-cooldown cycling-cooldown".split(" "));
const BOX = new Set("shadow-boxing boxer-shuffle jump-rope".split(" "));
const BALLISTIC = new Set("kettlebell-swing single-arm-kettlebell-swing hand-to-hand-kettlebell-swing kettlebell-snatch single-arm-kettlebell-clean double-kettlebell-clean-and-press kettlebell-thruster kettlebell-high-pull kettlebell-push-press kettlebell-farmers-carry kettlebell-suitcase-carry kettlebell-racked-carry".split(" "));

// [ejercicio, series, repeticiones / segundos / minutos, descanso en segundos]
const TPL = {
  g1: { n: "Gym 1: pierna, rodilla y lumbares", t: "fuerza", tip: "Prensa lenta: 3 segundos al bajar y 3 al subir, hasta donde la rodilla vaya cómoda.", l: [["cycling-warmup", 1, 7, 0], ["push-up", 3, 10, 45], ["front-plank", 3, 30, 30], ["elbow-side-plank", 3, 25, 30], ["wall-sit", 4, 40, 60], ["machine-leg-press", 3, 10, 90], ["kettlebell-romanian-deadlift", 3, 10, 90], ["seated-leg-curl", 3, 12, 60], ["machine-seated-cable-row", 3, 10, 75], ["machine-45-degree-back-extension", 2, 12, 60], ["eccentric-calf-lowers", 2, 12, 45], ["steady-state-ride", 1, 12, 0], ["spiderman-stretch", 2, 30, 10], ["adductor-groin-stretch", 2, 30, 10], ["cat-camel", 1, 10, 0]] },
  g2: { n: "Gym 2: espalda, hombro y core", t: "fuerza", tip: "Dominadas: usa una goma con la que te sobren 1 o 2 repeticiones. Cuando hagas 4 series de 8, pasa a una más fina.", l: [["boxer-shuffle", 2, 60, 15], ["shadow-boxing", 2, 120, 30], ["push-up", 3, 10, 45], ["front-plank", 3, 30, 30], ["elbow-side-plank", 3, 25, 30], ["scapular-pull-up", 2, 8, 45], ["band-assisted-pull-up", 4, 5, 120], ["lat-pulldown", 2, 10, 75], ["chest-supported-t-bar-row", 3, 10, 75], ["single-arm-kettlebell-military-press-to-side", 3, 8, 75], ["cable-seated-rope-face-pull", 3, 12, 60], ["cable-external-rotation", 2, 15, 30], ["bird-dog", 2, 8, 30], ["loaded-wrist-extensor-eccentric", 2, 12, 30], ["incline-treadmill-walk", 1, 12, 0], ["doorway-chest-stretch", 2, 30, 10], ["wall-horizontal-adduction-shoulder-stretch", 2, 30, 10], ["open-book-rotations", 1, 8, 0]] },
  g3: { n: "Gym 3: cuerpo completo con rusas", t: "fuerza", tip: "Mañana hay partido: termina con la sensación de poder hacer 3 repeticiones más.", l: [["cycling-warmup", 1, 7, 0], ["push-up", 3, 10, 45], ["front-plank", 3, 30, 30], ["elbow-side-plank", 3, 25, 30], ["wall-sit", 3, 40, 60], ["kettlebell-deadlift", 3, 8, 90], ["kettlebell-swing", 5, 10, 60], ["band-assisted-pull-up", 3, 4, 90], ["kettlebell-hip-thrust", 3, 12, 60], ["cable-pallof-press", 2, 10, 45], ["kettlebell-suitcase-carry", 2, 30, 45], ["band-external-rotation", 2, 15, 30], ["spiderman-stretch", 2, 30, 10], ["adductor-groin-stretch", 2, 30, 10], ["cat-camel", 1, 10, 0]] },
  pr: { n: "Calentamiento antes del partido", t: "calienta", tip: "Termina sudando un poco y pelotea suave antes de sacar fuerte.", l: [["boxer-shuffle", 2, 60, 10], ["hip-circles", 1, 10, 0], ["leg-swings-front-to-back", 1, 12, 0], ["side-to-side-leg-swings", 1, 12, 0], ["arm-circles-front-back", 1, 15, 0], ["bodyweight-squat-to-stand", 1, 8, 0], ["glute-bridge", 1, 12, 0], ["wall-sit", 2, 30, 30], ["band-external-rotation", 1, 15, 0]] },
  po: { n: "Estiramientos después del partido", t: "estira", tip: "Suave y sin rebotes. Tira, pero no duele.", l: [["spiderman-stretch", 2, 30, 10], ["adductor-groin-stretch", 2, 30, 10], ["cat-camel", 1, 10, 0], ["open-book-rotations", 1, 8, 0], ["doorway-chest-stretch", 2, 30, 10], ["wall-horizontal-adduction-shoulder-stretch", 2, 30, 10], ["seated-wrist-extensor-stretch", 2, 30, 10]] },
  fa: { n: "Fuerza con pesas rusas A", t: "fuerza", l: [["kettlebell-goblet-squat", 3, 8, 90], ["kettlebell-single-arm-row", 3, 10, 75], ["push-up", 3, 10, 75], ["kettlebell-suitcase-carry", 3, 30, 60], ["dead-bug", 2, 10, 45], ["band-external-rotation", 2, 15, 45]] },
  fb: { n: "Fuerza con pesas rusas B", t: "fuerza", l: [["kettlebell-romanian-deadlift", 3, 8, 90], ["single-arm-kettlebell-military-press-to-side", 3, 6, 75], ["kettlebell-racked-reverse-lunge", 2, 8, 75], ["eccentric-calf-lowers", 3, 12, 45], ["elbow-side-plank", 2, 25, 45], ["loaded-wrist-extensor-eccentric", 2, 12, 45]] },
  re: { n: "Resistencia con pesas rusas", t: "resistencia", l: [["kettlebell-swing", 4, 12, 45], ["kettlebell-goblet-squat", 3, 10, 45], ["kettlebell-suitcase-carry", 3, 40, 45], ["mountain-climber", 3, 20, 40]] },
  fo: { n: "Fondo suave en bici", t: "fondo", l: [["cycling-warmup", 1, 5, 0], ["steady-state-ride", 1, 30, 0], ["cycling-cooldown", 1, 5, 0]] },
  fc: { n: "Fondo suave corriendo", t: "fondo", l: [["incline-treadmill-walk", 1, 5, 0], ["trail-run", 1, 25, 0], ["running-cooldown", 1, 5, 0]] },
  bo: { n: "Boxeo por asaltos", t: "boxeo", l: [["jump-rope", 3, 60, 45], ["boxer-shuffle", 2, 60, 30], ["shadow-boxing", 5, 120, 60], ["push-up", 2, 10, 60], ["bicycle-crunches", 2, 15, 45]] },
  es: { old: true, n: "Estiramientos después del tenis", t: "estira", l: [["half-kneeling-hip-flexor-rock", 2, 30, 10], ["adductor-groin-stretch", 2, 30, 10], ["worlds-greatest-stretch", 2, 30, 10], ["doorway-chest-stretch", 2, 30, 10], ["wall-horizontal-adduction-shoulder-stretch", 2, 30, 10], ["seated-wrist-extensor-stretch", 2, 30, 10]] },
};
// main: sesiones en días sin tenis. extra: sesión el mismo día que un partido, después de jugar.
const PLANS = {
  gym3: { n: "3 de gym y 3 de tenis", d: "Tu plan. Sesiones de 60 a 90 minutos, con calentamiento y estiramientos en cada partido, y un día de descanso.", main: ["g1", "g2", "g3"], extra: null },
  equilibrada: { n: "Fuerza y boxeo", d: "Dos días de fuerza y uno de boxeo. La semana de base.", main: ["fa", "bo"], extra: "fb" },
  resistencia: { n: "Resistencia y fondo", d: "Fuerza, cardio suave y un circuito con pesas rusas.", main: ["fa", "fo"], extra: "re" },
  suave: { n: "Semana suave", d: "Para semanas de torneo o si te notas cargado.", main: ["fa", "fo"], extra: null },
};
// Versiones anteriores: si tu rutina sigue igual que una de estas, se actualiza sola; si la has cambiado, se respeta.
const PREV = {"g2":["boxer-shuffle,2,60,15;shadow-boxing,2,120,30;push-up,3,10,45;front-plank,3,30,30;elbow-side-plank,3,25,30;lat-pulldown,3,10,75;chest-supported-t-bar-row,3,10,75;single-arm-kettlebell-military-press-to-side,3,8,75;cable-seated-rope-face-pull,3,12,60;cable-external-rotation,2,15,30;bird-dog,2,8,30;loaded-wrist-extensor-eccentric,2,12,30;doorway-chest-stretch,2,30,10;wall-horizontal-adduction-shoulder-stretch,2,30,10;open-book-rotations,1,8,0","boxer-shuffle,2,60,15;shadow-boxing,2,120,30;push-up,3,10,45;front-plank,3,30,30;elbow-side-plank,3,25,30;scapular-pull-up,2,8,45;band-assisted-pull-up,4,5,120;lat-pulldown,2,10,75;chest-supported-t-bar-row,3,10,75;single-arm-kettlebell-military-press-to-side,3,8,75;cable-seated-rope-face-pull,3,12,60;cable-external-rotation,2,15,30;bird-dog,2,8,30;loaded-wrist-extensor-eccentric,2,12,30;doorway-chest-stretch,2,30,10;wall-horizontal-adduction-shoulder-stretch,2,30,10;open-book-rotations,1,8,0"],"g3":["cycling-warmup,1,7,0;push-up,3,10,45;front-plank,3,30,30;elbow-side-plank,3,25,30;wall-sit,3,40,60;kettlebell-deadlift,3,8,90;kettlebell-swing,4,10,60;kettlebell-single-arm-row,3,10,60;kettlebell-hip-thrust,3,12,60;cable-pallof-press,2,10,45;kettlebell-suitcase-carry,2,30,45;band-external-rotation,2,15,30;spiderman-stretch,2,30,10;adductor-groin-stretch,2,30,10;cat-camel,1,10,0","cycling-warmup,1,7,0;push-up,3,10,45;front-plank,3,30,30;elbow-side-plank,3,25,30;wall-sit,3,40,60;kettlebell-deadlift,3,8,90;kettlebell-swing,4,10,60;band-assisted-pull-up,3,4,90;kettlebell-hip-thrust,3,12,60;cable-pallof-press,2,10,45;kettlebell-suitcase-carry,2,30,45;band-external-rotation,2,15,30;spiderman-stretch,2,30,10;adductor-groin-stretch,2,30,10;cat-camel,1,10,0"],"pr":["boxer-shuffle,2,60,10;hip-circles,1,10,0;leg-swings-front-to-back,1,12,0;side-to-side-leg-swings,1,12,0;arm-circles-front-back,1,15,0;bodyweight-squat-to-stand,1,8,0;glute-bridge,1,12,0;wall-sit,2,30,30;band-external-rotation,1,15,0;a-skips,2,20,15"],"g1":["cycling-warmup,1,7,0;push-up,3,10,45;front-plank,3,30,30;elbow-side-plank,3,25,30;wall-sit,4,40,60;machine-leg-press,3,10,90;kettlebell-romanian-deadlift,3,10,90;seated-leg-curl,3,12,60;machine-seated-cable-row,3,10,75;machine-45-degree-back-extension,2,12,60;eccentric-calf-lowers,2,12,45;spiderman-stretch,2,30,10;adductor-groin-stretch,2,30,10;cat-camel,1,10,0"]};
const COMBOS = ["Jab", "Jab · Directo", "Jab · Jab · Directo", "Jab · Directo · Gancho", "Directo · Gancho · Directo", "Jab · Directo · Esquiva", "Jab · Uppercut · Gancho", "Muévete y respira", "Gancho abajo · Gancho arriba", "Jab · Paso atrás · Directo"];
const WD = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Reparte el plan: el último día libre es descanso y las sesiones quedan separadas. */
function layout(key, tennis) {
  const p = PLANS[key], days = WD.map((_, i) => ({ t: tennis.includes(i), r: [] })), used = [];
  const free = days.map((d, i) => i).filter((i) => !days[i].t), rest = free.length ? free[free.length - 1] : -1;
  const far = (i) => Math.min(7, ...used.map((u) => Math.min((i - u + 7) % 7, (u - i + 7) % 7)));
  const place = (k, wantTennis) => {
    const c = days.map((_, i) => i).filter((i) => i !== rest && !used.includes(i)), pref = c.filter((i) => days[i].t === wantTennis);
    const list = pref.length ? pref : c;
    const i = !wantTennis && pref.length ? list[0] : list.slice().sort((a, b) => far(b) - far(a) || a - b)[0];
    days[i].r.push(k); used.push(i);
  };
  p.main.forEach((k) => place(k, false)); if (p.extra) place(p.extra, true);
  days.forEach((d) => { if (d.t) d.r = ["pr", ...d.r, "po"]; });
  return days;
}
