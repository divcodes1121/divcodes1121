// checkout.mjs — the library checkout card on the profile.
// Opening an issue titled "checkout" runs .github/workflows/checkout.yml,
// which calls this with SIGNER=<the issue author's login>. Only the login is
// used (GitHub validates it), never any text a visitor typed.
// With no SIGNER it just re-renders the card from checkout.json.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const DATA = "assets/generated/checkout.json";
const OUT = "assets/generated/checkout.svg";
const ROWS = 12;

// card data: { total: every signature ever, entries: last ROWS, oldest first }
let card = { total: 0, entries: [] };
try { card = JSON.parse(await readFile(DATA, "utf8")); } catch { /* new card */ }

const signer = (process.env.SIGNER || "").trim();
if (signer) {
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(signer)) {
    console.error(`refusing odd login: ${JSON.stringify(signer)}`);
    process.exit(1);
  }
  const seen = card.entries.some(e => e.login.toLowerCase() === signer.toLowerCase());
  card.entries = card.entries.filter(e => e.login.toLowerCase() !== signer.toLowerCase());
  card.entries.push({ login: signer, date: new Date().toISOString().slice(0, 10) });
  card.entries = card.entries.slice(-ROWS);
  if (!seen) card.total += 1;           // re-signing moves you down, doesn't count twice
  await mkdir("assets/generated", { recursive: true });
  await writeFile(DATA, JSON.stringify(card, null, 1) + "\n");
}
const entries = card.entries;
const totalSigned = card.total;

const MONO = "Consolas, 'SF Mono', Menlo, monospace";
const SANS = "'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif";
const C = { bg: "#12110F", line: "#2B2925", line2: "#3B3833", dim: "#6B665C", muted: "#8A8478",
            text: "#EAE4D6", orange: "#FF5F1F", paper: "#EAE4D6", ink: "#12110F", rule: "#C9B79C" };
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const stamp = iso => `${iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]} ${iso.slice(2, 4)}`;

const CX = 56, CY = 36, CW = 452, CH = 404;
const TY = CY + 132, RH = 21;
const rows = Array.from({ length: ROWS }, (_, k) => {
  const y = TY + k * RH;
  const e = entries[k];
  const rule = `<path d="M ${CX + 16} ${y + RH} H ${CX + CW - 16}" stroke="${C.rule}"/>`;
  if (!e) return rule;
  const tilt = [-3, 2, -1.5, 3, -2.5, 1][k % 6];
  const newest = k === entries.length - 1;
  return `${rule}
  <g class="${newest ? "thump" : ""}" transform="rotate(${tilt} ${CX + 70} ${y + 13})">
    <rect x="${CX + 26}" y="${y + 4}" width="88" height="15" rx="2" fill="none" stroke="${C.orange}" stroke-width="1.3"/>
    <text x="${CX + 70}" y="${y + 15}" text-anchor="middle" class="mono" font-size="10" font-weight="bold" letter-spacing="1" fill="${C.orange}">${stamp(e.date)}</text>
  </g>
  <text x="${CX + 146}" y="${y + 15}" class="mono" font-size="12" fill="${C.ink}">${e.login}</text>`;
}).join("\n  ");

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg viewBox="0 0 880 476" xmlns="http://www.w3.org/2000/svg">
  <defs><style>
    .mono { font-family: ${MONO}; }
    .sans { font-family: ${SANS}; }
    .thump { transform-box: fill-box; transform-origin: center; animation: thump 6s cubic-bezier(.2,1.6,.4,1) infinite; }
    @keyframes thump { 0%,8% { opacity: 0; transform: scale(1.6); } 14% { opacity: 1; transform: scale(1); } 100% { opacity: 1; transform: scale(1); } }
  </style></defs>
  <rect x="1" y="1" width="878" height="474" rx="14" fill="${C.bg}" stroke="${C.line}" stroke-width="1.5"/>

  <!-- the card -->
  <rect x="${CX}" y="${CY}" width="${CW}" height="${CH}" fill="${C.paper}"/>
  <rect x="${CX + CW / 2 - 22}" y="${CY - 1}" width="44" height="10" rx="2" fill="${C.bg}"/>
  <text x="${CX + 18}" y="${CY + 36}" class="mono" font-size="9" letter-spacing="2" fill="#8A6A55">CALL NO. 1121 · VOL. 5</text>
  <text x="${CX + CW - 18}" y="${CY + 36}" text-anchor="end" class="mono" font-size="9" letter-spacing="2" fill="#8A6A55">COPY 1 OF 1</text>
  <text x="${CX + 18}" y="${CY + 62}" class="mono" font-size="11" fill="${C.ink}">AUTHOR  <tspan font-weight="bold">Singh, Divyanshu</tspan></text>
  <text x="${CX + 18}" y="${CY + 82}" class="mono" font-size="11" fill="${C.ink}">TITLE   <tspan font-weight="bold">divos — a profile you can check out</tspan></text>
  <path d="M ${CX + 16} ${CY + 98} H ${CX + CW - 16}" stroke="${C.ink}" stroke-width="1.5"/>
  <text x="${CX + 70}" y="${CY + 120}" text-anchor="middle" class="mono" font-size="9" letter-spacing="2" fill="${C.ink}">DATE OUT</text>
  <text x="${CX + 146}" y="${CY + 120}" class="mono" font-size="9" letter-spacing="2" fill="${C.ink}">BORROWER</text>
  <path d="M ${CX + 130} ${CY + 104} V ${TY + ROWS * RH}" stroke="${C.rule}"/>
  <path d="M ${CX + 16} ${TY} H ${CX + CW - 16}" stroke="${C.ink}"/>
  ${rows}

  <!-- how to sign -->
  <text x="548" y="72" class="mono" font-size="11" letter-spacing="4" fill="${C.muted}">CHECKOUT CARD</text>
  <text x="548" y="112" class="sans" font-size="22" font-weight="700" fill="${C.text}">Stamp your name</text>
  <text x="548" y="138" class="sans" font-size="22" font-weight="700" fill="${C.text}">on this profile.</text>
  <g class="mono" font-size="11" fill="${C.muted}">
    <text x="548" y="184"><tspan fill="${C.orange}">1</tspan>  click "sign the card" below</text>
    <text x="548" y="208"><tspan fill="${C.orange}">2</tspan>  press submit, no text needed</text>
    <text x="548" y="232"><tspan fill="${C.orange}">3</tspan>  an action stamps your username</text>
    <text x="548" y="248">   here and closes the issue</text>
  </g>
  <text x="548" y="300" class="sans" font-size="40" font-weight="800" fill="${C.text}">${totalSigned}</text>
  <text x="548" y="322" class="mono" font-size="10" letter-spacing="2" fill="${C.dim}">BORROWERS SO FAR</text>
  <text x="548" y="410" class="mono" font-size="9.5" fill="${C.dim}">usernames only, never free text ·</text>
  <text x="548" y="424" class="mono" font-size="9.5" fill="${C.dim}">last ${ROWS} shown · returned: never</text>
</svg>
`;
await mkdir("assets/generated", { recursive: true });
await writeFile(OUT, svg);
console.log(`checkout card: ${entries.length} rows, ${totalSigned} total`);
