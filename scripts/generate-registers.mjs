// generate-registers.mjs — renders assets/generated/{station,cargo,forge,pulse,status,shiplog}.svg
// from live data (GitHub GraphQL/REST, LeetCode, one probe per live product).
// Runs in Actions with GITHUB_TOKEN; no dependencies.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const USER = "divcodes1121";
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) { console.error("GITHUB_TOKEN missing"); process.exit(1); }

const H = {
  Authorization: `bearer ${TOKEN}`,
  "User-Agent": USER,
  Accept: "application/vnd.github+json",
};

async function gql(query) {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST", headers: H, body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`graphql ${r.status}: ${await r.text()}`);
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}
async function rest(path) {
  const r = await fetch(`https://api.github.com${path}`, { headers: H });
  if (!r.ok) throw new Error(`rest ${path} ${r.status}`);
  return r.json();
}

// ── data ────────────────────────────────────────────────────────────
const cal = await gql(`query { user(login: "${USER}") {
  followers { totalCount }
  contributionsCollection { contributionCalendar {
    totalContributions
    weeks { contributionDays { date contributionCount } }
  } } } }`);

const calendar = cal.user.contributionsCollection.contributionCalendar;
const days = calendar.weeks.flatMap(w => w.contributionDays);
const total = calendar.totalContributions;
const followers = cal.user.followers.totalCount;

let longest = 0, run = 0;
for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; if (run > longest) longest = run; }
let cur = 0;
let i = days.length - 1;
if (days[i] && days[i].contributionCount === 0) i--; // today may still be empty
for (; i >= 0 && days[i].contributionCount > 0; i--) cur++;
const today = days[days.length - 1]?.contributionCount ?? 0;
const last14 = days.slice(-14);

const me = await rest(`/users/${USER}`);
const repos = await rest(`/users/${USER}/repos?per_page=100`);
const own = repos.filter(r => !r.fork);
const bytes = {};
for (const r of own) {
  try {
    const langs = await rest(`/repos/${USER}/${r.name}/languages`);
    for (const [k, v] of Object.entries(langs)) bytes[k] = (bytes[k] || 0) + v;
  } catch { /* skip empty repos */ }
}
const totalBytes = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const top = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 9)
  .map(([name, b]) => ({ name, pct: Math.max(1, Math.round((b / totalBytes) * 100)) }));

console.log({ total, cur, longest, today, followers, repos: me.public_repos, top });

// ── shared bits ─────────────────────────────────────────────────────
const MONO = "Consolas, 'SF Mono', Menlo, monospace";
const nf = new Intl.NumberFormat("en-US");

// ── station.svg — command deck telemetry ───────────────────────────
const ratio = Math.min(cur / 21, 1);           // 21-day fuel tank
const fillH = Math.max(6, Math.round(162 * ratio));
const mx = Math.max(...last14.map(d => d.contributionCount), 1);
const bars = last14.map((d, k) => {
  const h = Math.max(3, Math.round((d.contributionCount / mx) * 44));
  const x = 268 + k * 20;
  const cls = k === last14.length - 1 ? "bar flick" : "bar";
  return `<rect class="${cls}" x="${x}" y="${248 - h}" width="12" height="${h}" rx="2" fill="${k % 2 ? "#EAE4D6" : "#FF5F1F"}" opacity=".85" style="animation-delay:${(k * 0.06).toFixed(2)}s"/>`;
}).join("\n    ");

