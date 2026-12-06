const KEY = "stronghold-lesson-v2";
const LAST = 5;
const KICKERS = ["Nahum 1:7", "Look", "Build", "Why a fortress", "A hard day", "Jesus Christ"];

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

const TROUBLE_NOTES = {
  sad: "A sad day can feel like trouble. You do not have to hide it.",
  scared: "Feeling scared is a day of trouble. A strong hold is for days like this.",
  hurt: "When we are hurt, we need a safe place.",
  lonely: "A lonely day is a day of trouble. You are not forgotten.",
  mistake: "A mistake can feel like trouble. You are still loved.",
  unkind: "Unkind words can hurt. A strong hold stands between you and harm.",
};

const LIGHTS = {
  loves: "He loves me",
  hears: "He hears my prayers",
  with: "He is with me",
  brave: "He helps me be brave",
  forgives: "He forgives me",
  safe: "He keeps me safe",
};

const LIGHT_NOTES = {
  loves: "Jesus loves you. That love is like a strong wall.",
  hears: "He hears your prayers, even the quiet ones.",
  with: "He is with you on a hard day.",
  brave: "He can help you be brave.",
  forgives: "He forgives you when you make a mistake.",
  safe: "He keeps you safe. He is the strong hold.",
};

const KINDS = {
  wall: { label: "Wall", src: "art/cuts/wall.png", w: 26, h: 21, max: 8, solid: true },
  tower: { label: "Tower", src: "art/cuts/tower.png", w: 13, h: 30, max: 4, solid: true },
  gate: { label: "Gate", src: "art/cuts/gate.png", w: 15, h: 22, max: 2, solid: true },
  banner: { label: "Banner", src: "art/cuts/banner.png", w: 10, h: 27, max: 2, solid: false },
};

const GUARDS = {
  lamb: { label: "Lamb", src: "art/cuts/lamb.png", w: 16, h: 24 },
  family: { label: "Family", src: "art/cuts/family.png", w: 24, h: 30 },
};

const BADDIE = {
  wolf: { w: 16, h: 23 },
  storm: { w: 18, h: 20 },
};

const state = {
  slide: 0,
  names: ["", "", ""],
  turn: 0,
  read: false,
  spots: [],
  pieces: [],
  guard: null,
  outcome: null,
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
let justSettled = false;
let card = null;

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
    if (data.guard && GUARDS[data.guard.kind] && Number.isFinite(data.guard.x) && Number.isFinite(data.guard.y)) {
      state.guard = {
        kind: data.guard.kind,
        x: clamp(data.guard.x, 14, 86),
        y: clamp(data.guard.y, 20, 84),
      };
    }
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
  if (!tpl) return;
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
  if (state.slide === 2) line.textContent = "Keep something safe. Pass the iPad and build around it.";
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
}

function cardText() {
  if (!card) return "";
  if (card.kind === "spot") return SPOTS[card.id] || "";
  if (card.kind === "reason") return REASONS[card.id] || "";
  if (card.kind === "trouble") return `${displayName(card.who)} — ${TROUBLE_NOTES[card.id] || ""}`;
  if (card.kind === "light") return `${displayName(card.who)} — ${LIGHT_NOTES[card.id] || ""}`;
  return "";
}

function paintCards() {
  const text = cardText();
  const dock = $("note-dock");
  if (dock) {
    dock.hidden = !text;
    $("note-dock-text").textContent = text;
  }
  document.body.classList.toggle("has-note", Boolean(text));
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
    const img = document.createElement("img");
    img.src = spec.src;
    img.alt = "";
    img.draggable = false;
    el.appendChild(img);
    host.appendChild(el);
  });
}

