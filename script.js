const STORAGE_KEY = "flip7-scoreboard";
const GOAL = 200;
const defaultState = {
  round: 1,
  players: [
    { name: "Player 1", total: 0, history: [] },
    { name: "Player 2", total: 0, history: [] },
    { name: "Player 3", total: 0, history: [] },
  ],
};

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || defaultState;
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
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function leaderClass(player) {
  if (player.total <= 0 || player.total !== state.players[0].total) return "";
  return player.total >= GOAL ? "gold-leader" : "leader";
}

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
  try {
    save();
  } catch {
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
  const target = photoTarget;
  const image = new Image();
  image.src = URL.createObjectURL(file);
  photoMessage.textContent = "Preparing photo…";
  try {
    await image.decode();
    if (target !== photoTarget || !photoDialog.open) return;
    const { naturalWidth: w, naturalHeight: h } = image;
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
  state.players.push({ name, total: 0, history: Array(Math.max(0, state.round - 1)).fill(null) });
  input.value = "";
  save(); render(); showToast(`${name} joined the game`);
});

document.querySelector("#next-round-button").addEventListener("click", () => {
  const inputs = [...document.querySelectorAll(".round-input")];
  inputs.forEach((input, index) => {
    const points = Math.max(0, Number(input.value) || 0);
    state.players[index].history.push(points);
    state.players[index].total += points;
  });
  state.round += 1;
  save(); render();
  if (state.players[0].total >= GOAL) {
    showWinner();
  } else {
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
let keepAwake = localStorage.getItem("flip7-keep-awake") !== "off";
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
    localStorage.setItem("flip7-keep-awake", keepAwake ? "on" : "off");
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

render();

if ("serviceWorker" in navigator && window.isSecureContext && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch(error => {
    console.warn("Offline installation failed:", error);
  });
}
