const api = window.keepsy;
const $list = document.getElementById("list");
const $q = document.getElementById("q");
const $empty = document.getElementById("empty");
const $filters = document.getElementById("filters");
const $ = (id) => document.getElementById(id);
const $panel = document.querySelector(".panel");
const $settings = $("settings");
const REPO_URL = "https://github.com/oviematthew/keepsy";

let clips = [];
let view = [];
let selected = 0;
let filter = "all";
let seen = new Set();
let isMac = true;
const COPIED_MS = 1500; // how long "Copied" shows on a clip
let copiedId = null;
let copiedTimer = null;
const expanded = new Set(); // ids of code clips shown in full

const ICONS = {
  text: '<svg viewBox="0 0 16 16"><path d="M3 4h10M3 8h10M3 12h6"/></svg>',
  link: '<svg viewBox="0 0 16 16"><path d="M7 9a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.8.8"/><path d="M9 7a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.8-.8"/></svg>',
  email: '<svg viewBox="0 0 16 16"><rect x="2" y="3.5" width="12" height="9" rx="1.5"/><path d="m2.5 4.5 5.5 4 5.5-4"/></svg>',
  code: '<svg viewBox="0 0 16 16"><path d="m5.5 4.5-3.5 3.5 3.5 3.5M10.5 4.5 14 8l-3.5 3.5"/></svg>',
  json: "{ }",
};
const TRASH = '<svg viewBox="0 0 16 16"><path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9L12 4M6.5 6.5v4.5M9.5 6.5v4.5"/></svg>';

function ago(ts) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return "now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d` : new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function esc(s) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function apply() {
  const q = $q.value.trim().toLowerCase();
  view = clips.filter((c) => {
    if (filter === "pinned" && !c.pinned) return false;
    if (filter !== "all" && filter !== "pinned" && c.type !== filter) return false;
    return !q || c.text.toLowerCase().includes(q);
  });
  selected = Math.min(selected, Math.max(0, view.length - 1));
  render();
}

// Code and JSON clips that are cut off can be opened up.
const isBlock = (c) => c.type === "code" || c.type === "json";

// Shows the "Show more" button only where there is more to show.
function markExpandable() {
  $list.querySelectorAll(".expand").forEach((button) => {
    const li = button.closest(".clip");
    const c = view[+li.dataset.i];
    const text = li.querySelector(".text");
    if (!c || !text.clientHeight) return; // the list isn't on screen
    button.hidden = !(expanded.has(c.id) || c.text.trim().length > 400 || text.scrollHeight > text.clientHeight + 1);
  });
}

function toggleExpanded(c) {
  if (!expanded.delete(c.id)) expanded.add(c.id);
  selected = view.indexOf(c);
  render();
}

