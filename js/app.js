// Entry point: wires initialization, event listeners, and midnight rollover

document.addEventListener("DOMContentLoaded", async () => {
  initTheme();
  bindEvents();

  const user =
    typeof getAuthenticatedUser === "function"
      ? await getAuthenticatedUser()
      : null;

  updateAccountHeader(user);

  const loadResult = await initHabits(user);
  if (loadResult && !loadResult.ok) {
    showError("Could not load your synced habits. Please refresh.");
  }

  if (user && typeof loadRemoteTheme === "function") {
    const remoteTheme = await loadRemoteTheme();
    if (remoteTheme && remoteTheme !== document.documentElement.dataset.theme) {
      saveTheme(remoteTheme);
      applyTheme(remoteTheme);
    }
  }

  render();
  initAuthHeader();
});

// Re-render when returning to the tab so a new day shows fresh checkboxes
document.addEventListener("visibilitychange", async () => {
  if (!document.hidden) {
    if (typeof getActiveUserId === "function" && getActiveUserId()) {
      await initHabits();
    }
    render();
  }
});
