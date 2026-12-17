/**
 * DOM rendering and UI interactions for the Smart To-Do List app.
 */

import {
  getCompletionAttitude,
  getTaskStats,
  isTaskOverdue,
  sortTasks,
  splitTasksByStatus,
} from "./tasks.js";
import { generateRecommendations, learnUserPatterns } from "./recommendations.js";
import { buildDailySummary, buildWeeklySummary } from "./reports.js";
import { getUserModel, listUserModels, USER_TYPE_IDS } from "./userModels.js";

const PRIORITY_LABELS = {
  low: "Low priority",
  medium: "Medium priority",
  high: "High priority",
};

const TIME_OF_DAY_LABELS = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
};

const WIDGET_LABELS = {
  deadline_groups: "Deadline Groups",
  priority_matrix: "Priority Matrix",
  scheduled_reminders_banner: "Scheduled Reminders",
  workload_guard: "Overload Guard",
  available_now_selector: "Available Now Filter",
  time_of_day_indicator: "Time-of-Day Context",
  recurring_unfinished_watch: "3+ Day Unfinished Watch",
  gentle_reminder_status: "Gentle Daily Nudge",
};

let activeToastTimer = null;
let lastFocusedElement = null;
let addDetailsExpanded = false;

/**
 * Collects and returns the core DOM references used across views.
 */
export function getElements() {
  return {
    onboardingScreen: document.getElementById("onboarding-screen"),
    onboardingCards: document.getElementById("onboarding-cards"),
    workspaceContainer: document.getElementById("workspace-container"),

    profileBadgeBtn: document.getElementById("profile-badge-btn"),
    activeProfileLabel: document.getElementById("active-profile-label"),
    openTestingBtn: document.getElementById("open-testing-btn"),
    openSettingsBtn: document.getElementById("open-settings-btn"),

    behaviorModeTitle: document.getElementById("behavior-mode-title"),
    behaviorModeSummary: document.getElementById("behavior-mode-summary"),
    behaviorWidgetChips: document.getElementById("behavior-widget-chips"),

    progressSummaryText: document.getElementById("progress-summary-text"),
    progressPercent: document.getElementById("progress-percent"),
    progressTrack: document.getElementById("progress-track"),
    progressFill: document.getElementById("progress-fill"),
    headerPendingCount: document.getElementById("header-pending-count"),
    headerCompletedCount: document.getElementById("header-completed-count"),

    addForm: document.getElementById("add-task-form"),
    addFormHint: document.getElementById("add-form-hint"),
    addTitle: document.getElementById("add-title"),
    addDueDate: document.getElementById("add-due-date"),
    addEstimatedMinutes: document.getElementById("add-estimated-minutes"),
    addCategory: document.getElementById("add-category"),
    addCategoryCustom: document.getElementById("add-category-custom"),
    addDueRequired: document.getElementById("add-due-required"),
    addMinutesRequired: document.getElementById("add-minutes-required"),
    addDetailsToggleRow: document.getElementById("add-details-toggle-row"),
    toggleAddDetailsBtn: document.getElementById("toggle-add-details-btn"),
    addOptionalFields: document.getElementById("add-optional-fields"),
    addFormError: document.getElementById("add-form-error"),

    pendingCount: document.getElementById("pending-count"),
    pendingSort: document.getElementById("pending-sort"),
    pendingList: document.getElementById("pending-list"),
    pendingLimitBar: document.getElementById("pending-limit-bar"),
    pendingLimitNote: document.getElementById("pending-limit-note"),
    pendingShowAllBtn: document.getElementById("pending-show-all-btn"),
    pendingEmpty: document.getElementById("pending-empty"),

    recommendationsCount: document.getElementById("recommendations-count"),
    recommendationsList: document.getElementById("recommendations-list"),
    recommendationsEmpty: document.getElementById("recommendations-empty"),

    reportsDateBadge: document.getElementById("reports-date-badge"),
    copyReportBtn: document.getElementById("copy-report-btn"),
    printReportBtn: document.getElementById("print-report-btn"),
    dailyEmphasisNote: document.getElementById("daily-emphasis-note"),
    dailyStatsGrid: document.getElementById("daily-stats-grid"),
    dailyCompletedList: document.getElementById("daily-completed-list"),
    dailyCompletedEmpty: document.getElementById("daily-completed-empty"),
    weeklyEmphasisNote: document.getElementById("weekly-emphasis-note"),
    weeklyStatsGrid: document.getElementById("weekly-stats-grid"),
    weeklyBarChart: document.getElementById("weekly-bar-chart"),
    attitudeSummaryStrip: document.getElementById("attitude-summary-strip"),

    completedCount: document.getElementById("completed-count"),
    completedSort: document.getElementById("completed-sort"),
    completedList: document.getElementById("completed-list"),
    completedLimitBar: document.getElementById("completed-limit-bar"),
    completedLimitNote: document.getElementById("completed-limit-note"),
    completedShowAllBtn: document.getElementById("completed-show-all-btn"),
    completedEmpty: document.getElementById("completed-empty"),

    editModal: document.getElementById("edit-modal"),
    editForm: document.getElementById("edit-task-form"),
    editTaskId: document.getElementById("edit-task-id"),
    editTitle: document.getElementById("edit-title"),
    editDueDate: document.getElementById("edit-due-date"),
    editEstimatedMinutes: document.getElementById("edit-estimated-minutes"),
    editPriority: document.getElementById("edit-priority"),
    editCategory: document.getElementById("edit-category"),
    editCategoryCustom: document.getElementById("edit-category-custom"),
    editTimeOfDay: document.getElementById("edit-time-of-day"),
    editNotes: document.getElementById("edit-notes"),
    editFormError: document.getElementById("edit-form-error"),
    editModalClose: document.getElementById("edit-modal-close"),
    editCancelBtn: document.getElementById("edit-cancel-btn"),

    modifyRecModal: document.getElementById("modify-rec-modal"),
    modifyRecForm: document.getElementById("modify-rec-form"),
    modifyRecClose: document.getElementById("modify-rec-close"),
    modifyRecCancel: document.getElementById("modify-rec-cancel"),
    modifyRecContext: document.getElementById("modify-rec-context"),
    modifyRecId: document.getElementById("modify-rec-id"),
    modifyRecTaskId: document.getElementById("modify-rec-task-id"),
    modifyRecTitle: document.getElementById("modify-rec-title"),
    modifyRecDueDate: document.getElementById("modify-rec-due-date"),
    modifyRecMinutes: document.getElementById("modify-rec-minutes"),
    modifyRecPriority: document.getElementById("modify-rec-priority"),
    modifyRecTod: document.getElementById("modify-rec-tod"),
    modifyRecNotes: document.getElementById("modify-rec-notes"),
    modifyRecError: document.getElementById("modify-rec-error"),

    testingModal: document.getElementById("testing-modal"),
    testingModalClose: document.getElementById("testing-modal-close"),
    seedSampleTasksBtn: document.getElementById("seed-sample-tasks-btn"),
    resetAllDataBtn: document.getElementById("reset-all-data-btn"),
    decisionLogStats: document.getElementById("decision-log-stats"),
    decisionLogList: document.getElementById("decision-log-list"),
    decisionLogEmpty: document.getElementById("decision-log-empty"),

    allTasksModal: document.getElementById("all-tasks-modal"),
    allTasksModalTitle: document.getElementById("all-tasks-modal-title"),
    allTasksCount: document.getElementById("all-tasks-count"),
    allTasksModalClose: document.getElementById("all-tasks-modal-close"),
    allTasksStatusFilter: document.getElementById("all-tasks-status-filter"),
    allTasksSort: document.getElementById("all-tasks-sort"),
    allTasksList: document.getElementById("all-tasks-list"),
    allTasksEmpty: document.getElementById("all-tasks-empty"),

    settingsModal: document.getElementById("settings-modal"),
    settingsForm: document.getElementById("settings-form"),
    settingsModalClose: document.getElementById("settings-modal-close"),
    settingsCancelBtn: document.getElementById("settings-cancel-btn"),
    settingsProfileOptions: document.getElementById("settings-profile-options"),
    settingsPlannerPrefs: document.getElementById("settings-planner-prefs"),
    settingsAdapterPrefs: document.getElementById("settings-adapter-prefs"),
    prefOverloadHours: document.getElementById("pref-overload-hours"),
    prefReminderTimes: document.getElementById("pref-reminder-times"),
    prefAvailableMinutes: document.getElementById("pref-available-minutes"),
    prefTimeOfDay: document.getElementById("pref-time-of-day"),
    prefPauseGentle: document.getElementById("pref-pause-gentle"),
    settingsFormError: document.getElementById("settings-form-error"),
    reopenOnboardingBtn: document.getElementById("reopen-onboarding-btn"),

    toastRegion: document.getElementById("toast-region"),
  };
}

