/**
 * Behavioral configuration models for the two user types.
 * Drives form validation, visible dashboard widgets, reminder cadence,
 * and enabled recommendation engines (not just theme/labels).
 */

export const USER_TYPE_IDS = {
  STRUCTURED_PLANNER: "structured_planner",
  FLEXIBLE_ADAPTER: "flexible_adapter",
};

export const USER_MODELS = {
  [USER_TYPE_IDS.STRUCTURED_PLANNER]: {
    id: USER_TYPE_IDS.STRUCTURED_PLANNER,
    name: "Structured Planner",
    shortLabel: "Planner",
    themeClass: "profile-planner",
    persona: "College student or planner managing fixed deadlines",
    tagline: "Finish everything on time with clear priorities and zero surprises.",
    description:
      "Best if you plan ahead, set firm due dates, and want help avoiding last-minute deadline clustering.",
    behaviorHighlights: [
      "Requires due date and estimated duration on new tasks",
      "Organizes work by deadline groups & an Urgent/Important matrix",
      "Scheduled reminders at your chosen times + workload overload warnings",
    ],
    taskForm: {
      mode: "structured",
      requiredFields: ["title", "dueDate", "estimatedMinutes"],
      expandedByDefault: true,
      helperHint: "Due date and estimated minutes are required for deadline & workload planning.",
      titlePlaceholder: "e.g., Complete HCI milestone 2 report",
    },
    defaultView: "deadline_grouped",
    dashboardWidgets: [
      "deadline_groups",
      "priority_matrix",
      "scheduled_reminders_banner",
      "workload_guard",
    ],
    reminderPolicy: {
      mode: "scheduled",
      label: "Scheduled reminders at your preferred times",
      maxPerDay: null,
    },
    enabledRecommendationEngines: [
      "prioritization",
      "overload_warning",
      "scheduled_reminder",
    ],
    summaryEmphasis: "deadline_adherence",
  },

  [USER_TYPE_IDS.FLEXIBLE_ADAPTER]: {
    id: USER_TYPE_IDS.FLEXIBLE_ADAPTER,
    name: "Flexible Adapter",
    shortLabel: "Adapter",
    themeClass: "profile-adapter",
    persona: "Freelancer or working student with an irregular schedule",
    tagline: "Make steady progress in free pockets of time without feeling boxed in.",
    description:
      "Best if you capture tasks on the fly, work by energy and free minutes, and prefer gentle nudges over strict schedules.",
    behaviorHighlights: [
      "Minimal quick-capture task form (only title required)",
      "Focuses on what fits your available minutes & time of day",
      "Gentle low-frequency nudges (max 1/day) + alerts for 3+ day stalled tasks",
    ],
    taskForm: {
      mode: "minimal",
      requiredFields: ["title"],
      expandedByDefault: false,
      helperHint: "Quick capture: only title is required. Add optional details anytime.",
      titlePlaceholder: "e.g., Outline slides or reply to client email",
    },
    defaultView: "available_now",
    dashboardWidgets: [
      "available_now_selector",
      "time_of_day_indicator",
      "recurring_unfinished_watch",
      "gentle_reminder_status",
    ],
    reminderPolicy: {
      mode: "low_frequency",
      label: "Low-frequency gentle nudges (at most 1/day, easy snooze & mute)",
      maxPerDay: 1,
    },
    enabledRecommendationEngines: [
      "what_fits_now",
      "recurring_unfinished",
      "gentle_reminder",
    ],
    summaryEmphasis: "momentum_and_wins",
  },
};

/**
 * Returns the configuration model for a given user type ID, or null.
 * @param {string | null} typeId
 */
export function getUserModel(typeId) {
  if (!typeId || !Object.prototype.hasOwnProperty.call(USER_MODELS, typeId)) {
    return null;
  }
  return USER_MODELS[typeId];
}

/**
 * Returns all available user models in display order.
 */
export function listUserModels() {
  return [
    USER_MODELS[USER_TYPE_IDS.STRUCTURED_PLANNER],
    USER_MODELS[USER_TYPE_IDS.FLEXIBLE_ADAPTER],
  ];
}

/**
 * Returns required task field names for the given user profile type.
 * @param {string | null} typeId
 * @returns {string[]}
 */
export function getRequiredTaskFields(typeId) {
  const model = getUserModel(typeId);
  return model ? model.taskForm.requiredFields : ["title"];
}

/**
 * Checks whether a recommendation engine ID is enabled for the profile type.
 * @param {string | null} typeId
 * @param {string} engineId
 * @returns {boolean}
 */
export function isRecommendationEngineEnabled(typeId, engineId) {
  const model = getUserModel(typeId);
  if (!model) return false;
  return model.enabledRecommendationEngines.includes(engineId);
}
