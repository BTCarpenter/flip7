const STORAGE_KEY = "flip7-scoreboard";
const WAKE_KEY = "flip7-keep-awake";
const storageWarning = document.querySelector("#storage-warning");
const GOAL = 200;
const MAX_CELLS = 50000;
const validPoints = value => Number.isSafeInteger(value) && value >= 0 && value <= GOAL;

function freshGame() {
  return { round: 1, players: [1, 2, 3].map(n => ({ name: `Player ${n}`, total: 0, history: [] })) };
}

function warnStorage(message) {
  storageWarning.textContent = message;
  storageWarning.hidden = !message;
}

function readSetting(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    warnStorage("Browser storage is unavailable. Changes may be lost when you close the app.");
    return null;
  }
}

function loadGame() {
  const raw = readSetting(STORAGE_KEY);
  if (raw === null) return freshGame();
  try {
    const { round, players } = JSON.parse(raw);
    if (!Number.isSafeInteger(round) || round < 1 || !Array.isArray(players) ||
        !players.length || players.length > 200 || players.length * round > MAX_CELLS) {
      throw new Error("Invalid game size");
    }
    for (const player of players) {
      const { name, total, history, photo } = player;
      if (typeof name !== "string" || !name.trim() || name.length > 18 ||
          !Number.isSafeInteger(total) || total < 0 || total > GOAL * round || !Array.isArray(history) ||
          history.length >= round || !history.every(n => n === null || validPoints(n)) ||
          history.reduce((sum, n) => sum + (n ?? 0), 0) > total) {
        throw new Error("Invalid player data");
      }
      if (photo !== undefined && (typeof photo !== "string" || photo.length > 150000 ||
          !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo))) {
        delete player.photo;
        warnStorage("A saved photo was invalid. You can replace it by tapping the camera.");
      }
    }
    return { round, players };
  } catch {
    warnStorage("Couldn’t read the saved game. Saving a new game will replace it.");
    return freshGame();
  }
}

let state = loadGame();
const list = document.querySelector("#player-list");
const playerCount = document.querySelector("#player-count");
const roundLabel = document.querySelector("#round-label");
const toast = document.querySelector("#toast");
const winnerOverlay = document.querySelector("#winner-overlay");
const historyButton = document.querySelector("#history-button");
const historyDialog = document.querySelector("#history-dialog");
const historyClose = document.querySelector("#history-close");
const historySummary = document.querySelector("#history-summary");
const historyHead = document.querySelector("#history-head");
const historyBody = document.querySelector("#history-body");
const historyTableWrapper = document.querySelector("#history-table-wrapper");
const historyEmpty = document.querySelector("#history-empty");
const photoDialog = document.querySelector("#photo-dialog");
const photoMessage = document.querySelector("#photo-message");
const removePhoto = document.querySelector("#remove-photo");
let photoTarget;

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    warnStorage("");
    return true;
  } catch {
    warnStorage("Changes are only in memory. Free browser storage before closing or reloading.");
    return false;
  }
}