/**
 * Reads standard task fields from either the Add or Edit form.
 * @param {HTMLFormElement} form
 */
export function readTaskForm(form) {
  const formData = new FormData(form);
  const selectedCategory = String(formData.get("category") || "General");
  const customCategory = String(formData.get("customCategory") || "").trim();
  const category =
    selectedCategory === "__custom__"
      ? customCategory || "General"
      : selectedCategory;

  return {
    title: String(formData.get("title") || ""),
    dueDate: String(formData.get("dueDate") || ""),
    estimatedMinutes: String(formData.get("estimatedMinutes") || ""),
    priority: String(formData.get("priority") || "medium"),
    category,
    preferredTimeOfDay: String(formData.get("preferredTimeOfDay") || "any"),
    notes: String(formData.get("notes") || ""),
  };
}

/**
 * Syncs custom category text input visibility with its dropdown selection.
 * @param {HTMLSelectElement} selectEl
 * @param {HTMLInputElement} customInputEl
 */
export function syncCustomCategoryInput(selectEl, customInputEl) {
  if (!selectEl || !customInputEl) return;
  const isCustom = selectEl.value === "__custom__";
  customInputEl.hidden = !isCustom;
  if (!isCustom) {
    customInputEl.value = "";
  }
}

/**
 * Refreshes category dropdown options to include any custom categories from tasks.
 * @param {HTMLSelectElement} selectEl
 * @param {Array<object>} tasks
 */
function syncCategorySelectOptions(selectEl, tasks) {
  if (!selectEl) return;
  const baseCategories = ["General", "School", "Work", "Personal", "Errands"];
  const taskCategories = (tasks || [])
    .map((t) => (t.category || "").trim())
    .filter((c) => c && !baseCategories.includes(c));
  const uniqueCategories = [...baseCategories, ...new Set(taskCategories)];

  const previousValue = selectEl.value;
  selectEl.replaceChildren();

  for (const cat of uniqueCategories) {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    selectEl.appendChild(opt);
  }

  const customOpt = document.createElement("option");
  customOpt.value = "__custom__";
  customOpt.textContent = "+ Add custom category...";
  selectEl.appendChild(customOpt);

  if (previousValue && (uniqueCategories.includes(previousValue) || previousValue === "__custom__")) {
    selectEl.value = previousValue;
  } else {
    selectEl.value = "General";
  }
}

