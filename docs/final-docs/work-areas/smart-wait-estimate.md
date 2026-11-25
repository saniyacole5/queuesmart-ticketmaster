# Required smart feature

Improve the queue wait estimate using past activity for the same service. Customers use the estimate to decide whether to join and to see how their wait changes as the line moves.

## Implementation

- Find the median time between recent consecutive **Serve Next** actions for the service, using only intervals where the next customer was already waiting when the previous customer was served. Multiply that time by the number of people ahead.
- Fall back to the configured duration per person when the service has too little usable history.
- Pass the result through the existing `estimatedWait` field so the Join Queue and Queue Status screens use the same calculation.

Start with `backend/src/modules/waitTime.js`, `backend/src/modules/queueView.js`, `backend/src/repositories/queues.repo.js`, and the service views in `backend/src/app.js`.

## Completion checks

- [x] Tests cover a service with usable history, an idle gap between customers, the configured-duration fallback, and a customer at the front of the line.
- [x] The estimate updates when the administrator serves someone ahead of the demo customer.
- [x] The demo explanation identifies what past data is used, how the estimate reaches the customer’s screen, and how it helps the customer.

## Demo explanation

**What past data is used.** For the demonstrated service only, the last 21 records in
`history` with outcome `Served` and a recorded `ended_at`. Consecutive records give the
gap between two **Serve Next** actions. A gap counts only when the later customer had
already joined before the earlier customer was served — otherwise the service was idle
rather than slow, and counting it would overstate the wait. The estimate is the median of
those gaps multiplied by the number of people ahead. With fewer than three usable gaps
there is not enough evidence, so the service's configured duration per person is used.

**How it reaches the customer's screen.** `waitHistory.repo.js` reads the records on the
caller's connection. `queues.repo.js` passes them through `queueView.js` for people already
in line, and `services.repo.js` passes them through `app.js` for the "new arrival" figure on
Join Queue. Both call the same `estimateSmartWait`, so one calculation feeds every screen
through the existing `estimatedWait` field — no frontend change was required. The served
history itself is stripped in `app.js` and never sent to the browser.

**How it helps the customer.** A service configured at five minutes per person that is
actually running at three gives a customer two places back a six-minute estimate instead of
ten, and three minutes once the administrator serves one person ahead. The customer decides
whether to join on how the line is really moving today, not on a static setting, and the
median keeps one unusually long appointment from distorting everyone's estimate.

## Verification

| Command | Result |
| --- | --- |
| `npm test` | 126 pass, 0 fail (the MySQL test skips without `QUEUESMART_DB_TESTS=1`) |
| `npm run test:db` | 192 pass, 0 fail against disposable local MySQL 8.4 |
| `npm run coverage:db` | 98.67% lines overall; `smartWait.js`, `waitHistory.repo.js`, `waitTime.js`, `queueView.js` at 100% |

`test/final-smart-wait.test.js` covers the median case, an even sample count, idle gaps,
zero-length and invalid timestamps, the under-three-samples fallback, the customer at the
front, and unsorted input. Its MySQL test seeds a three-minute pace, asserts six minutes for
the demo customer, serves one person ahead, and asserts three.

For rehearsal, seed a service with a typical three-minute pace and a five-minute configured duration. With two people ahead, the estimate should show about six minutes, then about three after one serve.
