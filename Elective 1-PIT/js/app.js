/**
 * Application entry point wiring storage, user profiles, task logic, and UI rendering.
 */

import { loadState, resetState, saveState } from "./storage.js";
import {
  addTask,
  deleteTask,
  restoreTask,
  toLocalDateKey,
  toggleTaskStatus,
  updateTask,
} from "./tasks.js";
import {
  closeAllTasksModal,
  closeEditModal,
  closeModifyRecModal,
  closeSettingsModal,
  closeTestingModal,
  getElements,
  openAllTasksModal,
  openEditModal,
  openModifyRecModal,
  openSettingsModal,
  openTestingModal,
  readModifyRecForm,
  readSettingsForm,
  readTaskForm,
  renderAllTasksModal,
  renderApp,
  setFormError,
  showToast,
  syncCustomCategoryInput,
  toggleAddDetails,
} from "./ui.js";
import { createDecisionLogEntry } from "./recommendations.js";
import {
  buildDailySummary,
  buildWeeklySummary,
  formatSummaryText,
} from "./reports.js";
import { createSampleTasks } from "./testingSupport.js";
import { getRequiredTaskFields, getUserModel } from "./userModels.js";

const SEED_FLAG_KEY = "smartTodoApp_seeded_20_v1";

let state = loadState();
let pendingModifyRec = null;
const els = getElements();

if (state.tasks.length === 0 && !window.localStorage.getItem(SEED_FLAG_KEY)) {
  state = {
    ...state,
    tasks: createSampleTasks(),
  };
  saveState(state);
  window.localStorage.setItem(SEED_FLAG_KEY, "1");
}

function commitAndRender(renderOptions = {}) {
  const saved = saveState(state);
  if (!saved.ok) {
    showToast(els, saved.error);
  }
  renderApp(els, state, appHandlers, renderOptions);
}

const appHandlers = {
  onSelectProfile(typeId) {
    const model = getUserModel(typeId);
    if (!model) return;

    state = {
      ...state,
      userProfile: {
        ...state.userProfile,
        type: typeId,
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      },
    };
    commitAndRender({ resetAddDetails: true });
    showToast(els, `${model.name} profile active.`);
  },

  onToggle(taskId) {
    const result = toggleTaskStatus(state.tasks, taskId);
    if (!result.ok) {
      showToast(els, result.error);
      return;
    }
    state = { ...state, tasks: result.tasks };
    commitAndRender();
    showToast(
      els,
      result.task.status === "completed"
        ? "Task marked as completed."
        : "Task moved back to Pending."
    );
  },

  onEdit(taskId) {
    const target = state.tasks.find((item) => item.id === taskId);
    if (!target) {
      showToast(els, "Task could not be found.");
      return;
    }
    openEditModal(els, target);
  },

  onDelete(taskId) {
    const result = deleteTask(state.tasks, taskId);
    if (!result.ok) {
      showToast(els, result.error);
      return;
    }
    state = { ...state, tasks: result.tasks };
    commitAndRender();
    showToast(els, `Deleted "${result.deletedTask.title}".`, {
      actionLabel: "Undo",
      onAction: () => {
        state = {
          ...state,
          tasks: restoreTask(state.tasks, result.deletedTask, result.deletedIndex),
        };
        commitAndRender();
      },
    });
  },

  onAcceptRecommendation(rec) {
    let nextTasks = state.tasks;
    if (rec.taskId && rec.proposedPatch && Object.keys(rec.proposedPatch).length > 0) {
      const updated = updateTask(state.tasks, rec.taskId, rec.proposedPatch, {
        requiredFields: ["title"],
      });
      if (!updated.ok) {
        showToast(els, updated.error);
        return;
      }
      nextTasks = updated.tasks;
    }

    const nextPrefs = rec.preferencePatch
      ? { ...state.userProfile.preferences, ...rec.preferencePatch }
      : state.userProfile.preferences;

    const logEntry = createDecisionLogEntry({
      recommendation: rec,
      action: "accepted",
      profileType: state.userProfile.type,
      summary: `Accepted: ${rec.title}`,
    });

    state = {
      ...state,
      tasks: nextTasks,
      userProfile: {
        ...state.userProfile,
        preferences: nextPrefs,
      },
      recommendationStates: {
        ...state.recommendationStates,
        [rec.id]: { status: "resolved", until: null },
      },
      decisionLog: [logEntry, ...state.decisionLog],
    };

    commitAndRender();
    showToast(els, `Accepted suggestion: ${rec.badge}`);
  },

  onModifyRecommendation(rec) {
    const target = state.tasks.find((item) => item.id === rec.taskId);
    if (!target) {
      showToast(els, "Associated task could not be found.");
      return;
    }
    pendingModifyRec = rec;
    openModifyRecModal(els, rec, target);
  },

  onRejectRecommendation(rec) {
    const nextPrefs = rec.preferencePatch
      ? { ...state.userProfile.preferences, ...rec.preferencePatch }
      : state.userProfile.preferences;

    const logEntry = createDecisionLogEntry({
      recommendation: rec,
      action: "rejected",
      profileType: state.userProfile.type,
      summary: `Rejected: ${rec.title}`,
    });

    state = {
      ...state,
      userProfile: {
        ...state.userProfile,
        preferences: nextPrefs,
      },
      recommendationStates: {
        ...state.recommendationStates,
        [rec.id]: { status: "dismissed", until: null },
      },
      decisionLog: [logEntry, ...state.decisionLog],
    };

    commitAndRender();
    showToast(els, "Suggestion dismissed.");
  },
};