/**
 * Displays or clears an inline form error banner.
 * @param {HTMLElement} errorEl
 * @param {string} message
 */
export function setFormError(errorEl, message = "") {
  if (!errorEl) return;
  if (!message) {
    errorEl.textContent = "";
    errorEl.hidden = true;
    return;
  }
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function formatDueDate(dueDate) {
  if (!dueDate) return "";
  const datePart = dueDate.slice(0, 10);
  const parts = datePart.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return dueDate;
  }
  const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
  return localDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCompletedAt(isoStr) {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function createMetaChip(text, extraClass = "") {
  const chip = document.createElement("span");
  chip.className = extraClass ? `meta-chip ${extraClass}` : "meta-chip";
  chip.textContent = text;
  return chip;
}

function buildTaskElement(task, handlers) {
  const li = document.createElement("li");
  li.className = task.status === "completed" ? "task-item is-completed" : "task-item";
  li.dataset.taskId = task.id;

  const mainRow = document.createElement("div");
  mainRow.className = "task-item-main";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.status === "completed";
  checkbox.setAttribute(
    "aria-label",
    task.status === "completed"
      ? `Mark "${task.title}" as pending`
      : `Mark "${task.title}" as completed`
  );
  checkbox.addEventListener("change", () => handlers.onToggle(task.id));

  const content = document.createElement("div");
  content.className = "task-content";

  const titleEl = document.createElement("p");
  titleEl.className = "task-title";
  titleEl.textContent = task.title;
  content.appendChild(titleEl);

  if (task.notes) {
    const notesEl = document.createElement("p");
    notesEl.className = "task-notes";
    notesEl.textContent = task.notes;
    content.appendChild(notesEl);
  }

  const metaRow = document.createElement("div");
  metaRow.className = "task-meta";

  metaRow.appendChild(
    createMetaChip(
      PRIORITY_LABELS[task.priority] || "Medium priority",
      `priority-${task.priority || "medium"}`
    )
  );

  if (task.category) {
    metaRow.appendChild(createMetaChip(task.category));
  }

  if (task.status === "completed" && task.completedAt) {
    metaRow.appendChild(
      createMetaChip(`Completed ${formatCompletedAt(task.completedAt)}`, "completed-at")
    );
    const attitude = getCompletionAttitude(task);
    if (attitude) {
      const attitudeLabels = {
        early: "Early",
        on_time: "On time",
        late: "Late",
      };
      metaRow.appendChild(
        createMetaChip(attitudeLabels[attitude], `attitude-${attitude}`)
      );
    }
  } else if (task.dueDate) {
    const overdue = isTaskOverdue(task);
    const label = overdue
      ? `Overdue: ${formatDueDate(task.dueDate)}`
      : `Due ${formatDueDate(task.dueDate)}`;
    metaRow.appendChild(createMetaChip(label, overdue ? "overdue" : ""));
  }

  if (task.estimatedMinutes) {
    metaRow.appendChild(createMetaChip(`${task.estimatedMinutes} min`));
  }

  if (task.preferredTimeOfDay && task.preferredTimeOfDay !== "any") {
    metaRow.appendChild(
      createMetaChip(TIME_OF_DAY_LABELS[task.preferredTimeOfDay] || task.preferredTimeOfDay)
    );
  }

  content.appendChild(metaRow);
  mainRow.appendChild(checkbox);
  mainRow.appendChild(content);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "btn btn-ghost btn-sm";
  editBtn.textContent = "Edit";
  editBtn.setAttribute("aria-label", `Edit "${task.title}"`);
  editBtn.addEventListener("click", () => handlers.onEdit(task.id));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn btn-danger-ghost btn-sm";
  deleteBtn.textContent = "Delete";
  deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
  deleteBtn.addEventListener("click", () => handlers.onDelete(task.id));

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  li.appendChild(mainRow);
  li.appendChild(actions);
  return li;
}

const MAX_VISIBLE_TASKS = 5;

function renderList(
  listEl,
  emptyEl,
  limitBarEl,
  limitNoteEl,
  showAllBtnEl,
  items,
  handlers
) {
  listEl.replaceChildren();
  emptyEl.hidden = items.length > 0;

  const hasOverflow = items.length > MAX_VISIBLE_TASKS;
  const visibleItems = hasOverflow ? items.slice(0, MAX_VISIBLE_TASKS) : items;
  for (const task of visibleItems) {
    listEl.appendChild(buildTaskElement(task, handlers));
  }

  if (limitBarEl && limitNoteEl && showAllBtnEl) {
    if (hasOverflow) {
      limitBarEl.hidden = false;
      limitNoteEl.textContent = `Showing top ${MAX_VISIBLE_TASKS} of ${items.length} tasks`;
      showAllBtnEl.textContent = `Show all (${items.length})`;
    } else {
      limitBarEl.hidden = true;
      limitNoteEl.textContent = "";
    }
  }
}

/**
 * Renders the onboarding cards from userModels.js.
 * @param {object} els
 * @param {(typeId: string) => void} onSelectProfile
 */
export function renderOnboarding(els, onSelectProfile) {
  els.onboardingCards.replaceChildren();

  for (const model of listUserModels()) {
    const card = document.createElement("article");
    card.className =
      model.id === USER_TYPE_IDS.FLEXIBLE_ADAPTER
        ? "onboarding-card onboarding-card-adapter"
        : "onboarding-card";

    const badge = document.createElement("span");
    badge.className = "onboarding-card-badge";
    badge.textContent = model.shortLabel;

    const heading = document.createElement("h2");
    heading.textContent = model.name;

    const persona = document.createElement("p");
    persona.className = "onboarding-persona";
    persona.textContent = model.persona;

    const desc = document.createElement("p");
    desc.className = "onboarding-desc";
    desc.textContent = model.description;

    const list = document.createElement("ul");
    list.className = "onboarding-highlights";
    for (const itemText of model.behaviorHighlights) {
      const li = document.createElement("li");
      li.textContent = itemText;
      list.appendChild(li);
    }

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "btn btn-primary";
    selectBtn.dataset.selectProfile = model.id;
    selectBtn.textContent = `Use ${model.name}`;
    selectBtn.addEventListener("click", () => onSelectProfile(model.id));

    card.appendChild(badge);
    card.appendChild(heading);
    card.appendChild(persona);
    card.appendChild(desc);
    card.appendChild(list);
    card.appendChild(selectBtn);

    els.onboardingCards.appendChild(card);
  }
}

/**
 * Updates the active profile indicator and behavioral summary banner.
 * @param {object} els
 * @param {object} model
 * @param {object} preferences
 */
function renderBehaviorBar(els, model, preferences) {
  els.activeProfileLabel.textContent = model.name;
  els.behaviorModeTitle.textContent = `${model.name} Mode`;

  if (model.id === USER_TYPE_IDS.STRUCTURED_PLANNER) {
    const times =
      preferences.scheduledReminderTimes && preferences.scheduledReminderTimes.length
        ? preferences.scheduledReminderTimes.join(", ")
        : "None set";
    els.behaviorModeSummary.textContent = `Required fields: Title, Due Date, Duration • Reminders: ${times} • Overload guard: ${preferences.overloadThresholdHours}h / 48h`;
  } else {
    const reminderNote = preferences.gentleRemindersPaused
      ? "Gentle nudges paused"
      : "Gentle nudges: max 1/day";
    els.behaviorModeSummary.textContent = `Quick capture: Title only • Default window: ${preferences.availableMinutes} min • ${reminderNote}`;
  }

  els.behaviorWidgetChips.replaceChildren();
  for (const widgetId of model.dashboardWidgets) {
    const chip = document.createElement("span");
    chip.className = "behavior-chip";
    chip.textContent = WIDGET_LABELS[widgetId] || widgetId;
    els.behaviorWidgetChips.appendChild(chip);
  }
}

/**
 * Applies profile-driven form requirements and field visibility.
 * @param {object} els
 * @param {object} model
 * @param {boolean} resetCollapse
 */
export function syncAddFormBehavior(els, model, resetCollapse = false) {
  const required = model.taskForm.requiredFields;
  const dueRequired = required.includes("dueDate");
  const minutesRequired = required.includes("estimatedMinutes");

  els.addFormHint.textContent = model.taskForm.helperHint;
  els.addTitle.placeholder = model.taskForm.titlePlaceholder;
  els.addDueRequired.hidden = !dueRequired;
  els.addMinutesRequired.hidden = !minutesRequired;
  els.addDueDate.required = dueRequired;
  els.addEstimatedMinutes.required = minutesRequired;

  if (model.taskForm.expandedByDefault) {
    addDetailsExpanded = true;
    els.addDetailsToggleRow.hidden = true;
    els.addOptionalFields.hidden = false;
  } else {
    if (resetCollapse) {
      addDetailsExpanded = false;
    }
    els.addDetailsToggleRow.hidden = false;
    els.addOptionalFields.hidden = !addDetailsExpanded;
    els.toggleAddDetailsBtn.setAttribute("aria-expanded", String(addDetailsExpanded));
    els.toggleAddDetailsBtn.textContent = addDetailsExpanded
      ? "− Hide time of day & notes"
      : "+ Add time of day & notes";
  }
}

/**
 * Toggles optional fields visibility in minimal quick-capture mode.
 * @param {object} els
 * @param {object} model
 */
export function toggleAddDetails(els, model) {
  addDetailsExpanded = !addDetailsExpanded;
  syncAddFormBehavior(els, model, false);
}

/**
 * Renders the top progress card and task counts.
 * @param {object} els
 * @param {Array<object>} tasks
 */
export function renderProgress(els, tasks) {
  const { total, pendingCount, completedCount, completionRate } = getTaskStats(tasks);

  els.progressSummaryText.textContent = `${completedCount} of ${total} ${
    total === 1 ? "task" : "tasks"
  } completed`;
  els.progressPercent.textContent = `${completionRate}%`;
  els.progressFill.style.width = `${completionRate}%`;
  els.progressTrack.setAttribute("aria-valuenow", String(completionRate));

  els.headerPendingCount.textContent = String(pendingCount);
  els.headerCompletedCount.textContent = String(completedCount);
  els.pendingCount.textContent = String(pendingCount);
  els.completedCount.textContent = String(completedCount);
}

/**
 * Re-renders onboarding or main workspace depending on user profile state.
 * @param {object} els
 * @param {object} state
 * @param {object} handlers
 * @param {{ resetAddDetails?: boolean }} options
 */
export function renderApp(els, state, handlers, options = {}) {
  const model = getUserModel(state.userProfile.type);
  const showOnboarding = !state.userProfile.onboardingCompleted || !model;

  if (showOnboarding) {
    document.body.className = "";
    els.onboardingScreen.hidden = false;
    els.workspaceContainer.hidden = true;
    renderOnboarding(els, handlers.onSelectProfile);
    return;
  }

  document.body.className = model.themeClass;
  els.onboardingScreen.hidden = true;
  els.workspaceContainer.hidden = false;

  renderBehaviorBar(els, model, state.userProfile.preferences);
  syncCategorySelectOptions(els.addCategory, state.tasks);
  syncCategorySelectOptions(els.editCategory, state.tasks);
  syncCustomCategoryInput(els.addCategory, els.addCategoryCustom);
  syncAddFormBehavior(els, model, Boolean(options.resetAddDetails));

  const { pending, completed } = splitTasksByStatus(state.tasks);
  const sortedPending = sortTasks(pending, els.pendingSort?.value || "deadline");
  const sortedCompleted = sortTasks(completed, els.completedSort?.value || "deadline");
  renderProgress(els, state.tasks);
  const recommendations = generateRecommendations(state);
  renderRecommendations(els, recommendations, handlers);
  renderList(
    els.pendingList,
    els.pendingEmpty,
    els.pendingLimitBar,
    els.pendingLimitNote,
    els.pendingShowAllBtn,
    sortedPending,
    handlers
  );
  renderList(
    els.completedList,
    els.completedEmpty,
    els.completedLimitBar,
    els.completedLimitNote,
    els.completedShowAllBtn,
    sortedCompleted,
    handlers
  );
  renderReports(els, state, model);
  if (els.allTasksModal && els.allTasksModal.open) {
    renderAllTasksModal(els, state, handlers);
  }
}

function createStatTile(value, label) {
  const tile = document.createElement("div");
  tile.className = "stat-tile";

  const valEl = document.createElement("span");
  valEl.className = "stat-value";
  valEl.textContent = String(value);

  const labelEl = document.createElement("span");
  labelEl.className = "stat-label";
  labelEl.textContent = label;

  tile.appendChild(valEl);
  tile.appendChild(labelEl);
  return tile;
}

/**
 * Renders the Daily Overview and Weekly Summary report panels tailored to the user model.
 * @param {object} els
 * @param {object} state
 * @param {object} model
 */
function renderReports(els, state, model) {
  const daily = buildDailySummary(state.tasks, state.decisionLog);
  const weekly = buildWeeklySummary(state.tasks);
  const isPlanner = model.id === USER_TYPE_IDS.STRUCTURED_PLANNER;

  els.reportsDateBadge.textContent = daily.dateKey;
  els.dailyEmphasisNote.textContent = isPlanner
    ? "Focus: Today's deadlines & completion"
    : "Focus: Daily wins & time invested";
  els.weeklyEmphasisNote.textContent = isPlanner
    ? "Focus: Deadline adherence & remaining backlog"
    : "Focus: 7-day momentum & best day";

  els.dailyStatsGrid.replaceChildren();
  if (isPlanner) {
    els.dailyStatsGrid.appendChild(createStatTile(daily.completedCount, "Completed Today"));
    els.dailyStatsGrid.appendChild(createStatTile(daily.pendingDueTodayCount, "Due Today"));
    els.dailyStatsGrid.appendChild(createStatTile(daily.overdueCount, "Overdue"));
  } else {
    const totalDecisions =
      daily.decisionCounts.accepted +
      daily.decisionCounts.modified +
      daily.decisionCounts.rejected;
    els.dailyStatsGrid.appendChild(createStatTile(daily.completedCount, "Wins Today"));
    els.dailyStatsGrid.appendChild(createStatTile(`${daily.completedMinutesToday}m`, "Minutes Logged"));
    els.dailyStatsGrid.appendChild(createStatTile(totalDecisions, "Choices Made"));
  }

  els.dailyCompletedList.replaceChildren();
  els.dailyCompletedEmpty.hidden = daily.completedToday.length > 0;
  for (const task of daily.completedToday) {
    const li = document.createElement("li");
    const doneTime = task.completedAt
      ? new Date(task.completedAt).toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
        })
      : "";
    const durationPart = task.estimatedMinutes ? ` (${task.estimatedMinutes} min)` : "";
    const timePart = doneTime ? ` • ${doneTime}` : "";
    li.textContent = `${task.title}${durationPart}${timePart}`;
    els.dailyCompletedList.appendChild(li);
  }

  els.weeklyStatsGrid.replaceChildren();
  if (isPlanner) {
    const onTimeText = weekly.onTimeRate !== null ? `${weekly.onTimeRate}%` : "N/A";
    els.weeklyStatsGrid.appendChild(createStatTile(weekly.totalCompletedWeek, "Done (7 Days)"));
    els.weeklyStatsGrid.appendChild(createStatTile(onTimeText, "On-Time Rate"));
    els.weeklyStatsGrid.appendChild(createStatTile(weekly.remainingBacklog, "Backlog Left"));
  } else {
    const bestDayText = weekly.bestDay
      ? `${weekly.bestDay.label} (${weekly.bestDay.completedCount})`
      : "—";
    els.weeklyStatsGrid.appendChild(createStatTile(weekly.totalCompletedWeek, "Done (7 Days)"));
    els.weeklyStatsGrid.appendChild(createStatTile(`${weekly.totalMinutesWeek}m`, "Total Minutes"));
    els.weeklyStatsGrid.appendChild(createStatTile(bestDayText, "Best Day"));
  }

  els.weeklyBarChart.replaceChildren();
  for (const day of weekly.days) {
    const col = document.createElement("div");
    col.className = `bar-col${day.isToday ? " is-today" : ""}`;
    col.title = `${day.dateKey}: ${day.completedCount} completed (${day.completedMinutes} min)`;

    const countEl = document.createElement("span");
    countEl.className = "bar-count";
    countEl.textContent = String(day.completedCount);

    const track = document.createElement("div");
    track.className = "bar-track";

    const fill = document.createElement("div");
    fill.className = "bar-fill";
    const heightPct = day.completedCount > 0
      ? Math.max(12, Math.round((day.completedCount / weekly.maxDailyCompleted) * 100))
      : 4;
    fill.style.height = `${heightPct}%`;

    track.appendChild(fill);

    const label = document.createElement("span");
    label.className = "bar-label";
    label.textContent = day.label;

    col.appendChild(countEl);
    col.appendChild(track);
    col.appendChild(label);
    els.weeklyBarChart.appendChild(col);
  }

  if (els.attitudeSummaryStrip) {
    const patterns = learnUserPatterns(state.tasks, state.decisionLog);
    const att = patterns.completionAttitude;
    const rows = [
      { key: "early", label: "Early", data: att.early },
      { key: "on_time", label: "On time", data: att.on_time },
      { key: "late", label: "Late", data: att.late },
    ];
    els.attitudeSummaryStrip.replaceChildren();
    for (const row of rows) {
      const pill = document.createElement("div");
      pill.className = `attitude-pill attitude-${row.key}`;
      const tags = [];
      if (row.data.topPriority) tags.push(row.data.topPriority);
      if (row.data.topCategory) tags.push(row.data.topCategory);
      const tagText = tags.length > 0 ? ` (${tags.join(" • ")})` : "";
      pill.textContent = `${row.label}: ${row.data.count}${tagText}`;
      els.attitudeSummaryStrip.appendChild(pill);
    }
  }
}