function render() {
  $empty.hidden = view.length > 0;
  if (!view.length && clips.length) {
    $empty.querySelector(".empty-title").textContent = "No matching clips";
    $empty.querySelector("p:last-child").textContent = "Try a different word or filter.";
  } else {
    $empty.querySelector(".empty-title").textContent = "Nothing saved yet";
    $empty.querySelector("p:last-child").textContent = "Copy something anywhere on your computer and it lands here.";
  }

  // Redrawing the list shouldn't scroll an open code block back to its top.
  const scrolled = new Map(
    [...$list.querySelectorAll(".clip.expanded")].map((li) => [li.dataset.id, li.querySelector(".text").scrollTop]),
  );
  $list.innerHTML = view
    .map((c, i) => {
      const glyph =
        c.type === "color"
          ? `<span class="glyph swatch" data-color="${esc(c.text.trim())}"></span>`
          : `<span class="glyph">${ICONS[c.type] || ICONS.text}</span>`;
      const fresh = !seen.has(c.id) && seen.size ? " fresh" : "";
      const open = expanded.has(c.id);
      // Open blocks keep the first line's indentation.
      const text = open ? c.text.replace(/^\s*\n/, "").trimEnd() : c.text.trim().slice(0, 400);
      const more = isBlock(c)
        ? `<button class="expand" type="button" tabindex="-1" aria-expanded="${open}" title="${open ? "Collapse" : "Expand"} (${isMac ? "⌘" : "Ctrl+"}E)" hidden>${open ? "Show less" : "Show more"}</button>`
        : "";
      return `<li class="clip is-${c.type}${fresh}${open ? " expanded" : ""}" role="option" data-i="${i}" data-id="${esc(String(c.id))}" aria-selected="${i === selected}">
        ${glyph}
        <div class="body"><div class="text">${esc(text)}</div>${more}</div>
        <span class="when">${c.id === copiedId
          ? '<span class="copied">Copied</span>'
          : `${c.pinned ? '<span class="pin-dot" title="Pinned"></span>' : ""}${ago(c.lastUsedAt)}`}</span>
        <button class="delete" type="button" tabindex="-1" aria-label="Delete clip" title="Delete from clips.json">${TRASH}</button>
      </li>`;
    })
    .join("");
  // CSP blocks inline style attributes, so set swatch colours via the DOM.
  $list.querySelectorAll(".swatch").forEach((el) => (el.style.background = el.dataset.color));
  clips.forEach((c) => seen.add(c.id));
  markExpandable();
  scrolled.forEach((top, id) => {
    const block = $list.querySelector(`.clip.expanded[data-id="${CSS.escape(id)}"] .text`);
    if (block) block.scrollTop = top;
  });
  $("count").textContent = `${clips.length} saved, ${clips.filter((c) => c.pinned).length} pinned`;
  const el = $list.children[selected];
  if (el) el.scrollIntoView({ block: "nearest" });
}

function select(i, scroll = true) {
  if (!view.length) return;
  selected = (i + view.length) % view.length;
  [...$list.children].forEach((el, idx) => el.setAttribute("aria-selected", idx === selected));
  if (scroll) $list.children[selected].scrollIntoView({ block: "nearest" });
}

const current = () => view[selected];

// ---------- copying ----------
function resetCopied() {
  clearTimeout(copiedTimer);
  copiedId = null;
  $("announce").textContent = "";
}

async function copy(c) {
  if (!(await api.copy(c.id))) return;
  resetCopied();
  copiedId = c.id;
  $("announce").textContent = "Copied"; // read out by screen readers
  // A copied clip moves up the list, so the highlight goes with it.
  const at = view.findIndex((x) => x.id === c.id);
  if (at >= 0) selected = at;
  render();
  copiedTimer = setTimeout(() => {
    resetCopied();
    render();
  }, COPIED_MS);
}

$q.addEventListener("input", () => { selected = 0; apply(); });

$filters.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  filter = b.dataset.f;
  [...$filters.children].forEach((x) => x.setAttribute("aria-pressed", x === b));
  selected = 0;
  apply();
  $q.focus();
});

document.getElementById("file").addEventListener("click", () => {
  api.showFile();
  $q.focus();
});

document.getElementById("theme").addEventListener("click", () => {
  api.toggleTheme();
  $q.focus();
});

$list.addEventListener("mousemove", (e) => {
  const li = e.target.closest(".clip");
  if (li && +li.dataset.i !== selected) select(+li.dataset.i, false);
});
$list.addEventListener("click", (e) => {
  const li = e.target.closest(".clip");
  if (!li) return;
  const c = view[+li.dataset.i];
  if (e.target.closest(".delete")) { requestDelete(c); return; }
  if (e.target.closest(".expand")) { toggleExpanded(c); $q.focus(); return; }
  if (c.type === "link" && (e.metaKey || e.ctrlKey)) api.openLink(c.text.trim());
  else copy(c);
});

// ---------- delete confirmation ----------
let confirmDelete = true;
let pending = null; // id of the clip waiting to be deleted

