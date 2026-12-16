/**
 * Application entry point wiring storage, user profiles, task logic, and UI rendering.
 */

import { loadState, saveState } from "./storage.js";
import {
  addTask,
  deleteTask,
  restoreTask,
  toggleTaskStatus,
  updateTask,
} from "./tasks.js";
import {
  closeEditModal,
  closeSettingsModal,
  getElements,
  openEditModal,
  openSettingsModal,
  readSettingsForm,
  readTaskForm,
  renderApp,
  setFormError,
  showToast,
  toggleAddDetails,
} from "./ui.js";
import { getRequiredTaskFields, getUserModel } from "./userModels.js";

let state = loadState();
const els = getElements();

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
}

wireEvents();
renderApp(els, state, appHandlers, { resetAddDetails: true });