/**
 * Renders profile-aware recommendation cards with Accept, Modify, and Reject controls.
 * @param {object} els
 * @param {Array<object>} recommendations
 * @param {object} handlers
 */
function renderRecommendations(els, recommendations, handlers) {
  els.recommendationsCount.textContent = String(recommendations.length);
  els.recommendationsList.replaceChildren();
  els.recommendationsEmpty.hidden = recommendations.length > 0;

  for (const rec of recommendations) {
    const card = document.createElement("article");
    card.className = "rec-card";
    card.dataset.recommendationId = rec.id;

    const head = document.createElement("div");
    head.className = "rec-card-head";

    const badge = document.createElement("span");
    badge.className = "rec-badge";
    badge.textContent = rec.badge || "Suggestion";
    head.appendChild(badge);

    if (rec.scoreLabel) {
      const scoreEl = document.createElement("span");
      scoreEl.className = "rec-score";
      scoreEl.textContent = rec.scoreLabel;
      head.appendChild(scoreEl);
    }

    const body = document.createElement("div");
    const title = document.createElement("h3");
    title.className = "rec-title";
    title.textContent = rec.title;

    const reason = document.createElement("p");
    reason.className = "rec-reason";
    reason.textContent = rec.reason;

    body.appendChild(title);
    body.appendChild(reason);

    const actions = document.createElement("div");
    actions.className = "rec-actions";

    const acceptBtn = document.createElement("button");
    acceptBtn.type = "button";
    acceptBtn.className = "btn btn-primary btn-sm";
    acceptBtn.textContent = rec.acceptLabel || "Accept";
    acceptBtn.addEventListener("click", () => handlers.onAcceptRecommendation(rec));

    const modifyBtn = document.createElement("button");
    modifyBtn.type = "button";
    modifyBtn.className = "btn btn-ghost btn-sm";
    modifyBtn.textContent = "Modify";
    modifyBtn.addEventListener("click", () => handlers.onModifyRecommendation(rec));

    const rejectBtn = document.createElement("button");
    rejectBtn.type = "button";
    rejectBtn.className = "btn btn-danger-ghost btn-sm";
    rejectBtn.textContent = "Reject";
    rejectBtn.addEventListener("click", () => handlers.onRejectRecommendation(rec));

    actions.appendChild(acceptBtn);
    if (rec.taskId) {
      actions.appendChild(modifyBtn);
    }
    actions.appendChild(rejectBtn);

    card.appendChild(head);
    card.appendChild(body);
    card.appendChild(actions);
    els.recommendationsList.appendChild(card);
  }
}