function renderGuard() {
  const host = $("guard");
  if (!host || (drag && drag.guard)) return;
  host.replaceChildren();
  if (!state.guard) return;
  const spec = GUARDS[state.guard.kind];
  const el = document.createElement("button");
  el.type = "button";
  el.className = "guard" + (state.selected === "guard" ? " picked" : "");
  if (justSettled && state.outcome === "safe") el.classList.add("safe");
  if (justSettled && state.outcome === "miss") el.classList.add("caught");
  el.style.left = `${state.guard.x}%`;
  el.style.top = `${state.guard.y}%`;
  el.style.width = `${spec.w}%`;
  el.style.height = `${spec.h}%`;
  el.setAttribute("aria-label", spec.label);
  el.setAttribute("aria-pressed", state.selected === "guard" ? "true" : "false");
  const img = document.createElement("img");
  img.src = spec.src;
  img.alt = "";
  img.draggable = false;
  el.appendChild(img);
  host.appendChild(el);
}

function setSpot(el, w, h, dy = 0) {
  el.style.left = `${state.guard.x}%`;
  el.style.top = `${state.guard.y + dy}%`;
  el.style.width = `${w}%`;
  el.style.height = `${h}%`;
}

function paintFx() {
  const halo = $("halo");
  const cloud = $("miss-cloud");
  const stamp = $("stamp");
  if (!halo || !cloud || !stamp) return;
  if (!state.outcome || !state.guard) {
    halo.hidden = true;
    cloud.hidden = true;
    stamp.hidden = true;
    return;
  }
  const spec = GUARDS[state.guard.kind];
  if (state.outcome === "safe") {
    cloud.hidden = true;
    setSpot(halo, 58, 72);
    halo.hidden = false;
    if (!halo.classList.contains("show")) halo.classList.add("show");
    stamp.textContent = "Kept safe";
    stamp.classList.add("safe");
    stamp.classList.remove("miss");
  } else {
    halo.hidden = true;
    const w = Math.max(34, Math.round(spec.w * 1.65));
    setSpot(cloud, w, Math.round(w * 0.62), -6);
    cloud.hidden = false;
    if (!cloud.classList.contains("show")) cloud.classList.add("show");
    stamp.textContent = "Got in";
    stamp.classList.add("miss");
    stamp.classList.remove("safe");
  }
  stamp.hidden = false;
  if (!stamp.classList.contains("show")) stamp.classList.add("show");
}

function clearOutcome() {
  state.outcome = null;
  const halo = $("halo");
  const cloud = $("miss-cloud");
  const stamp = $("stamp");
  if (halo) halo.classList.remove("show");
  if (cloud) cloud.classList.remove("show");
  if (stamp) stamp.classList.remove("show");
}

function paintYard() {
  renderPieces();
  renderGuard();
  paintFx();
  const attack = $("attack");
  const running = Boolean(raid && raid.running);
  attack.disabled = running || !state.guard;
  attack.textContent = running ? "Here they come…" : "Send the baddies";
  document.querySelectorAll("[data-add]").forEach((btn) => {
    btn.disabled = pieceCount(btn.dataset.add) >= KINDS[btn.dataset.add].max;
  });
  document.querySelectorAll("[data-guard]").forEach((btn) => {
    btn.setAttribute("aria-pressed", state.guard && state.guard.kind === btn.dataset.guard ? "true" : "false");
  });
  const full = Object.keys(KINDS).every((kind) => pieceCount(kind) >= KINDS[kind].max);
  if (raidNote) $("count").textContent = raidNote;
  else if (!state.guard) $("count").textContent = "Drag a lamb or a family onto the hill.";
  else if (!state.pieces.length) $("count").textContent = "Drag walls around them, on every side.";
  else if (full) $("count").textContent = "The boxes are empty. Drag a piece to the trash if you want to move it.";
  else $("count").textContent = "Drag a wall onto every path. Drop a piece on the trash to put it away.";
  const note = $("held-note");
  if (note) note.hidden = !state.held;
}

function paintReasons() {
  document.querySelectorAll("[data-reason]").forEach((btn) => {
    btn.setAttribute("aria-pressed", state.reasons.includes(btn.dataset.reason) ? "true" : "false");
  });
}

