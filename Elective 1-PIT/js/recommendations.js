/**
 * Adaptive, multi-factor rules-based recommendation models.
 * Uses distinct scoring models for Structured Planner vs. Flexible Adapter
 * and adapts to the user's recorded Decision Log without ever auto-applying changes.
 */

import { generateId, getCompletionAttitude, toLocalDateKey } from "./tasks.js";
import { isRecommendationEngineEnabled, USER_TYPE_IDS } from "./userModels.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

/**
 * Resolves the active time-of-day bucket from preferences or local clock.
 * @param {object} preferences
 * @param {Date} now
 * @returns {"morning" | "afternoon" | "evening"}
 */
export function resolveTimeOfDay(preferences = {}, now = new Date()) {
  const override = preferences.timeOfDayOverride;
  if (override === "morning" || override === "afternoon" || override === "evening") {
    return override;
  }
  const hour = now.getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

function addDaysToDateKey(dateStr, days, now = new Date()) {
  const base =
    typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? new Date(`${dateStr}T12:00:00`)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  base.setDate(base.getDate() + days);
  return toLocalDateKey(base);
}

function daysSince(isoStr, now = new Date()) {
  if (!isoStr) return 0;
  const parsed = Date.parse(isoStr);
  if (Number.isNaN(parsed)) return 0;
  return Math.floor((now.getTime() - parsed) / DAY_MS);
}

function daysUntilDateKey(dateStr, todayKey) {
  if (!dateStr) return 999;
  const a = Date.parse(`${todayKey}T00:00:00`);
  const b = Date.parse(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.round((b - a) / DAY_MS);
}

function isSuppressed(recState, now) {
  if (!recState || typeof recState !== "object") return false;
  if (
    recState.status !== "dismissed" &&
    recState.status !== "resolved" &&
    recState.status !== "snoozed"
  ) {
    return false;
  }
  if (recState.until) {
    const untilMs = Date.parse(recState.until);
    if (!Number.isNaN(untilMs) && untilMs <= now.getTime()) {
      return false;
    }
  }
  return true;
}

/**
 * Summarizes past user decisions per engine so the model adapts to user autonomy preferences.
 * @param {Array<object>} decisionLog
 */
function summarizeDecisionHistory(decisionLog = []) {
  const stats = {};
  for (const entry of decisionLog) {
    const engine = entry.engine || "unknown";
    if (!stats[engine]) {
      stats[engine] = { accepted: 0, modified: 0, rejected: 0 };
    }
    if (entry.action === "accepted") stats[engine].accepted += 1;
    if (entry.action === "modified") stats[engine].modified += 1;
    if (entry.action === "rejected") stats[engine].rejected += 1;
  }
  return stats;
}

/**
 * Learns personal productivity patterns from completed tasks and decision history:
 * 1) Peak time-of-day when tasks are completed
 * 2) Priority completion tendencies
 * 3) Category attention scores & typical completed duration
 * @param {Array<object>} tasks
 * @param {Array<object>} decisionLog
 */
export function learnUserPatterns(tasks = [], decisionLog = []) {
  const completed = tasks.filter((t) => t.status === "completed");
  const todCounts = { morning: 0, afternoon: 0, evening: 0 };
  const priorityCounts = { high: 0, medium: 0, low: 0 };
  const categoryScores = {};
  const attitude = {
    early: { count: 0, priorities: { high: 0, medium: 0, low: 0 }, categories: {} },
    on_time: { count: 0, priorities: { high: 0, medium: 0, low: 0 }, categories: {} },
    late: { count: 0, priorities: { high: 0, medium: 0, low: 0 }, categories: {} },
  };
  const taskById = new Map(tasks.map((t) => [t.id, t]));

  let durationSum = 0;
  let durationCount = 0;

  for (const task of completed) {
    if (task.completedAt) {
      const doneDate = new Date(task.completedAt);
      if (!Number.isNaN(doneDate.getTime())) {
        const h = doneDate.getHours();
        const bucket = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
        todCounts[bucket] += 1;
      }
    }

    const prio = PRIORITY_WEIGHT[task.priority] ? task.priority : "medium";
    priorityCounts[prio] += 1;

    const cat = (task.category || "General").trim() || "General";
    categoryScores[cat] = (categoryScores[cat] || 0) + 2;

    const taskAttitude = getCompletionAttitude(task);
    if (taskAttitude && attitude[taskAttitude]) {
      attitude[taskAttitude].count += 1;
      attitude[taskAttitude].priorities[prio] += 1;
      attitude[taskAttitude].categories[cat] =
        (attitude[taskAttitude].categories[cat] || 0) + 1;
    }

    if (task.estimatedMinutes) {
      durationSum += Number(task.estimatedMinutes);
      durationCount += 1;
    }
  }

  for (const task of tasks) {
    if (task.status !== "completed") {
      const cat = (task.category || "General").trim() || "General";
      categoryScores[cat] = (categoryScores[cat] || 0) + 0.5;
    }
  }

  for (const entry of decisionLog) {
    const linked = entry.taskId ? taskById.get(entry.taskId) : null;
    if (!linked) continue;
    const cat = (linked.category || "General").trim() || "General";
    if (entry.action === "accepted" || entry.action === "modified") {
      categoryScores[cat] = (categoryScores[cat] || 0) + 1.5;
    } else if (entry.action === "rejected") {
      categoryScores[cat] = Math.max(0, (categoryScores[cat] || 0) - 0.5);
    }
  }

  let peakTimeOfDay = null;
  let peakTodCount = 0;
  for (const [tod, count] of Object.entries(todCounts)) {
    if (count > peakTodCount) {
      peakTodCount = count;
      peakTimeOfDay = tod;
    }
  }

  let topPriorityHabit = null;
  let topPrioCount = 0;
  for (const [prio, count] of Object.entries(priorityCounts)) {
    if (count > topPrioCount) {
      topPrioCount = count;
      topPriorityHabit = prio;
    }
  }

  let topCategory = null;
  let topCategoryScore = 0;
  for (const [cat, val] of Object.entries(categoryScores)) {
    if (val > topCategoryScore) {
      topCategoryScore = val;
      topCategory = cat;
    }
  }

  const pickTopKey = (record) => {
    let bestKey = null;
    let bestVal = 0;
    for (const [k, v] of Object.entries(record || {})) {
      if (v > bestVal) {
        bestVal = v;
        bestKey = k;
      }
    }
    return bestKey;
  };

  let dominantAttitude = null;
  let dominantAttitudeCount = 0;
  for (const key of ["early", "on_time", "late"]) {
    if (attitude[key].count > dominantAttitudeCount) {
      dominantAttitudeCount = attitude[key].count;
      dominantAttitude = key;
    }
  }

  const completionAttitude = {
    early: {
      ...attitude.early,
      topPriority: pickTopKey(attitude.early.priorities),
      topCategory: pickTopKey(attitude.early.categories),
    },
    on_time: {
      ...attitude.on_time,
      topPriority: pickTopKey(attitude.on_time.priorities),
      topCategory: pickTopKey(attitude.on_time.categories),
    },
    late: {
      ...attitude.late,
      topPriority: pickTopKey(attitude.late.priorities),
      topCategory: pickTopKey(attitude.late.categories),
    },
    dominantAttitude,
  };

  return {
    completedCount: completed.length,
    todCounts,
    peakTimeOfDay: peakTodCount >= 2 ? peakTimeOfDay : null,
    priorityCounts,
    topPriorityHabit: topPrioCount >= 2 ? topPriorityHabit : null,
    categoryScores,
    topCategory: topCategoryScore >= 2 ? topCategory : null,
    typicalCompletedMinutes:
      durationCount > 0 ? Math.round(durationSum / durationCount) : null,
    completionAttitude,
  };
}

/**
 * Multi-factor urgency + effort + learned-habit scoring for Structured Planner (0–100).
 */
function scorePlannerTask(task, todayKey, patterns, currentTod) {
  const deltaDays = daysUntilDateKey(task.dueDate, todayKey);
  let score = 0;

  if (deltaDays < 0) score += 44;
  else if (deltaDays === 0) score += 35;
  else if (deltaDays === 1) score += 24;
  else if (deltaDays === 2) score += 15;
  else score += Math.max(0, 9 - deltaDays);

  if (task.priority === "high") score += 24;
  else if (task.priority === "medium") score += 13;
  else score += 4;

  const mins = Number(task.estimatedMinutes) || 30;
  if (mins >= 90 && deltaDays <= 2) score += 14;
  else if (mins >= 45 && deltaDays <= 1) score += 9;

  if ((task.postponeCount || 0) >= 1) score += 7;

  // Learned personalization signals
  const taskCat = (task.category || "General").trim() || "General";
  if (patterns.topCategory && taskCat === patterns.topCategory) {
    score += 7;
  }
  if (patterns.topPriorityHabit && task.priority === patterns.topPriorityHabit) {
    score += 5;
  }
  if (
    patterns.peakTimeOfDay &&
    patterns.peakTimeOfDay === currentTod &&
    task.preferredTimeOfDay === currentTod
  ) {
    score += 6;
  }
  const lateCats = patterns.completionAttitude?.late?.categories || {};
  if (lateCats[taskCat] >= 1) {
    score += 6;
  }

  return Math.min(99, score);
}

/**
 * Builds recommendations using the Structured Planner model
 * (deadline-driven urgency, 48h workload balancing, and scheduled check-ins).
 */
function buildPlannerRecommendations(tasks, preferences, decisionStats, patterns, now) {
  const recs = [];
  const pending = tasks.filter((t) => t.status === "pending");
  if (pending.length === 0) return recs;

  const todayKey = toLocalDateKey(now);
  const twoDaysKey = addDaysToDateKey(todayKey, 2, now);
  const currentTod = resolveTimeOfDay(preferences, now);

  // 1. Multi-factor Prioritization Engine
  const scoredDated = pending
    .filter((t) => Boolean(t.dueDate))
    .map((task) => ({
      task,
      score: scorePlannerTask(task, todayKey, patterns, currentTod),
      deltaDays: daysUntilDateKey(task.dueDate, todayKey),
    }))
    .sort((a, b) => b.score - a.score);

  for (const item of scoredDated.slice(0, 2)) {
    const { task, score, deltaDays } = item;
    if (deltaDays <= 2) {
      const needsPriorityBump = task.priority !== "high";
      const timeLabel = task.estimatedMinutes ? `${task.estimatedMinutes} min` : "unestimated";
      const deadlineLabel =
        deltaDays < 0
          ? `${Math.abs(deltaDays)}d overdue`
          : deltaDays === 0
            ? "due today"
            : `due in ${deltaDays}d`;

      const learnedHints = [];
      const taskCat = (task.category || "General").trim() || "General";
      if (patterns.topCategory && taskCat === patterns.topCategory) {
        learnedHints.push(`matches your top focus (${taskCat})`);
      }
      if (patterns.peakTimeOfDay && task.preferredTimeOfDay === patterns.peakTimeOfDay) {
        learnedHints.push(`aligns with your ${patterns.peakTimeOfDay} peak`);
      }
      const lateCats = patterns.completionAttitude?.late?.categories || {};
      if (lateCats[taskCat] >= 1) {
        learnedHints.push(`${taskCat} tasks are often finished late`);
      }
      const learnedSuffix =
        learnedHints.length > 0 ? ` Learned: ${learnedHints.join(", ")}.` : "";

      recs.push({
        id: `rec_prioritization_${task.id}`,
        engine: "prioritization",
        badge: deltaDays < 0 ? "Overdue Priority" : "Deadline Priority",
        scoreLabel: `Urgency ${score}/100`,
        taskId: task.id,
        taskTitle: task.title,
        title: needsPriorityBump
          ? `Elevate "${task.title}" to High Priority`
          : `Lock in "${task.title}" as top focus`,
        reason: `Ranked ${score}/100 (${deadlineLabel}, ${timeLabel}, ${task.priority} priority).${learnedSuffix}`,
        acceptLabel: needsPriorityBump ? "Accept (Set High Priority)" : "Accept & Focus",
        proposedPatch: needsPriorityBump ? { priority: "high" } : {},
      });
    }
  }

  // 2. Overload Guard & Deadline Clustering Engine
  const thresholdHours = Number(preferences.overloadThresholdHours) || 6;
  const thresholdMinutes = thresholdHours * 60;
  const nearTermTasks = pending.filter((t) => t.dueDate && t.dueDate <= twoDaysKey);
  const totalNearMinutes = nearTermTasks.reduce(
    (sum, t) => sum + (Number(t.estimatedMinutes) || 30),
    0
  );

  // If user frequently rejects overload moves, only warn on severe overload (+25%)
  const overloadRejects = decisionStats.overload_warning?.rejected || 0;
  const effectiveThreshold =
    overloadRejects >= 2 ? Math.round(thresholdMinutes * 1.25) : thresholdMinutes;

  if (totalNearMinutes > effectiveThreshold && nearTermTasks.length >= 2) {
    // Prefer shifting low/medium priority tasks that are NOT already overdue
    const candidates = nearTermTasks
      .slice()
      .sort((a, b) => {
        const aOverdue = a.dueDate < todayKey ? 1 : 0;
        const bOverdue = b.dueDate < todayKey ? 1 : 0;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        const pDiff = (PRIORITY_WEIGHT[a.priority] || 2) - (PRIORITY_WEIGHT[b.priority] || 2);
        if (pDiff !== 0) return pDiff;
        return (b.estimatedMinutes || 30) - (a.estimatedMinutes || 30);
      })
      .slice(0, 2);

    const totalHours = (totalNearMinutes / 60).toFixed(1);
    for (const candidate of candidates) {
      if (candidate.priority === "high" && candidates.length === 1) continue;
      const suggestedDate = addDaysToDateKey(
        candidate.dueDate < todayKey ? todayKey : candidate.dueDate,
        2,
        now
      );
      const mins = Number(candidate.estimatedMinutes) || 30;

      recs.push({
        id: `rec_overload_${candidate.id}`,
        engine: "overload_warning",
        badge: "Workload Guard",
        scoreLabel: `${totalHours}h / 48h`,
        taskId: candidate.id,
        taskTitle: candidate.title,
        title: `Defer "${candidate.title}" (${mins}m) to ${suggestedDate}`,
        reason: `48h load is ${totalHours}h vs. your ${thresholdHours}h limit. Shifting this ${candidate.priority}-priority item rebalances your schedule.`,
        acceptLabel: `Accept (Move to ${suggestedDate})`,
        proposedPatch: { dueDate: suggestedDate, markPostponed: true },
      });
    }
  }

  // 3. Scheduled Reminder Check-in Engine
  const slots = Array.isArray(preferences.scheduledReminderTimes)
    ? preferences.scheduledReminderTimes.slice().sort()
    : [];
  const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
  const dueTodayOrEarlier = pending.filter((t) => t.dueDate && t.dueDate <= todayKey);
  const reachedSlot = slots.filter((slot) => slot <= currentHHMM).pop();

  if (reachedSlot && dueTodayOrEarlier.length > 0) {
    const slotKey = `${todayKey}_${reachedSlot}`;
    if (preferences.lastTriggeredReminderSlot !== slotKey) {
      const target = scoredDated.length > 0 ? scoredDated[0].task : dueTodayOrEarlier[0];
      recs.push({
        id: `rec_scheduled_${slotKey}`,
        engine: "scheduled_reminder",
        badge: `Check-in (${reachedSlot})`,
        scoreLabel: `${dueTodayOrEarlier.length} due`,
        taskId: target.id,
        taskTitle: target.title,
        title: `${dueTodayOrEarlier.length} task${
          dueTodayOrEarlier.length === 1 ? "" : "s"
        } need attention today`,
        reason: `Your ${reachedSlot} scheduled check-in is active. Highest-ranked item: "${target.title}".`,
        acceptLabel: "Acknowledge Check-in",
        proposedPatch: {},
        preferencePatch: { lastTriggeredReminderSlot: slotKey },
      });
    }
  }

  return recs;
}

/**
 * Multi-factor context, energy-fit & learned-habit scoring for Flexible Adapter (0–100).
 */
function scoreAdapterFit(task, availableMinutes, currentTod, patterns) {
  const mins = Number(task.estimatedMinutes) || 15;
  if (mins > availableMinutes) return 0;

  let score = 36;
  if (task.preferredTimeOfDay === currentTod) score += 24;
  else if (!task.preferredTimeOfDay || task.preferredTimeOfDay === "any") score += 14;
  else return 0;

  // Reward tasks that use 50%–100% of the available window cleanly
  const utilization = mins / availableMinutes;
  if (utilization >= 0.5) score += 14;
  else score += 7;

  if (task.priority === "high") score += 9;
  else if (task.priority === "medium") score += 5;

  // Learned behavioral signals
  const taskCat = (task.category || "General").trim() || "General";
  if (patterns.topCategory && taskCat === patterns.topCategory) {
    score += 8;
  }
  if (patterns.peakTimeOfDay && currentTod === patterns.peakTimeOfDay) {
    score += 6;
  }
  if (patterns.topPriorityHabit && task.priority === patterns.topPriorityHabit) {
    score += 5;
  }
  if (
    patterns.typicalCompletedMinutes &&
    Math.abs(mins - patterns.typicalCompletedMinutes) <= 15
  ) {
    score += 5;
  }

  return Math.min(99, score);
}

/**
 * Builds recommendations using the Flexible Adapter model
 * (context/time-window fit, friction-reducing micro-steps, and gentle nudges).
 */
function buildAdapterRecommendations(tasks, preferences, decisionStats, patterns, now) {
  const recs = [];
  const pending = tasks.filter((t) => t.status === "pending");
  if (pending.length === 0) return recs;

  const todayKey = toLocalDateKey(now);
  const availableMinutes = Number(preferences.availableMinutes) || 30;
  const currentTod = resolveTimeOfDay(preferences, now);

  // 1. Context-Aware "What Fits Now?" Engine
  const scoredFitting = pending
    .map((task) => ({
      task,
      score: scoreAdapterFit(task, availableMinutes, currentTod, patterns),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  for (const { task, score } of scoredFitting.slice(0, 2)) {
    const mins = task.estimatedMinutes || 15;
    const todMatch =
      task.preferredTimeOfDay === currentTod
        ? `matches your ${currentTod} energy`
        : "works anytime";
    const taskCat = (task.category || "General").trim() || "General";
    const learnedNotes = [];
    if (patterns.peakTimeOfDay === currentTod) {
      learnedNotes.push(`${currentTod} is your peak completion window`);
    }
    if (patterns.topCategory === taskCat) {
      learnedNotes.push(`${taskCat} gets your highest follow-through`);
    }
    const earlyCats = patterns.completionAttitude?.early?.categories || {};
    if (earlyCats[taskCat] >= 1) {
      learnedNotes.push(`you often finish ${taskCat} early`);
    }
    const learnedText =
      learnedNotes.length > 0 ? ` Learned: ${learnedNotes.join("; ")}.` : "";

    recs.push({
      id: `rec_what_fits_${task.id}`,
      engine: "what_fits_now",
      badge: "What Fits Now",
      scoreLabel: `${score}% fit`,
      taskId: task.id,
      taskTitle: task.title,
      title: `Start "${task.title}" (${mins} min)`,
      reason: `${score}% match: fits your ${availableMinutes}-min window and ${todMatch}.${learnedText}`,
      acceptLabel: "Accept (Focus Now)",
      proposedPatch: { priority: "high", preferredTimeOfDay: currentTod },
    });
  }

  // 2. Recurring Unfinished / Friction-Relief Engine
  const stalled = pending
    .filter((t) => daysSince(t.createdAt, now) >= 3 || (t.postponeCount || 0) >= 2)
    .sort((a, b) => {
      const pDiff = (b.postponeCount || 0) - (a.postponeCount || 0);
      if (pDiff !== 0) return pDiff;
      return daysSince(b.createdAt, now) - daysSince(a.createdAt, now);
    });

  for (const target of stalled.slice(0, 2)) {
    const ageDays = daysSince(target.createdAt, now);
    const currentMins = Number(target.estimatedMinutes) || 30;
    const starterMins = currentMins >= 45 ? 15 : Math.max(10, Math.round(currentMins / 2 / 5) * 5);

    recs.push({
      id: `rec_stalled_${target.id}`,
      engine: "recurring_unfinished",
      badge: "Momentum Rescue",
      scoreLabel:
        target.postponeCount >= 2 ? `${target.postponeCount}x postponed` : `${ageDays}d pending`,
      taskId: target.id,
      taskTitle: target.title,
      title: `Shrink "${target.title}" to a ${starterMins}-min starter`,
      reason:
        target.postponeCount >= 2
          ? `Postponed ${target.postponeCount} times. Lowering the bar to a ${starterMins}-min first step makes starting effortless.`
          : `Sitting in your list for ${ageDays} days. Turning it into a ${starterMins}-min sprint removes friction.`,
      acceptLabel: `Accept (Set ${starterMins} min)`,
      proposedPatch: { estimatedMinutes: starterMins },
    });
  }

  // 3. Adaptive Gentle Daily Nudge (max 1/day, picks easiest win)
  const gentleRejects = decisionStats.gentle_reminder?.rejected || 0;
  if (
    !preferences.gentleRemindersPaused &&
    preferences.lastGentleNudgeDate !== todayKey &&
    gentleRejects < 5
  ) {
    const easiestWin = pending
      .slice()
      .sort((a, b) => (Number(a.estimatedMinutes) || 20) - (Number(b.estimatedMinutes) || 20))[0];

    const mins = easiestWin.estimatedMinutes || 15;
    recs.push({
      id: `rec_gentle_${todayKey}`,
      engine: "gentle_reminder",
      badge: "Gentle Daily Nudge",
      scoreLabel: `${mins}m easy win`,
      taskId: easiestWin.id,
      taskTitle: easiestWin.title,
      title: `Easy win option: "${easiestWin.title}"`,
      reason: `Just 1 low-pressure nudge today (${mins} min). Pick it up if your energy allows, or dismiss guilt-free.`,
      acceptLabel: "Accept (Keep in Mind)",
      proposedPatch: {},
      preferencePatch: { lastGentleNudgeDate: todayKey },
    });
  }

  return recs;
}

/**
 * Generates active, non-dismissed recommendations for the current user profile.
 * @param {object} state
 * @param {Date} now
 * @returns {Array<object>}
 */
export function generateRecommendations(state, now = new Date()) {
  const profileType = state?.userProfile?.type;
  if (!profileType) return [];

  const preferences = state.userProfile.preferences || {};
  const tasks = Array.isArray(state.tasks) ? state.tasks : [];
  const recStates = state.recommendationStates || {};
  const decisionLog = state.decisionLog || [];
  const decisionStats = summarizeDecisionHistory(decisionLog);
  const patterns = learnUserPatterns(tasks, decisionLog);

  let rawRecs = [];
  if (profileType === USER_TYPE_IDS.STRUCTURED_PLANNER) {
    rawRecs = buildPlannerRecommendations(tasks, preferences, decisionStats, patterns, now);
  } else if (profileType === USER_TYPE_IDS.FLEXIBLE_ADAPTER) {
    rawRecs = buildAdapterRecommendations(tasks, preferences, decisionStats, patterns, now);
  }

  return rawRecs.filter(
    (rec) =>
      isRecommendationEngineEnabled(profileType, rec.engine) &&
      !isSuppressed(recStates[rec.id], now)
  );
}

/**
 * Creates a DecisionLogEntry matching the Prompt 1.1 schema.
 * @param {object} params
 * @returns {object}
 */
export function createDecisionLogEntry({
  recommendation,
  action,
  profileType,
  summary,
  now = new Date(),
}) {
  return {
    id: generateId("dec"),
    timestamp: now.toISOString(),
    profileType,
    recommendationId: recommendation.id,
    engine: recommendation.engine,
    taskId: recommendation.taskId || null,
    taskTitle: recommendation.taskTitle || null,
    action,
    summary: summary || recommendation.title,
  };
}