function requestDelete(c) {
  if (!confirmDelete) {
    api.remove(c.id);
    $q.focus();
    return;
  }
  pending = c.id;
  $("confirm-title").textContent = c.pinned ? "Delete this pinned clip?" : "Delete this clip?";
  $("confirm-text").textContent = c.text.trim().slice(0, 200);
  $("confirm").hidden = false;
  $("confirm-cancel").focus(); // the safe choice is selected first
}

function closeConfirm() {
  if ($("confirm").hidden) return;
  pending = null;
  $("confirm").hidden = true;
  $q.focus();
}

function acceptConfirm() {
  if (pending) api.remove(pending);
  closeConfirm();
}

$("confirm-cancel").addEventListener("click", closeConfirm);
$("confirm-ok").addEventListener("click", acceptConfirm);
$("confirm").addEventListener("click", (e) => { if (e.target === $("confirm")) closeConfirm(); });

// ---------- settings ----------
let clearTimer = null;

let checkingNow = false; // true while the check button shows its spinner
let latestSettings = null;

function showUpdates() {
  const s = latestSettings;
  const { phase, progress } = s.install;
  const busy = phase === "downloading" || phase === "installing";

  $("check").disabled = checkingNow || busy;
  $("check").classList.toggle("loading", checkingNow);
  $("check").textContent = checkingNow ? "Checking…" : "Check for updates";

  let status = "Not checked yet.";
  if (s.lastCheck) {
    const time = new Date(s.lastCheck.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    if (s.lastCheck.failed) status = `Couldn't check at ${time}. Check your connection and try again.`;
    else status = `You're up to date. Checked at ${time}.`;
  }
  if (s.latest) {
    status = `Version ${s.latest} is available.`;
    if (!s.canInstall && isMac) status += " To update from here, move Keepsy to your Applications folder.";
  }
  if (busy) status = `${phase === "downloading" ? "Downloading" : "Installing"} version ${s.latest}. Keepsy restarts when it's done.`;
  if (phase === "failed") status = "The update didn't finish. Try again, or download it yourself.";
  if (checkingNow) status = "Looking for a newer version…";
  // Only change the text when it differs, so screen readers aren't repeated to.
  if ($("update-status").textContent !== status) $("update-status").textContent = status;

  let label = s.canInstall ? "Update and restart" : "Download";
  if (phase === "failed") label = "Try again";
  if (phase === "downloading") label = `Downloading ${progress}%`;
  if (phase === "installing") label = "Installing…";
  $("install").textContent = label;
  $("install").hidden = !s.latest;
  $("install").disabled = busy || checkingNow;
  $("install").classList.toggle("loading", busy);
  $("download").hidden = !(s.latest && phase === "failed");
  $("progress").hidden = !busy;
  // Without a value the bar shows that something is happening, with no percentage.
  if (phase === "installing") $("progress").removeAttribute("value");
  else $("progress").value = progress;
}

function showSettings(s) {
  latestSettings = s;
  $("version").textContent = `Keepsy ${s.version}`;
  showUpdates();
  [...$("themes").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.themeChoice === s.theme));
  $("login").checked = s.openAtLogin;
  $("paused").checked = s.paused;
  confirmDelete = s.confirmDelete;
  $("confirm-delete").checked = s.confirmDelete;
  $("hotkey").textContent = s.hotkey;
}

function resetClear() {
  clearTimeout(clearTimer);
  clearTimer = null;
  $("clear").textContent = "Clear";
  $("clear").classList.remove("danger");
}

async function openSettings() {
  closeConfirm();
  showSettings(await api.settings());
  $panel.classList.add("in-settings");
  $settings.hidden = false;
  $("back").focus();
}

function closeSettings() {
  resetClear();
  $panel.classList.remove("in-settings");
  $settings.hidden = true;
  $q.focus();
}

