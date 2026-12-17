/**
 * Persistence wrapper around localStorage for the Smart To-Do List app.
 */

export const STORAGE_KEY = "smartTodoApp_v1";
export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Returns a fresh copy of the default user preferences object.
 * @returns {object}
 */
export function createDefaultPreferences() {
  return {
    overloadThresholdHours: 6,
    scheduledReminderTimes: ["09:00", "18:00"],
    lastTriggeredReminderSlot: null,
    availableMinutes: 30,
    timeOfDayOverride: "auto",
    lastGentleNudgeDate: null,
    gentleRemindersPaused: false,
  };
}

/**
 * Returns a fresh root storage object matching the Prompt 1.1 schema.
 * @returns {object}
 */
export function createDefaultState() {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    userProfile: {
      type: null,
      onboardingCompleted: false,
      updatedAt: new Date().toISOString(),
      preferences: createDefaultPreferences(),
    },
    tasks: [],
    decisionLog: [],
    recommendationStates: {},
  };
}

/**
 * Ensures loaded state conforms to the expected top-level shape.
 * @param {unknown} raw
 * @returns {object}
 */
export function normalizeState(raw) {
  const defaults = createDefaultState();
  if (!raw || typeof raw !== "object") {
    return defaults;
  }

  const rawProfile =
    raw.userProfile && typeof raw.userProfile === "object" ? raw.userProfile : {};
  const rawPrefs =
    rawProfile.preferences && typeof rawProfile.preferences === "object"
      ? rawProfile.preferences
      : {};

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    userProfile: {
      type:
        rawProfile.type === "structured_planner" ||
        rawProfile.type === "flexible_adapter"
          ? rawProfile.type
          : null,
      onboardingCompleted: Boolean(rawProfile.onboardingCompleted),
      updatedAt:
        typeof rawProfile.updatedAt === "string"
          ? rawProfile.updatedAt
          : defaults.userProfile.updatedAt,
      preferences: {
        ...createDefaultPreferences(),
        ...rawPrefs,
        scheduledReminderTimes: Array.isArray(rawPrefs.scheduledReminderTimes)
          ? rawPrefs.scheduledReminderTimes
          : defaults.userProfile.preferences.scheduledReminderTimes,
      },
    },
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    decisionLog: Array.isArray(raw.decisionLog) ? raw.decisionLog : [],
    recommendationStates:
      raw.recommendationStates && typeof raw.recommendationStates === "object"
        ? raw.recommendationStates
        : {},
  };
}

/**
 * Loads application state from localStorage safely.
 * @returns {object}
 */
export function loadState() {
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return createDefaultState();
    }
    return normalizeState(JSON.parse(serialized));
  } catch (error) {
    console.warn("Failed to load state from localStorage; using defaults.", error);
    return createDefaultState();
  }
}

/**
 * Saves application state to localStorage.
 * @param {object} state
 * @returns {{ ok: boolean, error?: string }}
 */
export function saveState(state) {
  try {
    const normalized = normalizeState(state);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { ok: true };
  } catch (error) {
    console.error("Failed to save state to localStorage.", error);
    return {
      ok: false,
      error: "Unable to save changes to localStorage.",
    };
  }
}

/**
 * Resets localStorage back to an empty default state.
 * @returns {object}
 */
export function resetState() {
  const fresh = createDefaultState();
  saveState(fresh);
  return fresh;
}