function leaderClass(player) {
  if (player.total <= 0 || player.total !== state.players[0].total) return "";
  return player.total >= GOAL ? "gold-leader" : "leader";
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function render() {
  state.players.sort((a, b) => b.total - a.total);
  playerCount.textContent = state.players.length;
  roundLabel.textContent = state.round;
  historyButton.setAttribute("aria-label", `Round ${state.round}, view round history`);
  document.querySelector("#undo-button").disabled = state.round === 1 || !state.players.some(player => player.history.length);
  list.innerHTML = state.players.map((player, index) => `
    <div class="player-row ${leaderClass(player)}" data-index="${index}">
      <div class="player-name">
        <button class="avatar" type="button" aria-haspopup="dialog" aria-label="Photo for ${escapeHtml(player.name)}">${avatarContent(player)}</button>
        ${state.round > 1 && player.history.at(-1) === 0
          ? '<span class="bust-stamp" title="0 points last round">Bust</span>' : ""}
        <input class="name-input" type="text" maxlength="18" value="${escapeHtml(player.name)}" aria-label="Player name for ${escapeHtml(player.name)}" />
      </div>
      <div class="score-column">
        <input class="round-input" type="number" inputmode="numeric" min="0" max="200" placeholder="+ pts" aria-label="Points for ${escapeHtml(player.name)}" />
        <span class="total">${player.total}</span>
        <button class="remove-player" type="button" aria-label="Remove ${escapeHtml(player.name)}">×</button>
      </div>
    </div>
  `).join("");
}

function photoImage(player) {
  return player.photo ? `<img class="portrait" alt="" src="${escapeHtml(player.photo)}">` : "";
}

function avatarContent(player) {
  return photoImage(player) || `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
    <path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/>
    <circle cx="12" cy="13" r="4"/>
  </svg>`;
}

function openPhoto(button) {
  const player = state.players[button.closest(".player-row").dataset.index];
  photoTarget = { player, button };
  document.querySelector("#photo-title").textContent = `Photo for ${player.name}`;
  removePhoto.hidden = !player.photo;
  photoMessage.textContent = "";
  photoDialog.showModal();
}

function updatePhoto(photo) {
  const { player, button } = photoTarget;
  const previous = player.photo;
  player.photo = photo;
  if (!save()) {
    player.photo = previous;
    photoMessage.textContent = "Couldn’t save the photo. Check available browser storage.";
    return;
  }
  button.innerHTML = avatarContent(player);
  photoDialog.close();
}

async function loadPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  if (!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type) || !file.size || file.size > 15 * 1024 * 1024) {
    photoMessage.textContent = "Choose a JPEG, PNG, WebP, HEIC, HEIF or AVIF image up to 15 MB.";
    return;
  }
  const target = photoTarget;
  const image = new Image();
  image.src = URL.createObjectURL(file);
  photoMessage.textContent = "Preparing photo…";
  try {
    await image.decode();
    if (target !== photoTarget || !photoDialog.open) return;
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!w || !h || w * h > 50000000) {
      photoMessage.textContent = "Choose a photo of 50 megapixels or less.";
      return;
    }
    const size = Math.min(w, h);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    canvas.getContext("2d").drawImage(image, (w - size) / 2, (h - size) / 2, size, size, 0, 0, 192, 192);
    updatePhoto(canvas.toDataURL("image/jpeg", 0.82));
  } catch {
    if (target === photoTarget) photoMessage.textContent = "Couldn’t read this photo. Try a JPEG or PNG.";
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

document.querySelector("#take-photo").onclick = () => document.querySelector("#camera").click();
document.querySelector("#choose-photo").onclick = () => document.querySelector("#library").click();
photoDialog.addEventListener("change", loadPhoto);
removePhoto.onclick = () => updatePhoto(undefined);
document.querySelector("#cancel-photo").onclick = () => photoDialog.close();
photoDialog.addEventListener("click", event => {
  if (event.target === photoDialog) photoDialog.close();
});

function renderHistory() {
  const completedRounds = Math.max(0, state.round - 1);
  const roundWord = completedRounds === 1 ? "round" : "rounds";
  historySummary.textContent = `${completedRounds} completed ${roundWord}`;
  historyTableWrapper.hidden = completedRounds === 0;
  historyEmpty.hidden = completedRounds > 0;

  if (!completedRounds) {
    historyHead.innerHTML = "";
    historyBody.innerHTML = "";
    return;
  }

  historyHead.innerHTML = `
    <tr>
      <th class="history-player" scope="col">Player</th>
      ${Array.from({ length: completedRounds }, (_, index) => `<th scope="col">R${index + 1}</th>`).join("")}
      <th class="history-total" scope="col">Total</th>
    </tr>
  `;

  historyBody.innerHTML = state.players.map((player) => {
    const scores = Array.from({ length: completedRounds }, (_, roundIndex) => {
      const score = historyScore(player, roundIndex, completedRounds);
      if (score === null || score === undefined) return `<td class="history-missing">—</td>`;
      if (score === 0) return `<td class="history-zero">0</td>`;
      return `<td>${score}</td>`;
    }).join("");
    return `
      <tr class="${leaderClass(player)}">
        <th class="history-player" scope="row"><span>${photoImage(player)}${escapeHtml(player.name)}</span></th>
        ${scores}
        <td class="history-total">${player.total}</td>
      </tr>
    `;
  }).join("");
}

function historyScore(player, roundIndex, completedRounds) {
  const history = Array.isArray(player.history) ? player.history : [];
  const offset = Math.max(0, completedRounds - history.length);
  return history[roundIndex - offset];
}

function openHistory() {
  renderHistory();
  if (!historyDialog.open) historyDialog.showModal();
  historyClose.focus();
  historyTableWrapper.scrollTop = 0;
  historyTableWrapper.scrollLeft = historyTableWrapper.scrollWidth;
}

function closeHistory() {
  if (historyDialog.open) historyDialog.close();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1800);
}

