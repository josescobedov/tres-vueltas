"use strict";
const RULES = [
  ["Describe","Di lo que quieras, menos las palabras de la carta."],
  ["Una palabra","Una sola palabra por carta y una sola respuesta."],
  ["Mímica","Gestos y sonidos, sin hablar."],
  ["Estatua","Una sola postura, sin moverte ni hacer ruido."]
];
/* icono y color de cada categoría, y de cada ronda */
const LOOK = {"Animales":["🦒","#ffb04a"],"Comida":["🍕","#ff7a6b"],"Cine y series":["🎬","#c79bff"],"Famosos":["🌟","#ffd23f"],"Objetos":["🔦","#6fe0d0"],"Profesiones":["🧑‍🚒","#7fb4ff"],"Acciones":["🤸","#a5e65a"],"Lugares":["🗺️","#4fd1ff"],"Deporte":["⚽","#5ee6a0"],"Tecnología":["🤖","#a9b8ff"],"Fiesta":["🎉","#ff8ac4"],"Difícil":["🧠","#ff9f7a"],"Mis palabras":["✏️","#e8e0ff"]};
const ROUND = [["💬","#ffd23f"],["☝️","#4fd1ff"],["🎭","#ff8ac4"],["🗿","#a5e65a"]];
const catOf = w => catNames().find(c => S.cats.includes(c) && pool(c).includes(w)) || catNames().find(c => pool(c).includes(w)) || "Mis palabras";
const TEAMS = ["Equipo Limón","Equipo Uva"];
const KEY = "tresvueltas.v1";
const app = document.getElementById("app");

let S = {
  cats:["Animales","Comida","Objetos"], secs:40, cards:40, penalty:true, statue:false, sound:true,
  players:["",""], roster:null, teams:null, names:[], custom:"", used:[], game:null
};
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
/* partidas guardadas con la versión anterior: un cuadro por equipo */
if (S.roster === null) S.roster = S.players.filter(Boolean).join(", ");
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