function paintChoices(attr, values) {
  document.querySelectorAll(`[${attr}]`).forEach((btn) => {
    const id = btn.getAttribute(attr);
    btn.setAttribute("aria-pressed", values.includes(id) ? "true" : "false");
  });
}

function paintTroubles() {
  paintChoices("data-trouble", state.troubles);
}

function paintLights() {
  paintChoices("data-light", state.lights);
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
  if (!list) return;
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
  const summary = $("summary");
  if (summary) summary.hidden = list.childElementCount === 0;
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
  paintCards();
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

function placePiece(kind, x, y) {
  const spec = KINDS[kind];
  if (!spec || pieceCount(kind) >= spec.max) return;
  cancelRaid();
  clearOutcome();
  raidNote = "";
  const n = state.pieces.length;
  const piece = {
    id: nextPieceId(),
    kind,
    x: clamp(x, 12, 88),
    y: clamp(y, 18, 86),
    tilt: (n % 5) - 2,
  };
  state.pieces.push(piece);
  state.selected = piece.id;
  state.held = false;
  advanceTurn();
  blip();
  paint();
  save();
}

function addPiece(kind) {
  const n = state.pieces.length;
  placePiece(kind, 18 + (n % 4) * 20, 58 + Math.floor(n / 4) * 16);
}

function setGuard(kind, x, y) {
  if (!GUARDS[kind]) return;
  cancelRaid();
  clearOutcome();
  raidNote = "";
  state.held = false;
  state.guard = {
    kind,
    x: clamp(Number.isFinite(x) ? x : state.guard ? state.guard.x : 50, 12, 88),
    y: clamp(Number.isFinite(y) ? y : state.guard ? state.guard.y : 64, 18, 86),
  };
  state.selected = "guard";
  blip();
  paint();
  save();
}

function removeSelected() {
  if (!state.selected) return;
  cancelRaid();
  clearOutcome();
  raidNote = "";
  if (state.selected === "guard") state.guard = null;
  else state.pieces = state.pieces.filter((p) => p.id !== state.selected);
  state.selected = null;
  state.held = false;
  blip(330);
  paint();
  save();
}

function overBox(event, el) {
  if (!el) return false;
  const box = el.getBoundingClientRect();
  return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
}

function markTrash(event) {
  const bin = $("trash");
  if (bin) bin.classList.toggle("hot", overBox(event, bin));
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

function shrink(box, scale) {
  return { x: box.x, y: box.y, w: box.w * scale, h: box.h * scale };
}

function guardBox() {
  if (!state.guard) return null;
  const spec = GUARDS[state.guard.kind];
  return shrink({ x: state.guard.x, y: state.guard.y, w: spec.w, h: spec.h }, 0.62);
}

function solids() {
  return state.pieces
    .filter((p) => kindOf(p).solid)
    .map((p) => shrink({ x: p.x, y: p.y, w: kindOf(p).w, h: kindOf(p).h }, 0.78));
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
  const img = document.createElement("img");
  img.src = `art/cuts/${kind}.png`;
  img.alt = "";
  img.draggable = false;
  el.appendChild(img);
  return el;
}

function placeBaddie(item) {
  item.el.style.left = `${item.x}%`;
  item.el.style.top = `${item.y}%`;
  item.el.style.width = `${item.w}%`;
  item.el.style.height = `${item.h}%`;
  item.el.style.setProperty("--rot", `${item.rot}deg`);
  item.el.style.setProperty("--flip", item.kind === "wolf" && item.vx < 0 ? "-1" : "1");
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
  const reached = raid.items.filter((item) => item.state === "in").length;
  const walls = solids().length;
  $("halo").classList.remove("show");
  $("miss-cloud").classList.remove("show");
  $("stamp").classList.remove("show");
  if (reached === 0 && stopped > 0) {
    state.outcome = "safe";
    state.held = true;
    raidNote = "The stronghold held. What you kept safe is still safe.";
    blip(587);
  } else if (!walls) {
    state.outcome = "miss";
    state.held = false;
    raidNote = "They got in. The hill needs walls around what you are keeping safe.";
  } else if (stopped === 0) {
    state.outcome = "miss";
    state.held = false;
    raidNote = "They walked through. Drag a wall onto their path.";
  } else {
    state.outcome = "miss";
    state.held = false;
    raidNote = "A gap let one through. Close it, then send them again.";
  }
  raid.running = false;
  justSettled = true;
  paintYard();
  justSettled = false;
  save();
}

function bodyOf(item) {
  return shrink({ x: item.x, y: item.y, w: item.w, h: item.h }, 0.72);
}

function walkTo(item, blocks, guard) {
  const steps = 48;
  for (let i = 1; i <= steps; i += 1) {
    const x = item.x0 + ((item.tx - item.x0) * i) / steps;
    const y = item.y0 + ((item.ty - item.y0) * i) / steps;
    const body = shrink({ x, y, w: item.w, h: item.h }, 0.72);
    if (blocks.find((block) => overlaps(body, block))) {
      return { state: "bonk", x, y, rot: item.vx >= 0 ? -76 : 76 };
    }
    if (guard && overlaps(body, guard)) return { state: "in", x, y, rot: 0 };
  }
  return { state: "in", x: item.tx, y: item.ty, rot: 0 };
}

function stepRaid(now) {
  if (!raid || !raid.running) return;
  const dt = Math.min(0.05, (now - raid.last) / 1000 || 0.016);
  raid.last = now;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const blocks = solids();
  const guard = guardBox();
  if (reduce) {
    raid.items.forEach((item) => {
      const found = walkTo(item, blocks, guard);
      item.state = found.state;
      item.x = found.x;
      item.y = found.y;
      item.rot = found.rot;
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
    item.y += item.vy * dt;
    const body = bodyOf(item);
    const hit = blocks.find((block) => overlaps(body, block));
    if (hit) {
      item.state = "bonk";
      item.rot = Math.abs(item.vx) >= Math.abs(item.vy) ? (item.vx >= 0 ? -76 : 76) : item.vy > 0 ? 70 : -70;
      item.x -= Math.sign(item.vx || 1) * 2;
      item.y -= Math.sign(item.vy || 1) * 2;
      $("yard").classList.add("shake");
      window.setTimeout(() => $("yard").classList.remove("shake"), 280);
      scrap(item.x, item.y);
      blip(196);
    } else if (guard && overlaps(body, guard)) {
      item.state = "in";
      item.rot = 8;
    } else pending = true;
    placeBaddie(item);
    if (item.state === "walk") pending = true;
  });
  if (pending) raid.frame = requestAnimationFrame(stepRaid);
  else finishRaid();
}

function sendBaddies() {
  if (!state.guard) {
    raidNote = "First choose a lamb or a family to keep safe.";
    paintYard();
    return;
  }
  cancelRaid();
  clearOutcome();
  raidNote = "";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const host = $("raiders");
  const g = state.guard;
  const specs = [
    { kind: "wolf", x: 8, y: clamp(g.y - 10, 30, 76), wait: 0 },
    { kind: "storm", x: 92, y: clamp(g.y + 8, 30, 76), wait: 0.22 },
    { kind: "wolf", x: clamp(g.x - 8, 24, 76), y: 88, wait: 0.42 },
    { kind: "storm", x: clamp(g.x + 10, 24, 76), y: 16, wait: 0.12 },
  ];
  const items = specs.map((spec) => {
    const el = baddieNode(spec.kind);
    host.appendChild(el);
    const size = BADDIE[spec.kind];
    const dx = g.x - spec.x;
    const dy = g.y - spec.y;
    const len = Math.hypot(dx, dy) || 1;
    const item = {
      el,
      kind: spec.kind,
      x: spec.x,
      y: spec.y,
      x0: spec.x,
      y0: spec.y,
      tx: g.x,
      ty: g.y,
      w: size.w,
      h: size.h,
      vx: (dx / len) * 30,
      vy: (dy / len) * 30,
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
  const yard = $("yard");
  yard.addEventListener("pointerdown", (event) => {
    const el = event.target.closest(".cut, .guard");
    if (!el || !yard.contains(el)) return;
    event.preventDefault();
    cancelRaid();
    clearOutcome();
    raidNote = "";
    state.held = false;
    const point = yardPoint(event);
    if (el.classList.contains("guard") && state.guard) {
      state.selected = "guard";
      drag = { guard: true, el, dx: point.x - state.guard.x, dy: point.y - state.guard.y };
    } else {
      const piece = state.pieces.find((p) => p.id === el.dataset.id);
      if (!piece) return;
      state.selected = piece.id;
      drag = { id: piece.id, el, dx: point.x - piece.x, dy: point.y - piece.y };
    }
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* pointer already gone */
    }
    paintFx();
  });

  yard.addEventListener("pointermove", (event) => {
    if (!drag || drag.mode === "new") return;
    markTrash(event);
    const point = yardPoint(event);
    const x = clamp(point.x - drag.dx, 12, 88);
    const y = clamp(point.y - drag.dy, 18, 86);
    if (drag.guard && state.guard) {
      if (Math.abs(x - state.guard.x) + Math.abs(y - state.guard.y) > 0.8) drag.moved = true;
      state.guard.x = x;
      state.guard.y = y;
    } else {
      const piece = state.pieces.find((p) => p.id === drag.id);
      if (!piece) return;
      if (Math.abs(x - piece.x) + Math.abs(y - piece.y) > 0.8) drag.moved = true;
      piece.x = x;
      piece.y = y;
    }
    drag.el.style.left = `${x}%`;
    drag.el.style.top = `${y}%`;
  });

  const endDrag = (event) => {
    if (!drag || drag.mode === "new") return;
    const bin = overBox(event, $("trash"));
    const id = drag.id;
    const wasGuard = drag.guard;
    drag = null;
    $("trash").classList.remove("hot");
    if (bin) {
      cancelRaid();
      clearOutcome();
      raidNote = "";
      if (wasGuard) state.guard = null;
      else state.pieces = state.pieces.filter((piece) => piece.id !== id);
      state.selected = null;
      state.held = false;
      blip(330);
    }
    paint();
    save();
  };
  yard.addEventListener("pointerup", endDrag);
  yard.addEventListener("pointercancel", endDrag);
}

function bindTray() {
  document.querySelectorAll("[data-add], [data-guard]").forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || drag) return;
      const kind = btn.dataset.add || "";
      const guardKind = btn.dataset.guard || "";
      if (kind && pieceCount(kind) >= KINDS[kind].max) return;
      event.preventDefault();
      const ghost = document.createElement("img");
      ghost.className = "ghost-piece";
      ghost.alt = "";
      ghost.src = kind ? KINDS[kind].src : GUARDS[guardKind].src;
      document.body.appendChild(ghost);
      const placeGhost = (e) => {
        ghost.style.left = `${e.clientX}px`;
        ghost.style.top = `${e.clientY}px`;
      };
      placeGhost(event);
      drag = {
        mode: "new",
        kind,
        guardKind,
        ghost,
        startX: event.clientX,
        startY: event.clientY,
      };
      try {
        btn.setPointerCapture(event.pointerId);
      } catch {
        /* pointer already gone */
      }
      const move = (e) => {
        if (!drag || drag.mode !== "new") return;
        placeGhost(e);
        markTrash(e);
        const yard = $("yard");
        yard.classList.toggle("ready", overBox(e, yard) && !overBox(e, $("trash")));
      };
      const up = (e) => {
        btn.removeEventListener("pointermove", move);
        btn.removeEventListener("pointerup", up);
        btn.removeEventListener("pointercancel", up);
        if (!drag || drag.mode !== "new") return;
        const ghostNode = drag.ghost;
        const kindNow = drag.kind;
        const guardNow = drag.guardKind;
        const tapped = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 12;
        drag = null;
        ghostNode.remove();
        $("trash").classList.remove("hot");
        $("yard").classList.remove("ready");
        if (overBox(e, $("trash"))) return;
        if (overBox(e, $("yard"))) {
          const point = yardPoint(e);
          if (kindNow) placePiece(kindNow, point.x, point.y);
          else setGuard(guardNow, point.x, point.y);
          return;
        }
        if (tapped) {
          if (kindNow) addPiece(kindNow);
          else setGuard(guardNow);
          $("yard").scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      };
      btn.addEventListener("pointermove", move);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
    });
  });
}

function resetLevel() {
  cancelRaid();
  clearOutcome();
  raidNote = "";
  state.pieces = [];
  state.guard = null;
  state.selected = null;
  state.held = false;
  blip(330);
  paint();
  save();
}

function resetLesson() {
  cancelRaid();
  clearOutcome();
  raidNote = "";
  card = null;
  state.slide = 0;
  state.turn = 0;
  state.read = false;
  state.spots = [];
  state.pieces = [];
  state.guard = null;
  state.outcome = null;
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
  $("reset-level").addEventListener("click", resetLevel);
  $("back").addEventListener("click", () => go(state.slide - 1));
  $("next").addEventListener("click", () => go(state.slide + 1));
  $("open-guide").addEventListener("click", () => $("guide").showModal());
  $("close-guide").addEventListener("click", () => $("guide").close());
  $("guide-start").addEventListener("click", () => {
    $("guide").close();
    go(0);
  });
  $("guide-clear").addEventListener("click", () => {
    state.names = ["", "", ""];
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
    $("guide").close();
    resetLesson();
  });
  $("note-dock-x").addEventListener("click", () => {
    card = null;
    paintCards();
  });
  $("guide").addEventListener("click", (event) => {
    if (event.target === $("guide")) $("guide").close();
  });
  $("sound").checked = state.sound;
  $("sound").addEventListener("change", () => {
    state.sound = $("sound").checked;
    save();
    blip();
  });

  document.querySelectorAll("[data-turn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.turn = Number(btn.dataset.turn);
      paint();
      save();
    });
  });

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      card = null;
      paintCards();
    });
  });

  document.querySelectorAll("[data-spot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.spot;
      const index = state.spots.indexOf(id);
      if (index >= 0) {
        state.spots.splice(index, 1);
        if (card && card.kind === "spot" && card.id === id) card = null;
      } else {
        state.spots.push(id);
        card = { kind: "spot", id };
        blip();
      }
      paintSpots();
      paintCards();
      save();
    });
  });

  document.querySelectorAll("[data-reason]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.reason;
      const index = state.reasons.indexOf(id);
      if (index >= 0) {
        state.reasons.splice(index, 1);
        if (card && card.kind === "reason" && card.id === id) card = null;
      } else {
        state.reasons.push(id);
        card = { kind: "reason", id };
        advanceTurn();
        blip();
      }
      paintNames();
      paintReasons();
      paintCards();
      save();
    });
  });

  document.querySelectorAll("[data-trouble]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const who = state.turn;
      state.troubles[who] = btn.dataset.trouble;
      card = { kind: "trouble", id: btn.dataset.trouble, who };
      advanceTurn();
      blip();
      paintNames();
      paintTroubles();
      paintCards();
      paintSummary();
      save();
    });
  });

  document.querySelectorAll("[data-light]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const who = state.turn;
      state.lights[who] = btn.dataset.light;
      card = { kind: "light", id: btn.dataset.light, who };
      advanceTurn();
      blip();
      paintNames();
      paintLights();
      paintCards();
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
  bindTray();
}

load();
mountForts();
bind();
go(state.slide, true);