const station = `<?xml version="1.0" encoding="UTF-8"?>
<svg viewBox="0 0 880 300" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="tank"><rect x="56" y="84" width="56" height="166" rx="8"/></clipPath>
    <style>
      .mono { font-family: ${MONO}; }
      .blink { animation: blink 2.2s steps(1) infinite; }
      .b2 { animation-delay: .7s; } .b3 { animation-delay: 1.4s; }
      @keyframes blink { 0%,60% { opacity: 1; } 61%,100% { opacity: .25; } }
      .bub { animation: bub 3.4s linear infinite; }
      .u2 { animation-delay: 1.1s; } .u3 { animation-delay: 2.3s; }
      @keyframes bub { 0% { transform: translateY(0); opacity: 0; } 12% { opacity: .8; } 88% { opacity: .8; } 100% { transform: translateY(-${fillH - 8}px); opacity: 0; } }
      .orbit { transform-box: view-box; transform-origin: 728px 150px; animation: orbit 9s linear infinite; }
      @keyframes orbit { to { transform: rotate(360deg); } }
      .bar { transform-box: fill-box; transform-origin: bottom; animation: rise 12s ease infinite; }
      @keyframes rise { 0% { transform: scaleY(0); } 4% { transform: scaleY(1); } 94% { transform: scaleY(1); } 98%,100% { transform: scaleY(0); } }
      .flick { animation: rise 12s ease infinite, flick .5s steps(2) infinite; }
      @keyframes flick { 50% { opacity: .5; } }
      .shoot { animation: shoot 7s ease-in infinite; opacity: 0; }
      @keyframes shoot { 0%,72% { opacity: 0; transform: translate(0,0); } 74% { opacity: .9; } 82%,100% { opacity: 0; transform: translate(-130px,64px); } }
      .breathe { transform-box: fill-box; transform-origin: center; animation: breathe 4s ease-in-out infinite alternate; }
      @keyframes breathe { to { transform: scale(1.05); } }
    </style>
  </defs>

  <rect x="1" y="1" width="878" height="298" rx="14" fill="#12110F" stroke="#2B2925" stroke-width="1.5"/>
  <line class="shoot" x1="820" y1="34" x2="850" y2="20" stroke="#EAE4D6" stroke-width="1.2"/>

  <text x="36" y="42" class="mono" font-size="11" letter-spacing="4" fill="#8A8478">COMMAND DECK — LIVE TELEMETRY</text>
  <circle class="blink" cx="806" cy="38" r="3.5" fill="#8DBF6A"/>
  <circle class="blink b2" cx="822" cy="38" r="3.5" fill="#FF5F1F"/>
  <circle class="blink b3" cx="838" cy="38" r="3.5" fill="#EAE4D6"/>
  <path d="M 36 56 H 844" stroke="#2B2925" stroke-width="1"/>

  <!-- fuel core: streak -->
  <rect x="56" y="84" width="56" height="166" rx="8" fill="#1B1A17" stroke="#3B3833" stroke-width="1.5"/>
  <g clip-path="url(#tank)">
    <rect x="56" y="${250 - fillH}" width="56" height="${fillH}" fill="#FF5F1F" opacity=".9"/>
    <circle class="bub" cx="72" cy="${244}" r="3" fill="#EAE4D6" opacity=".8"/>
    <circle class="bub u2" cx="88" cy="${246}" r="2" fill="#EAE4D6" opacity=".8"/>
    <circle class="bub u3" cx="98" cy="${245}" r="2.5" fill="#EAE4D6" opacity=".8"/>
  </g>
  <line x1="112" y1="${250 - 162}" x2="120" y2="${250 - 162}" stroke="#3B3833"/><text x="126" y="${254 - 162}" class="mono" font-size="8" fill="#6B665C">21d</text>
  <line x1="112" y1="${250 - 81}" x2="120" y2="${250 - 81}" stroke="#3B3833"/><text x="126" y="${254 - 81}" class="mono" font-size="8" fill="#6B665C">10d</text>
  <text x="84" y="272" text-anchor="middle" class="mono" font-size="11" fill="#B3AD9F">FUEL CORE</text>
  <text x="84" y="288" text-anchor="middle" class="mono" font-size="12" fill="#F5F0E6">${cur}-day streak</text>

  <!-- center: contributions -->
  <text x="380" y="132" text-anchor="middle" class="mono" font-size="58" font-weight="bold" fill="#F5F0E6">${nf.format(total)}</text>
  <text x="380" y="158" text-anchor="middle" class="mono" font-size="11" letter-spacing="3" fill="#8A8478">CONTRIBUTIONS — PAST YEAR</text>
  <text x="380" y="184" text-anchor="middle" class="mono" font-size="12">
    <tspan fill="#EAE4D6">today +${today}</tspan><tspan fill="#6B665C">&#160;&#160;·&#160;&#160;</tspan><tspan fill="#B3AD9F">longest ${longest}d</tspan><tspan fill="#6B665C">&#160;&#160;·&#160;&#160;</tspan><tspan fill="#B3AD9F">${(total / 365).toFixed(1)}/day</tspan>
  </text>

  <!-- thrusters: last 14 days -->
  <text x="268" y="196" class="mono" font-size="9" letter-spacing="2" fill="#6B665C">THRUSTERS — LAST 14 DAYS</text>
  <line x1="268" y1="250" x2="528" y2="250" stroke="#2B2925"/>
    ${bars}

  <!-- planet: repos + followers -->
  <circle class="breathe" cx="728" cy="150" r="40" fill="#1B1A17" stroke="#3B3833" stroke-width="1.5"/>
  <ellipse cx="728" cy="150" rx="58" ry="14" fill="none" stroke="#FF5F1F" stroke-width="1.2" stroke-opacity=".55" transform="rotate(-16 728 150)"/>
  <g class="orbit"><circle cx="786" cy="136" r="3" fill="#EAE4D6"/></g>
  <text x="728" y="146" text-anchor="middle" class="mono" font-size="17" fill="#F5F0E6">${me.public_repos}</text>
  <text x="728" y="162" text-anchor="middle" class="mono" font-size="9" letter-spacing="1" fill="#8A8478">REPOS</text>
  <text x="728" y="236" text-anchor="middle" class="mono" font-size="12" fill="#B3AD9F">${followers} follower${followers === 1 ? "" : "s"} in orbit</text>
  <text x="728" y="272" text-anchor="middle" class="mono" font-size="10" fill="#6B665C">sector: hyderabad, in</text>
</svg>
`;

