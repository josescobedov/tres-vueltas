/* Simula partidas completas en un DOM falso con un reloj controlado. */
const { JSDOM, VirtualConsole } = require("jsdom");
const assert = require("node:assert");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");

const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function load() {
  const errors = [];
  const virtualConsole = new VirtualConsole().on("jsdomError", e => errors.push(e.message));
  const html = read("index.html").replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${read(f)}</script>`);
  const { window: w } = new JSDOM(html, {
    runScripts: "dangerously", url: "https://example.test/", virtualConsole,
    beforeParse(w) {
      let now = 0;
      const timers = [];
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

test("penalización, cambio de turno, tiempo sobrante y final", () => {
  const { w, $, click, errors, get } = load();
  click("setup"); click("all"); click("start");
  assert.equal(get("S.game.queue.length"), 40);

  click("count"); w.advance(3100);
  w.advance(400); click("pass");
  assert.equal(w.document.getElementById("clock").textContent, "35");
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
