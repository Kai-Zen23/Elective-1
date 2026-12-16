/**
 * DOM rendering and UI interactions for the Smart To-Do List app.
 */

import { getTaskStats, isTaskOverdue, splitTasksByStatus } from "./tasks.js";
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
    addDueRequired: document.getElementById("add-due-required"),
    addMinutesRequired: document.getElementById("add-minutes-required"),
    addDetailsToggleRow: document.getElementById("add-details-toggle-row"),
    toggleAddDetailsBtn: document.getElementById("toggle-add-details-btn"),
    addOptionalFields: document.getElementById("add-optional-fields"),
    addFormError: document.getElementById("add-form-error"),

    pendingCount: document.getElementById("pending-count"),
    pendingList: document.getElementById("pending-list"),
    pendingEmpty: document.getElementById("pending-empty"),

    completedCount: document.getElementById("completed-count"),
    completedList: document.getElementById("completed-list"),
    completedEmpty: document.getElementById("completed-empty"),

    editModal: document.getElementById("edit-modal"),
    editForm: document.getElementById("edit-task-form"),
    editTaskId: document.getElementById("edit-task-id"),
    editTitle: document.getElementById("edit-title"),
    editDueDate: document.getElementById("edit-due-date"),
    editEstimatedMinutes: document.getElementById("edit-estimated-minutes"),
    editPriority: document.getElementById("edit-priority"),
    editCategory: document.getElementById("edit-category"),
    editTimeOfDay: document.getElementById("edit-time-of-day"),
    editNotes: document.getElementById("edit-notes"),
    editFormError: document.getElementById("edit-form-error"),
    editModalClose: document.getElementById("edit-modal-close"),
    editCancelBtn: document.getElementById("edit-cancel-btn"),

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
  return {
    title: String(formData.get("title") || ""),
    dueDate: String(formData.get("dueDate") || ""),
    estimatedMinutes: String(formData.get("estimatedMinutes") || ""),
    priority: String(formData.get("priority") || "medium"),
    category: String(formData.get("category") || ""),
    preferredTimeOfDay: String(formData.get("preferredTimeOfDay") || "any"),
    notes: String(formData.get("notes") || ""),
  };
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

  if (task.dueDate) {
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

function renderList(listEl, emptyEl, items, handlers) {
  listEl.replaceChildren();
  emptyEl.hidden = items.length > 0;

  for (const task of items) {
    listEl.appendChild(buildTaskElement(task, handlers));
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
      ? "− Hide optional details"
      : "+ Add optional details (due date, time, notes)";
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
  syncAddFormBehavior(els, model, Boolean(options.resetAddDetails));

  const { pending, completed } = splitTasksByStatus(state.tasks);
  renderProgress(els, state.tasks);
  renderList(els.pendingList, els.pendingEmpty, pending, handlers);
  renderList(els.completedList, els.completedEmpty, completed, handlers);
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
  els.editCategory.value = task.category || "";
  els.editTimeOfDay.value = task.preferredTimeOfDay || "any";
  els.editNotes.value = task.notes || "";

  openDialogSafely(els.editModal);
  els.editTitle.focus();
}

export function closeEditModal(els) {
  setFormError(els.editFormError, "");
  closeDialogSafely(els.editModal);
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
