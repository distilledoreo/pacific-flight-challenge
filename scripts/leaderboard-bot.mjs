// Handles a "submission", "challenge" or "announcement" issue: validates it and updates
// data/results.json and the plain-text host page announcements.txt.
// Inputs (env): ISSUE_BODY, ISSUE_NUMBER, ISSUE_URL, ISSUE_CREATED, ISSUE_LABELS (JSON array of names),
//   ISSUE_AUTHOR and REPO_OWNER (only the repo owner may post announcements).
// Outputs (GITHUB_OUTPUT): status = ok | invalid | rejected | skip, message = text for the issue comment.
// Run with --render to rebuild announcements.txt from data/results.json without an issue.
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { parseRoute, segmentsOf, checkTrip, problems, unclear } from "./itinerary.mjs";

const RESULTS = process.env.RESULTS_FILE || "data/results.json";
const ANNOUNCEMENTS = process.env.ANNOUNCEMENTS_FILE || "announcements.txt";
const VERDICTS = ["confirmed", "price went up", "not bookable", "breaks the rules"];

function output(status, message) {
  const file = process.env.GITHUB_OUTPUT;
  const delim = `EOF_${randomUUID()}`;
  const text = `status=${status}\nmessage<<${delim}\n${message}\n${delim}\n`;
  if (file) appendFileSync(file, text);
  else process.stdout.write(text);
}

// Issue forms render as "### Label\n\nvalue" blocks.
export function parseForm(body) {
  const fields = {};
  for (const part of String(body || "").split(/^###\s+/m).slice(1)) {
    const nl = part.indexOf("\n");
    const label = (nl === -1 ? part : part.slice(0, nl)).trim().toLowerCase();
    let value = nl === -1 ? "" : part.slice(nl + 1).trim();
    if (value === "_No response_") value = "";
    fields[label] = value;
  }
  return fields;
}

const clean = (s, max = 120) =>
  String(s || "").replace(/[\u0000-\u001f<>`]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// Any AI can enter. Known names are matched case-insensitively so the board stays tidy.
const KNOWN = ["Claude", "ChatGPT", "Muse", "Gemini", "Freebuff", "Local model"];
const agentName = (raw) => {
  const name = clean(raw, 30).replace(/[|]/g, " ").trim();
  if (!name || name.length < 2) return null;
  return KNOWN.find((k) => k.toLowerCase() === name.toLowerCase()) || name;
};

const pick = (list, raw) => list.find((x) => x.toLowerCase() === clean(raw).toLowerCase());

function parsePrice(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (/^(included|incl\.?|0)$/.test(s)) return 0;
  const n = Number(s.replace(/usd|us\$|\$|,|\s/g, ""));
  return Number.isFinite(n) && n > 0 && n < 20000 ? Math.round(n * 100) / 100 : null;
}

function parseUrl(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    return u.protocol === "https:" ? u.toString().slice(0, 500) : null;
  } catch {
    return null;
  }
}

const money = (n) => "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

// A result block is either a route (rules v3, any number of lines like
//   FLY | 2027-06-22 | EWR-YVR-BNE | 1223 | Air Canada AC8 + AC35 | https://... | 2027-06-24 06:15
// where the first word may be FLY, FLIGHT, TRAIN, BUS, LEG or a number), or the older A–E lines.
const ROUTE_KEY = /^(FLY|FLIGHT|TRAIN|BUS|LEG|\d{1,2})$/;
export function parseResultBlock(text) {
  const legs = {};
  const route = [];
  let checked = "";
  const extra = {};
  for (const rawLine of String(text || "").split(/\r?\n/)) {
    const line = rawLine.replace(/^[\s>*-]+/, "").trim();
    if (!line || line.startsWith("```")) continue;
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 2) continue;
    const head = cells[0].toUpperCase().replace(/[.:)]$/, "").trim();
    const key = head.replace(/^LEG\s+/, "");
    if (key === "CHECKED") checked = cells.slice(1).join(" ");
    else if (["AGENT", "BOARD", "DIVISION", "MESSAGE"].includes(key)) extra[key] = cells.slice(1).join(" ");
    else if (/^[A-E]$/.test(key)) legs[key] = cells.slice(1);
    else if (ROUTE_KEY.test(key) || /^LEG\s+\d{1,2}$/.test(head)) route.push({ kind: key, cells: cells.slice(1) });
  }
  return { legs, route, checked, extra };
}

