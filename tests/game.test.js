/* Simula partidas completas en un DOM falso con un reloj controlado. */
const { JSDOM, VirtualConsole } = require("jsdom");
const assert = require("node:assert");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");

const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function load(stored, setupWindow) {
  const errors = [];
  const virtualConsole = new VirtualConsole().on("jsdomError", e => errors.push(e.message));
  const html = read("index.html").replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${read(f)}</script>`);
  const { window: w } = new JSDOM(html, {
    runScripts: "dangerously", url: "https://example.test/", virtualConsole,
    beforeParse(w) {
      let now = 0;
      const timers = [];
      if (stored) w.localStorage.setItem("tresvueltas.v1", stored);
      if (setupWindow) setupWindow(w);
      w.scrollTo = () => {};
      w.Date.now = () => now;
      w.setInterval = (fn, ms) => { const t = { fn, ms, next: now + ms }; timers.push(t); return t; };
      w.clearInterval = t => { if (t) t.dead = true; };
      w.advance = ms => {
        for (let i = 0; i < ms; i += 100) {
          now += 100;
          for (const t of [...timers]) if (!t.dead && now >= t.next) { t.next += t.ms; t.fn(); }
        }
      };
    }
  });
  const $ = a => w.document.querySelector(`[data-a="${a}"]`);
  const click = a => { assert.ok($(a), `falta el botón ${a}: ${w.document.body.textContent.slice(0, 120)}`); $(a).click(); };
  return { w, $, click, errors, get: code => w.eval(code) };
}

test("no hay palabras repetidas dentro de una categoría", () => {
  const { get } = load();
  assert.equal(get("Object.keys(CATS).flatMap(k => pool(k).filter((x, i, a) => a.indexOf(x) !== i)).join()"), "");
});

test("deslizar la carta y recordar nombres", () => {
  const { w, click, errors, get } = load();
  click("setup");
  w.document.getElementById("newname").value = "Ana, Luis";
  click("addname");
  click("next"); click("start"); click("count"); w.advance(3100);
  const swipe = dx => {
    w.advance(400);
    const el = w.document.querySelector(".word");
    for (const [type, x] of [["pointerdown", 200], ["pointermove", 200 + dx], ["pointerup", 200 + dx]])
      el.dispatchEvent(Object.assign(new w.MouseEvent(type, { bubbles: true, clientX: x }), { pointerId: 1 }));
  };
  swipe(20);
  assert.equal(get("S.game.queue.length"), 40, "un toque corto no cuenta");
  swipe(120);
  assert.equal(get("S.game.queue.length"), 39, "derecha acierta");
  swipe(-120);
  assert.equal(get("S.game.queue.length"), 39, "izquierda pasa");
  w.advance(40000);
  assert.equal(w.document.querySelectorAll(".slip.yes").length, 1);
  assert.equal(get("S.names.join()"), "Ana,Luis");
  assert.deepEqual(errors, []);
});

test("repartir y mezclar equipos", () => {
  const { w, $, click, errors, get } = load();
  click("setup");
  w.document.getElementById("newname").value = "Ana, Luis, Eva, Juan, Marta";
  click("addname");
  click("next");
  const sizes = () => get("S.teams.map(t => t.length).sort().join()");
  assert.equal(sizes(), "2,3");
  for (let i = 0; i < 20; i++) {
    const before = get("S.teams[0].slice().sort().join()");
    click("mix");
    assert.notEqual(get("S.teams[0].slice().sort().join()"), before, "mezclar cambia los equipos");
    assert.equal(sizes(), "2,3");
    assert.equal(get("S.teams.flat().sort().join()"), "Ana,Eva,Juan,Luis,Marta");
  }
  const name = get("S.teams[0][0]");
  $("move").click();
  assert.ok(get("S.teams[1]").includes(name), "tocar cambia de equipo");
  click("start");
  assert.equal(get("S.game.players.flat().length"), 5);
  assert.deepEqual(errors, []);
});

test("activar nombres guardados con un toque", () => {
  const { w, click, errors, get } = load();
  click("setup");
  w.document.getElementById("newname").value = "Ana, Luis";
  click("addname");
  const chip = n => w.document.querySelector('[data-a="name"][data-v="' + n + '"]');
  chip("Ana").click();
  assert.equal(get("roster().join()"), "Luis");
  chip("Ana").click();
  assert.equal(get("roster().join()"), "Luis,Ana");
  w.document.getElementById("newname").value = "ana";
  click("addname");
  assert.equal(get("S.names.join()"), "Ana,Luis", "no duplica nombres");
  click("erase"); chip("Luis").click();
  assert.equal(get("S.names.join()"), "Ana");
  assert.deepEqual(errors, []);
});

test("penalización, cambio de turno, tiempo sobrante y final", () => {
  const { w, $, click, errors, get } = load();
  click("setup"); click("all"); click("next");
  assert.equal(get("S.game.queue.length"), 40);

  click("count"); w.advance(3100);
  w.advance(400); click("pass");
  assert.equal(w.document.getElementById("clock").textContent, "35");
  assert.equal(w.document.querySelector(".flash").textContent, "−5 s");
  w.advance(400); click("hit");
  w.advance(40000); click("confirm");
  assert.equal(get("S.game.team"), 1);
  assert.equal(get("S.game.queue.length"), 39);

  let turns = 0, carried = false;
  while (get("S.game") && turns++ < 50) {
    click("count"); w.advance(3100);
    while ($("hit")) { w.advance(400); if ($("hit")) click("hit"); }
    const round = get("S.game.round");
    click("confirm");
    if (get("S.game") && get("S.game.round") > round && get("S.game.carry") >= 5) carried = true;
  }
  assert.ok(carried, "nunca sobró tiempo");
  assert.match(w.document.body.textContent, /Gana|Empate/);
  assert.deepEqual(errors, []);
});

test("la revisión anuncia quién va y el final muestra nombres y revancha", () => {
  const { w, click, errors, get } = load();
  click("setup");
  w.document.getElementById("newname").value = "Ana, Luis, Eva, Juan";
  click("addname"); click("next"); click("start");
  click("count"); w.advance(3100); w.advance(400); click("hit"); w.advance(41000);
  assert.equal(w.document.querySelector(".total strong").textContent, "1");
  const next = get("S.game.players[1][0]");
  assert.ok(w.document.querySelector('[data-a="confirm"]').textContent.includes("ahora va " + next));
  get("S.game.score = [[5,5,5,0],[1,1,1,0]]; final()");
  assert.equal(w.document.querySelector(".final h1").textContent, "Limón");
  for (const n of ["Ana", "Luis", "Eva", "Juan"]) assert.ok(w.document.querySelector(".results").textContent.includes(n));
  click("start");
  assert.equal(get("S.game.players.flat().length"), 4);
  assert.equal(get("S.game.round"), 0);
  assert.deepEqual(errors, []);
});

test("una partida a medias se puede continuar, también a mitad de turno", () => {
  const first = load();
  first.click("setup"); first.click("next");
  first.click("count"); first.w.advance(3100);
  first.w.advance(10000); first.click("hit");
  const stored = first.w.localStorage.getItem("tresvueltas.v1");

  /* se abre la app de nuevo con lo que quedó guardado */
  const { w, $, click, errors, get } = load(stored);
  assert.match(w.document.body.textContent, /partida a medias/);
  assert.ok($("setup"), "se puede empezar otra");
  click("resume"); click("unpause"); w.advance(3100);
  assert.equal(get("S.game.queue.length"), 39);
  const left = Number(w.document.getElementById("clock").textContent);
  assert.ok(left >= 29 && left <= 30, "quedan " + left);
  w.advance(31000);
  assert.equal(w.document.querySelectorAll(".slip.yes").length, 1);
  assert.deepEqual(errors, []);
});

test("atrás pausa el turno, y la pausa permite salir y vuelve con cuenta atrás", () => {
  const { w, $, click, errors, get } = load();
  const back = () => w.dispatchEvent(new w.PopStateEvent("popstate"));
  click("setup"); click("next");
  click("count"); back();
  assert.ok($("count"), "atrás cancela la cuenta atrás");
  click("count"); w.advance(3100); w.advance(5000);
  back();
  assert.ok($("unpause"), "atrás en un turno pausa");
  w.advance(20000); click("unpause"); w.advance(3100);
  assert.equal(w.document.getElementById("clock").textContent, "35", "la pausa y la cuenta atrás no gastan tiempo");
  click("pause"); click("home");
  assert.ok($("resume"));
  w.advance(60000);
  assert.ok($("resume"), "fuera de la partida el reloj no corre");
  click("resume"); click("unpause"); back();
  assert.ok($("unpause"), "atrás en la cuenta atrás vuelve a la pausa");
  click("home"); click("setup"); back();
  assert.ok($("resume"), "atrás vuelve al inicio");
  assert.equal(get("view"), "home");
  assert.deepEqual(errors, []);
});

test("avisa cuando hay una versión nueva, pero no en la primera instalación", () => {
  const fake = controller => w => {
    const sw = new w.EventTarget();
    sw.controller = controller;
    sw.register = () => new Promise(() => {});
    Object.defineProperty(w.navigator, "serviceWorker", { value: sw });
  };
  for (const [controller, shown] of [[{}, true], [null, false]]) {
    const { w, $, errors } = load(null, fake(controller));
    w.navigator.serviceWorker.dispatchEvent(new w.Event("controllerchange"));
    assert.equal(!!$("reload"), shown);
    assert.deepEqual(errors, []);
  }
});