document.querySelector("#add-player-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#player-name");
  const name = input.value.trim();
  if (!name) return input.focus();
  if (state.players.length >= 200 || (state.players.length + 1) * state.round > MAX_CELLS) {
    return showToast("This game has reached the player limit");
  }
  state.players.push({ name, total: 0, history: Array(Math.max(0, state.round - 1)).fill(null) });
  input.value = "";
  save(); render(); showToast(`${name} joined the game`);
});

list.addEventListener("input", ({ target }) => {
  if (reducedMotion.matches || !target.matches(".round-input") || !target.value) return;
  target.getAnimations().forEach(animation => animation.cancel());
  target.animate([
    { transform: "scale(1)" },
    { transform: "scale(1.07)", backgroundColor: target.valueAsNumber ? "var(--score-pop)" : "var(--bust-pop)" },
    { transform: "scale(1)" }
  ], { duration: 230, easing: "ease-out" });
});

function animateRound(previous) {
  // Players have already been sorted. Match by object, even when names are identical.
  const rows = Array.from(list.children);
  const offsets = rows.map((row, i) => previous.get(state.players[i]).top - row.getBoundingClientRect().top);
  const counters = [];
  rows.forEach((row, i) => {
    const player = state.players[i];
    const before = previous.get(player);
    const points = player.total - before.total;
    const delay = Math.min(before.rank, 5) * 85;
    const dy = offsets[i];
    if (dy) {
      row.animate([
        { transform: `translateY(${dy}px)` },
        { transform: "translateY(0)" }
      ], { delay: 850, duration: 850, fill: "backwards", easing: "cubic-bezier(.45,0,.15,1)" });
      if (dy > 0) row.classList.add("rising");
    }
    if (!before.leading && player.total > 0 && player.total === state.players[0].total) {
      row.classList.add("new-leader");
    }
    if (!points) {
      row.querySelector(".bust-stamp").animate([
        { transform: "translateX(-50%) rotate(-24deg) scale(2.4)", opacity: 0 },
        { transform: "translateX(-50%) rotate(-7deg) scale(.84)", opacity: 1, offset: .56 },
        { transform: "translateX(-50%) rotate(-9deg) scale(1)" }
      ], { duration: 480, delay, fill: "backwards" });
      return;
    }
    const total = row.querySelector(".total");
    total.textContent = before.total;
    counters.push({ total, from: before.total, points, delay });
    const gain = document.createElement("span");
    gain.className = "round-gain";
    gain.setAttribute("aria-hidden", "true");
    gain.textContent = `+${points}`;
    row.querySelector(".score-column").append(gain);
    gain.animate([
      { opacity: 0, transform: "translateY(6px) scale(.65)" },
      { opacity: 1, transform: "scale(1.08)", offset: .2 },
      { opacity: 1, transform: "scale(1)", offset: .65 },
      { opacity: 0, transform: "translateY(-19px) scale(.9)" }
    ], { duration: 1250, delay, fill: "backwards" }).onfinish = () => gain.remove();
    total.animate([
      { transform: "scale(1)" },
      { transform: "scale(1.18)", color: "var(--score-rise)", offset: .62 },
      { transform: "scale(1)" }
    ], { duration: 1250, delay });
  });

  const start = performance.now();
  function tick(now) {
    if (!rows[0].isConnected) return;
    let counting = false;
    for (const { total, from, points, delay } of counters) {
      const progress = Math.min(1, Math.max(0, (now - start - delay) / 1050));
      total.textContent = from + Math.round(points * (1 - (1 - progress) ** 1.5));
      if (progress < 1) counting = true;
    }
    if (counting) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

document.querySelector("#next-round-button").addEventListener("click", () => {
  const inputs = [...document.querySelectorAll(".round-input")];
  if ((state.round + 1) * inputs.length > MAX_CELLS) return showToast("Round history is full");
  for (const input of inputs) {
    if (!input.reportValidity()) return;
  }
  const previous = new Map();
  inputs.forEach((input, index) => {
    const player = state.players[index];
    const row = input.closest(".player-row");
    previous.set(player, {
      rank: index,
      top: row.getBoundingClientRect().top,
      total: player.total,
      leading: row.matches(".leader, .gold-leader")
    });
    const points = Math.max(0, Number(input.value) || 0);
    state.players[index].history.push(points);
    state.players[index].total += points;
  });
  state.round += 1;
  const saved = save();
  render();
  if (!reducedMotion.matches) animateRound(previous);
  if (state.players[0].total >= GOAL) {
    if (reducedMotion.matches) return showWinner();
    document.querySelector("main").inert = true;
    setTimeout(showWinner, 2200);
  } else if (saved) {
    showToast(`Round ${state.round - 1} saved`);
  }
});

function showWinner() {
  const winner = state.players[0];
  const leaders = state.players.filter(player => player.total === winner.total);
  const margin = winner.total - (state.players[1]?.total ?? winner.total);
  document.querySelector("#winner-portrait").innerHTML = leaders.map(player => {
    const initial = Array.from(player.name)[0]?.toUpperCase() || "✦";
    return `<div class="medallion">${photoImage(player) || `<span>${escapeHtml(initial)}</span>`}</div>`;
  }).join("");
  document.querySelector("#winner-name").textContent = leaders.map(player => player.name).join(" & ");
  document.querySelector("#winner-result").textContent = leaders.length > 1 ? "tied!" : "wins!";
  document.querySelector("#winner-score").textContent = winner.total;
  document.querySelector("#winner-margin").textContent = margin > 0
    ? `Won by ${margin} ${margin === 1 ? "point" : "points"}` : "";
  document.querySelector("#standings").innerHTML = state.players.map(player =>
    `<li class="${leaderClass(player)}"><span>${photoImage(player)}${escapeHtml(player.name)}</span><strong>${player.total}</strong></li>`
  ).join("");
  document.querySelector("main").inert = true;
  winnerOverlay.hidden = false;
  winnerOverlay.scrollTop = 0;
  document.querySelector("#winner-new-game").focus({ preventScroll: true });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 72; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    winnerOverlay.append(piece);
    const angle = (i + Math.random()) * Math.PI * 2 / 72;
    const speed = 0.45 + Math.random() * 0.55;
    const spin = (Math.random() - 0.5) * 1800;
    const frames = Array.from({ length: 21 }, (_, step) => {
      const t = step / 20;
      const spread = speed * (1 - (1 - t) ** 4);
      const x = Math.cos(angle) * spread * 57;
      const y = (Math.sin(angle) * 34 - 42) * spread + 90 * t * t;
      return {
        transform: `translate(${x}vw, ${y}dvh) rotate(${spin * t}deg)`,
        opacity: Math.min(1, (1 - t) * 3)
      };
    });
    const burst = piece.animate(frames, { duration: 1400 + Math.random() * 600 });
    burst.onfinish = () => piece.remove();
  }
}

document.querySelector("#undo-button").addEventListener("click", () => {
  if (state.round === 1 || !state.players.some((player) => player.history.length)) return showToast("There is no round to undo");
  state.players.forEach((player) => {
    const last = player.history.pop() || 0;
    player.total -= last;
  });
  state.round -= 1;
  save(); render(); showToast("Last round undone");
});

list.addEventListener("click", (event) => {
  const avatar = event.target.closest(".avatar");
  if (avatar) return openPhoto(avatar);
  const button = event.target.closest(".remove-player");
  if (!button || state.players.length <= 1) return;
  const row = button.closest(".player-row");
  const removed = state.players.splice(Number(row.dataset.index), 1)[0];
  save(); render(); showToast(`${removed.name} removed`);
});

list.addEventListener("change", (event) => {
  const input = event.target.closest(".name-input");
  if (!input) return;
  const player = state.players[Number(input.closest(".player-row").dataset.index)];
  const name = input.value.trim();
  if (name) player.name = name;
  else input.value = player.name;
  input.closest(".player-row").querySelector(".avatar").setAttribute("aria-label", `Photo for ${player.name}`);
  save(); showToast("Player name updated");
});

historyButton.addEventListener("click", openHistory);
historyClose.addEventListener("click", closeHistory);
historyDialog.addEventListener("click", (event) => {
  if (event.target === historyDialog) closeHistory();
});
historyDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeHistory();
});
historyDialog.addEventListener("close", () => {
  const opener = winnerOverlay.hidden ? historyButton : document.querySelector("#winner-history-button");
  opener.focus({ preventScroll: true });
});

