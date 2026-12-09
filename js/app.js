/* ---------- Config: fill in from Supabase → Project Settings → API ---------- */
const CONFIG = {
  SUPABASE_URL: "https://rvvozawtjpdwoocvxwto.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2dm96YXd0anBkd29vY3Z4d3RvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyODMyNzIsImV4cCI6MjExMTg1OTI3Mn0.lOjyJFQqn35X2Ml4xWWjUi3G9rzT8bzbGxzWs0_9aU8",
  TABLE: "iet_nominations"
};
const DOMAIN = "@mitwpu.edu.in";
const MAX_CHOICES = 3;
const MAX_SKILLS = 15;
const MAXLEN = 600;

const POSITIONS = [
  { id: "chair",    name: "Chairperson" },
  { id: "sec",      name: "Secretary" },
  { id: "treas",    name: "Treasurer" },
  { id: "exec",     name: "Executive Head" },
  { id: "pro",      name: "Public Relations Officer" },
  { id: "outreach", name: "Outreach Officer" },
  { id: "events",   name: "Events and Operations Officer" },
  { id: "research", name: "Innovation & Research Director" },
  { id: "tech",     name: "Technical Director" }
];
const ORD = ["1st", "2nd", "3rd"];
const STEPS = ["Your details", "Positions", "Your answers", "Review"];

/* ---------- helpers ---------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = id => POSITIONS.find(p => p.id === id);

/* ---------- state ---------- */
let step = 0, prefs = [], mode = "separate";
const pitch = {};                       // pitch[group] = { skills: [], experience: "", vision: "" }
const touched = new Set();
const form = $("#form");
const store = g => (pitch[g] ||= { skills: [], experience: "", vision: "" });

