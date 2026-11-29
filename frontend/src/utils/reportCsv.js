// Member work area - Admin report screen and CSV export.
export function escapeCsvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);
  // Spreadsheet applications may evaluate user-supplied text as a formula.
  if (typeof value === "string" && /^[=+\-@\t\r\n]/.test(text)) {
    text = "'" + text;
  }
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function buildReportCsv(report) {
  if (!report) {
    throw new Error("Generate a report before downloading CSV.");
  }

  const rows = [
    ["QueueSmart Report"],
    ["Generated at", report.generatedAt],
    [],

    ["Queue usage totals"],
    ["Served visits", report.totals.servedVisits],
    ["Customers served", report.totals.distinctCustomersServed],
    ["Average wait (minutes)", report.totals.averageWaitMinutes],
    [],

    ["Customers"],
    ["Customer", "Email", "Participations"],
    ...report.customers.map((customer) => [
      customer.name,
      customer.email,
      customer.participationCount,
    ]),
    [],

    ["Services and queue activity"],
    [
      "Service",
      "Details",
      "Queue",
      "Waiting",
      "Visits",
      "Served visits",
      "Customers served",
      "Average wait (minutes)",
    ],
    ...report.services.map((service) => [
      service.name,
      service.description,
      service.isOpen ? "Open" : "Closed",
      service.waitingCount,
      service.participationCount,
      service.servedVisits,
      service.distinctCustomersServed,
      service.averageWaitMinutes,
    ]),
    [],

    ["Participation history"],
    [
      "Customer",
      "Service",
      "Joined",
      "Ended",
      "Outcome",
      "Wait (minutes)",
    ],
    ...report.participations.map((visit) => [
      visit.customerName,
      visit.serviceName,
      visit.joinedAt,
      visit.endedAt ?? "Waiting",
      visit.outcome,
      visit.waitMinutes,
    ]),
  ];

  return rows
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}