function closeWinner() {
  if (winnerOverlay.hidden) return;
  winnerOverlay.hidden = true;
  document.querySelector("main").inert = false;
  historyButton.focus({ preventScroll: true });
}

winnerOverlay.addEventListener("click", (event) => {
  if (event.target === winnerOverlay) closeWinner();
});

function startNewGame() {
  if (!confirm("Start a new game and clear all scores?")) return;
  state = { round: 1, players: state.players.map(({ name, photo }) => ({ name, photo, total: 0, history: [] })) };
  save(); render();
  closeWinner();
  closeHistory();
  showToast("New game started");
}

document.querySelector("#winner-history-button").addEventListener("click", openHistory);
document.querySelector("#winner-new-game").addEventListener("click", startNewGame);

document.querySelector("#new-game-button").addEventListener("click", startNewGame);

const wakeButton = document.querySelector("#wake-button");
const wakeLabel = document.querySelector("#wake-label");
const wakeNote = document.querySelector("#wake-note");
let keepAwake = readSetting(WAKE_KEY) !== "off";
let wakeLock = null;
let requestingWake = false;

function showWakeStatus(note = "") {
  const active = Boolean(wakeLock && !wakeLock.released);
  wakeButton.setAttribute("aria-pressed", String(active));
  wakeLabel.textContent = active ? "Screen staying awake" : "Keep screen awake";
  wakeNote.textContent = note;
  wakeNote.hidden = !note;
}