// ── cargo.svg — minecraft cargo hold, languages by volume ──────────
const ORE = ["#FF5F1F", "#EAE4D6", "#FF8F66", "#CFC8B8", "#EAE4D6", "#FF5F1F", "#EAE4D6", "#FF8F66", "#CFC8B8"];
const SPECK = [[8, 8], [22, 12], [12, 22], [26, 26], [17, 17]]; // ore speckle offsets in 40px block
const slotX = k => 120 + k * 72;

const slots = Array.from({ length: 9 }, (_, k) => {
  const s = top[k];
  const x = slotX(k);
  let inner = "";
  if (s) {
    const specks = SPECK.map(([sx, sy], j) =>
      `<rect x="${x + 12 + sx}" y="${82 + sy}" width="6" height="6" fill="${ORE[k]}" opacity="${j % 2 ? ".95" : ".7"}"/>`).join("");
    inner = `
    <rect x="${x + 12}" y="82" width="40" height="40" fill="#2B2925"/>
    ${specks}
    <rect x="${x + 12}" y="82" width="40" height="4" fill="#F5F0E6" opacity=".06"/>
    <text x="${x + 56}" y="126" text-anchor="end" class="mono" font-size="12" font-weight="bold" fill="#F5F0E6">${s.pct}</text>
    <text x="${x + 32}" y="148" text-anchor="middle" class="mono" font-size="9" fill="#B3AD9F">${s.name.toLowerCase().slice(0, 10)}</text>`;
  }
  return `<rect x="${x}" y="70" width="64" height="64" fill="#1B1A17" stroke="#3B3833" stroke-width="2"/>${inner}`;
}).join("\n  ");

const cursorStops = Array.from({ length: 9 }, (_, k) =>
  `${(k * 11).toFixed(1)}%, ${(k * 11 + 8).toFixed(1)}% { transform: translateX(${k * 72}px); }`).join("\n      ");

const cargo = `<?xml version="1.0" encoding="UTF-8"?>
<svg viewBox="0 0 880 260" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
  <defs>
    <style>
      .mono { font-family: ${MONO}; }
      .cursor { animation: cur 20s steps(1) infinite; }
      @keyframes cur {
      ${cursorStops}
      100% { transform: translateX(0); }
      }
      .spark { animation: spark 2.6s steps(2) infinite; }
      .s2 { animation-delay: 1.2s; }
      @keyframes spark { 0%,70% { opacity: 0; } 75%,95% { opacity: 1; } 100% { opacity: 0; } }
      .hum { animation: hum 3s ease-in-out infinite alternate; }
      @keyframes hum { from { opacity: .4; } to { opacity: 1; } }
    </style>
  </defs>

  <rect x="1" y="1" width="878" height="258" rx="14" fill="#12110F" stroke="#2B2925" stroke-width="1.5"/>

  <text x="36" y="42" class="mono" font-size="11" letter-spacing="4" fill="#8A8478">CARGO HOLD — LANGUAGE ORE, BY VOLUME MINED</text>
  <text x="844" y="42" text-anchor="end" class="mono hum" font-size="10" fill="#EAE4D6">● capacity: ∞</text>
  <path d="M 36 56 H 844" stroke="#2B2925" stroke-width="1"/>

  ${slots}

  <!-- selection cursor -->
  <g class="cursor">
    <path d="M 118 68 h 10 M 118 68 v 10 M 186 68 h -10 M 186 68 v 10 M 118 136 h 10 M 118 136 v -10 M 186 136 h -10 M 186 136 v -10"
          stroke="#F5F0E6" stroke-width="3" fill="none"/>
  </g>

  <!-- sparkles -->
  <rect class="spark" x="${slotX(0) + 40}" y="86" width="4" height="4" fill="#F5F0E6"/>
  <rect class="spark s2" x="${slotX(1) + 18}" y="104" width="4" height="4" fill="#F5F0E6"/>

  <text x="36" y="196" class="mono" font-size="10" fill="#6B665C">numbers show share of mined volume (%) across ${own.length} original repositories</text>
  <text x="36" y="232" class="mono" font-size="11" fill="#B3AD9F">total ore: ${(totalBytes / 1048576).toFixed(1)} MB<tspan fill="#6B665C">&#160;&#160;·&#160;&#160;</tspan><tspan fill="#8A8478">rarest find: ${top[top.length - 1]?.name.toLowerCase() ?? "?"}</tspan></text>
  <text x="844" y="232" text-anchor="end" class="mono" font-size="10" fill="#6B665C">hotbar — select wisely</text>
</svg>
`;

