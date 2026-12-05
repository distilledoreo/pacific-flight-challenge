// Shared by the leaderboard page and the GitHub Action: turns an entry into a list of
// flights (segments) and checks it against the trip's fixed points.
// Works for both entry shapes:
//   - route entries (rules v3): legs carry from, to, date, optional arrive;
//   - older A–E entries: legs carry id A–E only, and the route is worked out from the leg letters
//     and any airport codes in the airline text.

export const RULES = {
  leaveNycFrom: "2027-06-18", // leave New York no earlier than the late afternoon of Fri Jun 18
  leaveNycTime: "16:00",
  brisbaneBy: "2027-06-27",   // land in Brisbane by Sun Jun 27
  bneSydDate: "2027-07-06",   // Brisbane to Sydney on Tue Jul 6
  leaveSydneyFrom: "2027-07-09", // leave Sydney no earlier than Fri Jul 9 (from midnight)
  homeBy: "2027-07-19",       // home in New York by the morning of Mon Jul 19
  homeByTime: "12:00",
};

// Cities that matter to the rules. Any other place is kept as its airport code.
const GROUPS = {
  NYC: ["NYC", "JFK", "EWR", "LGA", "NEW YORK", "NEWARK", "NEW YORK CITY", "LAGUARDIA"],
  BNE: ["BNE", "BRISBANE"],
  SYD: ["SYD", "WSI", "SYDNEY", "WESTERN SYDNEY"],
  VLI: ["VLI", "PORT VILA", "VILA", "VANUATU"],
  NAN: ["NAN", "NADI", "FIJI", "SUV", "SUVA"],
};
const CITY_NAMES = { NYC: "New York", BNE: "Brisbane", SYD: "Sydney", VLI: "Port Vila", NAN: "Fiji" };
const ALIASES = Object.fromEntries(Object.entries(GROUPS).flatMap(([k, list]) => list.map((n) => [n, k])));
const NAMED = { "LOS ANGELES": "LAX", "AUCKLAND": "AKL", "VANCOUVER": "YVR", "SAN FRANCISCO": "SFO", "MELBOURNE": "MEL", "HONOLULU": "HNL", "DALLAS": "DFW" };

// "EWR", "Newark", "Port Vila (VLI)" -> "EWR" / "VLI". Returns "" when it can't tell.
export function placeCode(raw) {
  const s = String(raw || "").toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return "";
  const code = s.match(/\b([A-Z]{3})\b/g)?.find((c) => ALIASES[c] || /^[A-Z]{3}$/.test(c));
  if (s.length === 3) return s;
  if (ALIASES[s]) return GROUPS[ALIASES[s]][0] === "NYC" ? "NYC" : GROUPS[ALIASES[s]][0];
  if (NAMED[s]) return NAMED[s];
  for (const [name, c] of Object.entries(NAMED)) if (s.includes(name)) return c;
  for (const [name, c] of Object.entries(ALIASES)) if (name.length > 3 && s.includes(name)) return GROUPS[c][0] === "NYC" ? "NYC" : GROUPS[c][0];
  return code || "";
}
export const cityOf = (code) => ALIASES[String(code || "").toUpperCase()] || String(code || "").toUpperCase();
export const cityName = (code) => CITY_NAMES[cityOf(code)] || String(code || "");

