// Draws assets/activity.svg: last year's contribution heatmap with totals and streaks.
import { writeFileSync, mkdirSync } from "node:fs";

const USER = "Sagar409-conflict";
const token = (process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN);
const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query, variables: { login: USER } }),
});
const json = await res.json();
if (!res.ok || json.errors) { console.error(JSON.stringify(json)); process.exit(1); }
const cal = json.data.user.contributionsCollection.contributionCalendar;
const weeks = cal.weeks;
const days = weeks.flatMap(w => w.contributionDays);

// streaks (today with 0 doesn't break the current streak yet)
let longest = 0, run = 0;
for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
let current = 0;
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].contributionCount > 0) current++;
  else if (i === days.length - 1) continue;
  else break;
}
const busiest = days.reduce((a, b) => (b.contributionCount > a.contributionCount ? b : a), days[0]);

const C = { bg: "#07101D", line: "#1E3A5F", ink: "#EAF2FB", mut: "#9FB1C9", teal: "#5EEAD4", amb: "#FBBF24" };
const ramp = ["#0F1C2E", "#0F4A45", "#14806F", "#2FBFA9", "#5EEAD4"];
const max = Math.max(1, ...days.map(d => d.contributionCount));
const level = n => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
const SANS = "'Segoe UI', -apple-system, Helvetica, Arial, sans-serif";

const cell = 16, gap = 4, left = 64, top = 120;
let cells = "", months = "";
let lastMonth = -1;
weeks.forEach((w, x) => {
  w.contributionDays.forEach(d => {
    const y = new Date(d.date + "T00:00:00Z").getUTCDay();
    cells += `<rect x="${left + x * (cell + gap)}" y="${top + y * (cell + gap)}" width="${cell}" height="${cell}" rx="4" fill="${ramp[level(d.contributionCount)]}"><title>${d.contributionCount} on ${d.date}</title></rect>`;
  });
  const m = new Date(w.contributionDays[0].date + "T00:00:00Z").getUTCMonth();
  if (m !== lastMonth && x < weeks.length - 2) {
    months += `<text x="${left + x * (cell + gap)}" y="${top - 12}" font-family="${SANS}" font-size="13" fill="${C.mut}">${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m]}</text>`;
    lastMonth = m;
  }
});
const W = left + weeks.length * (cell + gap) + 40, H = top + 7 * (cell + gap) + 60;
const dl = ["", "Mon", "", "Wed", "", "Fri", ""].map((t, i) => t ? `<text x="${left - 12}" y="${top + i * (cell + gap) + 12}" text-anchor="end" font-family="${SANS}" font-size="12" fill="${C.mut}">${t}</text>` : "").join("");
const stat = (x, big, label, col) => `<text x="${x}" y="70" font-family="${SANS}" font-size="30" font-weight="700" fill="${col}">${big}</text><text x="${x}" y="92" font-family="${SANS}" font-size="13" fill="${C.mut}">${label}</text>`;
const legend = ramp.map((c, i) => `<rect x="${W - 190 + i * 22}" y="${H - 34}" width="16" height="16" rx="4" fill="${c}"/>`).join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${cal.totalContributions} contributions in the last year">
<rect width="${W}" height="${H}" rx="18" fill="${C.bg}" stroke="${C.line}"/>
<text x="${left}" y="38" font-family="${SANS}" font-size="18" font-weight="700" fill="${C.ink}">Contribution graph</text>
${stat(left, cal.totalContributions, "contributions in the last year", C.teal)}
${stat(left + 300, current + (current === 1 ? " day" : " days"), "current streak", C.amb)}
${stat(left + 500, longest + (longest === 1 ? " day" : " days"), "longest streak this year", C.teal)}
${stat(left + 740, busiest.contributionCount, "busiest day, " + busiest.date, C.ink)}
${months}${dl}${cells}
<text x="${W - 230}" y="${H - 21}" text-anchor="end" font-family="${SANS}" font-size="12" fill="${C.mut}">Less</text>${legend}
<text x="${W - 76}" y="${H - 21}" font-family="${SANS}" font-size="12" fill="${C.mut}">More</text>
<text x="${left}" y="${H - 21}" font-family="${SANS}" font-size="12" fill="${C.mut}">Updated ${new Date().toISOString().slice(0, 10)}</text>
</svg>`;
mkdirSync("assets", { recursive: true });
writeFileSync("assets/activity.svg", svg);
console.log(`total=${cal.totalContributions} current=${current} longest=${longest}`);
