// Interactive Trip Calendar & Cheapest Itinerary Planner for Pacific Flight Challenge.
// Combines live-verified fares (checked Dec 5, 2026) with submitted leaderboard entries
// so the user can pick any valid trip dates and immediately see the cheapest itinerary.

import { segmentsOf, visitsFiji, cityOf } from "./itinerary.mjs";

const gfOneWay = (from, to, date) =>
  `https://www.google.com/travel/flights?hl=en&curr=USD&q=${encodeURIComponent(`one way flights from ${from} to ${to} on ${date} for one adult`)}`;
const gfRoundTrip = (from, to, dep, ret) =>
  `https://www.google.com/travel/flights?hl=en&curr=USD&q=${encodeURIComponent(`round trip flights from ${from} to ${to} departing ${dep} returning ${ret} for one adult`)}`;

const NYC_LAX = {
  "2027-06-18": { price: 199, est: true, airline: "Delta / United nonstop (after 4 PM, est.)", url: gfOneWay("NYC", "LAX", "2027-06-18") },
  "2027-06-19": { price: 189, airline: "Delta / United nonstop (JFK/EWR 6:00 AM)", url: gfOneWay("NYC", "LAX", "2027-06-19") },
  "2027-06-20": { price: 239, airline: "Alaska nonstop (EWR 7:00 AM)", url: gfOneWay("NYC", "LAX", "2027-06-20") },
  "2027-06-21": { price: 192, airline: "Alaska nonstop (EWR 7:00 AM–10:08 AM)", url: gfOneWay("NYC", "LAX", "2027-06-21") },
  "2027-06-22": { price: 182, airline: "Alaska AS287 nonstop (EWR 7:00 AM–10:08 AM)", url: gfOneWay("NYC", "LAX", "2027-06-22") },
  "2027-06-23": { price: 189, airline: "American AA1 / Delta DL771 nonstop (JFK–LAX)", url: gfOneWay("NYC", "LAX", "2027-06-23") },
  "2027-06-24": { price: 189, est: true, airline: "Delta / American nonstop (JFK–LAX, est.)", url: gfOneWay("NYC", "LAX", "2027-06-24") },
  "2027-06-25": { price: 199, airline: "Delta DL707 nonstop (JFK–LAX)", url: gfOneWay("NYC", "LAX", "2027-06-25") },
};

const LAX_BNE = {
  "2027-06-21": { price: 505, airline: "Qantas QF16 nonstop (10:10 PM–5:00 AM+2)", url: gfOneWay("LAX", "BNE", "2027-06-21") },
  "2027-06-22": { price: 505, airline: "Qantas QF16 nonstop (10:10 PM–5:00 AM+2)", url: gfOneWay("LAX", "BNE", "2027-06-22") },
  "2027-06-23": { price: 505, airline: "Qantas QF16 nonstop (10:10 PM–5:00 AM+2)", url: gfOneWay("LAX", "BNE", "2027-06-23") },
  "2027-06-24": { price: 505, airline: "Qantas QF16 nonstop (10:10 PM–5:00 AM+2)", url: gfOneWay("LAX", "BNE", "2027-06-24") },
  "2027-06-25": { price: 528, airline: "Qantas QF12 + Jetstar JQ814 via SYD (lands Sun Jun 27)", url: gfOneWay("LAX", "BNE", "2027-06-25") },
};

const LAX_NYC = {
  "2027-07-14": { price: 189, airline: "American AA28 nonstop (3:15 PM–11:53 PM JFK, direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpEEgoyMDI3LTA3LTE1Ih4KA0xBWBIKMjAyNy0wNy0xNRoDSkZLKgJBQTICMjhqBwgBEgNMQVhyDQgCEgkvbS8wMl8yODZAAUgBcAGCAQsI____________AZgBAg&hl=en&curr=USD" },
  "2027-07-15": { price: 199, airline: "American AA28 nonstop (3:15 PM–11:53 PM JFK, direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpEEgoyMDI3LTA3LTE1Ih4KA0xBWBIKMjAyNy0wNy0xNRoDSkZLKgJBQTICMjhqBwgBEgNMQVhyDQgCEgkvbS8wMl8yODZAAUgBcAGCAQsI____________AZgBAg&tfu=CmxDalJJV21WTVRYWk9aVWhCZEc5QlNFRnBlWGRDUnkwdExTMHRMUzB0ZVd4ME9TMXVNVUZCUVVGQlIzTlZia05KVDJwVFpXMUJFZ1JCUVRJNEdnc0lnSnNCRUFJYUExVlRSRGdjY0lDYkFRPT0SBggAIAIoASIA&hl=en&curr=USD" },
  "2027-07-16": { price: 195, airline: "Alaska AS638 nonstop (EWR, AranGrant; $199 direct)", url: gfOneWay("LAX", "NYC", "2027-07-16") },
  "2027-07-17": { price: 189, airline: "Delta DL951 nonstop (10:45 AM–7:22 PM JFK, direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpFEgoyMDI3LTA3LTE3Ih8KA0xBWBIKMjAyNy0wNy0xNxoDSkZLKgJETDIDOTUxagcIARIDTEFYcg0IAhIJL20vMDJfMjg2QAFIAXABggELCP___________wGYAQI&tfu=CmxDalJJV0Zoa1IzTjJiM2hpTlRCQlNWWnBRWGRDUnkwdExTMHRMUzB0TFMxMmRHTnZNMEZCUVVGQlIzTlZibFl3UVdkT09ESkJFZ1ZFVERrMU1Sb0xDSmlUQVJBQ0dnTlZVMFE0SEhDWWt3RT0SBggAIAIoASIDEgEw&hl=en&curr=USD" },
  "2027-07-18": { price: 232, airline: "Alaska AS361 nonstop (10:00 PM–6:35 AM+1 EWR)", url: gfOneWay("LAX", "NYC", "2027-07-18") },
};