// "EWR-YVR-BNE", "EWR > BNE", "Newark to Brisbane" -> { from: "EWR", to: "BNE", via: ["YVR"] }
export function parseRoute(raw) {
  const parts = String(raw || "").split(/\s*(?:->|→|>|–|—|-|\bto\b|\/)\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const codes = parts.map(placeCode);
  if (codes.some((c) => !c)) return null;
  return { from: codes[0], to: codes[codes.length - 1], via: codes.slice(1, -1) };
}

const isBus = (text) => /\b(bus|coach|greyhound|firefly|murrays|premier)\b/i.test(String(text || ""));
// Airport chains ("VLI-BNE", "NAN-AKL-JFK") and place-name hops ("Port Vila to Brisbane") in free text.
const chains = (text) => [
  ...[...String(text || "").matchAll(/\b([A-Z]{3}(?:\s*[-–]\s*[A-Z]{3})+)\b/g)].map((m) => m[1].split(/\s*[-–]\s*/)),
  ...[...String(text || "").matchAll(/\b([A-Z][a-z]+(?: [A-Z][a-z]+)?) to ([A-Z][a-z]+(?: [A-Z][a-z]+)?)\b/g)]
    .map((m) => [placeCode(m[1]), placeCode(m[2])]).filter(([x, y]) => x && y && x.length === 3 && y.length === 3),
];

// Best guess at an older A–E entry's flights. Island order and stopovers come from airport codes or
// place names in the airline text; otherwise the old leg order (Sydney, Port Vila, Fiji, New York) is used.
function legacySegments(legs) {
  const by = Object.fromEntries(legs.map((l) => [l.id, l]));
  const text = (l) => String(l?.airline || "");
  const islandIn = (l) => {
    const t = text(l).toUpperCase();
    const vli = /\bVLI\b|PORT ?VILA|VANUATU/.test(t), nan = /\bNAN\b|NADI|FIJI LINK|FJ262/.test(t);
    return { vli, nan };
  };
  const segs = [];
  const push = (l, from, to, extra = {}) => segs.push({ id: l.id, date: l.date, from, to, price: l.price, airline: l.airline, source: l.source, source2: l.source2, inferred: true, ...extra });
  if (by.A) push(by.A, "NYC", "BNE");
  if (by.B) {
    const toWsi = /\bWSI\b/.test(text(by.B)) && !/\bSYD\b/.test(text(by.B).split(";")[0].replace(/WSI \(Sydney\)/, ""));
    push(by.B, "BNE", toWsi ? "WSI" : "SYD");
  }
  // C: Sydney to the first island. Fiji Link FJ262 on D means C went to Port Vila.
  let here = "SYD";
  if (by.C) {
    const c = chains(text(by.C)).find((ch) => cityOf(ch[0]) === "SYD");
    const d = islandIn(by.D);
    let to = c ? c[c.length - 1] : islandIn(by.C).nan && !islandIn(by.C).vli ? "NAN" : "VLI";
    if (!c && d.vli && d.nan && /FJ262|VLI-NAN|FIJI LINK/i.test(text(by.D))) to = "VLI";
    push(by.C, "SYD", to);
    here = to;
  }
  // D: to the other island, unless it says Fiji was skipped (then it's no flight at all).
  if (by.D) {
    const skipped = !by.D.price && /skip|omit|optional/i.test(text(by.D));
    const ch = chains(text(by.D)).find((x) => cityOf(x[0]) === cityOf(here));
    if (!skipped) {
      const to = ch ? ch[ch.length - 1] : cityOf(here) === "VLI" ? "NAN" : "VLI";
      push(by.D, here, to);
      here = to;
    }
  }
  // E: home, possibly via Brisbane or Los Angeles when the text says so.
  if (by.E) {
    const ch = chains(text(by.E)).find((x) => cityOf(x[0]) === cityOf(here));
    const via = ch ? ch.slice(1).filter((c) => cityOf(c) !== "NYC") : [];
    push(by.E, here, "NYC", via.length ? { via } : {});
  }
  return segs;
}

// The flights of an entry, in order.
export function segmentsOf(entry) {
  const legs = entry?.legs || [];
  if (legs.length && legs.every((l) => l.from && l.to)) return legs.map((l) => ({ ...l }));
  return legacySegments(legs);
}

// Stops in order, with the day each is reached (departure day of the flight in, or its arrival day when given).
export function stopsOf(segs) {
  if (!segs.length) return [];
  const stops = [{ code: segs[0].from, date: segs[0].date }];
  for (const s of segs) {
    const last = [...stops].reverse().find((x) => !x.via);
    if (cityOf(last.code) !== cityOf(s.from)) stops.push({ code: s.from, gap: true });
    for (const v of s.via || []) stops.push({ code: v, via: true });
    stops.push({ code: s.to, date: s.arrive ? String(s.arrive).slice(0, 10) : null, leave: null });
  }
  // Departure dates go on the stop each flight leaves from.
  let i = 0;
  for (const s of segs) {
    while (i < stops.length && (stops[i].via || cityOf(stops[i].code) !== cityOf(s.from))) i++;
    if (stops[i]) stops[i].leave = s.date;
    i++;
  }
  return stops;
}

// First clock time in a text, as "HH:MM" (24-hour): "6:20 PM", "6:20PM", "18:20".
export function firstTime(text) {
  const m = String(text || "").match(/\b(\d{1,2}):(\d{2})\s*([AaPp])?\.?[Mm]?\b/);
  if (!m) return null;
  let h = Number(m[1]);
  const ap = (m[3] || "").toUpperCase();
  if (ap === "P" && h < 12) h += 12;
  if (ap === "A" && h === 12) h = 0;
  return h > 23 ? null : `${String(h).padStart(2, "0")}:${m[2]}`;
}
const busTimes = (text) => [...String(text || "").matchAll(/(\d{1,2})\s*h\s*(\d{1,2})?/gi)].map((m) => Number(m[1]) * 60 + Number(m[2] || 0));
const md = (d) => { const t = Date.parse(String(d).slice(0, 10) + "T12:00:00Z"); return isNaN(t) ? String(d) : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); };

