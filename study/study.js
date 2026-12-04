/* Daily Study. Two pages share this script:
   /study/          today's lesson only (or ?d=YYYY-MM-DD for a past lesson opened from the archive)
   /study/archive/  what's next, past lessons, and the "for later" list
   Lessons live in /study/lessons/<YYYY-MM-DD>.json, listed in /study/lessons/index.json.
   Answers and ticks stay in this browser only (localStorage). */
const BASE = "/study/";
const app = document.getElementById("app");
const MODE = document.body.dataset.mode;
const KEY = "studyV1";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const store = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (path, val) => { const s = store(); s[path] = val; localStorage.setItem(KEY, JSON.stringify(s)); };
const get = path => store()[path];
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const fmt = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("en-IN", o || {weekday:"long", day:"numeric", month:"long", year:"numeric"});
const short = d => fmt(d, {weekday:"short", day:"numeric", month:"short"});
/* Lesson text is written by Claude for this site, so inline HTML (links, bold, code) is allowed.
   Every link opens in a new tab. */
const rich = s => String(s ?? "").replace(/<a /g, '<a target="_blank" rel="noopener" ');
const laterItem = x => `<li><span class="d">${esc(x.kind || "")}</span><span><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>${x.by ? ` · ${esc(x.by)}` : ""}${x.why ? `<br><span class="note">${esc(x.why)}</span>` : ""}</span></li>`;

let index;
fetch(BASE + "lessons/index.json?" + Date.now()).then(r => r.json()).then(ix => {
  index = ix;
  MODE === "archive" ? archive() : today();
}).catch(() => { app.innerHTML = '<p class="meta">Could not load the lessons.</p>'; });

/* ---------- Today page ---------- */
function today() {
  const t = todayIST(), dates = index.lessons.map(l => l.date);
  const asked = new URLSearchParams(location.search).get("d");
  if (asked && dates.includes(asked)) return lesson(asked, asked !== t);
  if (dates.includes(t)) return lesson(t, false);
  const next = dates.filter(d => d > t).sort()[0];
  app.innerHTML = `<p class="dateline">${esc(fmt(t))}</p><h1>No lesson <i>today</i></h1>
    <p class="lead">${next ? `The next lesson is on ${esc(fmt(next, {weekday:"long", day:"numeric", month:"long"}))}.` : "The next lesson isn't written yet. It appears here on its day."}</p>
    <p><a href="${BASE}archive/">See what's next and past lessons</a></p>`;
}

function lesson(d, notToday) {
  fetch(`${BASE}lessons/${d}.json?` + Date.now()).then(r => r.json()).then(L => render(d, L, notToday))
    .catch(() => { app.innerHTML = '<p class="meta">Could not load this lesson.</p>'; });
}

function render(d, L, notToday) {
  document.title = "Daily Study · " + L.title;
  let html = (notToday ? `<p class="meta"><a href="${BASE}">← Back to today</a></p>` : "") +
    `<p class="dateline">${esc(fmt(d))} · Week ${esc(L.week)} · ${esc(L.kind || "")}</p>
    <h1>${rich(L.titleHtml || esc(L.title))}</h1>
    ${L.lead ? `<p class="lead">${rich(L.lead)}</p>` : ""}
    ${L.duration ? `<p class="meta">${esc(L.duration)}</p>` : ""}`;
  L.blocks.forEach((b, i) => { html += block(b, `${d}/${i}`); });
  if ((L.later || []).length) html += `<h2>For later</h2><p class="meta">Optional. Not part of today's hour. Also kept on the archive page.</p><div class="archive"><ul>${L.later.map(laterItem).join("")}</ul></div>`;
  html += `<div class="done-row"><label class="tick"><input type="checkbox" id="done" ${get(d + "/done") ? "checked" : ""}> <span><strong>Mark this lesson done</strong></span></label></div>
    <nav class="pager"><a href="${BASE}archive/">Archive and what's next</a><a href="/quiz/" target="_blank" rel="noopener">Tonight's quiz</a></nav>`;
  app.innerHTML = html;
  document.getElementById("done").onchange = e => save(d + "/done", e.target.checked);
  wire(L);
}

