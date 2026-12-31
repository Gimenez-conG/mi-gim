"use strict";
/* Dieta semanal, de lunes a domingo. h: momento, n: nombre, l: lo que pone tu hoja, m: ajuste propuesto, ay: ayuno. */
const PAN = "2 tostadas Dextrin de lino";
const CAFE = { h: "7 h", n: "Al levantarte", l: ["Café solo"] };
const NUEZ = "Nueces de Brasil: 1 en lugar de 4. Tienen muchísimo selenio y con 4 puedes pasarte del máximo diario.";
const BAR = "En cafetería: bocadillo integral de tortilla (2 huevos), o vegetal de atún o bonito";
const ENSALADA = "Ensalada de hojas verdes, pepino, pimiento verde y rojo, y tomate";
const ALINO = "Aliño: 10 ml de AOVE, vinagre de manzana y una pizca de sal";
const AZUL = "200-250 g de pescado azul a la plancha o al horno (boquerón, atún, bonito, caballa, salmón, sardina…)";
const KEFIR = "Postre: 125 g de kéfir de oveja con 125 g de frutos rojos";
const bonito = { h: "Mañana", n: "Desayuno", l: ["Café solo", PAN, "½ aguacate y 2 filetes de bonito en AOVE", "4 nueces de Brasil", BAR], m: ["Añade un kéfir: más proteína para ganar músculo.", NUEZ] };
const huevos = { h: "Mañana", n: "Desayuno", l: ["Café solo", PAN, "2 huevos: tortilla, revueltos, poché o cocidos", "AOVE", BAR], m: ["3 huevos en lugar de 2, y una pieza de fruta."] };
const DIETA = [
  [CAFE, bonito,
    { h: "Mediodía", n: "Comida", l: ["Bimi y brócoli salteados en AOVE", "20 g de arroz integral (en crudo)", "250 g de langostinos o gambas", "Semillas de cáñamo y tomates cherry", "Postre: 50 g de queso de oveja"], c: "Arroz: 60-80 g en crudo en lugar de 20." },
    { h: "Noche", n: "Cena", l: ["2 huevos rotos sobre calabacín y espárragos trigueros", "100 g de jamón ibérico en virutas", "1 tostada Dextrin de lino", "AOVE"], m: ["Jamón: con 40-50 g basta, es mucha sal."], c: "Añade una patata mediana." }],
  [CAFE, huevos,
    { h: "Mediodía", n: "Comida", l: ["Ensalada de tomate con rúcula, 1 aguacate y albahaca", "200 g de requesón, mató o queso fresco de oveja", ALINO, KEFIR], c: "Añade pan integral (unos 80 g) o un bol de garbanzos: esta comida casi no lleva hidratos." },
    { h: "Noche", n: "Cena", l: ["200 ml de caldo de huesos", AZUL, "1 patata mediana hervida o al caliu, con mantequilla, o en puré"] }],
  [CAFE, bonito,
    { h: "Mediodía", n: "Comida", l: ["200 ml de caldo de huesos", "Lentejas guisadas con verduras", "20 g de arroz integral (en crudo)", KEFIR], m: ["Añade 2 huevos duros: es la comida con menos proteína."], c: "Arroz: 40-60 g en crudo con las lentejas." },
    { h: "Noche", n: "Cena", l: ["200 ml de caldo de huesos", "200 g de contramuslo de pavo o pollo", "Verdura al vapor con zanahoria", ALINO], c: "Añade patata, boniato o arroz." }],
  [CAFE, huevos,
    { h: "Mediodía", n: "Comida", l: ["Menú del día (tu hoja no detalla nada)"], m: ["Elige: verdura o legumbre de primero, pescado o carne a la plancha de segundo y fruta de postre."], c: "Pide arroz, patata, pasta o legumbre como parte del menú." },
    { h: "Noche", n: "Cena", l: ["300 g de sepia, calamar o pulpo, en 10 ml de AOVE", ENSALADA], c: "Añade patata cocida o pan: tal como está, no repone energía." }],
  [CAFE, bonito,
    { h: "16 h", n: "Comida", l: [AZUL, "Hojas verdes, pepino, rábanos y 5-7 aceitunas", ALINO, "Postre: 50 g de queso de oveja"], c: "Añade 60-80 g de arroz o pasta en crudo, o 300 g de patata. Es el cambio más importante si juegas de noche." },
    { h: "Noche", n: "Cena libre, con conciencia", l: ["Mozzarella de búfala y salmón ahumado", "Tostada Dextrin de lino", "Especias al gusto"], c: "Después de jugar no te vayas a la cama sin cenar: añade pan, patata o fruta." }],
  [CAFE,
    { h: "Mañana", n: "Desayuno", l: ["Cortado", PAN, "4 lonchas de jamón ibérico", "AOVE"], m: ["Añade una pieza de fruta."] },
    { h: "Mediodía", n: "Comida", l: ["Carne de pasto, a elegir: cordero, secreto, presa, entrecot, chuletón o filete de ternera", ENSALADA + ", con 2 huevos duros y ½ aguacate", ALINO], m: ["La mayoría de semanas, mejor el filete, que es el corte más magro."], c: "Añade patata asada o arroz." },
    { h: "Noche", n: "Cena", l: ["Ayuno"], ay: true, c: "Hoy no ayunes: cena proteína, verdura y algo de arroz o patata." }],
  [CAFE,
    { h: "Mañana", n: "Desayuno", l: ["Café solo", PAN, "2 huevos: tortilla, revueltos, poché o cocidos", "½ aguacate y AOVE"], m: ["3 huevos en lugar de 2, y una pieza de fruta. Si vienes del ayuno del sábado, desayuna antes de entrenar."] },
    { h: "Mediodía", n: "Comida de vermut", l: ["Lata de berberechos, 5-7 aceitunas y 4-6 anchoas", "300 g de marisco: mejillones, almejas, gambas, sepia, calamar o pulpo", "Cada 15 días, comida familiar"], c: "Añade patata cocida o pan." },
    { h: "Noche", n: "Cena", l: ["200 ml de caldo de huesos", "1 huevo cocido o poché"], m: ["Se queda corta de proteína: 3 huevos y verdura."], c: "Añade una patata mediana." }],
];
const DIETA_TIPS = ["Bebe poca agua durante la comida y más entre horas.", "Opcional: 12-15 pistachos.", "Opcional: Vichy Catalán o kombucha con agua de mar. Llevan sal: mejor en días de sudar, y evítalas si tienes la tensión alta."];
// Qué comer según el entreno del día; h es la hora a la que entrenas
const FUEL = (h) => ({
  tenis: [[h >= 16 ? `Comida, antes de las ${h - 3} h` : "2-3 h antes", "Un buen plato de arroz, pasta, patata o pan, algo de proteína y poca grasa."], [`Merienda, ${h - 1} h`, "Un plátano o una tostada con miel."], [`Partido, desde las ${h} h`, "Unos 200 ml de agua en cada cambio de lado. Si pasa de 90 minutos: un plátano o 500 ml de bebida isotónica cada hora."], ["Al terminar", "Agua antes de la sauna. Después, cena con 20-30 g de proteína (pescado, pollo, huevos o kéfir) y arroz o patata."]],
  gym: [[`Merienda, ${h - 1} h`, "Un plátano y 200 g de queso fresco batido o skyr."], [`Gym, desde las ${h} h`, "Agua a sorbos."], ["Al terminar", "Cena con 20-30 g de proteína y una ración de arroz, patata, legumbre o pan."]],
  descanso: [["Hoy", "Sigue tu hoja tal cual: menos arroz y pan, más verdura."], ["En cada comida", "Mantén la proteína: es cuando el músculo se repara."]],
});
// Para el calendario: desayuno, comida, cena, y lo que se añade a comida y cena si entrenas
const DIETA_CORTA = [
  ["Bonito y aguacate", "Langostinos, brócoli y arroz", "Huevos rotos con jamón", "más arroz", "patata"],
  ["Huevos y tostadas", "Ensalada con queso fresco", "Pescado azul con patata", "pan o garbanzos", ""],
  ["Bonito y aguacate", "Lentejas con arroz", "Pollo con verdura", "más arroz", "patata"],
  ["Huevos y tostadas", "Menú del día", "Sepia o pulpo con ensalada", "arroz o pasta", "patata o pan"],
  ["Bonito y aguacate", "Pescado azul con ensalada", "Cena libre", "arroz o pasta", "pan o patata"],
  ["Jamón y tostadas", "Carne con ensalada", "Ayuno", "patata", "cena, no ayunes"],
  ["Huevos y aguacate", "Vermut y marisco", "Caldo y huevo", "patata o pan", "patata"],
];
