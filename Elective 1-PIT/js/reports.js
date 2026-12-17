/**
 * Daily Overview and Weekly Summary report calculations and export formatting.
 */

import { toLocalDateKey } from "./tasks.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Converts an ISO timestamp string to a local YYYY-MM-DD key, or null.
 * @param {string | null | undefined} isoStr
 * @returns {string | null}
 */
function isoToLocalDateKey(isoStr) {
  if (!isoStr || typeof isoStr !== "string") return null;
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalDateKey(parsed);
}

/**
 * Computes the Daily Overview summary for the current local date.
 * @param {Array<object>} tasks
 * @param {Array<object>} decisionLog
 * @param {Date} now
 */
export function buildDailySummary(tasks = [], decisionLog = [], now = new Date()) {
  const todayKey = toLocalDateKey(now);

  const completedToday = tasks.filter(
    (t) => t.status === "completed" && isoToLocalDateKey(t.completedAt) === todayKey
  );
  const createdToday = tasks.filter(
    (t) => isoToLocalDateKey(t.createdAt) === todayKey
  );

  const completedMinutesToday = completedToday.reduce(
    (sum, t) => sum + (Number(t.estimatedMinutes) || 0),
    0
  );

  const pending = tasks.filter((t) => t.status === "pending");
  const pendingDueToday = pending.filter((t) => t.dueDate === todayKey);
  const overdueTasks = pending.filter((t) => Boolean(t.dueDate) && t.dueDate < todayKey);

  const decisionsToday = (decisionLog || []).filter(
    (entry) => isoToLocalDateKey(entry.timestamp) === todayKey
  );

  const decisionCounts = {
    accepted: decisionsToday.filter((d) => d.action === "accepted").length,
    modified: decisionsToday.filter((d) => d.action === "modified").length,
    rejected: decisionsToday.filter((d) => d.action === "rejected").length,
  };

  return {
    dateKey: todayKey,
    completedToday,
    completedCount: completedToday.length,
    createdCount: createdToday.length,
    completedMinutesToday,
    pendingCount: pending.length,
    pendingDueTodayCount: pendingDueToday.length,
    overdueCount: overdueTasks.length,
    decisionCounts,
  };
}

/**
 * Computes a rolling 7-day Weekly Summary with daily bar-chart buckets.
 * @param {Array<object>} tasks
 * @param {Date} now
 */
export function buildWeeklySummary(tasks = [], now = new Date()) {
  const days = [];
  const dayMap = new Map();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * DAY_MS);
    const key = toLocalDateKey(d);
    const bucket = {
      dateKey: key,
      label: SHORT_WEEKDAYS[d.getDay()],
      isToday: offset === 0,
      completedCount: 0,
      completedMinutes: 0,
    };
    days.push(bucket);
    dayMap.set(key, bucket);
  }

  for (const task of tasks) {
    if (task.status !== "completed") continue;
    const completedKey = isoToLocalDateKey(task.completedAt);
    if (completedKey && dayMap.has(completedKey)) {
      const bucket = dayMap.get(completedKey);
      bucket.completedCount += 1;
      bucket.completedMinutes += Number(task.estimatedMinutes) || 0;
    }
  }

  const totalCompletedWeek = days.reduce((sum, d) => sum + d.completedCount, 0);
  const totalMinutesWeek = days.reduce((sum, d) => sum + d.completedMinutes, 0);
  const maxDailyCompleted = Math.max(1, ...days.map((d) => d.completedCount));

  let bestDay = null;
  for (const d of days) {
    if (d.completedCount > 0 && (!bestDay || d.completedCount > bestDay.completedCount)) {
      bestDay = d;
    }
  }

  const pending = tasks.filter((t) => t.status === "pending");
  const highPriorityPending = pending.filter((t) => t.priority === "high").length;

  const completedWithDue = tasks.filter(
    (t) => t.status === "completed" && Boolean(t.dueDate) && Boolean(t.completedAt)
  );
  const onTimeCount = completedWithDue.filter((t) => {
    const doneKey = isoToLocalDateKey(t.completedAt);
    return doneKey !== null && doneKey <= t.dueDate.slice(0, 10);
  }).length;
  const onTimeRate =
    completedWithDue.length > 0
      ? Math.round((onTimeCount / completedWithDue.length) * 100)
      : null;

  return {
    days,
    totalCompletedWeek,
    totalMinutesWeek,
    maxDailyCompleted,
    bestDay,
    remainingBacklog: pending.length,
    highPriorityPending,
    onTimeRate,
  };
}

/**
 * Formats Daily + Weekly summary into a clean plain-text report for clipboard export.
 * @param {object} daily
 * @param {object} weekly
 * @param {string} profileName
 * @returns {string}
 */
export function formatSummaryText(daily, weekly, profileName = "User") {
  const lines = [
    `Smart To-Do List — Summary Report (${daily.dateKey})`,
    `Profile: ${profileName}`,
    "",
    "DAILY OVERVIEW",
    `- Completed today: ${daily.completedCount} task(s) (${daily.completedMinutesToday} min logged)`,
    `- Created today: ${daily.createdCount} task(s)`,
    `- Pending total: ${daily.pendingCount} (${daily.pendingDueTodayCount} due today, ${daily.overdueCount} overdue)`,
    `- AI Suggestion Decisions today: ${daily.decisionCounts.accepted} accepted, ${daily.decisionCounts.modified} modified, ${daily.decisionCounts.rejected} rejected`,
    "",
    "WEEKLY SUMMARY (Last 7 Days)",
    `- Completed this week: ${weekly.totalCompletedWeek} task(s) (${weekly.totalMinutesWeek} min)`,
    `- Remaining backlog: ${weekly.remainingBacklog} (${weekly.highPriorityPending} high priority)`,
    weekly.onTimeRate !== null
      ? `- Deadline adherence: ${weekly.onTimeRate}% completed on or before due date`
      : "- Deadline adherence: N/A (no dated tasks completed yet)",
    "",
    "Daily Breakdown:",
    ...weekly.days.map(
      (d) => `  ${d.label} (${d.dateKey}): ${d.completedCount} completed`
    ),
  ];

  if (daily.completedToday.length > 0) {
    lines.push("", "Completed Today:");
    for (const task of daily.completedToday) {
      lines.push(`  [x] ${task.title}`);
    }
  }

  return lines.join("\n");
}