function block(b, id) {
  switch (b.type) {
    case "h": return `<h2>${esc(b.text)}</h2>`;
    case "p": return `<p>${rich(b.text)}</p>`;
    case "box": return `<div class="box">${b.items.map(x => `<p>${rich(x)}</p>`).join("")}</div>`;
    case "list": return `<ul>${b.items.map(x => `<li>${rich(x)}</li>`).join("")}</ul>`;
    case "steps": return `<ol class="steps">${b.items.map(x => `<li>${x.min ? `<span class="min">${esc(x.min)} min</span>` : ""}${rich(x.text)}</li>`).join("")}</ol>`;
    case "video": return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(b.id)}${b.start ? "?start=" + (+b.start) : ""}" title="${esc(b.title)}" loading="lazy"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
      <p class="vcap">${esc(b.title)} · ${esc(b.channel)}${b.note ? " · " + esc(b.note) : ""} · <a href="https://www.youtube.com/watch?v=${esc(b.id)}" target="_blank" rel="noopener">Open on YouTube</a></p>`;
    case "code": return `<div style="margin:16px 0"><pre id="c-${id.replace("/", "-")}">${esc(b.text)}</pre><button class="btn ghost" data-copy="c-${id.replace("/", "-")}">Copy</button></div>`;
    case "reveal": return `<details><summary>${esc(b.summary)}</summary><div>${b.items.map(x => `<p>${rich(x)}</p>`).join("")}</div></details>`;
    case "mcq": return `<div class="ask" data-mcq="${id}"><p class="label">Check yourself</p><p class="q">${rich(b.q)}</p>
        <ul class="opts">${b.options.map((o, j) => `<li><button data-j="${j}">${rich(o)}</button></li>`).join("")}</ul><div class="fb"></div></div>`;
    case "open": return `<div class="ask" data-open="${id}"><p class="label">Your answer</p><p class="q">${rich(b.q)}</p>
        <textarea placeholder="Type your answer before you look">${esc(get(id) || "")}</textarea>
        <button class="btn" data-show>Show model answer</button><div class="model" hidden>${b.answer.map(x => `<p>${rich(x)}</p>`).join("")}</div></div>`;
    case "log": return `<h2>${esc(b.title || "Log before you finish")}</h2>` + b.items.map((x, j) =>
      `<label class="tick"><input type="checkbox" data-tick="${id}/${j}" ${get(id + "/" + j) ? "checked" : ""}> <span>${rich(x)}</span></label>`).join("");
    default: return "";
  }
}

function wire(L) {
  app.querySelectorAll("[data-mcq]").forEach(box => {
    const id = box.dataset.mcq, b = L.blocks[+id.split("/")[1]];
    const show = j => {
      box.querySelectorAll(".opts button").forEach((btn, n) => { btn.disabled = true; if (n === b.answer) btn.classList.add("right"); else if (n === j) btn.classList.add("wrong"); });
      box.querySelector(".fb").innerHTML = `<strong>${j === b.answer ? "Correct." : "Not quite."}</strong> ${rich(b.explain)}`;
    };
    const prev = get(id); if (prev !== undefined) show(prev);
    box.querySelectorAll(".opts button").forEach(btn => btn.onclick = () => { const j = +btn.dataset.j; save(id, j); show(j); });
  });
  app.querySelectorAll("[data-open]").forEach(box => {
    const id = box.dataset.open, ta = box.querySelector("textarea");
    ta.oninput = () => save(id, ta.value);
    box.querySelector("[data-show]").onclick = e => { box.querySelector(".model").hidden = false; e.target.remove(); };
  });
  app.querySelectorAll("[data-tick]").forEach(c => c.onchange = () => save(c.dataset.tick, c.checked));
  app.querySelectorAll("[data-copy]").forEach(btn => btn.onclick = () => {
    navigator.clipboard.writeText(document.getElementById(btn.dataset.copy).textContent).then(() => { btn.textContent = "Copied"; setTimeout(() => btn.textContent = "Copy", 1500); });
  });
}

/* ---------- Archive page: what's next, past lessons, for later ---------- */
function archive() {
  const t = todayIST(), weeks = index.weeks || {};
  const lessons = index.lessons.slice().sort((a, b) => a.date < b.date ? -1 : 1);
  const upcoming = lessons.filter(l => l.date > t), past = lessons.filter(l => l.date <= t).reverse();
  /* Plan weeks that start after the last written lesson: show the next three as a look ahead. */
  const lastWritten = lessons.length ? lessons[lessons.length - 1].date : t;
  const aheadWeeks = Object.entries(weeks).filter(([, w]) => w.start && w.start > lastWritten && w.start > t)
    .sort((a, b) => a[1].start < b[1].start ? -1 : 1).slice(0, 3);
  const wkTitle = w => `Week ${esc(w)}${weeks[w] && weeks[w].focus ? ": " + esc(weeks[w].focus) : ""}`;

  let html = `<p class="dateline">26-week plan</p><h1>Archive and <i>what's next</i></h1>`;

  html += `<h2>What's next</h2><div class="archive upnext">`;
  if (upcoming.length) html += `<ul>${upcoming.map(l => `<li><span class="d">${esc(short(l.date))}</span><span class="soon">${esc(l.title)}</span></li>`).join("")}</ul>`;
  if (aheadWeeks.length) html += `<p class="meta" style="margin-top:14px">Coming up in the plan</p><ul>${aheadWeeks.map(([n, w]) =>
      `<li><span class="d">${esc(short(w.start))}</span><span><strong>Week ${esc(n)}</strong>: ${esc(w.focus)}${w.learn ? `<br><span class="note">${esc(w.learn)}</span>` : ""}</span></li>`).join("")}</ul>`;
  if (!upcoming.length && !aheadWeeks.length) html += `<p class="meta">Nothing scheduled yet.</p>`;
  html += `</div>`;

  html += `<h2>Past lessons</h2><div class="archive">`;
  if (past.length) {
    const byWeek = {};
    past.forEach(l => (byWeek[l.week] = byWeek[l.week] || []).push(l));
    html += Object.keys(byWeek).sort((a, b) => b - a).map(w => `<div class="wk"><h3>${wkTitle(w)}</h3><ul>` + byWeek[w].map(l =>
      `<li class="${l.date === t ? "today" : ""}"><span class="d">${esc(short(l.date))}</span><a href="${l.date === t ? BASE : BASE + "?d=" + esc(l.date)}">${esc(l.title)}</a>${get(l.date + "/done") ? '<span class="ok">Done</span>' : ""}</li>`).join("") + `</ul></div>`).join("");
  } else html += `<p class="meta">None yet. Lessons move here once their day has come.</p>`;
  html += `</div>`;

  html += `<h2>For later</h2><p class="meta">Videos and readings the lessons recommend beyond the day's hour.</p><div class="archive" id="later"><p class="meta">Loading…</p></div>`;
  app.innerHTML = html;

  /* Later items from lessons already reached, newest week first, deduplicated by URL. */
  Promise.all(past.map(l => fetch(`${BASE}lessons/${l.date}.json`).then(r => r.json()).then(L => ({l, L})).catch(() => null))).then(rs => {
    const seen = new Set(), byWeek = {};
    rs.filter(Boolean).forEach(({l, L}) => (L.later || []).forEach(x => {
      if (seen.has(x.url)) return; seen.add(x.url);
      (byWeek[l.week] = byWeek[l.week] || []).push(x);
    }));
    const ws = Object.keys(byWeek).sort((a, b) => b - a);
    document.getElementById("later").innerHTML = ws.length
      ? ws.map(w => `<div class="wk"><h3>${wkTitle(w)}</h3><ul>${byWeek[w].map(laterItem).join("")}</ul></div>`).join("")
      : `<p class="meta">Nothing yet. Each lesson's list is added here on its day.</p>`;
  });
}