const SNA_NYC = {
  "2027-07-14": { price: 120, transit: 12.5, airline: "Alaska AS791/AS32 via PDX (6:17 PM–5:58 AM+1 EWR, AranGrant; $124 direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhplEgoyMDI3LTA3LTE0Ih8KA1NOQRIKMjAyNy0wNy0xNBoDUERYKgJBUzIDNzkxIh4KA1BEWBIKMjAyNy0wNy0xNBoDRVdSKgJBUzICMzJqBwgBEgNTTkFyDQgCEgkvbS8wMl8yODZAAUgBcAGCAQsI____________AZgBAg&tfu=CnBDalJJT1MxYVlrbEZiVk5zY0dkQlMyUm9kMmRDUnkwdExTMHRMUzB0TFMxNWJIRmxPRUZCUVVGQlIzTlZlRnBuUXpZeVlqSkJFZ3BCVXpjNU1YeEJVek15R2dvSW9HQVFBaG9EVlZORU9CeHdvR0E9EgYIACACKAEiAA&hl=en&curr=USD" },
  "2027-07-15": { price: 285, transit: 12.5, airline: "Alaska via PDX (6:17 PM–5:58 AM+1 EWR)", url: gfOneWay("SNA", "NYC", "2027-07-15") },
  "2027-07-16": { price: 230, transit: 12.5, airline: "Alaska via PDX (6:17 PM–5:58 AM+1 EWR)", url: gfOneWay("SNA", "NYC", "2027-07-16") },
  "2027-07-17": { price: 224, transit: 12.5, airline: "Alaska via PDX (6:17 PM–5:58 AM+1 EWR)", url: gfOneWay("SNA", "NYC", "2027-07-17") },
};

// Verified Fiji Airways open-jaw (LAX->NAN->BNE + NAN->LAX) prices keyed by "dep|ret"
const FIJI_JAW = {
  "2027-06-21|2027-07-14": { price: 838, airline: "Fiji Airways FJ811/FJ921 + FJ810 open-jaw (FlightHub/Justfly)", url: "https://www.google.com/travel/flights/search?tfs=CBwQAhoeEgoyMDI3LTA2LTIxagcIARIDTEFYcgcIARIDQk5FGh4SCjIwMjctMDctMTRqBwgBEgNOQU5yBwgBEgNMQVhAAUgBcAGCAQsI____________AZgBAw&tfu=EgYIAhABGAA&hl=en&curr=USD" },
  "2027-06-21|2027-07-15": { price: 838, airline: "Fiji Airways FJ811/FJ921 + FJ810 open-jaw (41h layover; $892 17h30m)", url: "https://www.google.com/travel/flights/search?tfs=CBwQAhoeEgoyMDI3LTA2LTIxagcIARIDTEFYcgcIARIDQk5FGh4SCjIwMjctMDctMTVqBwgBEgNOQU5yBwgBEgNMQVhAAUgBcAGCAQsI____________AZgBAw&tfu=EgYIAhABGAA&hl=en&curr=USD" },
  "2027-06-22|2027-07-14": { price: 838, airline: "Fiji Airways FJ811/FJ921 + FJ810 open-jaw (FlightHub/Justfly)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpgEgoyMDI3LTA2LTIyIh8KA0xBWBIKMjAyNy0wNi0yMhoDTkFOKgJGSjIDODExIh8KA05BThIKMjAyNy0wNi0yNBoDQk5FKgJGSjIDOTIxagcIARIDTEFYcgcIARIDQk5FGj8SCjIwMjctMDctMTQiHwoDTkFOEgoyMDI3LTA3LTE0GgNMQVgqAkZKMgM4MTBqBwgBEgNOQU5yBwgBEgNMQVhAAUgBcAGCAQsI____________AZgBAw&hl=en&gl=us&curr=USD" },
  "2027-06-22|2027-07-15": { price: 838, airline: "Fiji Airways FJ811/FJ921 + FJ810 open-jaw (FlightHub/Justfly; $892 direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpgEgoyMDI3LTA2LTIyIh8KA0xBWBIKMjAyNy0wNi0yMhoDTkFOKgJGSjIDODExIh8KA05BThIKMjAyNy0wNi0yNBoDQk5FKgJGSjIDOTIxagcIARIDTEFYcgcIARIDQk5FGj8SCjIwMjctMDctMTUiHwoDTkFOEgoyMDI3LTA3LTE1GgNMQVgqAkZKMgM4MTBqBwgBEgNOQU5yBwgBEgNMQVhAAUgBcAGCAQsI____________AZgBAw&tfu=CmxDalJJVUU5dVJtc3hOMmxqZUVsQlREWndkbEZDUnkwdExTMHRMUzB0TFMxMmQyMTZOa0ZCUVVGQlIzTlZhVXhSUTNaWFUydEJFZ1ZHU2pneE1Cb0xDS200QlJBQ0dnTlZVMFE0SEhDcHVBVT0SAggCIgMKATE&hl=en&curr=USD" },
  "2027-06-22|2027-07-16": { price: 958, airline: "Fiji Airways FJ811/FJ921 + FJ810 open-jaw (41h outbound; $1,078 17h30m)", url: "https://www.google.com/travel/flights/search?tfs=CBwQAhoeEgoyMDI3LTA2LTIyagcIARIDTEFYcgcIARIDQk5FGh4SCjIwMjctMDctMTZqBwgBEgNOQU5yBwgBEgNMQVhAAUgBcAGCAQsI____________AZgBAw&tfu=EgYIAhABGAA&hl=en&curr=USD" },
  "2027-06-22|2027-07-17": { price: 1047, airline: "Fiji Airways FJ811/FJ921 + FJ810 open-jaw (AranGrant; $1,178 17h30m)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpgEgoyMDI3LTA2LTIyIh8KA0xBWBIKMjAyNy0wNi0yMhoDTkFOKgJGSjIDODExIh8KA05BThIKMjAyNy0wNi0yNRoDQk5FKgJGSjIDOTIxagcIARIDTEFYcgcIARIDQk5FGj8SCjIwMjctMDctMTciHwoDTkFOEgoyMDI3LTA3LTE3GgNMQVgqAkZKMgM4MTBqBwgBEgNOQU5yBwgBEgNMQVhAAUgBcAGCAQsI____________AZgBAw&tfu=CmxDalJJTmpsQlRISmxiREJ0VmxsQlMzQndhbmRDUnkwdExTMHRMUzB0TFMxNWJHOW9OMEZCUVVGQlIzTlZNRk5yUzJab1V6UkJFZ1ZHU2pneE1Cb0xDT0dYQnhBQ0dnTlZVMFE0SEhEaGx3Yz0SAggCIgMKATE&hl=en&curr=USD" },
};

