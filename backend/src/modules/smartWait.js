// Member work area - Required smart feature.
import { estimateWait } from './waitTime.js';

const MS_PER_MINUTE = 60000;

// Three intervals is the smallest sample where a median means more than the
// most recent serve. Below that the configured duration is the honest answer.
const MIN_USABLE_INTERVALS = 3;

function timestamp(value) {
  const parsed = Date.parse(value);

  return Number.isNaN(parsed) ? null : parsed;
}

// The gap between two consecutive serves only measures how fast the service
// works when the next customer was already waiting. If they joined after the
// previous customer left, the gap is idle time and would inflate the estimate.
function usableIntervals(servedHistory) {
  const records = servedHistory
    .map((record) => ({
      id: Number(record.id),
      joinedAt: timestamp(record.joinedAt),
      endedAt: timestamp(record.endedAt),
    }))
    .filter((record) => record.endedAt !== null)
    .sort((a, b) => a.endedAt - b.endedAt || a.id - b.id);

  const intervals = [];

  for (let index = 1; index < records.length; index += 1) {
    const previous = records[index - 1];
    const next = records[index];

    if (next.joinedAt === null || next.joinedAt > previous.endedAt) continue;

    const minutes = (next.endedAt - previous.endedAt) / MS_PER_MINUTE;

    if (minutes > 0) intervals.push(minutes);
  }

  return intervals;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

export function estimateSmartWait(position, expectedDuration, servedHistory = []) {
  const fallback = estimateWait(position, expectedDuration);
  const intervals = usableIntervals(servedHistory);

  if (intervals.length < MIN_USABLE_INTERVALS) return fallback;

  return Math.ceil((position - 1) * median(intervals));
}
