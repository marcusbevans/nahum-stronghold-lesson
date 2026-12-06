const KEY = "stronghold-lesson-v1";
const PARTS = ["the ground", "the walls", "the gate", "the watchtower", "the top stones", "the banner"];
const KICKERS = ["Nahum 1:7", "Look", "Build", "Why a fortress", "A hard day", "Jesus Christ", "Draw", "Close"];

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

const state = {
  slide: 0,
  names: ["", "", ""],
  turn: 0,
  read: false,
  spots: [],
  built: 0,
  reasons: [],
  troubles: [null, null, null],
  lights: [null, null, null],
  drawPage: 0,
  drawings: [null, null, null],
  sound: false,
  color: "#2a241b",
};

const undoStacks = [[], [], []];
let drawing = false;
let clearArmed = false;

function $(id) {
  return document.getElementById(id);
}

function displayName(i) {
  const name = String(state.names[i] || "").trim();
  return name || `Friend ${i + 1}`;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.names) && data.names.length === 3) state.names = data.names.map((n) => String(n).slice(0, 16));
    if (Number.isInteger(data.slide)) state.slide = Math.max(0, Math.min(7, data.slide));
    if (Number.isInteger(data.turn)) state.turn = ((data.turn % 3) + 3) % 3;
    state.read = Boolean(data.read);
    if (Array.isArray(data.spots)) state.spots = data.spots.filter((id) => SPOTS[id]);
    if (Number.isInteger(data.built)) state.built = Math.max(0, Math.min(6, data.built));
    if (Array.isArray(data.reasons)) state.reasons = data.reasons.filter((id) => REASONS[id]);
    if (Array.isArray(data.troubles) && data.troubles.length === 3) {
      state.troubles = data.troubles.map((id) => (TROUBLES[id] ? id : null));
    }
    if (Array.isArray(data.lights) && data.lights.length === 3) {
      state.lights = data.lights.map((id) => (LIGHTS[id] ? id : null));
    }
    if (Number.isInteger(data.drawPage)) state.drawPage = Math.max(0, Math.min(2, data.drawPage));
    if (Array.isArray(data.drawings) && data.drawings.length === 3) state.drawings = data.drawings;
    state.sound = Boolean(data.sound);
    if (typeof data.color === "string") state.color = data.color;
  } catch {
    /* keep defaults */
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode or full storage */
  }
}

function blip() {
  if (!state.sound) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = blip.ctx || (blip.ctx = new Ctx());
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = 494;
  gain.gain.value = 0.035;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
  osc.stop(ctx.currentTime + 0.18);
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
    const built = svg.classList.contains("always") ? 6 : state.built;
    svg.querySelectorAll(".piece").forEach((piece) => {
      piece.classList.toggle("on", Number(piece.dataset.n) <= built);
    });
    svg.classList.toggle("glow", svg.classList.contains("always") || state.built >= 6);
    const lights = new Set(state.lights.filter(Boolean)).size;
    svg.dataset.lights = String(svg.classList.contains("always") ? lights : state.built >= 6 ? 1 : 0);
    svg.setAttribute(
      "aria-label",
      built >= 6
        ? "A finished block stronghold with a banner and a lit window"
        : `A block stronghold, ${built} of 6 parts placed`,
    );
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
  if (state.slide === 2 && state.built < 6) line.textContent = `${displayName(state.turn)}'s turn to place a stone`;
  else if (state.slide === 2) line.textContent = "You built it together.";
  else if (state.slide === 4 || state.slide === 5) line.textContent = `${displayName(state.turn)}'s turn to choose`;
  else if (state.slide === 6) line.textContent = `${displayName(state.drawPage)} is drawing`;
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

function paintBuild() {
  const btn = $("place");
  const done = state.built >= 6;
  btn.hidden = done;
  if (!done) btn.textContent = `Place ${PARTS[state.built]}`;
  $("count").textContent = done ? "All six parts are in place." : `${state.built} of 6 parts`;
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

function paintDrawTabs() {
  document.querySelectorAll("[data-pad]").forEach((btn) => {
    const i = Number(btn.dataset.pad);
    btn.textContent = displayName(i);
    btn.setAttribute("aria-pressed", state.drawPage === i ? "true" : "false");
  });
  document.querySelectorAll(".pad").forEach((pad, i) => {
    pad.hidden = i !== state.drawPage;
  });
  document.querySelectorAll(".swatch").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.color === state.color ? "true" : "false");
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
  paintBuild();
  paintReasons();
  paintTroubles();
  paintLights();
  paintDrawTabs();
  paintSummary();
}

function go(n, quiet) {
  state.slide = Math.max(0, Math.min(7, n));
  document.querySelectorAll(".slide").forEach((el, i) => {
    el.hidden = i !== state.slide;
  });
  $("kicker").textContent = KICKERS[state.slide];
  $("progress").textContent = `${state.slide + 1} of 8`;
  $("back").disabled = state.slide === 0;
  $("next").hidden = state.slide === 7;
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

function placeStone() {
  if (state.built >= 6) return;
  state.built += 1;
  advanceTurn();
  blip();
  paint();
  save();
}

function prepPads() {
  document.querySelectorAll(".pad").forEach((pad) => {
    const ctx = pad.getContext("2d");
    ctx.fillStyle = "#fbf7f0";
    ctx.fillRect(0, 0, pad.width, pad.height);
  });
  state.drawings.forEach((url, i) => {
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      const pad = $(`pad-${i}`);
      pad.getContext("2d").drawImage(img, 0, 0, pad.width, pad.height);
    };
    img.src = url;
  });
}

function padPoint(event, pad) {
  const rect = pad.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * pad.width,
    y: ((event.clientY - rect.top) / rect.height) * pad.height,
  };
}