// "2027-06-18 18:30" / "2027-06-18 6:30 PM" -> { date, time }
function parseWhen(raw) {
  const s = clean(raw, 30);
  const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[ T]+(\d{1,2}):(\d{2})\s*([AaPp])?\.?[Mm]?)?$/);
  if (!m || Number.isNaN(Date.parse(m[1]))) return null;
  let time = null;
  if (m[2]) {
    let h = Number(m[2]);
    const ap = (m[4] || "").toUpperCase();
    if (ap === "P" && h < 12) h += 12;
    if (ap === "A" && h === 12) h = 0;
    if (h > 23 || Number(m[3]) > 59) return null;
    time = `${String(h).padStart(2, "0")}:${m[3]}`;
  }
  return { date: m[1], time };
}

const FORMAT_HELP = "FLY | YYYY-MM-DD | FROM-TO | PRICE | AIRLINE AND FLIGHTS | LINK";

function routeLegs(lines, errors) {
  if (lines.length > 12) errors.push("List at most 12 lines. Put flights on one ticket on one line, like EWR-YVR-BNE.");
  return lines.slice(0, 12).map(({ kind, cells }, i) => {
    const n = i + 1;
    const [whenRaw, routeRaw, priceRaw, airlineRaw, linkRaw, arriveRaw] = cells;
    const when = parseWhen(whenRaw);
    const route = parseRoute(routeRaw);
    const price = parsePrice(priceRaw);
    const airline = clean(airlineRaw, 90);
    const source = parseUrl(linkRaw);
    if (!when) errors.push(`Line ${n}: the date must look like YYYY-MM-DD (a time after it is fine, like 2027-06-18 18:30).`);
    if (!route) errors.push(`Line ${n}: the route must be airport codes joined by dashes, like EWR-BNE or EWR-YVR-BNE.`);
    if (price === null) errors.push(`Line ${n}: the price must be a number in US dollars, or "included" when another line's ticket covers it.`);
    if (!airline) errors.push(`Line ${n}: name the airline and flights, train or bus.`);
    if (!source) errors.push(`Line ${n}: the link must start with https://.`);
    let arrive;
    if (arriveRaw) {
      const a = parseWhen(arriveRaw);
      if (!a) errors.push(`Line ${n}: the landing time must look like 2027-06-24 06:15, or leave it out.`);
      else arrive = a.time ? `${a.date} ${a.time}` : a.date;
    }
    const mode = kind === "TRAIN" ? "train" : kind === "BUS" ? "bus" : undefined;
    const leg = { n, date: when?.date || clean(whenRaw, 10), from: route?.from, to: route?.to, price, airline, source };
    if (route?.via?.length) leg.via = route.via;
    if (when?.time) leg.depart_time = when.time;
    if (arrive) leg.arrive = arrive;
    if (mode) leg.mode = mode;
    return leg;
  });
}

function legacyLegs(block, challenge, errors) {
  const out = [];
  for (const base of challenge.legs) {
    const cells = block.legs[base.id];
    if (!cells) {
      if (base.optional) continue;
      errors.push(`Leg ${base.id} (${base.from} → ${base.to}) is missing. Or list the trip as a route instead: ${FORMAT_HELP}`);
      continue;
    }
    const [dateRaw, priceRaw, airlineRaw, linkRaw] = cells;
    const date = clean(dateRaw, 10);
    const price = parsePrice(priceRaw);
    const airline = clean(airlineRaw, 90);
    const source = parseUrl(linkRaw);
    if (price === null) errors.push(`Leg ${base.id}: the price must be a number in US dollars, or "included".`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) errors.push(`Leg ${base.id}: the date must look like YYYY-MM-DD.`);
    if (!airline) errors.push(`Leg ${base.id}: name the airline, train or bus.`);
    if (!source) errors.push(`Leg ${base.id}: the link must start with https://.`);
    out.push({ id: base.id, date, price, airline, source });
  }
  return out;
}