const NAN_NYC = {
  "2027-07-14": { price: 845, airline: "Air New Zealand via AKL (9:30 PM–7:35 PM+1 JFK)", url: gfOneWay("NAN", "NYC", "2027-07-14") },
  "2027-07-15": { price: 827, airline: "Air New Zealand NZ953 + NZ2 via AKL (2:10 PM–7:35 PM JFK)", url: gfOneWay("NAN", "NYC", "2027-07-15") },
  "2027-07-16": { price: 862, airline: "Air New Zealand via AKL (9:30 PM–7:35 PM+1 JFK)", url: gfOneWay("NAN", "NYC", "2027-07-16") },
  "2027-07-17": { price: 875, airline: "Air New Zealand via AKL (10:50 AM–7:35 PM JFK)", url: gfOneWay("NAN", "NYC", "2027-07-17") },
  "2027-07-18": { price: 907, airline: "Air New Zealand via AKL", url: gfOneWay("NAN", "NYC", "2027-07-18") },
};

const NYC_BNE_RT = {
  "2027-06-22|2027-07-15": { price: 1223, airline: "Air Canada AC549/AC35 + AC36/AC548 round trip (EWR–YVR–BNE, direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhplEgoyMDI3LTA2LTIyIh8KA0VXUhIKMjAyNy0wNi0yMhoDWVZSKgJBQzIDNTQ5Ih4KA1lWUhIKMjAyNy0wNi0yMhoDQk5FKgJBQzICMzVqDQgCEgkvbS8wMl8yODZyBwgBEgNCTkUaZRIKMjAyNy0wNy0xNSIeCgNCTkUSCjIwMjctMDctMTUaA1lWUioCQUMyAjM2Ih8KA1lWUhIKMjAyNy0wNy0xNRoDRVdSKgJBQzIDNTQ4agcIARIDQk5Fcg0IAhIJL20vMDJfMjg2QAFIAXABggELCP___________wGYAQE&tfu=CnRDalJJVmtKNVZUTlFiRWwyZGsxQlRHWlJZVUZDUnkwdExTMHRMWFozYkcweU1TMXVNVUZCUVVGQlIzTlZaemxGUlRKalIyMUJFZ3BCUXpNMmZFRkROVFE0R2dzSTlib0hFQUlhQTFWVFJEZ2NjUFc2Qnc9PRIGCAAgAigBIgYKATAKATE&hl=en&curr=USD" },
  "2027-06-22|2027-07-16": { price: 1178, airline: "Air Canada round trip (EWR–YVR–BNE)", url: gfRoundTrip("NYC", "BNE", "2027-06-22", "2027-07-16") },
  "2027-06-25|2027-07-18": { price: 1312, airline: "Alaska AS287 + Qantas QF12/QF1284 round trip (EWR–LAX–SYD–BNE)", url: gfRoundTrip("NYC", "BNE", "2027-06-25", "2027-07-18") },
};

const SYD_VLI = {
  "2027-07-09": { price: 251, airline: "Virgin Australia VA913 + VA53 via BNE (7:30 AM–2:15 PM, same-day; $243 overnight)", url: gfOneWay("SYD", "VLI", "2027-07-09") },
  "2027-07-10": { price: 243, airline: "Virgin Australia VA913 + VA53 via BNE (7:30 AM–2:15 PM)", url: gfOneWay("SYD", "VLI", "2027-07-10") },
  "2027-07-11": { price: 243, airline: "Virgin Australia VA993 + VA53 via BNE", url: gfOneWay("SYD", "VLI", "2027-07-11") },
  "2027-07-12": { price: 206, airline: "Jetstar JQ123 nonstop (10:30 AM–3:00 PM)", url: "https://www.google.com/travel/flights/search?tfs=CBwQAhoeEgoyMDI3LTA3LTEyagcIARIDU1lEcgcIARIDVkxJQAFIAXABggELCP___________wGYAQI&tfu=EgoIABAAGAAgAigC&hl=en&curr=USD" },
};