/* ---------- validation ---------- */
const V = {
  name: s => { s = s.trim(); if (!s) return "Enter your full name.";
    return (s.length < 3 || !/^[A-Za-z][A-Za-z .'-]*$/.test(s)) ? "Use letters only, as on your ID card." : ""; },
  email: s => { s = s.trim().toLowerCase(); if (!s) return "Enter your college email.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return "Enter a valid email address.";
    return new RegExp("^[a-z0-9._+-]+" + DOMAIN.replace(/\./g, "\\.") + "$").test(s) ? "" : "Use your " + DOMAIN + " email.";
  },
  prn: s => !s.trim() ? "Enter your PRN." : /^\d{10}$/.test(s.trim()) ? "" : "PRN has 10 digits.",
  year: s => s ? "" : "Select your year.",
  branch: s => s.trim() ? "" : "Select your branch.",
  whatsapp: s => !s.trim() ? "Enter your WhatsApp number." : /^[6-9]\d{9}$/.test(s.trim()) ? "" : "Enter a 10-digit mobile number.",
  linkedin: s => !s.trim() || /^(https?:\/\/)?([a-z0-9-]+\.)?linkedin\.com\/\S+/i.test(s.trim()) ? "" : "Enter a valid LinkedIn link.",
  github: s => !s.trim() || /^(https?:\/\/)?(www\.)?github\.com\/\S+/i.test(s.trim()) ? "" : "Enter a valid GitHub link.",
  confirm: s => s ? "" : "Tick the box to continue."
};
function validatorFor(key) {
  if (key.startsWith("p:")) {
    return key.split(":")[2] === "skills"
      ? s => s ? "" : "Add at least one skill."
      : s => s.trim() ? "" : "Enter your answer.";
  }
  return V[key] || (() => "");
}
const elFor = key => $(`[data-key="${key}"]`);
const valOf = el => el.type === "checkbox" ? (el.checked ? "1" : "") : el.value;
function check(key, show) {
  const el = elFor(key); if (!el) return "";
  const msg = validatorFor(key)(valOf(el));
  if (show) {
    const out = $(`[data-err="${key}"]`); if (out) out.textContent = msg;
    (el.closest("[data-wrap]") || el).classList.toggle("invalid", !!msg);
  }
  return msg;
}
function groups() {
  return prefs.length > 1 && mode === "combined"
    ? [{ k: "all", legend: "All positions" }]
    : prefs.map((id, i) => ({ k: id, legend: byId(id).name, rank: ORD[i] }));
}
const pitchKeys = () => groups().flatMap(g => ["skills", "experience", "vision"].map(f => `p:${g.k}:${f}`));
const keysForStep = n =>
  n === 0 ? ["name", "email", "prn", "year", "branch", "whatsapp"] :
  n === 2 ? pitchKeys() :
  n === 3 ? ["linkedin", "github", "confirm"] : [];

function focusKey(key) {
  const el = elFor(key); if (!el) return;
  (el.type === "hidden" ? el.closest("[data-wrap]").querySelector(".chip-in") : el).focus();
}
function validateStep(n) {
  if (n === 1) {
    $("#pref-err").textContent = prefs.length ? "" : "Choose at least one position.";
    return !!prefs.length;
  }
  let first = null;
  keysForStep(n).forEach(k => { touched.add(k); if (check(k, true) && !first) first = k; });
  if (first) { focusKey(first); return false; }
  return true;
}

/* ---------- skills (multi-add tags) ---------- */
function drawSkills(key) {                // key = "p:<group>:skills"
  const g = key.split(":")[1], list = store(g).skills;
  $(`[data-chips="${key}"]`).innerHTML = list.map((s, i) =>
    `<span class="chip">${esc(s)}<button type="button" data-rm="${key}|${i}" aria-label="Remove ${esc(s)}">&times;</button></span>`).join("");
  elFor(key).value = list.join("|");
  if (touched.has(key)) check(key, true);
}
function addSkills(key, raw) {
  const g = key.split(":")[1], list = store(g).skills;
  raw.split(",").map(s => s.trim().slice(0, 40)).filter(Boolean).forEach(s => {
    if (list.length < MAX_SKILLS && !list.some(x => x.toLowerCase() === s.toLowerCase())) list.push(s);
  });
  drawSkills(key);
}

/* ---------- events ---------- */
form.addEventListener("focusout", e => {
  const ci = e.target.closest(".chip-in");
  if (ci) {
    const key = ci.dataset.chipkey;
    if (ci.value.trim()) { addSkills(key, ci.value); ci.value = ""; }
    touched.add(key); check(key, true);
    return;
  }
  const el = e.target.closest("[data-key]"); if (!el) return;
  touched.add(el.dataset.key); check(el.dataset.key, true);
});
form.addEventListener("input", e => {
  const el = e.target.closest("[data-key]"); if (!el) return;
  const key = el.dataset.key;
  if (el.dataset.digits) el.value = el.value.replace(/\D/g, "");
  if (key.startsWith("p:") && el.tagName === "TEXTAREA") { const [, g, f] = key.split(":"); store(g)[f] = el.value; }
  if (touched.has(key)) check(key, true);
});
form.addEventListener("keydown", e => {
  const ci = e.target.closest(".chip-in"); if (!ci) return;
  const key = ci.dataset.chipkey;
  if (e.key === "Enter" || e.key === ",") {
    e.preventDefault();
    if (ci.value.trim()) { addSkills(key, ci.value); ci.value = ""; }
  } else if (e.key === "Backspace" && !ci.value) {
    const list = store(key.split(":")[1]).skills;
    if (list.length) { list.pop(); drawSkills(key); }
  }
});
form.addEventListener("click", e => {
  const add = e.target.closest("[data-add]");
  if (add) {
    const ci = add.parentElement.querySelector(".chip-in");
    if (ci.value.trim()) { addSkills(add.dataset.add, ci.value); ci.value = ""; }
    ci.focus(); return;
  }
  const rm = e.target.closest("[data-rm]");
  if (rm) {
    const [key, i] = rm.dataset.rm.split("|");
    store(key.split(":")[1]).skills.splice(+i, 1);
    drawSkills(key);
    elFor(key).closest("[data-wrap]").querySelector(".chip-in").focus();
  }
});

/* ---------- step 2: positions ---------- */
const chev = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = { up: chev("M6 15l6-6 6 6"), down: chev("M6 9l6 6 6-6"), x: chev("M6 6l12 12M18 6L6 18") };

function renderPositions() {
  $("#pos").innerHTML = POSITIONS.map(p => {
    const i = prefs.indexOf(p.id);
    return `<button type="button" data-pos="${p.id}" aria-pressed="${i > -1}">${esc(p.name)}
      <span class="badge" aria-hidden="true">${i > -1 ? i + 1 : ""}</span></button>`;
  }).join("");
  $("#tray").innerHTML = Array.from({ length: MAX_CHOICES }, (_, i) => {
    const id = prefs[i];
    if (!id) return `<li class="slot"><span class="rank">${ORD[i]} choice</span><span class="empty">Not selected</span></li>`;
    const p = byId(id);
    return `<li class="slot filled"><span class="rank">${ORD[i]} choice</span><span class="name">${esc(p.name)}</span>
      <span class="act">
        <button type="button" data-act="up" data-i="${i}" aria-label="Move ${esc(p.name)} up" ${i === 0 ? "disabled" : ""}>${ICON.up}</button>
        <button type="button" data-act="down" data-i="${i}" aria-label="Move ${esc(p.name)} down" ${i === prefs.length - 1 ? "disabled" : ""}>${ICON.down}</button>
        <button type="button" data-act="rm" data-i="${i}" aria-label="Remove ${esc(p.name)}">${ICON.x}</button>
      </span></li>`;
  }).join("");
}
$("#pos").addEventListener("click", e => {
  const b = e.target.closest("[data-pos]"); if (!b) return;
  const id = b.dataset.pos, i = prefs.indexOf(id);
  if (i > -1) prefs.splice(i, 1);
  else if (prefs.length < MAX_CHOICES) prefs.push(id);
  else { $("#limit").textContent = "You can choose up to 3 positions."; return; }
  $("#limit").textContent = ""; $("#pref-err").textContent = "";
  renderPositions();
  $(`[data-pos="${id}"]`).focus();
});
$("#tray").addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const i = +b.dataset.i, a = b.dataset.act;
  if (a === "rm") prefs.splice(i, 1);
  else { const j = a === "up" ? i - 1 : i + 1; [prefs[i], prefs[j]] = [prefs[j], prefs[i]]; }
  $("#limit").textContent = "";
  renderPositions();
  const next = $(`#tray [data-act="${a}"][data-i="${a === "rm" ? i : (a === "up" ? i - 1 : i + 1)}"]`);
  (next && !next.disabled ? next : $("#pos button")).focus();
});

/* ---------- step 3: answers ---------- */
function renderPitch() {
  const multi = prefs.length > 1;
  $("#mode").hidden = !multi;
  $$("#mode [data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  $("#pitch").innerHTML = groups().map(g => {
    const s = store(g.k), sk = `p:${g.k}:skills`, ex = `p:${g.k}:experience`, vi = `p:${g.k}:vision`;
    return `<fieldset class="role"><legend>${g.rank ? `<span>${g.rank} choice</span>` : ""}${esc(g.legend)}</legend><div class="grid">
      <div><span class="lbl" id="l-${g.k}-sk">Skills</span>
        <div class="chipbox" data-wrap>
          <span class="chips" data-chips="${sk}"></span>
          <input type="text" class="chip-in" data-chipkey="${sk}" maxlength="40" aria-labelledby="l-${g.k}-sk" autocomplete="off">
          <button type="button" class="chip-add" data-add="${sk}">Add</button>
          <input type="hidden" data-key="${sk}">
        </div>
        <p class="err" data-err="${sk}"></p></div>
      <div><label for="${g.k}-ex">Experience</label>
        <textarea id="${g.k}-ex" data-key="${ex}" maxlength="${MAXLEN}">${esc(s.experience)}</textarea>
        <p class="err" data-err="${ex}"></p></div>
      <div><label for="${g.k}-vi">Vision</label>
        <textarea id="${g.k}-vi" data-key="${vi}" maxlength="${MAXLEN}">${esc(s.vision)}</textarea>
        <p class="err" data-err="${vi}"></p></div>
    </div></fieldset>`;
  }).join("");
  groups().forEach(g => drawSkills(`p:${g.k}:skills`));
}
$("#mode").addEventListener("click", e => {
  const b = e.target.closest("[data-mode]"); if (!b || b.dataset.mode === mode) return;
  mode = b.dataset.mode; renderPitch();
  $(`#mode [data-mode="${mode}"]`).focus();
});