$("open-settings").addEventListener("click", openSettings);
$("back").addEventListener("click", closeSettings);
$("check").addEventListener("click", async () => {
  checkingNow = true;
  showUpdates();
  try {
    // A fast answer still shows the spinner long enough to be seen.
    const [s] = await Promise.all([api.checkUpdate(), new Promise((done) => setTimeout(done, 700))]);
    latestSettings = s;
  } finally {
    checkingNow = false;
    showSettings(latestSettings);
  }
});
$("install").addEventListener("click", () => {
  if (latestSettings.canInstall) api.installUpdate();
  else api.downloadUpdate();
});
$("download").addEventListener("click", () => api.downloadUpdate());
$("themes").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (b) showSettings(await api.setSetting("theme", b.dataset.themeChoice));
});
$("login").addEventListener("change", async (e) => showSettings(await api.setSetting("openAtLogin", e.target.checked)));
$("paused").addEventListener("change", async (e) => showSettings(await api.setSetting("paused", e.target.checked)));
$("confirm-delete").addEventListener("change", async (e) => showSettings(await api.setSetting("confirmDelete", e.target.checked)));
$("settings-file").addEventListener("click", () => api.showFile());
// Clearing takes a second click, because it can't be undone.
$("clear").addEventListener("click", () => {
  if (clearTimer) {
    api.clearHistory();
    resetClear();
    return;
  }
  $("clear").textContent = "Click to confirm";
  $("clear").classList.add("danger");
  clearTimer = setTimeout(resetClear, 4000);
});
$("source").addEventListener("click", () => api.openLink(REPO_URL));
api.onSettings(showSettings);
api.onOpenSettings(openSettings);

document.addEventListener("keydown", (e) => {
  const mod = isMac ? e.metaKey : e.ctrlKey;
  // While asking about a delete, keys only answer the question.
  if (!$("confirm").hidden) {
    if (e.key === "Escape") { e.preventDefault(); closeConfirm(); }
    else if (mod && e.key === "Backspace") { e.preventDefault(); acceptConfirm(); }
    else if (e.key === "Tab") {
      e.preventDefault();
      $(document.activeElement === $("confirm-cancel") ? "confirm-ok" : "confirm-cancel").focus();
    } else if (e.key !== "Enter" && e.key !== " ") e.preventDefault();
    return;
  }
  if (mod && e.key === ",") { e.preventDefault(); openSettings(); return; }
  // In settings, keys keep their usual behaviour. Escape goes back.
  if (!$settings.hidden) {
    if (e.key === "Escape") { e.preventDefault(); closeSettings(); }
    return;
  }
  const c = current();
  if (e.key === "ArrowDown") { e.preventDefault(); select(selected + 1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); select(selected - 1); }
  else if (e.key === "Enter" && c) { e.preventDefault(); copy(c); }
  else if (e.key === "Escape") { if ($q.value) { $q.value = ""; apply(); } else api.hide(); }
  else if (mod && e.key.toLowerCase() === "p" && c) { e.preventDefault(); api.pin(c.id); }
  else if (mod && e.key.toLowerCase() === "e" && c) {
    e.preventDefault();
    const button = $list.children[selected].querySelector(".expand");
    if (button && !button.hidden) toggleExpanded(c);
  }
  else if (mod && e.key === "Backspace" && c) { e.preventDefault(); requestDelete(c); }
  else if (e.key === "Tab") {
    e.preventDefault();
    const btns = [...$filters.children];
    const idx = btns.findIndex((b) => b.dataset.f === filter);
    btns[(idx + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].click();
  }
});

api.onUpdate((next) => { clips = next; apply(); });
// Runs when the window is resized and when the list comes back into view.
new ResizeObserver(markExpandable).observe($list);
api.onShown(() => { expanded.clear(); resetCopied(); closeConfirm(); closeSettings(); selected = 0; $q.select(); apply(); });

(async () => {
  const meta = await api.meta();
  isMac = meta.platform === "darwin";
  if (!isMac) {
    document.querySelectorAll("kbd[data-mod]").forEach((k) => (k.textContent = "Ctrl"));
    document.querySelectorAll("[data-win]").forEach((el) => (el.textContent = el.dataset.win));
  }
  clips = await api.list();
  showSettings(await api.settings());
  apply();
  $q.focus();
})();
