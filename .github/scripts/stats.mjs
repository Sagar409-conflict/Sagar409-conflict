// Draws assets/stats.svg: all-time contributions, commits, PRs, issues, repos, stars, followers.
import { writeFileSync, mkdirSync } from "node:fs";

const USER = "Sagar409-conflict";
const gql = async (query, variables) => {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${(process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) { console.error(JSON.stringify(json)); process.exit(1); }
  return json.data;
};

const base = await gql(`query($login:String!){user(login:$login){createdAt followers{totalCount}
  pullRequests{totalCount} issues{totalCount}
  repositories(ownerAffiliations:OWNER, privacy:PUBLIC, first:100){totalCount nodes{stargazerCount}}}}`, { login: USER });
const u = base.user;
const stars = u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0);

// contributions per year since the account was created
let commits = 0, total = 0, privateC = 0;
const startYear = new Date(u.createdAt).getUTCFullYear(), nowYear = new Date().getUTCFullYear();
for (let y = startYear; y <= nowYear; y++) {
  const d = await gql(`query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){
    totalCommitContributions restrictedContributionsCount contributionCalendar{totalContributions}}}}`,
    { login: USER, from: `${y}-01-01T00:00:00Z`, to: `${y}-12-31T23:59:59Z` });
  const c = d.user.contributionsCollection;
  commits += c.totalCommitContributions;
  privateC += c.restrictedContributionsCount;
  total += c.contributionCalendar.totalContributions;
}

const C = { bg: "#07101D", line: "#1E3A5F", ink: "#EAF2FB", mut: "#9FB1C9", teal: "#5EEAD4", amb: "#FBBF24", panel: "#0B1626" };
const SANS = "'Segoe UI', -apple-system, Helvetica, Arial, sans-serif";
const fmt = n => n.toLocaleString("en-US");
const tiles = [
  [fmt(total), "contributions since " + startYear, C.amb],
  [fmt(commits), "public commits", C.teal],
  [fmt(u.pullRequests.totalCount), "pull requests", C.teal],
  [fmt(u.issues.totalCount), "issues", C.teal],
  [fmt(u.repositories.totalCount), "public repos", C.teal],
  [fmt(stars), "stars earned", C.teal],
];
const W = 1164, H = 190, pad = 24, gap = 14, tw = (W - pad * 2 - gap * 5) / 6;
const g = tiles.map(([big, label, col], i) => {
  const x = pad + i * (tw + gap);
  return `<g transform="translate(${x.toFixed(1)},64)"><rect width="${tw.toFixed(1)}" height="96" rx="12" fill="${C.panel}" stroke="${C.line}"/>
<text x="16" y="50" font-family="${SANS}" font-size="30" font-weight="700" fill="${col}">${big}</text>
<text x="16" y="76" font-family="${SANS}" font-size="13" fill="${C.mut}">${label}</text></g>`;
}).join("");
const note = privateC > 0 ? ` · includes ${fmt(privateC)} private contributions` : "";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${total} contributions since ${startYear}, ${commits} public commits">
<rect width="${W}" height="${H}" rx="18" fill="${C.bg}" stroke="${C.line}"/>
<text x="${pad}" y="40" font-family="${SANS}" font-size="18" font-weight="700" fill="${C.ink}">GitHub stats</text>
<text x="${W - pad}" y="40" text-anchor="end" font-family="${SANS}" font-size="12" fill="${C.mut}">Updated ${new Date().toISOString().slice(0, 10)}${note}</text>
${g}</svg>`;
mkdirSync("assets", { recursive: true });
writeFileSync("assets/stats.svg", svg);
console.log(`total=${total} commits=${commits} prs=${u.pullRequests.totalCount} repos=${u.repositories.totalCount} stars=${stars}`);