const VLI_NAN = {
  "2027-07-12": { price: 112, airline: "Fiji Airways (Fiji Link) nonstop (5:15 PM–8:30 PM, Booking.com)", url: gfOneWay("VLI", "NAN", "2027-07-12") },
  "2027-07-13": { price: 130, airline: "Fiji Airways FJ260 (Fiji Link) nonstop (2:45 PM–5:15 PM, direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAho_EgoyMDI3LTA3LTEzIh8KA1ZMSRIKMjAyNy0wNy0xMxoDTkFOKgJGSjIDMjYwagcIARIDVkxJcgcIARIDTkFOQAFIAXABggELCP___________wGYAQI&tfu=CmhDalJJWmxadlNVWXlPRk5pTlhOQlRscE5NSGRDUnkwdExTMHRMUzB0TFMxdmVXaHNPRUZCUVVGQlIzTlZlSFJ6VEhOc0xWTkJFZ1ZHU2pJMk1Cb0tDSzVNRUFJYUExVlRSRGdjY0s1TRIGCAAgAigBIgA&hl=en&curr=USD" },
  "2027-07-14": { price: 98, airline: "Fiji Airways FJ262 (Fiji Link) nonstop (4:50 PM–8:05 PM, Booking.com)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAho_EgoyMDI3LTA3LTE0Ih8KA1ZMSRIKMjAyNy0wNy0xNBoDTkFOKgJGSjIDMjYyagcIARIDVkxJcgcIARIDTkFOQAFIAXABggELCP___________wGYAQI&tfu=CmhDalJJWkZWTVZYcGtTblpZVTBsQlRHMHpZMmRDUnkwdExTMHRMWFowYlhveU5pMXVNVUZCUVVGQlIzTlZaMDVyU1cxTFFtRkJFZ1ZHU2pJMk1ob0tDSzVNRUFJYUExVlRSRGdjY0s1TRIGCAAgAigCIgMKATA&hl=en&curr=USD" },
};

const VLI_BNE = {
  "2027-07-13": { price: 251, airline: "Qantas QF354 nonstop (3:10 PM–5:15 PM, Expedia)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAho_EgoyMDI3LTA3LTEzIh8KA1ZMSRIKMjAyNy0wNy0xMxoDQk5FKgJRRjIDMzU0agcIARIDVkxJcgcIARIDQk5FQAFIAXABggELCP___________wGYAQI&tfu=CmxDalJJY1Mxb1VUTnBhemhuUkVGQlN6UlVSVkZDUnkwdExTMHRMUzB0TFMxMmQzWmpNMEZCUVVGQlIzTlZhRTFuUlhNeFZ6SkJFZ1ZSUmpNMU5Cb0xDTDI3QVJBQ0dnTlZVMFE0SEhDOXV3RT0SBggAIAIoASIA&hl=en&curr=USD" },
  "2027-07-14": { price: 251, airline: "Qantas QF354 nonstop (3:10 PM–5:15 PM)", url: gfOneWay("VLI", "BNE", "2027-07-14") },
  "2027-07-15": { price: 279, airline: "Virgin Australia nonstop (3:15 PM–5:30 PM)", url: gfOneWay("VLI", "BNE", "2027-07-15") },
};

const dayDiff = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
const addDays = (d, n) => {
  const dt = new Date(Date.parse(d + "T12:00:00Z") + n * 86400000);
  return dt.toISOString().slice(0, 10);
};

export const PRESETS = [
  { id: "island6", label: "🏝️ 6-Night Islands ($1,631)", state: { dep: "2027-06-22", sydVli: "2027-07-09", vliNan: "2027-07-14", home: "2027-07-15", fiji: true, allowSna: false, allowWsi: false } },
  { id: "cheapest", label: "🏆 #1 Cheapest ($1,544.50)", state: { dep: "2027-06-22", sydVli: "2027-07-12", vliNan: "2027-07-13", home: "2027-07-14", fiji: true, allowSna: true, allowWsi: true } },
  { id: "clean", label: "🎯 Clean No-Swap ($1,586)", state: { dep: "2027-06-22", sydVli: "2027-07-12", vliNan: "2027-07-14", home: "2027-07-15", fiji: true, allowSna: false, allowWsi: false } },
  { id: "original", label: "✨ Original Plan Dates", state: { dep: "2027-06-25", sydVli: "2027-07-11", vliNan: "2027-07-14", home: "2027-07-17", fiji: true, allowSna: false, allowWsi: false } },
];