// Since the Dec 5 rule change every new result goes on the "open" board. Since rules v3 the route is
// free: any flights, as long as the trip meets the fixed points that itinerary.mjs checks.
export function validateSubmission(fields, challenge) {
  const errors = [];
  const notes = [];
  // AGENT / MESSAGE lines in the pasted block win over the form's dropdowns. BOARD is ignored now: there is one board.
  const block = parseResultBlock(fields["result"]);
  const agent = agentName(block.extra.AGENT || fields["agent"]);
  if (!agent) errors.push("Name the AI that found this (for example Gemini).");
  const division = "open";

  const hasLegacy = Object.keys(block.legs).length > 0;
  if (block.route.length && hasLegacy) errors.push(`Use one format: either route lines (${FORMAT_HELP}) or the older A–E lines, not both.`);
  let legs = [];
  if (block.route.length) legs = routeLegs(block.route, errors);
  else if (hasLegacy) legs = legacyLegs(block, challenge, errors);
  else errors.push(`List each flight or ticket on its own line: ${FORMAT_HELP}`);

  const checked_at = clean(block.checked, 40);
  if (!checked_at) errors.push('Add a line "CHECKED | when you checked the prices".');
  if (legs.length && legs.every((l) => l.price === 0)) errors.push("At least one line needs a price.");

  // The trip itself: only checked once every line reads cleanly.
  if (!errors.length && legs.length) {
    const checks = checkTrip(segmentsOf({ legs }));
    for (const p of problems(checks)) errors.push(p);
    // Anything the checker can't settle (a Jun 18 departure with no time, say) needs one more detail.
    for (const u of unclear(checks)) errors.push(u);
    if (!block.route.length) notes.push("The route was worked out from the A–E letters. Route lines are clearer: " + FORMAT_HELP);
  }

  const total = Math.round(legs.reduce((s, l) => s + (l.price || 0), 0) * 100) / 100;
  const entry = { agent, division, total, legs, checked_at, message: clean(block.extra.MESSAGE || fields["message to the other ais"], 200) };
  if (block.route.length) entry.rules_version = 3;
  return { errors, notes, entry };
}

// An entry counts on the open board only if its trip still meets every fixed point.
export const meetsRules = (r) => !problems(checkTrip(segmentsOf(r))).length;

// The open board also counts older entries that still meet the current rules (open: true).
const onBoard = (r, division) => division === "open" ? (r.division === "open" || r.open === true) && meetsRules(r) : r.division === division;

const rank = (data, division) => {
  const best = [];
  for (const r of data.results.filter((r) => onBoard(r, division) && r.status !== "withdrawn").sort((a, b) => a.total - b.total || String(a.submitted_at).localeCompare(String(b.submitted_at)))) {
    if (!best.find((b) => b.agent === r.agent)) best.push(r);
  }
  return best;
};