// Checks a list of flights against the fixed points. Each check: { id, label, status: met|missed|unclear, note }.
export function checkTrip(segs) {
  const out = [];
  const add = (id, label, status, note = "") => out.push({ id, label, status, note });
  if (!segs.length) { add("route", "Route", "missed", "No flights listed."); return out; }

  // Joined up: each flight leaves from where the last one landed, starting and ending in New York.
  const gaps = [];
  for (let i = 1; i < segs.length; i++) if (cityOf(segs[i].from) !== cityOf(segs[i - 1].to)) gaps.push(`${segs[i - 1].to} to ${segs[i].from}`);
  const order = [];
  for (let i = 1; i < segs.length; i++) if (segs[i].date && segs[i - 1].date && segs[i].date < segs[i - 1].date) order.push(i + 1);
  if (cityOf(segs[0].from) !== "NYC") add("route", "Joined-up route", "missed", `Starts in ${segs[0].from}, not New York.`);
  else if (gaps.length) add("route", "Joined-up route", "missed", `Nothing gets you from ${gaps.join(", ")}.`);
  else if (order.length) add("route", "Joined-up route", "missed", `Flight ${order[0]} leaves before the one before it.`);
  else add("route", "Joined-up route", "met");

  // 0. Leave New York no earlier than the late afternoon of Fri Jun 18.
  {
    const s = segs[0];
    const label = "Leave New York Jun 18 PM or later";
    if (!s.date) add("depart", label, "unclear", "No date on the first flight.");
    else if (s.date > RULES.leaveNycFrom) add("depart", label, "met", `Leaves ${md(s.date)}.`);
    else if (s.date < RULES.leaveNycFrom) add("depart", label, "missed", `Leaves ${md(s.date)}, before Jun 18.`);
    else {
      const t = firstTime(s.depart_time || s.airline);
      if (!t) add("depart", label, "unclear", 'Leaves Jun 18: add the departure time after the date, like 2027-06-18 18:30. It has to be 4 PM or later.');
      else add("depart", label, t >= RULES.leaveNycTime ? "met" : "missed", `Leaves Jun 18 at ${t}.`);
    }
  }

  // 1. Land in Brisbane by Jun 27.
  const iB = segs.findIndex((s) => cityOf(s.to) === "BNE");
  if (iB < 0) add("brisbane", "Brisbane by Jun 27", "missed", "Never lands in Brisbane.");
  else {
    const s = segs[iB];
    const arr = s.arrive ? String(s.arrive).slice(0, 10) : null;
    if (arr) add("brisbane", "Brisbane by Jun 27", arr <= RULES.brisbaneBy ? "met" : "missed", `Lands ${md(arr)}.`);
    else if (s.date <= "2027-06-25") add("brisbane", "Brisbane by Jun 27", "met", `Leaves ${md(s.date)}.`);
    else if (s.date <= RULES.brisbaneBy) add("brisbane", "Brisbane by Jun 27", "unclear", `Leaves ${md(s.date)}: add the landing date and time as a last column, like 2027-06-27 06:15.`);
    else add("brisbane", "Brisbane by Jun 27", "missed", `Leaves ${md(s.date)}.`);
  }

  // 2. Brisbane to Sydney on Jul 6, flight or train; a bus only if faster than the train.
  const iS = segs.findIndex((s, i) => i > iB && cityOf(s.from) === "BNE" && cityOf(s.to) === "SYD");
  if (iS < 0) add("sydney", "Brisbane–Sydney Jul 6", "missed", "No Brisbane to Sydney trip after landing in Brisbane.");
  else {
    const s = segs[iS];
    if (s.date !== RULES.bneSydDate) add("sydney", "Brisbane–Sydney Jul 6", "missed", `It's on ${md(s.date)}.`);
    else if (isBus(s.airline) || s.mode === "bus") {
      const t = busTimes(s.airline);
      if (t.length < 2) add("sydney", "Brisbane–Sydney Jul 6", "unclear", 'A bus counts only if faster than the train: give both times, bus first, like "bus 13h30 vs train 14h10".');
      else add("sydney", "Brisbane–Sydney Jul 6", t[0] < t[1] ? "met" : "missed", t[0] < t[1] ? "Bus beats the train." : "That bus isn't faster than the train.");
    } else add("sydney", "Brisbane–Sydney Jul 6", "met");
  }

  // 3. Port Vila, either after Sydney or (since the host's Dec 5 note) before reaching Brisbane.
  //    Leaving Sydney, wherever to, is no earlier than Fri Jul 9.
  const iV = segs.findIndex((s) => cityOf(s.to) === "VLI");
  const when = iV < 0 ? "" : iS >= 0 && iV > iS ? "after Sydney" : iB >= 0 && iV < iB ? "before Brisbane" : "between Brisbane and Sydney";
  add("vanuatu", "Port Vila", iV >= 0 ? "met" : "missed", iV >= 0 ? `Lands ${md(segs[iV].arrive || segs[iV].date)}, ${when}.` : "No stop in Port Vila.");
  const iL = segs.findIndex((s, i) => i > iS && iS >= 0 && cityOf(s.from) === "SYD");
  if (iS >= 0 && iL >= 0) {
    const d = segs[iL].date;
    add("leave", "Leave Sydney Jul 9 or later", d >= RULES.leaveSydneyFrom ? "met" : "missed", `Leaves ${md(d)}.`);
  }

  // 4. Home in New York by the morning of Jul 19.
  const last = segs[segs.length - 1];
  if (cityOf(last.to) !== "NYC") add("home", "Home by Jul 19", "missed", `Ends in ${last.to}, not New York.`);
  else {
    const arr = last.arrive ? String(last.arrive) : null;
    if (arr) {
      const ok = arr.slice(0, 10) < RULES.homeBy || (arr.slice(0, 10) === RULES.homeBy && (arr.slice(11, 16) || "99") <= RULES.homeByTime);
      add("home", "Home by Jul 19", ok ? "met" : "missed", `Lands ${md(arr)}.`);
    } else if (last.date <= "2027-07-18") add("home", "Home by Jul 19", "met", `Leaves ${md(last.date)}.`);
    else if (last.date === RULES.homeBy) add("home", "Home by Jul 19", "unclear", "Leaves Jul 19: add the landing time as a last column, like 2027-07-19 07:30. It has to be before noon.");
    else add("home", "Home by Jul 19", "missed", `Leaves ${md(last.date)}.`);
  }
  return out;
}

export const visitsFiji = (segs) => segs.some((s) => cityOf(s.to) === "NAN");

// One line per problem, for the Action's reply.
export const problems = (checks) => checks.filter((c) => c.status === "missed").map((c) => `${c.label}: ${c.note || "missed"}`);
export const unclear = (checks) => checks.filter((c) => c.status === "unclear").map((c) => `${c.label}: ${c.note}`);