function buildWithFiji(state) {
  const { dep, sydVli, vliNan, home, allowSna, allowWsi } = state;
  const bneSyd = allowWsi
    ? { date: "2027-07-06", route: "BNE–WSI", price: 56, airline: "Jetstar JQ389 nonstop (4:25 PM–6:05 PM, direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAho_EgoyMDI3LTA3LTA2Ih8KA0JORRIKMjAyNy0wNy0wNhoDV1NJKgJKUTIDMzg5agcIARIDQk5FcgcIARIDV1NJQAFIAXABggELCP___________wGYAQI&tfu=CmhDalJJTmpsQlRISmxiREJ0VmxsQlMyZ3dObEZDUnkwdExTMHRMUzB0TFMxNWJHOW9OMEZCUVVGQlIzTlZlVUZ2UkZZNFgydEJFZ1ZLVVRNNE9Sb0tDTVVyRUFJYUExVlRSRGdjY01VchICCAAiAwoBMA&hl=en&curr=USD" }
    : { date: "2027-07-06", route: "BNE–SYD", price: 57, airline: "Jetstar JQ811 nonstop (7:00 AM–8:40 AM, Booking.com)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAho_EgoyMDI3LTA3LTA2Ih8KA0JORRIKMjAyNy0wNy0wNhoDU1lEKgJKUTIDODExagcIARIDQk5FcgcIARIDU1lEQAFIAXABggELCP___________wGYAQI&tfu=CmhDalJJVmtKNVZUTlFiRWwyZGsxQlRETmhSRUZDUnkwdExTMHRMWFozYkcweU1TMXVNVUZCUVVGQlIzTlZiVEIzUzNGT1FYTkJFZ1ZLVVRneE1Sb0tDSkFzRUFJYUExVlRSRGdjY0pBcxIGCAAgAigBIgMKATA&hl=en&curr=USD" };
  const c = SYD_VLI[sydVli] || { price: 245, est: true, airline: "Virgin Australia / Jetstar (est. — click to check live)", url: gfOneWay("SYD", "VLI", sydVli) };
  const d = VLI_NAN[vliNan] || { price: 125, est: true, airline: "Fiji Airways (Fiji Link) nonstop (est. — click to check live)", url: gfOneWay("VLI", "NAN", vliNan) };

  const candidates = [];

  // Candidate 1: Fiji Airways Open-Jaw (LAX->BNE + NAN->LAX) + NYC<->SoCal
  const jawKey = `${dep}|${home}`;
  const jaw = FIJI_JAW[jawKey] || {
    price: home >= "2027-07-16" ? 1050 : 940,
    est: true,
    airline: "Fiji Airways LAX–NAN–BNE / NAN–LAX open-jaw (est. — check multi-city)",
    url: `https://www.google.com/travel/flights?hl=en&curr=USD&q=${encodeURIComponent(`multi city flights LAX to BNE ${dep} and NAN to LAX ${home}`)}`,
  };
  const outNyc = NYC_LAX[dep] || { price: 195, est: true, airline: "Nonstop NYC–LAX (est.)", url: gfOneWay("NYC", "LAX", dep) };
  const retLax = LAX_NYC[home] || { price: 199, est: true, airline: "Nonstop LAX–NYC (est.)", url: gfOneWay("LAX", "NYC", home) };
  const retSna = allowSna && SNA_NYC[home] ? SNA_NYC[home] : null;
  const useSna = retSna && (retSna.price + retSna.transit < retLax.price);

  // Check if AA JFK<->LAX RT ($387) beats two one-ways on Jun 22 -> Jul 15
  const useAaRt = !useSna && dep === "2027-06-22" && home === "2027-07-15" && 387 >= 0 && (outNyc.price + retLax.price >= 387);
  const jawLegs = [];
  if (useAaRt) {
    jawLegs.push({ date: dep, route: "JFK↔LAX", price: 387, airline: "American AA1/AA28 nonstop round trip (direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAhpDEgoyMDI3LTA2LTIyIh0KA0pGSxIKMjAyNy0wNi0yMhoDTEFYKgJBQTIBMWoNCAISCS9tLzAyXzI4NnIHCAESA0xBWBpEEgoyMDI3LTA3LTE1Ih4KA0xBWBIKMjAyNy0wNy0xNRoDSkZLKgJBQTICMjhqBwgBEgNMQVhyDQgCEgkvbS8wMl8yODZAAUgBcAGCAQsI____________AZgBAQ&tfu=CmxDalJJWkZWTVZYcGtTblpZVTBsQlRIbFRMVUZDUnkwdExTMHRMWFowYlhveU5pMXVNVUZCUVVGQlIzTlZhWFpOUzNaWU9GbEJFZ1JCUVRJNEdnc0ltSzRDRUFJYUExVlRSRGdjY0ppdUFnPT0SBggAIAIoASIDCgEx&hl=en&curr=USD" });
  } else {
    jawLegs.push({ date: dep, route: "NYC–LAX", price: outNyc.price, est: outNyc.est, airline: outNyc.airline, url: outNyc.url });
  }
  jawLegs.push({ date: dep, route: "LAX–NAN–BNE", price: jaw.price, est: jaw.est, airline: jaw.airline + " (covers return NAN–LAX)", url: jaw.url });
  jawLegs.push(bneSyd);
  jawLegs.push({ date: sydVli, route: "SYD–VLI", price: c.price, est: c.est, airline: c.airline, url: c.url });
  jawLegs.push({ date: vliNan, route: "VLI–NAN", price: d.price, est: d.est, airline: d.airline, url: d.url });
  jawLegs.push({ date: home, route: "NAN–LAX", price: 0, included: true, airline: "Fiji Airways FJ810 nonstop (9:40 PM–1:05 PM, included in open-jaw)", url: jaw.url });
  if (useSna) {
    jawLegs.push({ date: home, route: "LAX→SNA", price: retSna.transit, mode: "transit", airline: "LA Metro ($1.75) + Metrolink OC Line ($10.75, free OCTA Bus 59)", url: "https://metrolinktrains.com/ticketsOverview/where-to-buy/fares/" });
    jawLegs.push({ date: home, route: "SNA–PDX–EWR", price: retSna.price, airline: retSna.airline, url: retSna.url });
  } else if (useAaRt) {
    jawLegs.push({ date: home, route: "LAX–JFK", price: 0, included: true, airline: "American AA28 nonstop (3:15 PM–11:53 PM, included in JFK↔LAX RT)", url: jawLegs[0].url });
  } else {
    jawLegs.push({ date: home, route: "LAX–NYC", price: retLax.price, est: retLax.est, airline: retLax.airline, url: retLax.url });
  }
  candidates.push({ name: "Fiji Airways Open-Jaw via LAX", legs: jawLegs });

  // Candidate 2: Separate One-Ways (NYC->LAX + LAX->BNE + NAN->AKL->NYC)
  const laxBne = LAX_BNE[dep] || { price: 515, est: true, airline: "Qantas QF16 nonstop (est.)", url: gfOneWay("LAX", "BNE", dep) };
  const nanNyc = NAN_NYC[home] || { price: 865, est: true, airline: "Air New Zealand via AKL (est.)", url: gfOneWay("NAN", "NYC", home) };
  candidates.push({
    name: "Separate One-Ways (Qantas + Air NZ)",
    legs: [
      { date: dep, route: "NYC–LAX", price: outNyc.price, est: outNyc.est, airline: outNyc.airline, url: outNyc.url },
      { date: dep, route: "LAX–BNE", price: laxBne.price, est: laxBne.est, airline: laxBne.airline, url: laxBne.url },
      bneSyd,
      { date: sydVli, route: "SYD–VLI", price: c.price, est: c.est, airline: c.airline, url: c.url },
      { date: vliNan, route: "VLI–NAN", price: d.price, est: d.est, airline: d.airline, url: d.url },
      { date: home, route: "NAN–AKL–NYC", price: nanNyc.price, est: nanNyc.est, airline: nanNyc.airline, url: nanNyc.url },
    ],
  });

  return candidates;
}