const list = s => s.split(/[\n,|]+/).map(x => x.trim()).filter(Boolean);
if (S.teams === null) S.teams = S.players.map(list);
S.names = [...new Set(S.names.concat(list(S.roster)))];
const pool = name => list(name === "Mis palabras" ? S.custom : CATS[name] || "");
const catNames = () => Object.keys(CATS).concat(list(S.custom).length ? ["Mis palabras"] : []);
function shuffle(a){ for (let i=a.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* Sonidos sintetizados: no hay archivos de audio */
let ac;
function beep(freqs, dur=.12, type="triangle"){
  if (!S.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    freqs.forEach((f,i) => {
      const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime+i*dur;
      o.type=type; o.frequency.value=f;
      g.gain.setValueAtTime(.22,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t+dur);
    });
  } catch (e) {}
}
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
let lock;
async function awake(){ try { lock = await navigator.wakeLock.request("screen"); } catch (e) {} }

/* Partida */
let timer = null, turn = null, tapAt = 0, view = "home", updated = false;
const roundsTotal = () => S.game.statue ? 4 : 3;

function available(){ return [...new Set(S.cats.flatMap(pool))]; }
function newGame(){
  const all = available();
  if (!all.length) return;
  const used = new Set(S.used);
  let fresh = shuffle(all.filter(w => !used.has(w)));
  if (fresh.length < Math.min(S.cards, all.length)) {
    S.used = S.used.filter(w => !all.includes(w));
    fresh = fresh.concat(shuffle(all.filter(w => !fresh.includes(w))));
  }
  const deck = fresh.slice(0, S.cards);
  syncTeams();
  S.players = S.teams.map(t => t.join(", "));
  S.names = [...new Set(S.names.concat(roster()))];
  S.used = S.used.concat(deck).slice(-900);
  S.game = { deck, queue:shuffle(deck.slice()), round:0, team:0, idx:[0,0], carry:0,
    score:[[0,0,0,0],[0,0,0,0]], players:S.players.map(list), statue:S.statue, secs:S.secs, penalty:S.penalty };
  save(); lobby();
}
function playerName(){
  const g=S.game, p=g.players[g.team];
  return p.length ? p[g.idx[g.team] % p.length] : TEAMS[g.team];
}

function render(html){ app.dataset.view = view; app.innerHTML = html; window.scrollTo(0,0); }

function home(){
  view="home";
  render(`<div class="grow">
    <div class="logo" aria-hidden="true"><i>1</i><i>2</i><i>3</i></div>
    <h1 class="title center">Tres<span>Vueltas</span></h1>
    <p class="mute center">Adivinad las mismas cartas describiendo, con una palabra y con mímica. Un móvil, dos equipos.</p>
    ${updated?`<button class="update" data-a="reload">Hay una versión nueva · Actualizar</button>`:""}
    ${S.game ? `<div class="saved">
      <h3>Tienes una partida a medias</h3>
      <p class="mute">Ronda ${S.game.round+1} de ${roundsTotal()}. ${TEAMS.map((n,t)=>n.replace("Equipo ","")+" "+S.game.score[t].reduce((x,y)=>x+y,0)).join(", ")}.</p>
      <button class="big go" data-a="resume">Continuar partida</button>
      <button class="big" data-a="setup">Nueva partida</button>
    </div>` : `<button class="big go" data-a="setup">Partida nueva</button>`}
    <button data-a="rules">Reglas</button>
    ${canInstall()?`<button data-a="install">Instalar app</button>`:""}
    <button data-a="sound">Sonido: ${S.sound?"activado":"desactivado"}</button>
  </div>`);
}
function rules(){
  view="rules";
  render(`<h2>Reglas</h2>
  <p>Gana el equipo que más cartas acierte sumando todas las rondas. Las cartas son las mismas en cada ronda, así que conviene memorizarlas.</p>
  <p>En su turno, una persona coge el móvil y hace adivinar cartas a su equipo. Al acabar se revisan los aciertos y el móvil pasa al otro equipo.</p>
  ${RULES.map((r,i)=>`<div><h3>Ronda ${i+1}: ${r[0]}${i==3?" (opcional)":""}</h3><p>${r[1]}</p></div>`).join("")}
  <p class="mute">Si se terminan las cartas y te quedan 5 segundos o más, empiezas la ronda siguiente con ese tiempo.</p>
  <button class="big go" data-a="home">Volver</button>`);
}
function setup(){
  view="setup";
  const n = available().length;
  const opts = (key, vals) => `<div class="row">${vals.map(v=>`<button data-a="set" data-k="${key}" data-v="${v}" class="seg ${S[key]===v?"on":""}" aria-pressed="${S[key]===v}">${v}</button>`).join("")}</div>`;
  render(`<h2>¿Quién juega?</h2>
  <div class="row add"><input id="newname" aria-label="Nombre nuevo" placeholder="Escribe un nombre" enterkeyhint="done" autocomplete="off"><button class="go" data-a="addname">Añadir</button></div>
  <div id="players">${playersHtml()}</div>
  <h2>Categorías</h2>
  <div class="row"><button data-a="all">Todas</button><button data-a="none">Ninguna</button></div>
  <div class="grid">${catNames().map(c=>`<button style="--c:${LOOK[c][1]}" class="cat ${S.cats.includes(c)?"on":""}" aria-pressed="${S.cats.includes(c)}" data-a="cat" data-v="${esc(c)}"><b aria-hidden="true">${LOOK[c][0]}</b>${esc(c)}<small>${pool(c).length} palabras</small></button>`).join("")}</div>
  <h3>Mis palabras</h3>
  <textarea id="custom" placeholder="Separadas por comas o una por línea">${esc(S.custom)}</textarea>
  <h3>Segundos por turno</h3>${opts("secs",[30,40,60,90])}
  <h3>Cartas en la partida</h3>${opts("cards",[20,30,40,60])}
  <label class="check"><input type="checkbox" id="penalty" ${S.penalty?"checked":""}>Pasar en la ronda 1 resta 5 segundos</label>
  <label class="check"><input type="checkbox" id="statue" ${S.statue?"checked":""}>Añadir una cuarta ronda: Estatua</label>
  <p class="mute">${n ? `${n} palabras disponibles. Entran ${Math.min(n,S.cards)} en la partida.` : "Elige al menos una categoría."}</p>
  <button class="big go" data-a="next" ${n?"":"disabled style=opacity:.4"}>Siguiente</button>
  <button data-a="home">Volver</button>`);
}
/* Jugadores: se toca un nombre guardado para que juegue, o se escribe uno nuevo */
let erasing = false;
function playersHtml(){
  const playing = roster();
  return `<p class="mute">${erasing ? "Toca un nombre para borrarlo." : playing.length ? `Juegan ${playing.length}. Toca un nombre para ponerlo o quitarlo.` : S.names.length ? "Toca los nombres de quienes juegan." : "Escribe los nombres, o sigue sin ellos."}</p>
  <div class="names">${S.names.map(n=>`<button data-a="name" data-v="${esc(n)}" class="${erasing?"erase":playing.includes(n)?"sel":""}" aria-pressed="${playing.includes(n)}">${erasing?"✗ ":playing.includes(n)?"✓ ":""}${esc(n)}</button>`).join("")}</div>
  ${removed?`<button class="link" data-a="undo">Deshacer: recuperar a ${esc(removed.name)}</button>`:""}
  ${S.names.length?`<p class="mute">Para borrar un nombre, arrástralo a la papelera.</p><button class="link" data-a="erase">${erasing?"Terminar de borrar":"Borrar nombres guardados"}</button>`:""}`;
}
function refreshPlayers(){
  save();
  const el = document.getElementById("players");
  if (el) el.innerHTML = playersHtml();
}
function addNames(){
  const input = document.getElementById("newname");
  if (!input) return;
  const typed = list(input.value);
  input.value = "";
  if (!typed.length) return;
  /* "ana" y "Ana" son la misma persona */
  const found = typed.map(t => S.names.find(n => n.toLowerCase() === t.toLowerCase()) || t);
  S.names = [...new Set(found.concat(S.names))];
  S.roster = [...new Set(roster().concat(found))].join(", ");
  erasing = false;
  refreshPlayers();
}
function toggleName(n){
  if (erasing) removeName(n);
  else S.roster = (roster().includes(n) ? roster().filter(x => x !== n) : roster().concat(n)).join(", ");
  refreshPlayers();
}

function removeName(n){
  S.names = S.names.filter(x => x !== n);
  S.roster = roster().filter(x => x !== n).join(", ");
}

/* Arrastrar un nombre guardado a la papelera lo borra. Un toque sigue poniéndolo o quitándolo. */
let held = null, swallowClick = false, removed = null;
const overTrash = e => {
  const t = document.getElementById("trash");
  if (!t) return false;
  const r = t.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
};
app.addEventListener("pointerdown", e => {
  const el = e.target.closest('#players [data-a="name"]');
  if (!el || held) return;
  held = { el, id:e.pointerId, x:e.clientX, y:e.clientY, moved:false };
  try { el.setPointerCapture(e.pointerId); } catch (x) {}
});
app.addEventListener("pointermove", e => {
  if (!held || e.pointerId !== held.id) return;
  const dx=e.clientX-held.x, dy=e.clientY-held.y;
  if (!held.moved){
    if (Math.hypot(dx,dy) < 10) return;
    held.moved = true;
    held.el.classList.add("dragging");
    const bin = document.createElement("div");
    bin.id = "trash";
    bin.textContent = "🗑️ Suelta aquí para borrar";
    document.body.appendChild(bin);
  }
  held.el.style.transform = `translate(${dx}px,${dy}px) rotate(-4deg)`;
  document.getElementById("trash").classList.toggle("over", overTrash(e));
});
function letGo(e){
  if (!held || e.pointerId !== held.id) return;
  const { el, moved } = held;
  held = null;
  if (!moved) return; /* un toque lo gestiona el clic */
  const bin = e.type === "pointerup" && overTrash(e);
  document.getElementById("trash").remove();
  el.style.transform = "";
  el.classList.remove("dragging");
  /* el clic que sigue a un arrastre no debe activar el nombre */
  swallowClick = true; setTimeout(() => swallowClick = false, 0);
  if (!bin) return;
  const name = el.dataset.v;
  removed = { name, playing: roster().includes(name), at: S.names.indexOf(name) };
  removeName(name);
  buzz(40); beep([200],.15,"sawtooth");
  refreshPlayers();
}
app.addEventListener("pointerup", letGo);
app.addEventListener("pointercancel", letGo);
function undoRemove(){
  if (!removed) return;
  S.names.splice(removed.at, 0, removed.name);
  if (removed.playing) S.roster = roster().concat(removed.name).join(", ");
  removed = null;
  refreshPlayers();
}

/* Reparto en equipos */
const roster = () => [...new Set(list(S.roster))];
function syncTeams(){
  const all = roster();
  S.teams = S.teams.map(t => t.filter(n => all.includes(n)));
  all.filter(n => !S.teams.flat().includes(n))
    .forEach(n => S.teams[S.teams[0].length <= S.teams[1].length ? 0 : 1].push(n));
}
function next(){ addNames(); if (roster().length) teams(); else newGame(); }
function teams(){
  view="teams"; syncTeams(); save();
  render(`<h2>Equipos</h2>
  <p class="mute">Arrastra cada nombre a un equipo, o tócalo para cambiarlo.</p>
  ${[0,1].map(t=>`<div class="team zone t${t}" data-t="${t}"><strong>${TEAMS[t]} (${S.teams[t].length})</strong>
    <div class="names">${S.teams[t].map(n=>`<button class="player" data-a="move" data-v="${esc(n)}">${esc(n)}</button>`).join("")}</div></div>`).join("")}
  <button class="big" data-a="mix">🔀 Mezclar</button>
  <button class="big go" data-a="start">Empezar</button>
  <button data-a="setup">Volver</button>`);
}
function mix(){
  const all = roster();
  if (all.length < 2) return;
  const key = t => t[0].slice().sort().join("\n");
  const before = key(S.teams);
  let next;
  do {
    const order = shuffle(all.slice());
    /* con número impar, el equipo que lleva uno más se sortea */
    const half = Math[Math.random() < .5 ? "floor" : "ceil"](order.length / 2);
    next = [order.slice(0, half), order.slice(half)];
  } while (key(next) === before);
  S.teams = next;
  beep([440,550,660],.07); buzz(30);
  teams();
}
function moveTo(name, t){
  if (S.teams[t].includes(name)) return;
  S.teams = S.teams.map(x => x.filter(n => n !== name));
  S.teams[t].push(name);
  teams();
}
let chip = null;
app.addEventListener("pointerdown", e => {
  const el = e.target.closest(".player");
  if (!el || chip) return;
  chip = { el, id:e.pointerId, x:e.clientX, y:e.clientY, moved:false };
  try { el.setPointerCapture(e.pointerId); } catch (x) {}
});
app.addEventListener("pointermove", e => {
  if (!chip || e.pointerId !== chip.id) return;
  const dx=e.clientX-chip.x, dy=e.clientY-chip.y;
  if (!chip.moved && Math.hypot(dx,dy) < 8) return;
  chip.moved = true;
  chip.el.classList.add("dragging");
  chip.el.style.transform = `translate(${dx}px,${dy}px) rotate(-4deg)`;
});
function drop(e){
  if (!chip || e.pointerId !== chip.id) return;
  const { el, moved } = chip;
  chip = null;
  if (!moved) return; /* un toque lo gestiona el clic */
  el.style.transform = "";
  el.classList.remove("dragging");
  if (e.type !== "pointerup" || !document.elementFromPoint) return;
  el.style.visibility = "hidden";
  const zone = document.elementFromPoint(e.clientX, e.clientY)?.closest(".zone");
  el.style.visibility = "";
  if (zone) moveTo(el.dataset.v, Number(zone.dataset.t));
}
app.addEventListener("pointerup", drop);
app.addEventListener("pointercancel", drop);

function lobby(){
  view="lobby"; const g=S.game;
  const total = t => g.score[t].reduce((x,y)=>x+y,0);
  const side = t => `<p class="side t${t}${t===g.team?" now":""}"><small>${TEAMS[t].replace("Equipo ","")}</small><strong>${total(t)}</strong></p>`;
  render(`<div class="lobby t${g.team}">
    <p class="round">Ronda ${g.round+1} de ${roundsTotal()} · ${RULES[g.round][0]}</p>
    <h1 class="name">${esc(playerName())}</h1>
    <div class="middle">
      ${side(0)}
      <div class="ring" style="--p:${100*g.queue.length/g.deck.length}"><strong>${g.queue.length}</strong><small>cartas</small></div>
      ${side(1)}
    </div>
    ${g.carry?`<p class="round">Te sobraron ${g.carry} segundos</p>`:""}
    <button class="big go" data-a="count">Estoy listo</button>
    <button class="link" data-a="home">Salir al inicio</button>
  </div>`);
}
function countdown(done){
  view="count"; awake();
  let n=3;
  const show=()=>{ render(`<div class="grow center"><div class="count">${n}</div></div>`); beep([520]); };
  show();
  clearInterval(timer);
  timer=setInterval(()=>{ if(--n>0) show(); else { clearInterval(timer); done(); } },1000);
}
const count = () => countdown(startTurn);
/* al salir de la pausa también hay cuenta atrás; el reloj sigue parado hasta que acaba */
const unpause = () => countdown(() => {
  turn.paused=false; turn.end=Date.now()+turn.left; play();
  timer=setInterval(tick,100);
});
function cancelCount(){ clearInterval(timer); if (turn) showPause(); else lobby(); }
/* salir a mitad de turno: ya está guardado, se recupera en pausa */
function leave(){ clearInterval(timer); turn=null; home(); }
function startTurn(){
  const g=S.game;
  turn={left:(g.carry||g.secs)*1000, end:0, seen:{}, last:99, paused:false};
  turn.end=Date.now()+turn.left;
  g.carry=0;
  saveTurn(); beep([440,660,880]); play();
  clearInterval(timer); timer=setInterval(tick,100);
}
function saveTurn(){
  S.game.live = { seen:turn.seen, left:Math.max(0, turn.paused ? turn.left : turn.end-Date.now()) };
  save();
}
function secsLeft(){ return Math.max(0, Math.ceil((turn.paused?turn.left:turn.end-Date.now())/1000)); }
const ringPct = () => Math.min(100, Math.max(0, (turn.end-Date.now())/(S.game.secs*10)));
function play(){
  view="play"; const g=S.game, s=secsLeft(), cat=catOf(g.queue[0]);
  render(`<div class="top">
    <p class="who"><small>Ronda ${g.round+1} · ${RULES[g.round][0]}</small><strong>${esc(playerName())}</strong></p>
    <div id="clock" class="clock ${s<=5?"low":""}" style="--p:${ringPct()}">${s}</div>
    <p class="left"><small>Cartas restantes</small><strong>x${g.queue.length}</strong></p>
  </div>
  <div class="board">
    <div class="word" style="--c:${LOOK[cat][1]}">
      <i class="corner tl" aria-hidden="true">${LOOK[cat][0]}</i><i class="corner br" aria-hidden="true">${LOOK[cat][0]}</i>
      <span>${esc(g.queue[0])}</span><small>${esc(cat)}</small>
      <b class="stamp yes" aria-hidden="true">✓</b><b class="stamp nope" aria-hidden="true">✗</b>
    </div>
    <button class="tab no" data-a="pass" aria-label="Pasar"><b aria-hidden="true">✗</b>${g.round===0&&g.penalty?"<i>-5 s</i>":""}</button>
    <button class="tab ok" data-a="hit" aria-label="Acierto"><b aria-hidden="true">✓</b></button>
  </div>
  <button class="pausebtn" data-a="pause">Pausa</button>`);
}
function tick(){
  if (!turn || turn.paused) return;
  const s=secsLeft(), el=document.getElementById("clock");
  if (el){ el.textContent=s; el.classList.toggle("low",s<=5); el.style.setProperty("--p",ringPct()); }
  if (s<=5 && s>0 && s!==turn.last){ beep([990],.08,"square"); turn.last=s; }
  if (s<=0) endTurn();
}
function pause(){
  if (!turn || turn.paused || view!=="play") return;
  turn.left=Math.max(0,turn.end-Date.now()); turn.paused=true; saveTurn(); showPause();
}
function showPause(){
  view="pause";
  render(`<div class="grow center"><h2>Pausa</h2><p>La carta está oculta.</p><button class="big go" data-a="unpause">Continuar</button>
    <button data-a="home">Salir al inicio</button><p class="mute">Si sales, la partida se guarda.</p></div>`);
}
/* aviso breve junto al reloj; va fuera de #app para que no lo borre el redibujado */
function flash(text, kind){
  document.querySelectorAll(".flash").forEach(x => x.remove());
  const el = document.createElement("div");
  el.className = "flash " + kind;
  el.setAttribute("aria-hidden", "true");
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 700);
}
function answer(hit){
  if (Date.now()-tapAt<350) return; /* evita el doble toque */
  tapAt=Date.now();
  const g=S.game, w=g.queue.shift();
  flash(hit ? "✓" : g.round===0 && g.penalty ? "−5 s" : "✗", hit ? "ok" : "no");
  if (hit){ turn.seen[w]=true; beep([660,990]); buzz(40); }
  else {
    turn.seen[w]=turn.seen[w]||false; g.queue.push(w); beep([200],.18,"sawtooth"); buzz([30,40,30]);
    if (g.round===0 && g.penalty) turn.end-=5000;
  }
  if (!g.queue.length || secsLeft()<=0) endTurn(); else { saveTurn(); play(); }
}
function endTurn(){
  clearInterval(timer);
  const g=S.game;
  turn.left=Math.max(0,turn.end-Date.now());
  if (g.queue.length && !(g.queue[0] in turn.seen)) turn.seen[g.queue[0]]=false;
  g.pending={seen:turn.seen, spare:Math.floor(turn.left/1000)};
  delete g.live;
  turn=null; save();
  beep([660,440,220],.25); buzz(300);
  review();
}
/* qué pasará al confirmar, según las marcas actuales */
function afterTurn(){
  const g=S.game, {seen,spare}=g.pending;
  const left = g.queue.filter(w=>!(w in seen)).length + Object.keys(seen).filter(w=>!seen[w]).length;
  if (!left && g.round+1>=roundsTotal()) return "ver el resultado";
  if (!left && spare>=5) return "sigues tú";
  const t=1-g.team, p=g.players[t];
  return "ahora va " + (p.length ? p[g.idx[t] % p.length] : TEAMS[t]);
}
function review(){
  view="review"; const g=S.game, seen=g.pending.seen, words=Object.keys(seen);
  const hits=words.filter(w=>seen[w]).length;
  render(`<div class="review t${g.team}">
    <p class="total"><strong>${hits}</strong><span>${hits===1?"acierto":"aciertos"}</span><small>${esc(playerName())}</small></p>
    <div class="sheet">
      <div class="slips">${words.map(w=>`<button class="slip ${seen[w]?"yes":"nope"}" aria-pressed="${!!seen[w]}" data-a="flip" data-v="${esc(w)}"><span>${esc(w)}</span><b aria-label="${seen[w]?"acertada":"no acertada"}">${seen[w]?"✓":"✗"}</b></button>`).join("")}</div>
      <p class="mute center">Toca un papel para cambiarlo</p>
      <button class="big go" data-a="confirm">Confirmar · ${esc(afterTurn())}</button>
    </div>
  </div>`);
}
function confirmTurn(){
  const g=S.game, {seen,spare}=g.pending;
  const hits=Object.keys(seen).filter(w=>seen[w]);
  g.score[g.team][g.round]+=hits.length;
  const rest=g.queue.filter(w=>!(w in seen));
  g.queue=shuffle(rest.concat(Object.keys(seen).filter(w=>!seen[w])));
  delete g.pending;
  const nextPlayer=()=>{ g.idx[g.team]++; g.team=1-g.team; };
  if (g.queue.length){ nextPlayer(); }
  else {
    g.round++;
    if (g.round>=roundsTotal()){ save(); return final(); }
    g.queue=shuffle(g.deck.slice());
    if (spare>=5) g.carry=spare; else nextPlayer();
  }
  save(); lobby();
}
function scoreTable(){
  const g=S.game, r=[...Array(roundsTotal()).keys()];
  return `<table><tr><th>Equipo</th>${r.map(i=>`<th>R${i+1}</th>`).join("")}<th>Total</th></tr>
  ${[0,1].map(t=>`<tr><td>${TEAMS[t]}</td>${r.map(i=>`<td>${g.score[t][i]}</td>`).join("")}<td><strong>${g.score[t].reduce((a,b)=>a+b,0)}</strong></td></tr>`).join("")}</table>`;
}
function confetti(){
  const colors=["#fff8ec","#ff5d8f","#4fd1ff","#2fd687","#ffd23f"];
  return `<div class="confetti" aria-hidden="true">${Array.from({length:48},(_,i)=>`<i style="left:${(i*37)%100}%;top:${(i*53)%96}%;background:${colors[i%colors.length]};--r:${(i*47)%360}deg;animation-delay:${(i%12)*.06}s"></i>`).join("")}</div>`;
}
function final(){
  view="final";
  const g=S.game;
  const total=g.score.map(s=>s.reduce((x,y)=>x+y,0));
  const [a,b]=total, win = a===b ? -1 : a>b ? 0 : 1;
  const box = t => `<div class="result t${t}${t===win?" won":""}"><strong>${total[t]}</strong><span>${TEAMS[t].replace("Equipo ","")}</span>${g.players[t].length?`<p>${g.players[t].map(esc).join(" · ")}</p>`:""}</div>`;
  S.game=null; save(); beep([523,659,784,1046],.18);
  render(`${confetti()}<div class="final ${win<0?"tie":"t"+win}">
    ${win<0 ? `<h1>Empate</h1>` : `<p>Gana el equipo</p><h1>${TEAMS[win].replace("Equipo ","")}</h1>`}
    <div class="results">${box(0)}${box(1)}</div>
    <button class="big rematch" data-a="start">Revancha</button>
    <div class="row links"><button class="link" data-a="setup">Cambiar equipos o categorías</button><button class="link" data-a="home">Inicio</button></div>
  </div>`);
}

/* Instalación como app (PWA) */
let installEvent = null;
const isApp = () => window.matchMedia && matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const canInstall = () => !isApp() && (installEvent !== null || /iphone|ipad/i.test(navigator.userAgent));
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvent = e; if (view === "home") home(); });
window.addEventListener("appinstalled", () => { installEvent = null; if (view === "home") home(); });
function install(){
  if (installEvent){ installEvent.prompt(); installEvent = null; home(); return; }
  view="install";
  render(`<div class="grow"><h2>Instalar en iPhone o iPad</h2><p>En Safari, pulsa Compartir y después «Añadir a pantalla de inicio».</p><button class="big go" data-a="home">Volver</button></div>`);
}