function handleAddSubmit(event) {
  event.preventDefault();
  setFormError(els.addFormError, "");

  const input = readTaskForm(els.addForm);
  const requiredFields = getRequiredTaskFields(state.userProfile.type);
  const result = addTask(state.tasks, input, { requiredFields });

  if (!result.ok) {
    setFormError(els.addFormError, result.error);
    els.addTitle.focus();
    return;
  }

  state = { ...state, tasks: result.tasks };
  els.addForm.reset();
  commitAndRender({ resetAddDetails: true });
  els.addTitle.focus();
  showToast(els, "Task added.");
}

function handleEditSubmit(event) {
  event.preventDefault();
  setFormError(els.editFormError, "");

  const taskId = els.editTaskId.value;
  const patch = readTaskForm(els.editForm);
  // Keep title-only requirement on edit so tasks created under Flexible Adapter remain editable after switching profiles.
  const result = updateTask(state.tasks, taskId, patch, {
    requiredFields: ["title"],
  });

  if (!result.ok) {
    setFormError(els.editFormError, result.error);
    els.editTitle.focus();
    return;
  }

  state = { ...state, tasks: result.tasks };
  closeEditModal(els);
  commitAndRender();
  showToast(els, "Task updated.");
}

function handleModifyRecSubmit(event) {
  event.preventDefault();
  setFormError(els.modifyRecError, "");

  const { recId, taskId, patch } = readModifyRecForm(els);
  const result = updateTask(state.tasks, taskId, patch, {
    requiredFields: ["title"],
  });

  if (!result.ok) {
    setFormError(els.modifyRecError, result.error);
    els.modifyRecTitle.focus();
    return;
  }

  const rec = pendingModifyRec || {
    id: recId,
    engine: "manual_modify",
    taskId,
    taskTitle: result.task.title,
    title: result.task.title,
  };

  const logEntry = createDecisionLogEntry({
    recommendation: rec,
    action: "modified",
    profileType: state.userProfile.type,
    summary: `Modified "${result.task.title}" instead of accepting default suggestion`,
  });

  state = {
    ...state,
    tasks: result.tasks,
    recommendationStates: {
      ...state.recommendationStates,
      [recId]: { status: "resolved", until: null },
    },
    decisionLog: [logEntry, ...state.decisionLog],
  };

  pendingModifyRec = null;
  closeModifyRecModal(els);
  commitAndRender();
  showToast(els, "Applied your modified changes.");
}

function handleSettingsSubmit(event) {
  event.preventDefault();
  setFormError(els.settingsFormError, "");

  const parsed = readSettingsForm(els);
  if (!parsed.ok) {
    setFormError(els.settingsFormError, parsed.error);
    return;
  }

  const profileChanged = parsed.value.type !== state.userProfile.type;
  const nextModel = getUserModel(parsed.value.type);

  state = {
    ...state,
    userProfile: {
      ...state.userProfile,
      type: parsed.value.type,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
      preferences: {
        ...state.userProfile.preferences,
        ...parsed.value.preferences,
      },
    },
  };

  closeSettingsModal(els);
  commitAndRender({ resetAddDetails: profileChanged });
  showToast(
    els,
    profileChanged
      ? `Switched to ${nextModel.name}.`
      : "Settings saved."
  );
}

function handleReopenOnboarding() {
  closeSettingsModal(els);
  state = {
    ...state,
    userProfile: {
      ...state.userProfile,
      onboardingCompleted: false,
      updatedAt: new Date().toISOString(),
    },
  };
  commitAndRender();
}

function wireDialogBackdropClose(dialogEl, closeFn) {
  dialogEl.addEventListener("click", (event) => {
    if (event.target === dialogEl) {
      closeFn(els);
    }
  });
}

