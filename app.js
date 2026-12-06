const KEY = "stronghold-lesson-v2";
const LAST = 6;
const KICKERS = ["Nahum 1:7", "Look", "Build", "Why a fortress", "A hard day", "Jesus Christ", "Close"];

const SPOTS = {
  walls: "Thick walls keep the inside safe.",
  tower: "A tower lets you see trouble coming.",
  gate: "A strong gate lets friends in.",
  banner: "The banner shows who protects this place.",
};

const REASONS = {
  storm: "People need a strong place when weather is wild.",
  family: "A fortress can hold the people we love.",
  scared: "Everyone needs a place that feels safe.",
  danger: "Strong walls stand between us and what could hurt us.",
};

const TROUBLES = {
  sad: "Sad",
  scared: "Scared",
  hurt: "Hurt",
  lonely: "Lonely",
  mistake: "I made a mistake",
  unkind: "Someone was unkind",
};

const LIGHTS = {
  loves: "He loves me",
  hears: "He hears my prayers",
  with: "He is with me",
  brave: "He helps me be brave",
  forgives: "He forgives me",
  safe: "He keeps me safe",
};

const KINDS = {
  wall: { label: "Wall", w: 28, h: 14, max: 8, solid: true },
  tower: { label: "Tower", w: 16, h: 32, max: 4, solid: true },
  gate: { label: "Gate", w: 18, h: 22, max: 2, solid: true },
  banner: { label: "Banner", w: 14, h: 28, max: 2, solid: false },
};

const BADDIE_W = 16;
const BADDIE_H = 18;

const state = {
  slide: 0,
  names: ["", "", ""],
  turn: 0,
  read: false,
  spots: [],
  pieces: [],
  reasons: [],
  troubles: [null, null, null],
  lights: [null, null, null],
  sound: false,
  held: false,
  selected: null,
};

let raid = null;
let drag = null;
let raidNote = "";

function $(id) {
  return document.getElementById(id);
}

function displayName(i) {
  const name = String(state.names[i] || "").trim();
  return name || `Friend ${i + 1}`;
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function kindOf(piece) {
  return KINDS[piece.kind];
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.names) && data.names.length === 3) {
      state.names = data.names.map((n) => String(n).slice(0, 16));
    }
    if (Number.isInteger(data.slide)) state.slide = clamp(data.slide, 0, LAST);
    if (Number.isInteger(data.turn)) state.turn = ((data.turn % 3) + 3) % 3;
    state.read = Boolean(data.read);
    if (Array.isArray(data.spots)) state.spots = data.spots.filter((id) => SPOTS[id]);
    if (Array.isArray(data.pieces)) {
      state.pieces = data.pieces
        .filter((p) => p && KINDS[p.kind] && Number.isFinite(p.x) && Number.isFinite(p.y))
        .slice(0, 16)
        .map((p) => ({
          id: String(p.id).slice(0, 12),
          kind: p.kind,
          x: clamp(p.x, 8, 92),
          y: clamp(p.y, 16, 90),
          tilt: clamp(Number(p.tilt) || 0, -8, 8),
        }));
    }
    if (Array.isArray(data.reasons)) state.reasons = data.reasons.filter((id) => REASONS[id]);
    if (Array.isArray(data.troubles) && data.troubles.length === 3) {
      state.troubles = data.troubles.map((id) => (TROUBLES[id] ? id : null));
    }
    if (Array.isArray(data.lights) && data.lights.length === 3) {
      state.lights = data.lights.map((id) => (LIGHTS[id] ? id : null));
    }
    state.sound = Boolean(data.sound);
    state.held = Boolean(data.held);
  } catch {
    /* keep defaults */
  }
}

function save() {
  try {
    const { selected, ...rest } = state;
    localStorage.setItem(KEY, JSON.stringify(rest));
  } catch {
    /* private mode or full storage */
  }
}

function blip(freq) {
  if (!state.sound) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = blip.ctx || (blip.ctx = new Ctx());
  if (ctx.state === "suspended") ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq || 494;
  gain.gain.value = 0.04;
  osc.connect(gain);
  gain.connect(ctx.destination);
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.04, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.start(now);
  osc.stop(now + 0.18);
}

function mountForts() {
  const tpl = $("fort-tpl");
  document.querySelectorAll("[data-fort-host]").forEach((host) => {
    host.querySelectorAll("svg").forEach((node) => node.remove());
    host.append(tpl.content.cloneNode(true));
    if (host.dataset.fortHost === "always") host.querySelector("svg").classList.add("always");
  });
}