/* Deslizar la carta: derecha acierta, izquierda pasa */
const SWIPE = 80;
let drag = null;
function moveCard(el, dx){
  el.style.transform = dx ? `translateX(${dx}px) rotate(${dx/18}deg)` : "";
  el.style.setProperty("--yes", Math.min(1, Math.max(0, dx/SWIPE)));
  el.style.setProperty("--nope", Math.min(1, Math.max(0, -dx/SWIPE)));
}
app.addEventListener("pointerdown", e => {
  const el = e.target.closest(".word");
  if (!el || drag || view !== "play" || e.target.closest("button")) return;
  drag = { el, id:e.pointerId, x:e.clientX, dx:0 };
  try { el.setPointerCapture(e.pointerId); } catch (x) {}
});
app.addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.dx = e.clientX - drag.x;
  moveCard(drag.el, drag.dx);
});
function release(e){
  if (!drag || e.pointerId !== drag.id) return;
  const { el, dx } = drag;
  drag = null;
  moveCard(el, 0);
  /* si la carta ya no está en pantalla (fin del turno o pausa), no cuenta */
  if (e.type === "pointerup" && view === "play" && el.isConnected && Math.abs(dx) >= SWIPE) answer(dx > 0);
}
app.addEventListener("pointerup", release);
app.addEventListener("pointercancel", release);