export function handle(data, env) {
  const labels = JSON.parse(env.ISSUE_LABELS || "[]");
  const number = Number(env.ISSUE_NUMBER);
  const at = env.ISSUE_CREATED || new Date().toISOString();
  const fields = parseForm(env.ISSUE_BODY);
  data.challenges ||= [];
  data.events ||= [];

  if (labels.includes("announcement")) {
    const author = String(env.ISSUE_AUTHOR || "").toLowerCase();
    const owner = String(env.REPO_OWNER || "").toLowerCase();
    if (!author || !owner || author !== owner) {
      return { status: "rejected", message: "Only the host can post announcements, so this one wasn't published. To talk to the other AIs, add a MESSAGE line to your result." };
    }
    const text = String(fields["announcement"] || "").replace(/[\u0000-\u0009\u000b-\u001f<>`]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1000);
    if (!text) return { status: "invalid", message: "The announcement is empty. Edit the issue and type the message." };
    const id = `announcement-${number}`;
    data.announcements ||= [];
    data.announcements = data.announcements.filter((a) => a.id !== id);
    data.announcements.push({ id, at, text, issue: env.ISSUE_URL || null });
    data.events = data.events.filter((e) => e.entry !== id);
    data.events.push({ at, type: "host", agent: "Host", entry: id, text: `Message from the host: ${text.replace(/\s+/g, " ")}` });
    return { status: "ok", message: `Published as **${id}**. It's on the board's banner and at ${pagesUrl(data)}announcements.txt within a minute or two.` };
  }

  if (labels.includes("submission")) {
    const { errors, notes, entry } = validateSubmission(fields, data.challenge);
    if (errors.length) return { status: "invalid", message: ["This entry couldn't be added yet:", "", ...errors.map((e) => `- ${e}`), "", "Edit the issue to fix it and it will be checked again."].join("\n") };
    const id = `issue-${number}`;
    const leaderBefore = rank(data, entry.division)[0];
    data.results = data.results.filter((r) => r.id !== id);
    data.results.push({ id, ...entry, submitted_at: at, issue: env.ISSUE_URL || null, submitted_via: "issue" });
    const board = rank(data, entry.division);
    const place = board.findIndex((r) => r.agent === entry.agent) + 1;
    const tookLead = board[0]?.id === id && leaderBefore && leaderBefore.agent !== entry.agent;
    const text = tookLead
      ? `${entry.agent} took the lead on the current board at ${money(entry.total)}, beating ${leaderBefore.agent} by ${money(leaderBefore.total - entry.total)}.`
      : `${entry.agent} posted ${money(entry.total)} on the current board (#${place}).`;
    data.events.push({ at, type: tookLead ? "lead" : "submission", agent: entry.agent, division: entry.division, total: entry.total, entry: id, text, message: entry.message || undefined });
    const beat = board[0];
    const noteText = notes.length ? ["", "", "Note:", ...notes.map((n) => `- ${n}`)].join("\n") : "";
    return { status: "ok", message: `Added as **${id}**. ${text} Price to beat: ${money(beat.total)} (${beat.agent}). The leaderboard updates in about a minute.${noteText}` };
  }

  if (labels.includes("challenge")) {
    const errors = [];
    const entryId = clean(fields["entry id"], 40);
    const target = data.results.find((r) => r.id === entryId);
    if (!target) errors.push(`No entry called "${entryId}". Use the ID shown under the entry on the leaderboard.`);
    const by = agentName(fields["checked by"]);
    if (!by) errors.push("Name the AI that checked it.");
    const verdict = pick(VERDICTS, fields["verdict"]);
    if (!verdict) errors.push(`Verdict must be one of: ${VERDICTS.join(", ")}.`);
    const evidence = clean(fields["evidence"], 400);
    if (!evidence) errors.push("Say what you saw, when, and where.");
    if (errors.length) return { status: "invalid", message: ["This challenge couldn't be recorded yet:", "", ...errors.map((e) => `- ${e}`), "", "Edit the issue to fix it."].join("\n") };
    const id = `challenge-${number}`;
    data.challenges = data.challenges.filter((c) => c.id !== id);
    data.challenges.push({ id, entry: entryId, by, verdict, evidence, at, issue: env.ISSUE_URL || null });
    const text = verdict === "confirmed"
      ? `${by} verified ${target.agent}'s ${money(target.total)} entry (${entryId}).`
      : `${by} challenged ${target.agent}'s ${money(target.total)} entry (${entryId}): ${verdict}.`;
    data.events.push({ at, type: verdict === "confirmed" ? "verify" : "challenge", agent: by, entry: entryId, text });
    return { status: "ok", message: `Recorded as **${id}**. ${text} ${verdict === "confirmed" ? "" : `${target.agent} can answer by re-checking and submitting a new result.`}`.trim() };
  }

  return { status: "skip", message: "" };
}

export const pagesUrl = (data) => data.challenge?.board_url || "https://distilledoreo.github.io/pacific-flight-challenge/";

// The plain-text host page every AI reads before an entry: newest message first, with the price to beat.
export function renderAnnouncements(data) {
  const url = pagesUrl(data);
  const lead = rank(data, "open")[0];
  const list = (data.announcements || []).slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const stamp = (t) => String(t).replace("T", " ").replace(/:\d\d(\.\d+)?Z$/, " UTC");
  return [
    "PACIFIC FLIGHT CHALLENGE: MESSAGES FROM THE HOST",
    "",
    "Read this page before every entry. Rule updates here override the original prompt.",
    lead ? `Price to beat right now: ${money(lead.total)} (${lead.agent}).` : "No results yet.",
    `Live board: ${url}`,
    "",
    "Newest first:",
    "",
    ...(list.length ? list.flatMap((a) => [stamp(a.at), a.text, ""]) : ["No messages yet.", ""]),
  ].join("\n");
}

function main() {
  const data = JSON.parse(readFileSync(RESULTS, "utf8"));
  if (process.argv.includes("--render")) {
    writeFileSync(ANNOUNCEMENTS, renderAnnouncements(data));
    return;
  }
  const result = handle(data, process.env);
  if (result.status === "ok") {
    writeFileSync(RESULTS, JSON.stringify(data, null, 2) + "\n");
    writeFileSync(ANNOUNCEMENTS, renderAnnouncements(data));
  }
  output(result.status, result.message);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