function openDialogSafely(dialogEl) {
  lastFocusedElement = document.activeElement;
  if (!dialogEl.open) {
    dialogEl.showModal();
  }
}

function closeDialogSafely(dialogEl) {
  if (dialogEl.open) {
    dialogEl.close();
  }
  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
    lastFocusedElement.focus();
    lastFocusedElement = null;
  }
}

/**
 * Opens the Edit Task modal populated with the selected task's fields.
 * @param {object} els
 * @param {object} task
 */
export function openEditModal(els, task) {
  setFormError(els.editFormError, "");

  els.editTaskId.value = task.id;
  els.editTitle.value = task.title || "";
  els.editDueDate.value = task.dueDate ? task.dueDate.slice(0, 10) : "";
  els.editEstimatedMinutes.value =
    task.estimatedMinutes !== null && task.estimatedMinutes !== undefined
      ? String(task.estimatedMinutes)
      : "";
  els.editPriority.value = task.priority || "medium";
  const taskCat = (task.category || "General").trim() || "General";
  const hasOption = [...els.editCategory.options].some((opt) => opt.value === taskCat);
  if (hasOption) {
    els.editCategory.value = taskCat;
    syncCustomCategoryInput(els.editCategory, els.editCategoryCustom);
  } else {
    els.editCategory.value = "__custom__";
    syncCustomCategoryInput(els.editCategory, els.editCategoryCustom);
    els.editCategoryCustom.value = taskCat;
  }
  els.editTimeOfDay.value = task.preferredTimeOfDay || "any";
  els.editNotes.value = task.notes || "";

  openDialogSafely(els.editModal);
  els.editTitle.focus();
}