/* Pantalla completa (Safari en iPhone no la permite: allí no sale el botón) */
const full = document.getElementById("full"), root = document.documentElement;
const enterFull = root.requestFullscreen || root.webkitRequestFullscreen;
const inFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
if (enterFull) {
  full.hidden = false;
  full.addEventListener("click", () => {
    try {
      const p = inFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : enterFull.call(root);
      if (p) p.catch(() => {});
    } catch (e) {}
  });
  const sync = () => {
    full.classList.toggle("active", inFull());
    full.setAttribute("aria-label", inFull() ? "Salir de pantalla completa" : "Pantalla completa");
    full.title = full.getAttribute("aria-label");
  };
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
}

/* Girar la pantalla. En el navegador solo se permite estando en pantalla completa. */
const turnBtn = document.getElementById("turn");
if (window.screen.orientation && screen.orientation.lock && window.matchMedia && matchMedia("(pointer:coarse)").matches) {
  turnBtn.hidden = false;
  turnBtn.addEventListener("click", async () => {
    const target = screen.orientation.type.startsWith("portrait") ? "landscape" : "portrait";
    try {
      if (!inFull() && !isApp() && enterFull) await enterFull.call(root);
      await screen.orientation.lock(target);
    } catch (e) {}
  });
}

/* El gesto «atrás» de Android vuelve a la pantalla anterior en vez de cerrar la app.
   Fuera del inicio hay siempre una entrada de más en el historial para recogerlo. */
