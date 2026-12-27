// UI layer: rendering and DOM event handlers

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";

  const toggleBtn = document.getElementById("theme-toggle");
  if (!toggleBtn) return;

  toggleBtn.textContent = isDark ? "☀️" : "🌙";
  toggleBtn.setAttribute(
    "aria-label",
    isDark ? "Switch to light mode" : "Switch to dark mode"
  );
  toggleBtn.setAttribute("aria-pressed", String(isDark));
}

function initTheme() {
  applyTheme(loadTheme());
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  saveTheme(next);
  applyTheme(next);
  const userId = typeof getActiveUserId === "function" ? getActiveUserId() : null;
  if (userId && typeof saveRemoteTheme === "function") {
    saveRemoteTheme(next, userId);
  }
}

function updateAccountHeader(user) {
  const loginLink = document.getElementById("auth-link");
  const signOutBtn = document.getElementById("auth-signout");
  const accountStatus = document.getElementById("account-status");
  const isSignedIn = Boolean(user && user.id);

  if (loginLink) loginLink.hidden = isSignedIn;
  if (signOutBtn) signOutBtn.hidden = !isSignedIn;
  if (accountStatus) {
    if (isSignedIn) {
      accountStatus.textContent = `Account: ${user.email || "Signed in"}`;
      accountStatus.hidden = false;
    } else {
      accountStatus.textContent = "";
      accountStatus.hidden = true;
    }
  }
}

async function initAuthHeader() {
  const signOutBtn = document.getElementById("auth-signout");
  if (typeof getSupabaseClient !== "function") return;

  const client = getSupabaseClient();
  if (!client) return;

  if (signOutBtn) {
    signOutBtn.addEventListener("click", async () => {
      signOutBtn.disabled = true;
      signOutBtn.textContent = "Signing out...";
      if (typeof clearHabitsState === "function") {
        clearHabitsState();
      }
      await signOutImmediately(client);
      updateAccountHeader(null);
      window.location.replace("login.html");
    });
  }

  client.auth.onAuthStateChange(async (_event, session) => {
    const nextUser = session && session.user ? session.user : null;
    const nextUserId = nextUser ? nextUser.id : null;
    const prevUserId =
      typeof getActiveUserId === "function" ? getActiveUserId() : null;

    updateAccountHeader(nextUser);
    if (nextUserId !== prevUserId) {
      const loadResult = await initHabits(nextUser);
      if (loadResult && !loadResult.ok) {
        showError("Could not load your synced habits. Please refresh.");
      } else {
        hideError();
      }
      if (nextUser && typeof loadRemoteTheme === "function") {
        const remoteTheme = await loadRemoteTheme();
        if (remoteTheme && remoteTheme !== document.documentElement.dataset.theme) {
          saveTheme(remoteTheme);
          applyTheme(remoteTheme);
        }
      }
      render();
    }
  });
}

function render() {
  renderDate();
  renderProgress();
  renderList();
}

function renderDate() {
  const dateEl = document.getElementById("today-date");
  dateEl.textContent = formatDisplayDate();
}

function renderProgress() {
  const { done, total, percent } = getProgress();
  const textEl = document.getElementById("progress-text");
  const percentEl = document.getElementById("progress-percent");
  const fillEl = document.getElementById("progress-fill");
  const barEl = fillEl.parentElement;
  const celebrationEl = document.getElementById("progress-celebration");

  textEl.textContent = `${done} / ${total} done today`;
  percentEl.textContent = `${percent}%`;
  fillEl.style.setProperty("--progress", `${percent}%`);
  barEl.setAttribute("aria-valuenow", String(percent));
  celebrationEl.hidden = !(total > 0 && done === total);
}

function renderList() {
  const list = document.getElementById("habit-list");
  const emptyState = document.getElementById("empty-state");
  const currentHabits = getHabits();

  list.innerHTML = "";
  currentHabits.forEach((habit) => {
    list.appendChild(createHabitItem(habit));
  });
  emptyState.hidden = currentHabits.length > 0;
}