// ── forge.svg — leetcode, problems hammered into solutions ─────────
// LeetCode's GraphQL is unofficial and may reject datacenter IPs; on
// failure we keep the previous forge.svg and still succeed the job.
let forge = null;
try {
  const lcq = {
    query: `query { allQuestionsCount { difficulty count }
      matchedUser(username: "Div_Codes1121") {
        profile { ranking }
        submitStatsGlobal { acSubmissionNum { difficulty count } } } }`,
  };
  const lr = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      Referer: "https://leetcode.com",
    },
    body: JSON.stringify(lcq),
  });
  if (!lr.ok) throw new Error(`leetcode ${lr.status}`);
  const lj = await lr.json();
  const all = Object.fromEntries(lj.data.allQuestionsCount.map(x => [x.difficulty, x.count]));
  const ac = Object.fromEntries(lj.data.matchedUser.submitStatsGlobal.acSubmissionNum.map(x => [x.difficulty, x.count]));
  const rank = lj.data.matchedUser.profile.ranking;
  const solved = ac.All ?? 0;
  const diffs = [
    { label: "easy",   n: ac.Easy ?? 0,   of: all.Easy,   color: "#EAE4D6" },
    { label: "medium", n: ac.Medium ?? 0, of: all.Medium, color: "#FF5F1F" },
    { label: "hard",   n: ac.Hard ?? 0,   of: all.Hard,   color: "#EAE4D6" },
  ];
  const dmax = Math.max(...diffs.map(d => d.n), 1);
  console.log({ solved, rank, diffs: diffs.map(d => `${d.label}:${d.n}`) });

  const rows = diffs.map((d, k) => {
    const y = 118 + k * 52;
    const w = Math.max(8, Math.round((d.n / dmax) * 250));
    return `
  <text x="560" y="${y}" class="mono" font-size="12" fill="#B3AD9F">${d.label}</text>
  <rect x="560" y="${y + 12}" width="250" height="7" rx="3.5" fill="#1B1A17" stroke="#2B2925" stroke-width="1"/>
  <rect class="heat h${k + 1}" x="560" y="${y + 12}" width="${w}" height="7" rx="3.5" fill="${d.color}" opacity=".9"/>
  <text x="844" y="${y}" text-anchor="end" class="mono" font-size="13" fill="#F5F0E6">${d.n}<tspan fill="#6B665C" font-size="10"> / ${d.of}</tspan></text>`;
  }).join("\n");

  forge = `<?xml version="1.0" encoding="UTF-8"?>
<svg viewBox="0 0 880 300" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      .mono { font-family: ${MONO}; }
      .px { shape-rendering: crispEdges; }
      .hammer { transform-box: view-box; transform-origin: 208px 148px;
                animation: strike 2.8s cubic-bezier(.6,0,.9,1) infinite; }
      @keyframes strike {
        0% { transform: rotate(-52deg); } 55% { transform: rotate(-52deg); }
        63%, 74% { transform: rotate(0deg); } 100% { transform: rotate(-52deg); }
      }
      .spark { opacity: 0; animation: spark 2.8s linear infinite; }
      @keyframes spark {
        0%, 62% { opacity: 0; transform: translate(0,0); }
        64% { opacity: 1; }
        76%, 100% { opacity: 0; transform: translate(var(--dx), var(--dy)); }
      }
      .glow { animation: glow 2.8s ease infinite; }
      @keyframes glow { 0%,60% { opacity: .55; } 64%,76% { opacity: 1; } 100% { opacity: .55; } }
      .heat { transform-box: fill-box; transform-origin: left center; transform: scaleX(0);
              animation: heat 12s cubic-bezier(.25,0,.2,1) infinite; }
      .h1 { animation-delay: .15s; } .h2 { animation-delay: .35s; } .h3 { animation-delay: .55s; }
      @keyframes heat { 0% { transform: scaleX(0); } 8% { transform: scaleX(1); } 93% { transform: scaleX(1); } 100% { transform: scaleX(0); } }
      .flame { animation: flame .55s steps(2) infinite; }
      @keyframes flame { 50% { opacity: .45; } }
    </style>
  </defs>

  <rect x="1" y="1" width="878" height="298" rx="14" fill="#12110F" stroke="#2B2925" stroke-width="1.5"/>

  <text x="36" y="42" class="mono" font-size="11" letter-spacing="4" fill="#8A8478">THE FORGE — PROBLEMS HAMMERED INTO SOLUTIONS</text>
  <text x="844" y="42" text-anchor="end" class="mono flame" font-size="10" fill="#EAE4D6">● furnace: lit</text>
  <path d="M 36 56 H 844" stroke="#2B2925" stroke-width="1"/>

  <!-- anvil scene -->
  <g class="px">
    <rect x="120" y="236" width="120" height="22" fill="#1B1A17"/>
    <rect x="132" y="224" width="96"  height="12" fill="#2B2925"/>
    <rect x="150" y="196" width="60"  height="16" fill="#3B3833"/>
    <rect x="142" y="180" width="92"  height="16" fill="#4A463F"/>
    <rect x="234" y="184" width="18"  height="8"  fill="#4A463F"/>
    <rect x="128" y="184" width="14"  height="10" fill="#3B3833"/>
    <rect class="glow" x="168" y="170" width="44" height="10" fill="#FF5F1F"/>
  </g>
  <g class="hammer px">
    <rect x="200" y="142" width="52" height="10" rx="2" fill="#2B2925"/>
    <rect x="246" y="130" width="26" height="32" fill="#4A463F"/>
    <rect x="246" y="130" width="26" height="6"  fill="#5A554C"/>
  </g>
  <rect class="spark px" style="--dx:16px;--dy:-20px"  x="204" y="164" width="4" height="4" fill="#EAE4D6"/>
  <rect class="spark px" style="--dx:-14px;--dy:-16px" x="196" y="166" width="3" height="3" fill="#FF5F1F"/>
  <rect class="spark px" style="--dx:22px;--dy:-8px"   x="208" y="168" width="3" height="3" fill="#EAE4D6"/>
  <rect class="spark px" style="--dx:-8px;--dy:-24px"  x="200" y="162" width="3" height="3" fill="#EAE4D6"/>
  <text x="180" y="282" text-anchor="middle" class="mono" font-size="10" fill="#6B665C">forge temp: 100°C — coffee-quenched</text>

  <!-- totals -->
  <text x="420" y="140" text-anchor="middle" class="mono" font-size="56" font-weight="bold" fill="#F5F0E6">${nf.format(solved)}</text>
  <text x="420" y="166" text-anchor="middle" class="mono" font-size="11" letter-spacing="3" fill="#8A8478">PROBLEMS SOLVED — ALL TIME</text>
  <text x="420" y="194" text-anchor="middle" class="mono" font-size="12">
    <tspan fill="#EAE4D6">global rank #${nf.format(rank)}</tspan><tspan fill="#6B665C">&#160;&#160;·&#160;&#160;</tspan><tspan fill="#B3AD9F">armory of ${nf.format(all.All)}</tspan>
  </text>

  <!-- difficulty bars -->
${rows}
  <text x="560" y="262" class="mono" font-size="10" fill="#6B665C">bars scaled to strongest difficulty · counts are live</text>
</svg>
`;
} catch (e) {
  console.warn(`forge skipped: ${e.message} — previous forge.svg kept`);
}

