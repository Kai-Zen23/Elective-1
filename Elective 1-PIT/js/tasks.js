/**
 * Core task CRUD, validation, sorting, and summary metrics.
 */

export const PRIORITY_LEVELS = ["low", "medium", "high"];
export const TIME_OF_DAY_OPTIONS = ["any", "morning", "afternoon", "evening"];

/**
 * Generates a unique prefixed identifier.
 * @param {string} prefix
 * @returns {string}
 */
export function generateId(prefix = "task") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${randomPart}`;
}

/**
 * Returns YYYY-MM-DD in the user's local timezone.
 * @param {Date} date
 * @returns {string}
 */
export function toLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Validates and normalizes raw task form values.
 * @param {object} input
 * @param {string[]} requiredFields
 * @returns {{ valid: true, value: object } | { valid: false, error: string }}
 */
export function normalizeTaskInput(input = {}, requiredFields = ["title"]) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) {
    return { valid: false, error: "Please enter a task title." };
  }

  let estimatedMinutes = null;
  if (
    input.estimatedMinutes !== undefined &&
    input.estimatedMinutes !== null &&
    String(input.estimatedMinutes).trim() !== ""
  ) {
    const parsed = Number(input.estimatedMinutes);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1440) {
      return {
        valid: false,
        error: "Estimated minutes must be a whole number between 1 and 1440.",
      };
    }
    estimatedMinutes = parsed;
  } else if (requiredFields.includes("estimatedMinutes")) {
    return {
      valid: false,
      error: "Please enter estimated minutes (required for Structured Planner).",
    };
  }

  let dueDate = null;
  if (typeof input.dueDate === "string" && input.dueDate.trim() !== "") {
    dueDate = input.dueDate.trim();
  } else if (requiredFields.includes("dueDate")) {
    return {
      valid: false,
      error: "Please choose a due date (required for Structured Planner).",
    };
  }

  const priority = PRIORITY_LEVELS.includes(input.priority)
    ? input.priority
    : "medium";

  const category =
    typeof input.category === "string" && input.category.trim() !== ""
      ? input.category.trim()
      : "General";

  const notes = typeof input.notes === "string" ? input.notes.trim() : "";

  const preferredTimeOfDay = TIME_OF_DAY_OPTIONS.includes(input.preferredTimeOfDay)
    ? input.preferredTimeOfDay
    : "any";

  return {
    valid: true,
    value: {
      title,
      notes,
      dueDate,
      estimatedMinutes,
      priority,
      category,
      preferredTimeOfDay,
    },
  };
}

/**
 * Creates a full Task entity matching the Prompt 1.1 JSON schema.
 * @param {object} input
 * @param {{ now?: Date, requiredFields?: string[] } | Date} options
 * @returns {{ ok: true, task: object } | { ok: false, error: string }}
 */
export function createTask(input, options = {}) {
  const now = options instanceof Date ? options : options.now || new Date();
  const requiredFields =
    options instanceof Date || !Array.isArray(options.requiredFields)
      ? ["title"]
      : options.requiredFields;

  const validation = normalizeTaskInput(input, requiredFields);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  return {
    ok: true,
    task: {
      id: generateId("task"),
      ...validation.value,
      status: "pending",
      createdAt: now.toISOString(),
      completedAt: null,
      postponeCount: 0,
      lastPostponedAt: null,
      reminderSnoozedUntil: null,
      remindersMuted: false,
    },
  };
}

/**
 * Appends a new validated task to the task list.
 * @param {Array<object>} tasks
 * @param {object} input
 * @param {{ now?: Date, requiredFields?: string[] } | Date} options
 */
export function addTask(tasks, input, options = {}) {
  const result = createTask(input, options);
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    task: result.task,
    tasks: [result.task, ...tasks],
  };
}

/**
 * Updates an existing task by ID while preserving creation metadata.
 * @param {Array<object>} tasks
 * @param {string} taskId
 * @param {object} patch
 * @param {{ now?: Date, requiredFields?: string[] } | Date} options
 */
export function updateTask(tasks, taskId, patch, options = {}) {
  const now = options instanceof Date ? options : options.now || new Date();
  const requiredFields =
    options instanceof Date || !Array.isArray(options.requiredFields)
      ? ["title"]
      : options.requiredFields;

  const existing = tasks.find((item) => item.id === taskId);
  if (!existing) {
    return { ok: false, error: "Task could not be found." };
  }

  const mergedInput = {
    title: patch.title !== undefined ? patch.title : existing.title,
    notes: patch.notes !== undefined ? patch.notes : existing.notes,
    dueDate: patch.dueDate !== undefined ? patch.dueDate : existing.dueDate,
    estimatedMinutes:
      patch.estimatedMinutes !== undefined
        ? patch.estimatedMinutes
        : existing.estimatedMinutes,
    priority: patch.priority !== undefined ? patch.priority : existing.priority,
    category: patch.category !== undefined ? patch.category : existing.category,
    preferredTimeOfDay:
      patch.preferredTimeOfDay !== undefined
        ? patch.preferredTimeOfDay
        : existing.preferredTimeOfDay,
  };

  const validation = normalizeTaskInput(mergedInput, requiredFields);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const dueWasPushedBack =
    Boolean(existing.dueDate) &&
    Boolean(validation.value.dueDate) &&
    validation.value.dueDate.slice(0, 10) > existing.dueDate.slice(0, 10);

  const updatedTask = {
    ...existing,
    ...validation.value,
    postponeCount: dueWasPushedBack
      ? (existing.postponeCount || 0) + 1
      : existing.postponeCount || 0,
    lastPostponedAt: dueWasPushedBack
      ? now.toISOString()
      : existing.lastPostponedAt || null,
  };

  return {
    ok: true,
    task: updatedTask,
    tasks: tasks.map((item) => (item.id === taskId ? updatedTask : item)),
  };
}

/**
 * Deletes a task by ID and returns both the updated list and removed item/index.
 * @param {Array<object>} tasks
 * @param {string} taskId
 */
export function deleteTask(tasks, taskId) {
  const index = tasks.findIndex((item) => item.id === taskId);
  if (index === -1) {
    return { ok: false, error: "Task could not be found." };
  }

  const deletedTask = tasks[index];
  const nextTasks = tasks.filter((item) => item.id !== taskId);
  return {
    ok: true,
    deletedTask,
    deletedIndex: index,
    tasks: nextTasks,
  };
}

/**
 * Re-inserts a previously deleted task at its original index (used for Undo).
 * @param {Array<object>} tasks
 * @param {object} task
 * @param {number} index
 */
export function restoreTask(tasks, task, index = 0) {
  if (!task || tasks.some((item) => item.id === task.id)) {
    return tasks;
  }
  const nextTasks = [...tasks];
  const boundedIndex = Math.max(0, Math.min(index, nextTasks.length));
  nextTasks.splice(boundedIndex, 0, task);
  return nextTasks;
}

/**
 * Toggles a task between pending and completed states.
 * @param {Array<object>} tasks
 * @param {string} taskId
 * @param {Date} now
 */
export function toggleTaskStatus(tasks, taskId, now = new Date()) {
  const existing = tasks.find((item) => item.id === taskId);
  if (!existing) {
    return { ok: false, error: "Task could not be found." };
  }

  const nextStatus = existing.status === "completed" ? "pending" : "completed";
  const updatedTask = {
    ...existing,
    status: nextStatus,
    completedAt: nextStatus === "completed" ? now.toISOString() : null,
  };

  return {
    ok: true,
    task: updatedTask,
    tasks: tasks.map((item) => (item.id === taskId ? updatedTask : item)),
  };
}

/**
 * Checks whether a pending task's due date is strictly before today's local date.
 * @param {object} task
 * @param {Date} now
 * @returns {boolean}
 */
export function isTaskOverdue(task, now = new Date()) {
  if (!task || task.status === "completed" || !task.dueDate) {
    return false;
  }
  return task.dueDate.slice(0, 10) < toLocalDateKey(now);
}

/**
 * Splits tasks into separate Pending and Completed arrays.
 * @param {Array<object>} tasks
 * @returns {{ pending: Array<object>, completed: Array<object> }}
 */
export function splitTasksByStatus(tasks) {
  const pending = [];
  const completed = [];

  for (const task of tasks) {
    if (task.status === "completed") {
      completed.push(task);
    } else {
      pending.push(task);
    }
  }

  pending.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  completed.sort((a, b) =>
    (b.completedAt || b.createdAt || "").localeCompare(a.completedAt || a.createdAt || "")
  );

  return { pending, completed };
}

/**
 * Computes counts and completion rate for progress indicators.
 * @param {Array<object>} tasks
 */
export function getTaskStats(tasks) {
  const total = tasks.length;
  const completedCount = tasks.filter((item) => item.status === "completed").length;
  const pendingCount = total - completedCount;
  const completionRate = total === 0 ? 0 : Math.round((completedCount / total) * 100);

  return {
    total,
    pendingCount,
    completedCount,
    completionRate,
  };
}