async function requestWake() {
  if (!keepAwake || document.hidden || wakeLock || requestingWake) return;
  requestingWake = true;
  wakeButton.disabled = true;
  try {
    const lock = await navigator.wakeLock.request("screen");
    wakeLock = lock;
    lock.addEventListener("release", () => {
      if (wakeLock !== lock) return;
      wakeLock = null;
      showWakeStatus(keepAwake && !document.hidden ? "Screen lock was released. Tap to retry." : "");
    }, { once: true });
    showWakeStatus();
  } catch {
    showWakeStatus("Screen may sleep. Check power-saving settings or tap to retry.");
  } finally {
    requestingWake = false;
    wakeButton.disabled = false;
  }
}

if (navigator.wakeLock) {
  wakeButton.onclick = async () => {
    keepAwake = !wakeLock;
    try {
      localStorage.setItem(WAKE_KEY, keepAwake ? "on" : "off");
    } catch {
      showToast("Screen preference couldn’t be saved");
    }
    if (wakeLock) await wakeLock.release();
    else requestWake();
  };
  document.addEventListener("visibilitychange", requestWake);
  window.addEventListener("pageshow", requestWake);
  requestWake();
} else {
  wakeButton.removeAttribute("aria-pressed");
  wakeButton.setAttribute("aria-expanded", "false");
  wakeButton.setAttribute("aria-controls", "wake-note");
  wakeButton.onclick = () => {
    wakeNote.textContent = (window.isSecureContext ? "This browser doesn’t support keeping the screen awake." : "Automatic screen wake requires HTTPS on your network.") +
      " On iPad, use Settings → Display & Brightness → Auto-Lock → Never during play.";
    wakeNote.hidden = !wakeNote.hidden;
    wakeButton.setAttribute("aria-expanded", String(!wakeNote.hidden));
  };
}

document.querySelector("#clear-data").addEventListener("click", () => {
  if (!confirm("Permanently clear all Flip 7 players, photos, scores, history and preferences in this browser?")) return;
  try {
    localStorage.removeItem(WAKE_KEY);
    localStorage.removeItem(THEME_KEY);
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    warnStorage("Couldn’t clear storage. Check this browser’s site data settings.");
    return;
  }
  location.reload();
});

window.addEventListener("storage", event => {
  if (event.key === STORAGE_KEY && event.newValue === null) location.reload();
});

render();

if ("serviceWorker" in navigator && window.isSecureContext && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(registration => {
    const notice = document.querySelector("#update-note");
    function watchInstall() {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) notice.hidden = false;
      });
    }
    if (registration.waiting) notice.hidden = false;
    watchInstall();
    registration.addEventListener("updatefound", watchInstall);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
    });
  }).catch(error => {
    console.warn("Offline installation failed:", error);
  });
}