// ── pulse.svg — weekly contributions, past year (replaces the dead activity-graph widget)
const C = { bg: "#12110F", line: "#2B2925", line2: "#3B3833", dim: "#6B665C", muted: "#8A8478",
            text: "#EAE4D6", orange: "#FF5F1F", ok: "#8DBF6A", warn: "#D49A3A" };
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const weeks = calendar.weeks.map(w => ({
  start: w.contributionDays[0].date,
  n: w.contributionDays.reduce((a, d) => a + d.contributionCount, 0),
}));
const wmax = Math.max(...weeks.map(w => w.n), 1);
const peakIdx = weeks.findIndex(w => w.n === wmax);
const wavg = weeks.reduce((a, w) => a + w.n, 0) / weeks.length;
const PX0 = 56, PX1 = 844, PY0 = 74, PY1 = 190;
const step = (PX1 - PX0) / weeks.length;
const bw = Math.max(3, step - 3);
const fmtDay = iso => { const [, m, d] = iso.split("-"); return `${+d} ${MONTHS[+m - 1]}`; };
const pulseBars = weeks.map((w, k) => {
  const h = w.n ? Math.max(3, Math.round((w.n / wmax) * (PY1 - PY0))) : 1;
  const hot = k === peakIdx || k === weeks.length - 1;
  return `<rect class="pb" style="animation-delay:${(k * 0.025).toFixed(3)}s" x="${(PX0 + k * step).toFixed(1)}" y="${PY1 - h}" width="${bw.toFixed(1)}" height="${h}" fill="${hot ? C.orange : C.text}" fill-opacity="${hot ? 1 : w.n ? 0.42 : 0.12}"/>`;
}).join("\n  ");
let lastMonth = -1;
const monthLabels = weeks.map((w, k) => {
  const m = +w.start.split("-")[1] - 1;
  if (m === lastMonth) return "";
  lastMonth = m;
  return k === 0 ? "" : `<text x="${(PX0 + k * step).toFixed(1)}" y="${PY1 + 18}" class="mono" font-size="9" fill="${C.dim}">${MONTHS[m]}</text>`;
}).join("");
const avgY = PY1 - (wavg / wmax) * (PY1 - PY0);
const pulse = `<?xml version="1.0" encoding="UTF-8"?>
<svg viewBox="0 0 880 240" xmlns="http://www.w3.org/2000/svg">
  <defs><style>
    .mono { font-family: ${MONO}; }
    .pb { transform-box: fill-box; transform-origin: bottom; animation: pb 14s cubic-bezier(.3,0,.2,1) infinite; }
    @keyframes pb { 0% { transform: scaleY(0); } 6% { transform: scaleY(1); } 94% { transform: scaleY(1); } 100% { transform: scaleY(0); } }
  </style></defs>
  <rect x="1" y="1" width="878" height="238" rx="14" fill="${C.bg}" stroke="${C.line}" stroke-width="1.5"/>
  <text x="36" y="42" class="mono" font-size="11" letter-spacing="4" fill="${C.muted}">CONTRIBUTION PULSE — WEEKLY, PAST YEAR</text>
  <text x="844" y="42" text-anchor="end" class="mono" font-size="10" fill="${C.muted}">peak <tspan fill="${C.orange}">${wmax}</tspan> in the week of ${fmtDay(weeks[peakIdx].start)}</text>
  <path d="M 36 56 H 844" stroke="${C.line}"/>
  ${pulseBars}
  <path d="M ${PX0} ${avgY.toFixed(1)} H ${PX1}" stroke="${C.muted}" stroke-dasharray="3 4"/>
  <text x="${PX0 - 6}" y="${(avgY + 3).toFixed(1)}" text-anchor="end" class="mono" font-size="8.5" fill="${C.muted}">avg</text>
  <path d="M ${PX0} ${PY1 + .5} H ${PX1}" stroke="${C.line2}"/>
  ${monthLabels}
  <text x="36" y="226" class="mono" font-size="9.5" fill="${C.dim}">${nf.format(total)} contributions · ${wavg.toFixed(1)} a week on average · orange: peak week and this week</text>
</svg>
`;