export function closeEditModal(els) {
  setFormError(els.editFormError, "");
  closeDialogSafely(els.editModal);
}

/**
 * Opens the Modify Recommendation modal prefilled with the suggested patch.
 * @param {object} els
 * @param {object} rec
 * @param {object} task
 */
export function openModifyRecModal(els, rec, task) {
  setFormError(els.modifyRecError, "");
  const patch = rec.proposedPatch || {};

  els.modifyRecId.value = rec.id;
  els.modifyRecTaskId.value = task.id;
  els.modifyRecContext.textContent = `${rec.badge}: ${rec.reason}`;
  els.modifyRecTitle.value = patch.title !== undefined ? patch.title : task.title || "";
  els.modifyRecDueDate.value =
    patch.dueDate !== undefined
      ? patch.dueDate || ""
      : task.dueDate
        ? task.dueDate.slice(0, 10)
        : "";
  const mins =
    patch.estimatedMinutes !== undefined
      ? patch.estimatedMinutes
      : task.estimatedMinutes;
  els.modifyRecMinutes.value =
    mins !== null && mins !== undefined ? String(mins) : "";
  els.modifyRecPriority.value = patch.priority || task.priority || "medium";
  els.modifyRecTod.value = patch.preferredTimeOfDay || task.preferredTimeOfDay || "any";
  els.modifyRecNotes.value = patch.notes !== undefined ? patch.notes : task.notes || "";

  openDialogSafely(els.modifyRecModal);
  els.modifyRecTitle.focus();
}