function createHabitItem(habit) {
  const done = isDoneToday(habit);
  const streak = getStreak(habit);

  const li = document.createElement("li");
  li.className = done ? "habit-item done" : "habit-item";
  li.dataset.id = String(habit.id);

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "habit-check";
  checkbox.checked = done;
  checkbox.setAttribute("aria-label", `Mark "${habit.name}" as done today`);

  const nameSpan = document.createElement("span");
  nameSpan.className = "habit-name";
  nameSpan.textContent = habit.name;

  const streakSpan = document.createElement("span");
  streakSpan.className = "habit-streak";
  streakSpan.textContent = `🔥 ${streak}`;
  streakSpan.setAttribute("aria-label", `${streak} day streak`);

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "btn-edit";
  editBtn.textContent = "✏️";
  editBtn.setAttribute("aria-label", `Edit ${habit.name}`);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn-delete";
  deleteBtn.textContent = "🗑";
  deleteBtn.setAttribute("aria-label", `Delete ${habit.name}`);

  li.append(checkbox, nameSpan, streakSpan, editBtn, deleteBtn);
  return li;
}

function showError(message) {
  const errorEl = document.getElementById("error-message");
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function hideError() {
  const errorEl = document.getElementById("error-message");
  errorEl.textContent = "";
  errorEl.hidden = true;
}

async function confirmAndDelete(id) {
  const habit = getHabits().find((h) => h.id === id);
  if (!habit) return;

  if (!window.confirm(`Are you sure you want to delete "${habit.name}"?`)) {
    return;
  }

  const result = await deleteHabit(id);
  if (result && !result.ok) {
    showError(result.error);
    return;
  }

  hideError();
  render();
  document.getElementById("habit-input").focus();
}

function startEdit(item, id) {
  const habit = getHabits().find((h) => h.id === id);
  if (!habit) return;

  // Cancel any other active edit row first
  const existingEdit = document.querySelector(".habit-item.editing");
  if (existingEdit && existingEdit !== item) {
    renderList();
    item = document.querySelector(`.habit-item[data-id="${id}"]`);
    if (!item) return;
  }

  item.classList.add("editing");
  item.innerHTML = "";

  const input = document.createElement("input");
  input.type = "text";
  input.className = "habit-edit-input";
  input.maxLength = 60;
  input.value = habit.name;
  input.setAttribute("aria-label", "Edit habit name");

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "btn-save";
  saveBtn.textContent = "Save";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn-cancel";
  cancelBtn.textContent = "Cancel";

  function restoreEditFocus() {
    const btn = document.querySelector(`.habit-item[data-id="${id}"] .btn-edit`);
    if (btn) btn.focus();
  }

  async function commitEdit() {
    saveBtn.disabled = true;
    const result = await editHabit(id, input.value);
    saveBtn.disabled = false;
    if (!result.ok) {
      showError(result.error);
      input.focus();
      return;
    }
    hideError();
    render();
    restoreEditFocus();
  }

  saveBtn.addEventListener("click", commitEdit);
  cancelBtn.addEventListener("click", () => {
    hideError();
    renderList();
    restoreEditFocus();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitEdit();
    } else if (event.key === "Escape") {
      hideError();
      renderList();
      restoreEditFocus();
    }
  });

  item.append(input, saveBtn, cancelBtn);
  input.focus();
  input.select();
}

function bindEvents() {
  const form = document.getElementById("habit-form");
  const input = document.getElementById("habit-input");
  const list = document.getElementById("habit-list");
  const themeToggle = document.getElementById("theme-toggle");

  if (themeToggle) {
    themeToggle.addEventListener("click", toggleTheme);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const result = await addHabit(input.value);
    if (submitBtn) submitBtn.disabled = false;

    if (!result.ok) {
      showError(result.error);
      input.focus();
      return;
    }

    input.value = "";
    input.focus();
    hideError();
    render();
  });

  list.addEventListener("click", async (event) => {
    const item = event.target.closest(".habit-item");
    if (!item || item.classList.contains("editing")) return;

    const id = Number(item.dataset.id);
    if (event.target.matches(".habit-check")) {
      const result = await toggleHabit(id);
      if (result && !result.ok) {
        showError(result.error);
        render();
        return;
      }
      hideError();
      render();
      const checkbox = document.querySelector(`.habit-item[data-id="${id}"] .habit-check`);
      if (checkbox) checkbox.focus();
    } else if (event.target.matches(".btn-delete")) {
      await confirmAndDelete(id);
    } else if (event.target.matches(".btn-edit")) {
      startEdit(item, id);
    }
  });
}