// ── shiplog.svg — recent commits, printed as a thermal receipt ─────
// Latest commits by USER across the most recently pushed original repos.
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let shiplog = null;
try {
  const recent = own.filter(r => r.name.toLowerCase() !== USER.toLowerCase())
    .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at)).slice(0, 6);
  let items = [];
  for (const r of recent) {
    try {
      const cs = await rest(`/repos/${USER}/${r.name}/commits?per_page=5&author=${USER}`);
      for (const c of cs) {
        const msg = (c.commit.message || "").split("\n")[0].trim();
        if (!msg || /^merge\b/i.test(msg)) continue;
        items.push({ repo: r.name.toLowerCase(), msg, date: c.commit.author.date });
      }
    } catch { /* empty repo */ }
  }
  // newest first, at most two per repo so one busy repo can't fill the receipt
  const perRepo = {};
  items = items.sort((a, b) => b.date.localeCompare(a.date))
    .filter(it => (perRepo[it.repo] = (perRepo[it.repo] || 0) + 1) <= 2).slice(0, 8);
  const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const short = iso => `${iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]}`;
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const RX = 250, RW = 380, ITEM = 42, TOP = 60;
  const bodyH = 96 + items.length * ITEM + 128;
  const ink = "#12110F", paper = "#EAE4D6", faint = "#8A8478";
  const rows = items.map((it, k) => {
    const y = 96 + k * ITEM;
    return `<text x="${RX + 18}" y="${y}" class="mono" font-size="10.5" font-weight="bold" fill="${ink}">${esc(cut(it.repo, 34))}</text>
    <text x="${RX + RW - 18}" y="${y}" text-anchor="end" class="mono" font-size="10" fill="${ink}">${short(it.date)}</text>
    <text x="${RX + 18}" y="${y + 15}" class="mono" font-size="10" fill="#4A463F">${esc(cut(it.msg.toLowerCase(), 54))}</text>`;
  }).join("\n    ");
  const yEnd = 96 + items.length * ITEM;
  let h = 0; for (const ch of new Date().toISOString().slice(0, 10)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let bx = RX + 70; const bars = [];
  while (bx < RX + RW - 70) { h = (h * 1103515245 + 12345) >>> 0; const w = 1 + (h >>> 28) % 3; bars.push(`<rect x="${bx}" y="${yEnd + 62}" width="${w}" height="30" fill="${ink}"/>`); bx += w + 1 + ((h >>> 24) % 3); }
  const teeth = [];
  for (let x = RX + RW; x > RX; x -= 10) teeth.push(`L ${x - 5} ${TOP + bodyH + 8} L ${x - 10} ${TOP + bodyH}`);
  const PH = TOP + bodyH + 50;
  shiplog = `<?xml version="1.0" encoding="UTF-8"?>
<svg viewBox="0 0 880 ${PH}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="slot"><rect x="0" y="${TOP}" width="880" height="${PH}"/></clipPath>
    <style>
      .mono { font-family: ${MONO}; }
      .feed { animation: feed 24s cubic-bezier(.4,0,.2,1) infinite; }
      @keyframes feed { 0% { transform: translateY(-${bodyH + 10}px); } 22% { transform: translateY(0); } 94% { transform: translateY(0); opacity: 1; } 99%,100% { transform: translateY(0); opacity: 0; } }
      .led { animation: led 1s steps(1) infinite; }
      @keyframes led { 50% { opacity: .3; } }
    </style>
  </defs>
  <rect x="1" y="1" width="878" height="${PH - 2}" rx="14" fill="${C.bg}" stroke="${C.line}" stroke-width="1.5"/>
  <text x="36" y="42" class="mono" font-size="11" letter-spacing="4" fill="${C.muted}">SHIP LOG</text>
  <text x="36" y="60" class="mono" font-size="9.5" fill="${C.dim}">the last ${items.length} commits I pushed,</text>
  <text x="36" y="74" class="mono" font-size="9.5" fill="${C.dim}">reprinted every night</text>
  <text x="844" y="42" text-anchor="end" class="mono" font-size="9.5" fill="${C.dim}">source: commits api</text>
  <text x="844" y="56" text-anchor="end" class="mono" font-size="9.5" fill="${C.dim}">${recent.length} most recently pushed repos</text>

  <g clip-path="url(#slot)"><g class="feed">
    <path d="M ${RX} ${TOP} H ${RX + RW} V ${TOP + bodyH} ${teeth.join(" ")} Z" fill="${paper}"/>
    <g transform="translate(0 ${TOP})">
    <text x="${RX + RW / 2}" y="34" text-anchor="middle" class="mono" font-size="15" font-weight="bold" letter-spacing="3" fill="${ink}">DIVOS SHIP LOG</text>
    <text x="${RX + RW / 2}" y="51" text-anchor="middle" class="mono" font-size="9" fill="${faint}">hyderabad, in · printed ${new Date().toISOString().slice(0, 10)}</text>
    <path d="M ${RX + 14} 68 H ${RX + RW - 14}" stroke="${ink}" stroke-dasharray="3 3"/>
    ${rows}
    <path d="M ${RX + 14} ${yEnd - 8} H ${RX + RW - 14}" stroke="${ink}" stroke-dasharray="3 3"/>
    <text x="${RX + 18}" y="${yEnd + 12}" class="mono" font-size="10" fill="${ink}">ITEMS</text>
    <text x="${RX + RW - 18}" y="${yEnd + 12}" text-anchor="end" class="mono" font-size="10" fill="${ink}">${items.length}</text>
    <text x="${RX + 18}" y="${yEnd + 28}" class="mono" font-size="10" font-weight="bold" fill="${ink}">CONTRIBUTIONS, PAST YEAR</text>
    <text x="${RX + RW - 18}" y="${yEnd + 28}" text-anchor="end" class="mono" font-size="10" font-weight="bold" fill="${ink}">${nf.format(total)}</text>
    <text x="${RX + 18}" y="${yEnd + 44}" class="mono" font-size="10" fill="${ink}">STREAK</text>
    <text x="${RX + RW - 18}" y="${yEnd + 44}" text-anchor="end" class="mono" font-size="10" fill="${ink}">${cur} day${cur === 1 ? "" : "s"}</text>
    ${bars.join("")}
    <text x="${RX + RW / 2}" y="${yEnd + 110}" text-anchor="middle" class="mono" font-size="9" fill="${faint}">no refunds on shipped code · thank you</text>
    </g>
  </g></g>

  <rect x="${RX - 30}" y="${TOP - 22}" width="${RW + 60}" height="26" rx="5" fill="#1B1A17" stroke="${C.line2}"/>
  <rect x="${RX - 6}" y="${TOP - 3}" width="${RW + 12}" height="4" fill="#0B0A09"/>
  <circle class="led" cx="${RX + RW + 16}" cy="${TOP - 9}" r="2.5" fill="${C.ok}"/>
</svg>
`;
  console.log({ shiplog: items.length });
} catch (e) {
  console.warn(`shiplog skipped: ${e.message} — previous shiplog.svg kept`);
}