function paintForts() {
  document.querySelectorAll(".fort").forEach((svg) => {
    const built = svg.classList.contains("always") ? 6 : 0;
    svg.querySelectorAll(".piece").forEach((piece) => {
      piece.classList.toggle("on", Number(piece.dataset.n) <= built);
    });
    svg.classList.toggle("glow", svg.classList.contains("always"));
    const lights = new Set(state.lights.filter(Boolean)).size;
    svg.dataset.lights = String(svg.classList.contains("always") ? lights : 0);
    svg.setAttribute("aria-label", "A finished block stronghold with a banner and a lit window");
  });
}

function paintNames() {
  document.querySelectorAll("[data-turn]").forEach((btn) => {
    const i = Number(btn.dataset.turn);
    btn.textContent = displayName(i);
    btn.setAttribute("aria-pressed", state.turn === i ? "true" : "false");
  });
  const line = $("turn-line");
  if (!line) return;
  if (state.slide === 2) line.textContent = "Pass the iPad. Drag the paper pieces together.";
  else if (state.slide === 4 || state.slide === 5) line.textContent = `${displayName(state.turn)}'s turn to choose`;
  else line.textContent = "Take turns. Tap a name to choose who goes.";
}

function paintVerse() {
  document.querySelectorAll("[data-line]").forEach((el) => el.classList.toggle("lit", state.read));
  $("read-btn").hidden = state.read;
  $("read-done").hidden = !state.read;
}

function paintSpots() {
  document.querySelectorAll("[data-spot]").forEach((btn) => {
    btn.setAttribute("aria-pressed", state.spots.includes(btn.dataset.spot) ? "true" : "false");
  });
  fillNotes($("spot-notes"), state.spots.map((id) => SPOTS[id]));
}

function pieceCount(kind) {
  return state.pieces.filter((p) => p.kind === kind).length;
}

function renderPieces() {
  const host = $("placed");
  if (!host || drag) return;
  host.replaceChildren();
  state.pieces.forEach((piece) => {
    const spec = kindOf(piece);
    const el = document.createElement("button");
    el.type = "button";
    el.className = `cut ${piece.kind}${state.selected === piece.id ? " picked" : ""}`;
    el.dataset.id = piece.id;
    el.style.left = `${piece.x}%`;
    el.style.top = `${piece.y}%`;
    el.style.width = `${spec.w}%`;
    el.style.height = `${spec.h}%`;
    el.style.setProperty("--tilt", `${piece.tilt}deg`);
    el.setAttribute("aria-label", spec.label);
    el.setAttribute("aria-pressed", state.selected === piece.id ? "true" : "false");
    host.appendChild(el);
  });
}

function paintYard() {
  renderPieces();
  const away = $("put-away");
  away.hidden = !state.selected;
  const attack = $("attack");
  const running = Boolean(raid && raid.running);
  attack.disabled = running;
  attack.textContent = running ? "Here they come…" : "Send the baddies";
  const full = Object.keys(KINDS).filter((kind) => pieceCount(kind) >= KINDS[kind].max);
  document.querySelectorAll("[data-add]").forEach((btn) => {
    btn.disabled = pieceCount(btn.dataset.add) >= KINDS[btn.dataset.add].max;
  });
  if (raidNote) $("count").textContent = raidNote;
  else if (!state.pieces.length) $("count").textContent = "Tap a piece, then drag it onto the hill.";
  else if (full.length === 4) $("count").textContent = "The boxes are empty. Drag what you have, or put a piece away.";
  else $("count").textContent = `${state.pieces.length} on the hill. Put walls where the baddies will walk.`;
  const note = $("held-note");
  if (note) note.hidden = !state.held;
}

function paintReasons() {
  document.querySelectorAll("[data-reason]").forEach((btn) => {
    btn.setAttribute("aria-pressed", state.reasons.includes(btn.dataset.reason) ? "true" : "false");
  });
  fillNotes($("reason-notes"), state.reasons.map((id) => REASONS[id]));
}

function paintChoices(attr, values, labels, notesId) {
  document.querySelectorAll(`[${attr}]`).forEach((btn) => {
    const id = btn.getAttribute(attr);
    btn.setAttribute("aria-pressed", values.includes(id) ? "true" : "false");
  });
  const notes = [];
  values.forEach((id, i) => {
    if (!id) return;
    notes.push(`${displayName(i)} — ${labels[id]}`);
  });
  fillNotes($(notesId), notes);
}

function paintTroubles() {
  paintChoices("data-trouble", state.troubles, TROUBLES, "trouble-notes");
}