function guard(){ if (view !== "home" && !(history.state && history.state.tv)) history.pushState({tv:1}, ""); }
function back(){
  if (view === "play") pause();
  else if (view === "count") cancelCount();
  else if (view === "teams") setup();
  else leave();
}
window.addEventListener("popstate", () => {
  if (view === "home") return history.back(); /* en el inicio, atrás sale de la app */
  back(); guard();
});

const actions = {
  install,
  home:leave, rules, setup, next, mix, start:newGame, count, pause, unpause,
  reload:()=>location.reload(), confirm:confirmTurn,
  resume:()=>{
    const g=S.game;
    if (g.pending) return review();
    if (!g.live) return lobby();
    turn={ left:g.live.left, end:0, seen:g.live.seen, last:99, paused:true };
    showPause();
  },
  sound:()=>{ S.sound=!S.sound; save(); home(); },
  hit:()=>answer(true), pass:()=>answer(false),
  flip:v=>{ const p=S.game.pending; p.seen[v]=!p.seen[v]; save(); const y=window.scrollY; review(); window.scrollTo(0,y); }
};
function keepScroll(){ const y=window.scrollY; save(); setup(); window.scrollTo(0,y); }
app.addEventListener("click", e => {
  const b=e.target.closest("button"); if(!b || swallowClick) return;
  const {a,v,k}=b.dataset;
  if (a==="cat"){ S.cats=S.cats.includes(v)?S.cats.filter(c=>c!==v):S.cats.concat(v); keepScroll(); }
  else if (a==="all"){ S.cats=catNames(); keepScroll(); }
  else if (a==="none"){ S.cats=[]; keepScroll(); }
  else if (a==="set"){ S[k]=Number(v); keepScroll(); }
  else if (a==="name") toggleName(v);
  else if (a==="addname") addNames();
  else if (a==="undo") undoRemove();
  else if (a==="erase"){ erasing=!erasing; refreshPlayers(); }
  else if (a==="move"){ moveTo(v, S.teams[0].includes(v) ? 1 : 0); }
  else actions[a](v);
  guard();
});
app.addEventListener("input", e => {
  const t=e.target;
  if (t.id==="custom") S.custom=t.value;
  else if (t.type==="checkbox") S[t.id]=t.checked;
  save();
});
app.addEventListener("keydown", e => {
  if (e.target.id === "newname" && e.key === "Enter"){ e.preventDefault(); addNames(); }
});
/* al pulsar "Añadir" el teclado sigue abierto */
app.addEventListener("pointerdown", e => { if (e.target.closest('[data-a="addname"]')) e.preventDefault(); });
app.addEventListener("change", e => {
  if (e.target.id!=="custom") return;
  if (list(S.custom).length && !S.cats.includes("Mis palabras")) S.cats.push("Mis palabras");
  if (!list(S.custom).length) S.cats=S.cats.filter(c=>c!=="Mis palabras");
  /* se redibuja después del clic que haya quitado el foco */
  setTimeout(()=>{ if(view==="setup") keepScroll(); },250);
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  if (view === "count") cancelCount(); else pause();
});
home();
/* Cuando el service worker nuevo toma el control, el inicio ofrece recargar */
if ("serviceWorker" in navigator){
  const sw = navigator.serviceWorker;
  let had = !!sw.controller; /* la primera instalación no es una actualización */
  sw.addEventListener("controllerchange", () => {
    if (had){ updated = true; if (view === "home") home(); }
    had = true;
  });
  sw.register("sw.js").then(reg => document.addEventListener("visibilitychange", () => {
    if (!document.hidden) reg.update().catch(() => {});
  })).catch(() => {});
}