function wireEvents() {
  els.addForm.addEventListener("submit", handleAddSubmit);
  els.addForm.addEventListener("reset", () => {
    setFormError(els.addFormError, "");
    window.setTimeout(() => syncCustomCategoryInput(els.addCategory, els.addCategoryCustom), 0);
  });

  els.addCategory.addEventListener("change", () => {
    syncCustomCategoryInput(els.addCategory, els.addCategoryCustom);
    if (els.addCategory.value === "__custom__") {
      els.addCategoryCustom.focus();
    }
  });

  for (const btn of document.querySelectorAll("[data-minutes-preset]")) {
    btn.addEventListener("click", () => {
      els.addEstimatedMinutes.value = btn.dataset.minutesPreset || "30";
      for (const b of document.querySelectorAll("[data-minutes-preset]")) {
        b.classList.toggle("is-active", b === btn);
      }
    });
  }

  for (const btn of document.querySelectorAll("[data-date-preset]")) {
    btn.addEventListener("click", () => {
      const offsetDays = Number(btn.dataset.datePreset || 0);
      const target = new Date();
      target.setDate(target.getDate() + offsetDays);
      els.addDueDate.value = toLocalDateKey(target);
      for (const b of document.querySelectorAll("[data-date-preset]")) {
        b.classList.toggle("is-active", b === btn);
      }
    });
  }

  els.editCategory.addEventListener("change", () => {
    syncCustomCategoryInput(els.editCategory, els.editCategoryCustom);
    if (els.editCategory.value === "__custom__") {
      els.editCategoryCustom.focus();
    }
  });

  els.toggleAddDetailsBtn.addEventListener("click", () => {
    const model = getUserModel(state.userProfile.type);
    if (model) {
      toggleAddDetails(els, model);
    }
  });

  els.editForm.addEventListener("submit", handleEditSubmit);
  els.editModalClose.addEventListener("click", () => closeEditModal(els));
  els.editCancelBtn.addEventListener("click", () => closeEditModal(els));
  wireDialogBackdropClose(els.editModal, closeEditModal);

  els.modifyRecForm.addEventListener("submit", handleModifyRecSubmit);
  els.modifyRecClose.addEventListener("click", () => closeModifyRecModal(els));
  els.modifyRecCancel.addEventListener("click", () => closeModifyRecModal(els));
  wireDialogBackdropClose(els.modifyRecModal, closeModifyRecModal);

  els.openSettingsBtn.addEventListener("click", () =>
    openSettingsModal(els, state.userProfile)
  );
  els.profileBadgeBtn.addEventListener("click", () =>
    openSettingsModal(els, state.userProfile)
  );
  els.settingsForm.addEventListener("submit", handleSettingsSubmit);
  els.settingsModalClose.addEventListener("click", () => closeSettingsModal(els));
  els.settingsCancelBtn.addEventListener("click", () => closeSettingsModal(els));
  els.reopenOnboardingBtn.addEventListener("click", handleReopenOnboarding);
  wireDialogBackdropClose(els.settingsModal, closeSettingsModal);

  els.copyReportBtn.addEventListener("click", async () => {
    const model = getUserModel(state.userProfile.type);
    const daily = buildDailySummary(state.tasks, state.decisionLog);
    const weekly = buildWeeklySummary(state.tasks);
    const text = formatSummaryText(daily, weekly, model ? model.name : "User");
    try {
      await navigator.clipboard.writeText(text);
      showToast(els, "Summary report copied to clipboard.");
    } catch {
      showToast(els, "Clipboard unavailable — use Print Report instead.");
    }
  });

  els.printReportBtn.addEventListener("click", () => {
    window.print();
  });

  els.openTestingBtn.addEventListener("click", () =>
    openTestingModal(els, state.decisionLog)
  );
  els.testingModalClose.addEventListener("click", () => closeTestingModal(els));
  wireDialogBackdropClose(els.testingModal, closeTestingModal);

  els.seedSampleTasksBtn.addEventListener("click", () => {
    state = {
      ...state,
      tasks: createSampleTasks(),
      recommendationStates: {},
    };
    window.localStorage.setItem(SEED_FLAG_KEY, "1");
    closeTestingModal(els);
    commitAndRender();
    showToast(els, "Loaded 20 sample tasks.");
  });

  els.resetAllDataBtn.addEventListener("click", () => {
    state = resetState();
    window.localStorage.setItem(SEED_FLAG_KEY, "1");
    closeTestingModal(els);
    commitAndRender({ resetAddDetails: true });
    showToast(els, "All tasks and settings reset.");
  });

  els.pendingSort.addEventListener("change", () => {
    renderApp(els, state, appHandlers);
  });

  els.completedSort.addEventListener("change", () => {
    renderApp(els, state, appHandlers);
  });

  els.pendingShowAllBtn.addEventListener("click", () => {
    openAllTasksModal(els, state, appHandlers, "pending");
  });

  els.completedShowAllBtn.addEventListener("click", () => {
    openAllTasksModal(els, state, appHandlers, "completed");
  });

  els.allTasksModalClose.addEventListener("click", () => closeAllTasksModal(els));
  wireDialogBackdropClose(els.allTasksModal, closeAllTasksModal);
  els.allTasksStatusFilter.addEventListener("change", () => {
    renderAllTasksModal(els, state, appHandlers);
  });
  els.allTasksSort.addEventListener("change", () => {
    renderAllTasksModal(els, state, appHandlers);
  });
}

wireEvents();
renderApp(els, state, appHandlers, { resetAddDetails: true });