export function closeModifyRecModal(els) {
  setFormError(els.modifyRecError, "");
  closeDialogSafely(els.modifyRecModal);
}

/**
 * Reads values from the Modify Recommendation form.
 * @param {object} els
 */
export function readModifyRecForm(els) {
  const formData = new FormData(els.modifyRecForm);
  return {
    recId: String(formData.get("recId") || ""),
    taskId: String(formData.get("taskId") || ""),
    patch: {
      title: String(formData.get("title") || ""),
      dueDate: String(formData.get("dueDate") || ""),
      estimatedMinutes: String(formData.get("estimatedMinutes") || ""),
      priority: String(formData.get("priority") || "medium"),
      preferredTimeOfDay: String(formData.get("preferredTimeOfDay") || "any"),
      notes: String(formData.get("notes") || ""),
    },
  };
}

function updateSettingsPrefsVisibility(els, selectedType) {
  const isPlanner = selectedType === USER_TYPE_IDS.STRUCTURED_PLANNER;
  els.settingsPlannerPrefs.hidden = !isPlanner;
  els.settingsAdapterPrefs.hidden = isPlanner;

  const optionLabels = els.settingsProfileOptions.querySelectorAll(".settings-profile-option");
  for (const label of optionLabels) {
    label.classList.toggle("is-selected", label.dataset.profileType === selectedType);
  }
}

/**
 * Opens the Settings modal populated with the active user profile & preferences.
 * @param {object} els
 * @param {object} userProfile
 */
export function openSettingsModal(els, userProfile) {
  setFormError(els.settingsFormError, "");
  const activeType = userProfile.type || USER_TYPE_IDS.STRUCTURED_PLANNER;
  const prefs = userProfile.preferences;

  els.settingsProfileOptions.replaceChildren();
  for (const model of listUserModels()) {
    const label = document.createElement("label");
    label.className = "settings-profile-option";
    label.dataset.profileType = model.id;

    const head = document.createElement("div");
    head.className = "settings-profile-option-head";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "profileType";
    radio.value = model.id;
    radio.checked = model.id === activeType;
    radio.addEventListener("change", () => updateSettingsPrefsVisibility(els, model.id));

    const title = document.createElement("span");
    title.textContent = model.name;

    head.appendChild(radio);
    head.appendChild(title);

    const desc = document.createElement("span");
    desc.className = "settings-profile-option-desc";
    desc.textContent = model.tagline;

    label.appendChild(head);
    label.appendChild(desc);
    els.settingsProfileOptions.appendChild(label);
  }

  els.prefOverloadHours.value = String(prefs.overloadThresholdHours ?? 6);
  els.prefReminderTimes.value = Array.isArray(prefs.scheduledReminderTimes)
    ? prefs.scheduledReminderTimes.join(", ")
    : "09:00, 18:00";

  els.prefAvailableMinutes.value = String(prefs.availableMinutes ?? 30);
  els.prefTimeOfDay.value = prefs.timeOfDayOverride || "auto";
  els.prefPauseGentle.checked = Boolean(prefs.gentleRemindersPaused);

  updateSettingsPrefsVisibility(els, activeType);
  openDialogSafely(els.settingsModal);
}

export function closeSettingsModal(els) {
  setFormError(els.settingsFormError, "");
  closeDialogSafely(els.settingsModal);
}

/**
 * Opens the Testing & Decision Log modal and renders recorded autonomy choices.
 * @param {object} els
 * @param {Array<object>} decisionLog
 */