function buildWithoutFiji(state) {
  const { dep, sydVli, home, allowWsi } = state;
  const bneSyd = allowWsi
    ? { date: "2027-07-06", route: "BNE–WSI", price: 56, airline: "Jetstar JQ389 nonstop (4:25 PM–6:05 PM, direct)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAho_EgoyMDI3LTA3LTA2Ih8KA0JORRIKMjAyNy0wNy0wNhoDV1NJKgJKUTIDMzg5agcIARIDQk5FcgcIARIDV1NJQAFIAXABggELCP___________wGYAQI&tfu=CmhDalJJTmpsQlRISmxiREJ0VmxsQlMyZ3dObEZDUnkwdExTMHRMUzB0TFMxNWJHOW9OMEZCUVVGQlIzTlZlVUZ2UkZZNFgydEJFZ1ZLVVRNNE9Sb0tDTVVyRUFJYUExVlRSRGdjY01VchICCAAiAwoBMA&hl=en&curr=USD" }
    : { date: "2027-07-06", route: "BNE–SYD", price: 57, airline: "Jetstar JQ811 nonstop (7:00 AM–8:40 AM, Booking.com)", url: "https://www.google.com/travel/flights/booking?tfs=CBwQAho_EgoyMDI3LTA3LTA2Ih8KA0JORRIKMjAyNy0wNy0wNhoDU1lEKgJKUTIDODExagcIARIDQk5FcgcIARIDU1lEQAFIAXABggELCP___________wGYAQI&tfu=CmhDalJJVmtKNVZUTlFiRWwyZGsxQlRETmhSRUZDUnkwdExTMHRMWFozYkcweU1TMXVNVUZCUVVGQlIzTlZiVEIzUzNGT1FYTkJFZ1ZLVVRneE1Sb0tDSkFzRUFJYUExVlRSRGdjY0pBcxIGCAAgAigBIgMKATA&hl=en&curr=USD" };
  const c = SYD_VLI[sydVli] || { price: 245, est: true, airline: "Virgin Australia / Jetstar (est. — click to check live)", url: gfOneWay("SYD", "VLI", sydVli) };
  const vliBneDate = dayDiff(sydVli, home) >= 1 ? addDays(home, -1) : home;
  const vliBne = VLI_BNE[vliBneDate] || { price: 255, est: true, airline: "Qantas QF354 / Virgin Australia nonstop (est.)", url: gfOneWay("VLI", "BNE", vliBneDate) };
  const rtKey = `${dep}|${home}`;
  const rt = NYC_BNE_RT[rtKey] || { price: 1240, est: true, airline: "Air Canada / Qantas NYC↔BNE round trip (est.)", url: gfRoundTrip("NYC", "BNE", dep, home) };

  return [{
    name: "NYC↔BNE Round Trip (Fiji Skipped)",
    legs: [
      { date: dep, route: "NYC↔BNE", price: rt.price, est: rt.est, airline: rt.airline, url: rt.url },
      bneSyd,
      { date: sydVli, route: "SYD–VLI", price: c.price, est: c.est, airline: c.airline, url: c.url },
      { date: vliBneDate, route: "VLI–BNE", price: vliBne.price, est: vliBne.est, airline: vliBne.airline, url: vliBne.url },
      { date: home, route: "BNE–NYC", price: 0, included: true, airline: "Return half of NYC↔BNE round trip", url: rt.url },
    ],
  }];
}

