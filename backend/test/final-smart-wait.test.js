import test from "node:test";
import assert from "node:assert/strict";
import { estimateSmartWait } from "../src/modules/smartWait.js";

// History records carry the shape returned by historyRow: ISO timestamps for
// joinedAt and endedAt. Times below are same-day UTC so the gaps read plainly.
const DAY = "2026-11-20T";

function at(time) {
  return /^\d{2}:\d{2}$/.test(String(time)) ? `${DAY}${time}:00.000Z` : time;
}

function served(id, joinedAt, endedAt) {
  return {
    id,
    userId: id,
    serviceId: 1,
    serviceName: "Box Office",
    joinedAt: at(joinedAt),
    endedAt: at(endedAt),
    outcome: "Served",
  };
}

// A steady three-minute pace: each customer was already waiting when the
// previous one was served, so every interval counts.
const STEADY_PACE = [
  served(1, "09:50", "10:00"),
  served(2, "09:55", "10:03"),
  served(3, "09:58", "10:06"),
  served(4, "10:00", "10:09"),
];

test("smart wait scaffold preserves the configured-duration fallback", () => {
  assert.equal(estimateSmartWait(3, 5), 10);
  assert.equal(estimateSmartWait(1, 5), 0);
  assert.throws(() => estimateSmartWait(0, 5), RangeError);
});

test("SMART-1/2: a three-minute median with two people ahead yields six minutes", () => {
  assert.equal(estimateSmartWait(3, 5, STEADY_PACE), 6);
});

test("SMART-2: the customer at the front of the line still waits zero", () => {
  assert.equal(estimateSmartWait(1, 5, STEADY_PACE), 0);
});

test("SMART-2: an even number of intervals averages the middle two and rounds up", () => {
  const quickeningPace = [
    served(1, "09:50", "10:00"),
    served(2, "09:51", "10:02"), // 2 minutes
    served(3, "09:52", "10:05"), // 3 minutes
    served(4, "09:53", "10:09"), // 4 minutes
    served(5, "09:54", "10:14"), // 5 minutes
  ];

  // Median of [2, 3, 4, 5] is 3.5, and two people ahead rounds 7 up from 7.0.
  assert.equal(estimateSmartWait(3, 5, quickeningPace), 7);
});

test("SMART-1: ignore idle gaps, non-positive intervals, and invalid timestamps", () => {
  const withIdleGaps = [
    served(1, "09:50", "10:00"),
    served(2, "09:55", "10:03"), // usable: 3 minutes
    served(3, "10:30", "10:34"), // joined after 10:03, so the service sat idle
    served(4, "10:31", "10:37"), // usable: 3 minutes
    served(5, "11:00", "11:05"), // joined after 10:37, idle again
  ];

  // Counting the idle gaps would give a median of 15.5 and an estimate of 31.
  assert.equal(estimateSmartWait(3, 5, withIdleGaps), 10);

  const noisy = [
    served(1, "09:50", "10:00"),
    served(2, "09:55", "10:00"), // same endedAt: a zero-minute interval
    served(3, "09:56", "10:03"), // usable: 3 minutes
    served(4, "09:57", null), // never ended, so it cannot anchor an interval
    served(5, "not-a-timestamp", "10:06"), // joinedAt cannot prove they waited
    served(6, "10:00", "10:09"), // usable: 3 minutes
  ];

  assert.equal(estimateSmartWait(3, 5, noisy), 10);
});

test("SMART-2: fewer than three usable intervals uses configured duration", () => {
  assert.equal(estimateSmartWait(3, 5, STEADY_PACE.slice(0, 3)), 10);
  assert.equal(estimateSmartWait(3, 5, STEADY_PACE.slice(0, 1)), 10);
  assert.equal(estimateSmartWait(3, 5, []), 10);
});

test("SMART-1: newest-first history from the repository sorts without mutating", () => {
  // listRecentServed orders by ended_at DESC, so the caller hands us a
  // reversed array and must get it back untouched.
  const newestFirst = [...STEADY_PACE].reverse();
  const before = structuredClone(newestFirst);

  assert.equal(estimateSmartWait(3, 5, newestFirst), 6);
  assert.deepEqual(newestFirst, before);
});

test.todo("SMART-3: service lists and current queue use the same estimate from real MySQL history");