function paintLights() {
  paintChoices("data-light", state.lights, LIGHTS, "light-notes");
  const lamps = $("lamps");
  lamps.replaceChildren();
  const chosen = new Set(state.lights.filter(Boolean));
  chosen.forEach((id) => {
    const lamp = document.createElement("span");
    lamp.className = "lamp";
    lamp.textContent = LIGHTS[id];
    lamps.appendChild(lamp);
  });
}

function paintSummary() {
  const list = $("summary-list");
  list.replaceChildren();
  for (let i = 0; i < 3; i += 1) {
    const bits = [];
    if (state.troubles[i]) bits.push(TROUBLES[state.troubles[i]]);
    if (state.lights[i]) bits.push(LIGHTS[state.lights[i]]);
    if (!bits.length) continue;
    const li = document.createElement("li");
    li.textContent = `${displayName(i)} — ${bits.join(" · ")}`;
    list.appendChild(li);
  }
  $("summary").hidden = list.childElementCount === 0;
}

function fillNotes(el, lines) {
  el.replaceChildren();
  lines.filter(Boolean).forEach((text) => {
    const p = document.createElement("p");
    p.textContent = text;
    el.appendChild(p);
  });
}

function paint() {
  paintNames();
  paintVerse();
  paintSpots();
  paintForts();
  paintYard();
  paintReasons();
  paintTroubles();
  paintLights();
  paintSummary();
}

function go(n, quiet) {
  if (n !== 2) cancelRaid();
  state.slide = clamp(n, 0, LAST);
  document.querySelectorAll(".slide").forEach((el, i) => {
    el.hidden = i !== state.slide;
  });
  $("kicker").textContent = KICKERS[state.slide];
  $("progress").textContent = `${state.slide + 1} of ${LAST + 1}`;
  $("back").disabled = state.slide === 0;
  $("next").hidden = state.slide === LAST;
  $("turnbar").hidden = state.slide === 0;
  $("turn-line").hidden = state.slide === 0;
  paint();
  save();
  const heading = document.querySelector(`#slide-${state.slide} h2`);
  if (!quiet && heading) heading.focus();
}

function advanceTurn() {
  state.turn = (state.turn + 1) % 3;
}

function readTogether() {
  state.read = true;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-line]").forEach((el, i) => {
    window.setTimeout(() => el.classList.add("lit"), reduce ? 0 : i * 380);
  });
  $("read-btn").hidden = true;
  $("read-done").hidden = false;
  blip();
  save();
}

function nextPieceId() {
  let max = 0;
  state.pieces.forEach((p) => {
    const n = Number(String(p.id).replace(/\D/g, ""));
    if (n > max) max = n;
  });
  return `p${max + 1}`;
}

function addPiece(kind) {
  const spec = KINDS[kind];
  if (!spec || pieceCount(kind) >= spec.max) return;
  cancelRaid();
  raidNote = "";
  const n = state.pieces.length;
  const piece = {
    id: nextPieceId(),
    kind,
    x: 16 + (n % 4) * 22,
    y: 70 + Math.floor(n / 4) * 16,
    tilt: (n % 5) - 2,
  };
  state.pieces.push(piece);
  state.selected = piece.id;
  advanceTurn();
  blip();
  paint();
  save();
}

function removeSelected() {
  if (!state.selected) return;
  cancelRaid();
  raidNote = "";
  state.pieces = state.pieces.filter((p) => p.id !== state.selected);
  state.selected = null;
  state.held = false;
  blip(330);
  paint();
  save();
}

function yardPoint(event) {
  const rect = $("yard").getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 100,
    y: ((event.clientY - rect.top) / rect.height) * 100,
  };
}

function overlaps(a, b) {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
}

function solids() {
  return state.pieces
    .filter((p) => kindOf(p).solid)
    .map((p) => ({ x: p.x, y: p.y, w: kindOf(p).w, h: kindOf(p).h }));
}

function cancelRaid() {
  if (raid && raid.frame) cancelAnimationFrame(raid.frame);
  raid = null;
  const host = $("raiders");
  if (host) host.replaceChildren();
  $("yard").classList.remove("shake");
}

function baddieNode(kind) {
  const el = document.createElement("div");
  el.className = `baddie ${kind}`;
  el.setAttribute("aria-hidden", "true");
  if (kind === "wolf") {
    el.innerHTML = '<span class="ears"></span><span class="face"></span><span class="body"></span>';
  } else {
    el.innerHTML = '<span class="puff a"></span><span class="puff b"></span><span class="puff c"></span>';
  }
  return el;
}

function placeBaddie(item) {
  item.el.style.left = `${item.x}%`;
  item.el.style.top = `${item.y}%`;
  item.el.style.setProperty("--rot", `${item.rot}deg`);
  item.el.classList.toggle("bonk", item.state === "bonk");
  item.el.classList.toggle("through", item.state === "in");
}