function summarizeCandidate(cand) {
  const total = Math.round(cand.legs.reduce((s, l) => s + (l.price || 0), 0) * 100) / 100;
  const hasEst = cand.legs.some((l) => l.est);
  return { ...cand, total, hasEst };
}

function findClosestEntries(data, state) {
  if (!data?.results) return [];
  const scored = [];
  for (const r of data.results) {
    if (r.status === "withdrawn") continue;
    const segs = segmentsOf(r);
    if (!segs.length) continue;
    const dep = segs[0].date;
    if (!dep || dep < "2027-06-18") continue;
    const fiji = visitsFiji(segs);
    if (state.fiji && !fiji) continue;
    const sydOut = segs.find((s) => cityOf(s.from) === "SYD" && (cityOf(s.to) === "VLI" || cityOf(s.to) === "NAN"))?.date;
    const lastSeg = segs[segs.length - 1];
    const retDate = lastSeg?.date;
    let diff = Math.abs(dayDiff(state.dep, dep));
    if (sydOut) diff += Math.abs(dayDiff(state.sydVli, sydOut));
    if (retDate) diff += Math.abs(dayDiff(state.home, retDate));
    scored.push({ entry: r, diff, dep, sydOut, retDate, fiji });
  }
  scored.sort((a, b) => a.diff - b.diff || a.entry.total - b.entry.total);
  const seen = new Set();
  const top = [];
  for (const x of scored) {
    if (seen.has(x.entry.id)) continue;
    seen.add(x.entry.id);
    top.push(x);
    if (top.length >= 2) break;
  }
  return top;
}