/* ---------- step 4: review ---------- */
const normUrl = s => { s = s.trim(); return !s ? "" : /^https?:\/\//i.test(s) ? s : "https://" + s; };
function answersFor(id) {
  const s = store(prefs.length > 1 && mode === "combined" ? "all" : id);
  return { skills: [...s.skills], experience: s.experience.trim(), vision: s.vision.trim() };
}
function collect() {
  const g = k => elFor(k).value.trim();
  return {
    name: g("name"), email: g("email").toLowerCase(), prn: g("prn"), memberId: g("memberid"),
    year: g("year"), branch: g("branch"), whatsapp: "+91" + g("whatsapp"),
    answerMode: prefs.length > 1 ? mode : "separate",
    preferences: prefs.map((id, i) => ({ rank: i + 1, position: byId(id).name, ...answersFor(id) })),
    linkedin: normUrl(g("linkedin")), github: normUrl(g("github"))
  };
}
function renderReview() {
  const d = collect(), row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "";
  const block = a => `<p><i>Skills:</i> ${esc(a.skills.join(", "))}</p><p><i>Experience:</i> ${esc(a.experience)}</p><p><i>Vision:</i> ${esc(a.vision)}</p>`;
  const combined = d.answerMode === "combined";
  $("#review").innerHTML =
    `<div class="rev"><h3>Details</h3><dl>${row("Name", d.name)}${row("Email", d.email)}${row("PRN", d.prn)}${row("IET Member ID", d.memberId)}${row("Year", d.year)}${row("Branch", d.branch)}${row("WhatsApp", d.whatsapp)}</dl></div>` +
    `<div class="rev"><h3>Positions</h3><ol>` +
    d.preferences.map(p => `<li><b>${esc(p.position)}</b>${combined ? "" : `<details><summary>Answers</summary>${block(p)}</details>`}</li>`).join("") +
    `</ol>${combined ? `<details><summary>Answers for all positions</summary>${block(d.preferences[0])}</details>` : ""}</div>`;
}

/* ---------- navigation ---------- */
function go(n) {
  step = n;
  $$("[data-step]").forEach(s => s.hidden = +s.dataset.step !== n);
  $$("#progress li").forEach((li, i) => { li.className = i < n ? "done" : i === n ? "now" : ""; });
  $("#where").textContent = `Step ${n + 1} of ${STEPS.length}: ${STEPS[n]}`;
  $("#back").hidden = n === 0;
  $("#next").hidden = n === STEPS.length - 1;
  $("#submit").hidden = n !== STEPS.length - 1;
  if (n === 1) renderPositions();
  if (n === 2) renderPitch();
  if (n === 3) renderReview();
  window.scrollTo({ top: 0 });
  $(`[data-step="${n}"] h2`).focus({ preventScroll: true });
}
$("#next").addEventListener("click", () => { if (validateStep(step)) go(step + 1); });
$("#back").addEventListener("click", () => go(step - 1));

/* ---------- submit ---------- */
// New sb_publishable_ keys go in "apikey" only; legacy JWT anon keys (eyJ...) also go in Authorization.
function authHeaders() {
  const k = CONFIG.SUPABASE_ANON_KEY;
  const h = { "Content-Type": "application/json", apikey: k, Prefer: "return=minimal" };
  if (k.startsWith("eyJ")) h.Authorization = `Bearer ${k}`;
  return h;
}
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!validateStep(3)) return;
  const banner = $("#submit-err"); banner.hidden = true;
  if (CONFIG.SUPABASE_URL.startsWith("YOUR_")) {
    banner.textContent = "Database not connected. Add the Supabase URL and anon key in js/app.js.";
    banner.hidden = false; return;
  }
  const d = collect(), pr = d.preferences;
  const row = {
    name: d.name, email: d.email, prn: d.prn, iet_member_id: d.memberId || null,
    year: d.year, branch: d.branch, whatsapp: d.whatsapp,
    preference_1: pr[0]?.position ?? null, preference_2: pr[1]?.position ?? null, preference_3: pr[2]?.position ?? null,
    answer_mode: d.answerMode, responses: pr,
    linkedin: d.linkedin || null, github: d.github || null
  };
  const btn = $("#submit"); btn.disabled = true; btn.textContent = "Submitting…";
  try {
    const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/${CONFIG.TABLE}`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(row)
    });
    if (res.ok) return done(pr);
    banner.textContent = res.status === 409
      ? "A nomination with this email or PRN already exists."
      : "Couldn't submit. Try again.";
  } catch (_) {
    banner.textContent = "Couldn't reach the server. Try again.";
  }
  banner.hidden = false; btn.disabled = false; btn.textContent = "Submit";
});
function done(pr) {
  $("#card").innerHTML = `<div class="done" role="status">
    <div class="tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
    <h2>Nomination submitted</h2>
    <ol>${pr.map(p => `<li>${esc(p.position)}</li>`).join("")}</ol></div>`;
  window.scrollTo({ top: 0 });
}

go(0);