function scrap(x, y) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const yard = $("yard");
  for (let i = 0; i < 4; i += 1) {
    const bit = document.createElement("span");
    bit.className = "scrap";
    bit.style.left = `${x + (i - 1.5) * 3}%`;
    bit.style.top = `${y}%`;
    yard.appendChild(bit);
    bit.addEventListener("animationend", () => bit.remove(), { once: true });
  }
}

function finishRaid() {
  const stopped = raid.items.filter((item) => item.state === "bonk").length;
  const inside = raid.items.filter((item) => item.state === "in").length;
  const walls = solids().length;
  if (!walls) {
    raidNote = "They walked in. The hill needs walls.";
    state.held = false;
  } else if (inside === 0 && stopped > 0) {
    raidNote = "The stronghold held. Trouble came, and it could not get in.";
    state.held = true;
    blip(587);
  } else if (stopped === 0) {
    raidNote = "They walked through. Drag a wall into their path.";
    state.held = false;
  } else {
    raidNote = "Some got through the gaps. Drag a wall in the way, then send them again.";
    state.held = false;
  }
  raid.running = false;
  paintYard();
  save();
}

function blockedAt(item, blocks) {
  const dir = item.vx > 0 ? 1 : -1;
  const end = dir > 0 ? 72 : 28;
  for (let x = dir > 0 ? 0 : 100; dir > 0 ? x <= end : x >= end; x += dir * 3) {
    const body = { x, y: item.y, w: BADDIE_W, h: BADDIE_H };
    const hit = blocks.find((block) => overlaps(body, block));
    if (hit) return { hit, x };
  }
  return null;
}

function stepRaid(now) {
  if (!raid || !raid.running) return;
  const dt = Math.min(0.05, (now - raid.last) / 1000 || 0.016);
  raid.last = now;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const blocks = solids();
  if (reduce) {
    raid.items.forEach((item) => {
      const found = blockedAt(item, blocks);
      if (found) {
        item.state = "bonk";
        item.x = found.x - Math.sign(item.vx) * 6;
        item.rot = item.vx > 0 ? -78 : 78;
      } else {
        item.state = "in";
        item.x = item.vx > 0 ? 78 : 22;
        item.rot = 0;
      }
      placeBaddie(item);
    });
    finishRaid();
    return;
  }
  let pending = false;
  raid.items.forEach((item) => {
    if (item.state !== "walk") return;
    item.wait -= dt;
    if (item.wait > 0) {
      pending = true;
      return;
    }
    item.x += item.vx * dt;
    const body = { x: item.x, y: item.y, w: BADDIE_W, h: BADDIE_H };
    const hit = blocks.find((block) => overlaps(body, block));
    if (hit) {
      item.state = "bonk";
      item.rot = item.vx > 0 ? -78 : 78;
      item.x -= Math.sign(item.vx) * 7;
      $("yard").classList.add("shake");
      window.setTimeout(() => $("yard").classList.remove("shake"), 280);
      scrap(item.x, item.y);
      blip(196);
    } else if ((item.vx > 0 && item.x > 74) || (item.vx < 0 && item.x < 26)) {
      item.state = "in";
      item.rot = item.vx > 0 ? 14 : -14;
    } else {
      pending = true;
    }
    placeBaddie(item);
    if (item.state === "walk") pending = true;
  });
  if (pending) raid.frame = requestAnimationFrame(stepRaid);
  else finishRaid();
}

function sendBaddies() {
  cancelRaid();
  raidNote = "";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const host = $("raiders");
  const specs = [
    { kind: "wolf", y: 58, from: 1, wait: 0 },
    { kind: "storm", y: 74, from: -1, wait: 0.28 },
    { kind: "wolf", y: 86, from: 1, wait: 0.55 },
    { kind: "storm", y: 46, from: -1, wait: 0.15 },
  ];
  const items = specs.map((spec) => {
    const el = baddieNode(spec.kind);
    host.appendChild(el);
    const item = {
      el,
      kind: spec.kind,
      x: spec.from > 0 ? -8 : 108,
      y: spec.y,
      vx: spec.from * 34,
      rot: 0,
      wait: spec.wait,
      state: "walk",
    };
    placeBaddie(item);
    return item;
  });
  raid = { items, running: true, last: performance.now(), frame: 0 };
  $("attack").disabled = true;
  $("attack").textContent = "Here they come…";
  $("count").textContent = reduce ? "Trouble is at the wall." : "Here they come.";
  blip(392);
  raid.frame = requestAnimationFrame(stepRaid);
}