export function initPlanner({ root, getData, esc, money, fmtDate }) {
  const state = { ...PRESETS[0].state, activeStep: "sydVli" };

  function clampDates() {
    if (state.dep < "2027-06-18") state.dep = "2027-06-18";
    if (state.dep > "2027-06-25") state.dep = "2027-06-25";
    if (state.sydVli < "2027-07-09") state.sydVli = "2027-07-09";
    if (state.sydVli > "2027-07-16") state.sydVli = "2027-07-16";
    if (state.vliNan < state.sydVli) state.vliNan = state.sydVli;
    if (state.vliNan > "2027-07-17") state.vliNan = "2027-07-17";
    const minHome = state.fiji ? state.vliNan : addDays(state.sydVli, 1);
    if (state.home < minHome) state.home = minHome;
    if (state.home > "2027-07-18") state.home = "2027-07-18";
  }

  function renderMonth(year, monthIndex, minDate, maxDate) {
    const first = new Date(Date.UTC(year, monthIndex, 1));
    const monthName = first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    const startDow = first.getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    let cells = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => `<div class="cal-dow">${d}</div>`).join("");
    for (let i = 0; i < startDow; i++) cells += `<div class="cal-empty"></div>`;

    const bneArr = addDays(state.dep, 2);
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const inWindow = iso >= minDate && iso <= maxDate;
      let selectable = false;
      if (state.activeStep === "dep") selectable = iso >= "2027-06-18" && iso <= "2027-06-25";
      else if (state.activeStep === "sydVli") selectable = iso >= "2027-07-09" && iso <= "2027-07-16";
      else if (state.activeStep === "vliNan") selectable = state.fiji && iso >= state.sydVli && iso <= "2027-07-17";
      else if (state.activeStep === "home") selectable = iso >= (state.fiji ? state.vliNan : addDays(state.sydVli, 1)) && iso <= "2027-07-18";

      const cls = ["cal-day"];
      let tag = "";
      if (!inWindow) cls.push("out");
      if (selectable) cls.push("can");
      if (iso > bneArr && iso < "2027-07-06") cls.push("stay-bne");
      if (iso > "2027-07-06" && iso < state.sydVli) cls.push("stay-syd");
      if (iso > state.sydVli && iso < (state.fiji ? state.vliNan : state.home)) cls.push("stay-vli");
      if (state.fiji && iso > state.vliNan && iso < state.home) cls.push("stay-nan");

      if (iso === state.dep) { cls.push("pin", "pin-dep"); tag = "NYC"; }
      else if (iso === "2027-07-06") { cls.push("pin", "pin-fix"); tag = "SYD"; }
      else if (iso === state.sydVli) { cls.push("pin", "pin-vli"); tag = "VLI"; }
      else if (state.fiji && iso === state.vliNan) { cls.push("pin", "pin-nan"); tag = "NAN"; }
      else if (iso === state.home) { cls.push("pin", "pin-home"); tag = "HOME"; }

      cells += `<button type="button" class="${cls.join(" ")}" data-date="${iso}" ${selectable ? "" : "disabled"} title="${esc(iso)}"><span>${day}</span>${tag ? `<em>${tag}</em>` : ""}</button>`;
    }
    return `<div class="cal-month"><div class="cal-title">${esc(monthName)}</div><div class="cal-grid">${cells}</div></div>`;
  }

  function render() {
    clampDates();
    const candidates = (state.fiji ? buildWithFiji(state) : buildWithoutFiji(state)).map(summarizeCandidate).sort((a, b) => a.total - b.total);
    const best = candidates[0];
    const vliNights = state.fiji ? Math.max(0, dayDiff(state.sydVli, state.vliNan)) : Math.max(0, dayDiff(state.sydVli, state.home) - 1);
    const nanNights = state.fiji ? Math.max(0, dayDiff(state.vliNan, state.home)) : 0;
    const islandNights = vliNights + nanNights;
    const sydNights = Math.max(0, dayDiff("2027-07-06", state.sydVli));
    const bneNights = Math.max(0, dayDiff(addDays(state.dep, 2), "2027-07-06"));

    const closest = findClosestEntries(getData(), state);

    const steps = [
      { id: "dep", label: "1. Leave NYC", val: fmtDate(state.dep), cls: "pin-dep" },
      { id: "sydVli", label: "2. Sydney → Vanuatu", val: fmtDate(state.sydVli), cls: "pin-vli" },
      ...(state.fiji ? [{ id: "vliNan", label: "3. Vanuatu → Fiji", val: fmtDate(state.vliNan), cls: "pin-nan" }] : []),
      { id: "home", label: state.fiji ? "4. Fly Home" : "3. Fly Home", val: fmtDate(state.home), cls: "pin-home" },
    ];

    root.innerHTML = `
      <div class="card planner">
        <div class="pl-head">
          <div>
            <div class="label" style="font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em">Interactive Trip Planner</div>
            <p class="sub" style="margin:2px 0 0;font-size:13.5px">Pick your dates on the calendar to build the cheapest itinerary (fixed: BNE→SYD Tue Jul 6, home by Mon Jul 19 noon).</p>
          </div>
          <div class="pl-presets">
            ${PRESETS.map((p) => `<button type="button" class="btn small ghost" data-preset="${p.id}">${esc(p.label)}</button>`).join("")}
          </div>
        </div>

        <div class="pl-steps" role="tablist">
          ${steps.map((s) => `<button type="button" class="pl-step ${s.cls}${state.activeStep === s.id ? " active" : ""}" data-step="${s.id}"><small>${esc(s.label)}</small><b>${esc(s.val)}</b></button>`).join("")}
          <div class="pl-opts">
            <label><input type="checkbox" data-opt="fiji" ${state.fiji ? "checked" : ""}> Include Fiji</label>
            <label><input type="checkbox" data-opt="allowSna" ${state.allowSna ? "checked" : ""}> Allow LAX→SNA transfer</label>
            <label><input type="checkbox" data-opt="allowWsi" ${state.allowWsi ? "checked" : ""}> Allow Western Sydney (WSI)</label>
          </div>
        </div>

        <div class="pl-body">
          <div class="cal-wrap">
            ${renderMonth(2027, 5, "2027-06-18", "2027-06-30")}
            ${renderMonth(2027, 6, "2027-07-01", "2027-07-19")}
          </div>

          <div class="pl-result">
            <div class="pl-total-bar">
              <div>
                <div class="pl-price">${best.hasEst ? "~" : ""}${money(best.total)}</div>
                <div class="meta">${esc(best.name)}${best.hasEst ? " · includes est. legs (click links to check live)" : " · all legs live-verified Dec 5"}</div>
              </div>
              <div class="pl-nights">
                <span class="badge">${bneNights}n Brisbane</span>
                <span class="badge">${sydNights}n Sydney</span>
                <span class="badge ok"><b>${islandNights}n islands</b> (${vliNights}n VLI${state.fiji ? ` + ${nanNights}n Fiji` : ""})</span>
              </div>
            </div>

            <ol class="pl-legs">
              ${best.legs.map((l) => `
                <li>
                  <span class="pr">${l.included ? "incl." : (l.est ? "~" : "") + money(l.price)}</span>
                  <div>
                    <b>${esc(l.route)}</b> · ${esc(fmtDate(l.date))}
                    ${l.est ? `<span class="chk unclear">est.</span>` : `<span class="chk met">verified</span>`}
                    <div class="air">${esc(l.airline)}</div>
                    <div class="meta"><a href="${esc(l.url)}" target="_blank" rel="noopener nofollow">Check / book fare ↗</a></div>
                  </div>
                </li>`).join("")}
            </ol>

            ${closest.length ? `
              <div class="pl-match">
                <span class="meta">Closest leaderboard ${closest.length === 1 ? "entry" : "entries"}:</span>
                ${closest.map((c) => `<span class="chk">${esc(c.entry.agent)} ${money(c.entry.total)} (${c.diff === 0 ? "exact dates" : `±${c.diff}d`})</span>`).join("")}
              </div>` : ""}
          </div>
        </div>
      </div>`;
  }

  root.addEventListener("click", (ev) => {
    const presetBtn = ev.target.closest("button[data-preset]");
    if (presetBtn) {
      const p = PRESETS.find((x) => x.id === presetBtn.dataset.preset);
      if (p) { Object.assign(state, p.state); render(); }
      return;
    }
    const stepBtn = ev.target.closest("button[data-step]");
    if (stepBtn) {
      state.activeStep = stepBtn.dataset.step;
      render();
      return;
    }
    const dayBtn = ev.target.closest("button[data-date]");
    if (dayBtn && !dayBtn.disabled) {
      const iso = dayBtn.dataset.date;
      state[state.activeStep] = iso;
      if (state.activeStep === "dep") state.activeStep = "sydVli";
      else if (state.activeStep === "sydVli") state.activeStep = state.fiji ? "vliNan" : "home";
      else if (state.activeStep === "vliNan") state.activeStep = "home";
      render();
    }
  });

  root.addEventListener("change", (ev) => {
    const cb = ev.target.closest("input[data-opt]");
    if (!cb) return;
    state[cb.dataset.opt] = cb.checked;
    if (!state.fiji && state.activeStep === "vliNan") state.activeStep = "home";
    render();
  });

  return { render };
}