function rememberDrawing() {
  const pad = $(`pad-${state.drawPage}`);
  try {
    state.drawings[state.drawPage] = pad.toDataURL("image/jpeg", 0.72);
  } catch {
    state.drawings[state.drawPage] = null;
  }
  save();
}

function bindPad(pad) {
  pad.addEventListener("pointerdown", (event) => {
    if (Number(pad.dataset.index) !== state.drawPage) return;
    try {
      pad.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer can already be gone. Drawing still works. */
    }
    drawing = true;
    clearArmed = false;
    $("clear").textContent = "Clear";
    const ctx = pad.getContext("2d");
    undoStacks[state.drawPage].push(ctx.getImageData(0, 0, pad.width, pad.height));
    if (undoStacks[state.drawPage].length > 12) undoStacks[state.drawPage].shift();
    const point = padPoint(event, pad);
    ctx.fillStyle = state.color;
    ctx.strokeStyle = state.color;
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    pad.dataset.x = String(point.x);
    pad.dataset.y = String(point.y);
  });
  pad.addEventListener("pointermove", (event) => {
    if (!drawing || Number(pad.dataset.index) !== state.drawPage) return;
    const ctx = pad.getContext("2d");
    const point = padPoint(event, pad);
    const prevX = Number(pad.dataset.x);
    const prevY = Number(pad.dataset.y);
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    pad.dataset.x = String(point.x);
    pad.dataset.y = String(point.y);
  });
  const finish = () => {
    if (!drawing) return;
    drawing = false;
    rememberDrawing();
  };
  pad.addEventListener("pointerup", finish);
  pad.addEventListener("pointercancel", finish);
}

function resetLesson() {
  state.slide = 0;
  state.turn = 0;
  state.read = false;
  state.spots = [];
  state.built = 0;
  state.reasons = [];
  state.troubles = [null, null, null];
  state.lights = [null, null, null];
  state.drawPage = 0;
  state.drawings = [null, null, null];
  undoStacks.forEach((stack) => {
    stack.length = 0;
  });
  prepPads();
  go(0);
}

function bind() {
  document.querySelectorAll("[data-name]").forEach((input) => {
    input.value = state.names[Number(input.dataset.name)];
    input.addEventListener("input", () => {
      state.names[Number(input.dataset.name)] = input.value.slice(0, 16);
      input.value = state.names[Number(input.dataset.name)];
      paintNames();
      paintDrawTabs();
      paintTroubles();
      paintLights();
      paintSummary();
      save();
    });
  });

  $("read-btn").addEventListener("click", readTogether);
  $("place").addEventListener("click", placeStone);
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

  document.querySelectorAll("[data-turn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.turn = Number(btn.dataset.turn);
      if (state.slide === 6) state.drawPage = state.turn;
      clearArmed = false;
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

  document.querySelectorAll("[data-pad]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.drawPage = Number(btn.dataset.pad);
      state.turn = state.drawPage;
      clearArmed = false;
      $("clear").textContent = "Clear";
      paint();
      save();
    });
  });

  document.querySelectorAll(".swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.color = btn.dataset.color;
      paintDrawTabs();
      save();
    });
  });

  $("undo").addEventListener("click", () => {
    const pad = $(`pad-${state.drawPage}`);
    const snap = undoStacks[state.drawPage].pop();
    const ctx = pad.getContext("2d");
    if (snap) ctx.putImageData(snap, 0, 0);
    else {
      ctx.fillStyle = "#fbf7f0";
      ctx.fillRect(0, 0, pad.width, pad.height);
    }
    rememberDrawing();
  });

  $("clear").addEventListener("click", () => {
    if (!clearArmed) {
      clearArmed = true;
      $("clear").textContent = "Tap again to clear";
      return;
    }
    clearArmed = false;
    $("clear").textContent = "Clear";
    const pad = $(`pad-${state.drawPage}`);
    const ctx = pad.getContext("2d");
    undoStacks[state.drawPage].push(ctx.getImageData(0, 0, pad.width, pad.height));
    ctx.fillStyle = "#fbf7f0";
    ctx.fillRect(0, 0, pad.width, pad.height);
    rememberDrawing();
  });

  document.querySelectorAll(".pad").forEach(bindPad);
}

load();
mountForts();
prepPads();
bind();
go(state.slide, true);