export function openTestingModal(els, decisionLog = []) {
  const accepted = decisionLog.filter((d) => d.action === "accepted").length;
  const modified = decisionLog.filter((d) => d.action === "modified").length;
  const rejected = decisionLog.filter((d) => d.action === "rejected").length;

  els.decisionLogStats.replaceChildren();
  const chips = [
    `Total: ${decisionLog.length}`,
    `Accepted: ${accepted}`,
    `Modified: ${modified}`,
    `Rejected: ${rejected}`,
  ];
  for (const label of chips) {
    const chip = document.createElement("span");
    chip.className = "behavior-chip";
    chip.textContent = label;
    els.decisionLogStats.appendChild(chip);
  }

  els.decisionLogList.replaceChildren();
  els.decisionLogEmpty.hidden = decisionLog.length > 0;
  for (const entry of decisionLog.slice(0, 40)) {
    const li = document.createElement("li");
    li.className = "decision-log-item";

    const meta = document.createElement("div");
    meta.className = "decision-log-meta";
    const left = document.createElement("span");
    left.textContent = `${String(entry.action || "").toUpperCase()} • ${entry.engine || "suggestion"}`;
    const right = document.createElement("span");
    right.textContent = entry.timestamp ? new Date(entry.timestamp).toLocaleString() : "";
    meta.appendChild(left);
    meta.appendChild(right);

    const summary = document.createElement("div");
    summary.textContent = entry.summary || entry.taskTitle || "Decision recorded";

    li.appendChild(meta);
    li.appendChild(summary);
    els.decisionLogList.appendChild(li);
  }

  openDialogSafely(els.testingModal);
}

export function closeTestingModal(els) {
  closeDialogSafely(els.testingModal);
}

/**
 * Renders the All Tasks modal list according to its status and sort filters.
 * @param {object} els
 * @param {object} state
 * @param {object} handlers
 */
export function renderAllTasksModal(els, state, handlers) {
  const statusFilter = els.allTasksStatusFilter.value || "pending";
  const sortBy = els.allTasksSort.value || "deadline";
  const { pending, completed } = splitTasksByStatus(state.tasks);

  let filtered = [];
  if (statusFilter === "pending") {
    filtered = pending;
    els.allTasksModalTitle.textContent = "All Pending Tasks";
  } else if (statusFilter === "completed") {
    filtered = completed;
    els.allTasksModalTitle.textContent = "All Completed Tasks";
  } else {
    filtered = [...pending, ...completed];
    els.allTasksModalTitle.textContent = "All Tasks";
  }

  const sorted = sortTasks(filtered, sortBy);
  els.allTasksCount.textContent = String(sorted.length);
  els.allTasksList.replaceChildren();
  els.allTasksEmpty.hidden = sorted.length > 0;

  for (const task of sorted) {
    els.allTasksList.appendChild(buildTaskElement(task, handlers));
  }
}

/**
 * Opens the All Tasks modal initialized to the chosen status and current sort.
 * @param {object} els
 * @param {object} state
 * @param {object} handlers
 * @param {"pending" | "completed" | "all"} initialStatus
 */
export function openAllTasksModal(els, state, handlers, initialStatus = "pending") {
  els.allTasksStatusFilter.value = initialStatus;
  if (initialStatus === "pending" && els.pendingSort) {
    els.allTasksSort.value = els.pendingSort.value || "deadline";
  } else if (initialStatus === "completed" && els.completedSort) {
    els.allTasksSort.value = els.completedSort.value || "deadline";
  }
  renderAllTasksModal(els, state, handlers);
  openDialogSafely(els.allTasksModal);
}

export function closeAllTasksModal(els) {
  closeDialogSafely(els.allTasksModal);
}

/**
 * Validates and extracts settings form values.
 * @param {object} els
 * @returns {{ ok: true, value: object } | { ok: false, error: string }}
 */
export function readSettingsForm(els) {
  const formData = new FormData(els.settingsForm);
  const profileType = String(formData.get("profileType") || "");
  if (
    profileType !== USER_TYPE_IDS.STRUCTURED_PLANNER &&
    profileType !== USER_TYPE_IDS.FLEXIBLE_ADAPTER
  ) {
    return { ok: false, error: "Please select a valid user profile." };
  }

  const overloadHours = Number(formData.get("overloadThresholdHours"));
  if (Number.isNaN(overloadHours) || overloadHours < 1 || overloadHours > 24) {
    return {
      ok: false,
      error: "Overload threshold must be between 1 and 24 hours.",
    };
  }

  const rawTimes = String(formData.get("scheduledReminderTimes") || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const timeStr of rawTimes) {
    if (!timePattern.test(timeStr)) {
      return {
        ok: false,
        error: `Invalid reminder time "${timeStr}". Use 24-hour HH:MM format (e.g., 09:00, 18:00).`,
      };
    }
  }

  const availableMinutes = Number(formData.get("availableMinutes")) || 30;
  const timeOfDayOverride = String(formData.get("timeOfDayOverride") || "auto");
  const gentleRemindersPaused = els.prefPauseGentle.checked;

  return {
    ok: true,
    value: {
      type: profileType,
      preferences: {
        overloadThresholdHours: overloadHours,
        scheduledReminderTimes: rawTimes,
        availableMinutes,
        timeOfDayOverride,
        gentleRemindersPaused,
      },
    },
  };
}

/**
 * Shows a temporary status toast with an optional action button (e.g., Undo).
 * @param {object} els
 * @param {string} message
 * @param {{ actionLabel?: string, onAction?: () => void }} options
 */
export function showToast(els, message, options = {}) {
  if (activeToastTimer) {
    window.clearTimeout(activeToastTimer);
    activeToastTimer = null;
  }

  els.toastRegion.replaceChildren();

  const toast = document.createElement("div");
  toast.className = "toast";

  const text = document.createElement("span");
  text.textContent = message;
  toast.appendChild(text);

  if (options.actionLabel && typeof options.onAction === "function") {
    const actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.className = "toast-action";
    actionBtn.textContent = options.actionLabel;
    actionBtn.addEventListener("click", () => {
      options.onAction();
      els.toastRegion.replaceChildren();
    });
    toast.appendChild(actionBtn);
  }

  els.toastRegion.appendChild(toast);

  activeToastTimer = window.setTimeout(() => {
    els.toastRegion.replaceChildren();
    activeToastTimer = null;
  }, 4500);
}