function bindDrag() {
  const host = $("placed");
  host.addEventListener("pointerdown", (event) => {
    const el = event.target.closest(".cut");
    if (!el) return;
    event.preventDefault();
    const piece = state.pieces.find((p) => p.id === el.dataset.id);
    if (!piece) return;
    cancelRaid();
    raidNote = "";
    state.selected = piece.id;
    host.querySelectorAll(".cut").forEach((node) => {
      node.classList.toggle("picked", node.dataset.id === piece.id);
      node.setAttribute("aria-pressed", node.dataset.id === piece.id ? "true" : "false");
    });
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* pointer already gone */
    }
    const point = yardPoint(event);
    drag = { id: piece.id, el, dx: point.x - piece.x, dy: point.y - piece.y };
    $("put-away").hidden = false;
  });

  host.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const piece = state.pieces.find((p) => p.id === drag.id);
    if (!piece) return;
    const point = yardPoint(event);
    const x = clamp(point.x - drag.dx, 8, 92);
    const y = clamp(point.y - drag.dy, 16, 90);
    if (Math.abs(x - piece.x) + Math.abs(y - piece.y) > 0.8) drag.moved = true;
    piece.x = x;
    piece.y = y;
    drag.el.style.left = `${x}%`;
    drag.el.style.top = `${y}%`;
  });

  const endDrag = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    if (moved) state.held = false;
    paint();
    save();
  };
  host.addEventListener("pointerup", endDrag);
  host.addEventListener("pointercancel", endDrag);
}

function resetLesson() {
  cancelRaid();
  raidNote = "";
  state.slide = 0;
  state.turn = 0;
  state.read = false;
  state.spots = [];
  state.pieces = [];
  state.selected = null;
  state.reasons = [];
  state.troubles = [null, null, null];
  state.lights = [null, null, null];
  state.held = false;
  document.querySelectorAll("[data-name]").forEach((input) => {
    input.value = state.names[Number(input.dataset.name)] || "";
  });
  go(0);
}

function bind() {
  document.querySelectorAll("[data-name]").forEach((input) => {
    input.value = state.names[Number(input.dataset.name)];
    input.addEventListener("input", () => {
      state.names[Number(input.dataset.name)] = input.value.slice(0, 16);
      input.value = state.names[Number(input.dataset.name)];
      paintNames();
      paintTroubles();
      paintLights();
      paintSummary();
      save();
    });
  });

  $("read-btn").addEventListener("click", readTogether);
  $("attack").addEventListener("click", sendBaddies);
  $("put-away").addEventListener("click", removeSelected);
  $("back").addEventListener("click", () => go(state.slide - 1));
  $("next").addEventListener("click", () => go(state.slide + 1));
  $("again").addEventListener("click", resetLesson);
  $("open-guide").addEventListener("click", () => $("guide").showModal());
  $("close-guide").addEventListener("click", () => $("guide").close());
  $("guide").addEventListener("click", (event) => {
    if (event.target === $("guide")) $("guide").close();
  });
  $("sound").checked = state.sound;
  $("sound").addEventListener("change", () => {
    state.sound = $("sound").checked;
    save();
    blip();
  });

  document.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => addPiece(btn.dataset.add));
  });

  document.querySelectorAll("[data-turn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.turn = Number(btn.dataset.turn);
      paint();
      save();
    });
  });

  document.querySelectorAll("[data-spot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.spot;
      const index = state.spots.indexOf(id);
      if (index >= 0) state.spots.splice(index, 1);
      else {
        state.spots.push(id);
        blip();
      }
      paintSpots();
      save();
    });
  });

  document.querySelectorAll("[data-reason]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.reason;
      const index = state.reasons.indexOf(id);
      if (index >= 0) state.reasons.splice(index, 1);
      else {
        state.reasons.push(id);
        advanceTurn();
        blip();
      }
      paintNames();
      paintReasons();
      save();
    });
  });

  document.querySelectorAll("[data-trouble]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.troubles[state.turn] = btn.dataset.trouble;
      advanceTurn();
      blip();
      paintNames();
      paintTroubles();
      paintSummary();
      save();
    });
  });

  document.querySelectorAll("[data-light]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lights[state.turn] = btn.dataset.light;
      advanceTurn();
      blip();
      paintNames();
      paintLights();
      paintForts();
      paintSummary();
      save();
    });
  });

  $("pass").addEventListener("click", () => {
    advanceTurn();
    paintNames();
    paintTroubles();
    save();
  });
  $("pass-light").addEventListener("click", () => {
    advanceTurn();
    paintNames();
    paintLights();
    save();
  });

  bindDrag();
}

load();
mountForts();
bind();
go(state.slide, true);