// ── status.svg — the live products, probed once a night ───────────
// One GET per product per run. History lives beside the SVG so the strip
// fills in night by night; a probe failure never fails the job.
const PRODUCTS = [
  { id: "deckkies", name: "deckkies",       url: "https://deckkies.com" },
  { id: "health",   name: "service health", url: "https://servicehealthmonitoring.vercel.app" },
  { id: "aura",     name: "aura · demo",    url: "https://spotify-visualizer-coral.vercel.app/?demo" },
];
const NIGHTS = 30;
let status = null;
try {
  const histPath = "assets/generated/status-history.json";
  let hist = [];
  try { hist = JSON.parse(await readFile(histPath, "utf8")); } catch { /* first night */ }
  const night = new Date().toISOString().slice(0, 10);
  const checks = {};
  for (const p of PRODUCTS) {
    const t0 = performance.now();
    try {
      const r = await fetch(p.url, { redirect: "follow", signal: AbortSignal.timeout(15000),
                                     headers: { "User-Agent": "divos-status-probe (+github.com/divcodes1121)" } });
      await r.arrayBuffer();
      checks[p.id] = { code: r.status, ms: Math.round(performance.now() - t0) };
    } catch (e) {
      checks[p.id] = { code: 0, ms: Math.round(performance.now() - t0), err: String(e.name || e) };
    }
  }
  hist = hist.filter(h => h.date !== night).concat({ date: night, checks }).slice(-NIGHTS);
  await mkdir("assets/generated", { recursive: true });
  await writeFile(histPath, JSON.stringify(hist, null, 1) + "\n");

  const verdict = c => !c ? "none" : c.code >= 200 && c.code < 400 ? (c.ms >= 3000 ? "slow" : "ok") : "down";
  const COLOR = { ok: C.ok, slow: C.warn, down: C.orange };
  const live = PRODUCTS.filter(p => verdict(checks[p.id]) !== "down").length;
  const headline = live === PRODUCTS.length
    ? `All ${PRODUCTS.length} live products answered tonight.`
    : `${PRODUCTS.length - live} of ${PRODUCTS.length} products did not answer tonight.`;
  const rows = PRODUCTS.map((p, k) => {
    const y = 120 + k * 56;
    const c = checks[p.id], v = verdict(c);
    const cells = Array.from({ length: NIGHTS }, (_, j) => {
      const h = hist[hist.length - NIGHTS + j];
      const x = 456 + j * 13;
      const hv = h ? verdict(h.checks[p.id]) : "none";
      return hv === "none"
        ? `<rect x="${x + .5}" y="${y - 13.5}" width="9" height="17" fill="none" stroke="${C.line2}" stroke-dasharray="2 2"/>`
        : `<rect x="${x}" y="${y - 14}" width="10" height="18" fill="${COLOR[hv]}"/>`;
    }).join("");
    const host = p.url.replace(/^https:\/\//, "").replace(/\/.*$/, "");
    return `
  <circle class="${v === "ok" ? "beat" : ""}" cx="42" cy="${y - 4}" r="4" fill="${COLOR[v]}"/>
  <text x="56" y="${y}" class="mono" font-size="13" fill="${C.text}">${p.name}</text>
  <text x="56" y="${y + 16}" class="mono" font-size="9.5" fill="${C.dim}">${host}</text>
  <text x="430" y="${y}" text-anchor="end" class="mono" font-size="12" fill="${COLOR[v]}">${c.code || "no answer"}</text>
  <text x="430" y="${y + 16}" text-anchor="end" class="mono" font-size="9.5" fill="${C.muted}">${nf.format(c.ms)} ms</text>
  ${cells}`;
  }).join("");
  const H2 = 120 + PRODUCTS.length * 56 + 22;
  status = `<?xml version="1.0" encoding="UTF-8"?>
<svg viewBox="0 0 880 ${H2}" xmlns="http://www.w3.org/2000/svg">
  <defs><style>
    .mono { font-family: ${MONO}; }
    .sans { font-family: 'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif; }
    .beat { animation: beat 1.8s ease-in-out infinite alternate; }
    @keyframes beat { from { opacity: .35; } to { opacity: 1; } }
  </style></defs>
  <rect x="1" y="1" width="878" height="${H2 - 2}" rx="14" fill="${C.bg}" stroke="${C.line}" stroke-width="1.5"/>
  <text x="36" y="42" class="mono" font-size="11" letter-spacing="4" fill="${C.muted}">GROUND CONTROL — LIVE PRODUCTS</text>
  <text x="844" y="42" text-anchor="end" class="mono" font-size="10" fill="${C.muted}">last probe ${night} · ${new Date().toISOString().slice(11, 16)} utc</text>
  <path d="M 36 56 H 844" stroke="${C.line}"/>
  <text x="36" y="84" class="sans" font-size="16" font-weight="700" fill="${C.text}">${headline}</text>
  <text x="456" y="84" class="mono" font-size="9" letter-spacing="2" fill="${C.dim}">LAST ${NIGHTS} NIGHTS →</text>
  ${rows}
  <text x="36" y="${H2 - 18}" class="mono" font-size="9.5" fill="${C.dim}">one request per product per night, from github actions · <tspan fill="${C.ok}">■</tspan> answered <tspan fill="${C.warn}">■</tspan> over 3 s <tspan fill="${C.orange}">■</tspan> no answer</text>
</svg>
`;
  console.log({ status: checks });
} catch (e) {
  console.warn(`status skipped: ${e.message} — previous status.svg kept`);
}

await mkdir("assets/generated", { recursive: true });
await writeFile("assets/generated/station.svg", station);
await writeFile("assets/generated/cargo.svg", cargo);
await writeFile("assets/generated/pulse.svg", pulse);
if (forge) await writeFile("assets/generated/forge.svg", forge);
if (status) await writeFile("assets/generated/status.svg", status);
if (shiplog) await writeFile("assets/generated/shiplog.svg", shiplog);
console.log(`wrote station, cargo, pulse${forge ? ", forge" : ""}${status ? ", status" : ""}${shiplog ? ", shiplog" : ""}`);
