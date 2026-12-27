// Shared authentication page controller (login, signup, password reset)

function applyAuthTheme(theme) {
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

function initAuthTheme() {
  applyAuthTheme(loadTheme());
  const toggleBtn = document.getElementById("theme-toggle");
  if (!toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    const next =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    saveTheme(next);
    applyAuthTheme(next);
  });
}

function showAuthError(message) {
  const errorEl = document.getElementById("auth-error");
  const statusEl = document.getElementById("auth-status");
  if (statusEl) {
    statusEl.textContent = "";
    statusEl.hidden = true;
  }
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function showAuthStatus(message) {
  const errorEl = document.getElementById("auth-error");
  const statusEl = document.getElementById("auth-status");
  if (errorEl) {
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.hidden = false;
}

function clearAuthMessages() {
  const errorEl = document.getElementById("auth-error");
  const statusEl = document.getElementById("auth-status");
  const resendBtn = document.getElementById("resend-confirmation-btn");
  if (errorEl) {
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
  if (statusEl) {
    statusEl.textContent = "";
    statusEl.hidden = true;
  }
  if (resendBtn) {
    resendBtn.hidden = true;
  }
}

function getAuthUrlError() {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(window.location.search);
  return (
    hashParams.get("error_description") ||
    queryParams.get("error_description") ||
    hashParams.get("error") ||
    queryParams.get("error")
  );
}

function formatAuthError(error, fallback = "Something went wrong. Please try again.") {
  const code = error && error.code ? error.code : "";
  const msg = error && error.message ? error.message : fallback;
  const lower = msg.toLowerCase();

  if (code === "over_email_send_rate_limit" || lower.includes("email rate limit exceeded")) {
    return "Too many auth emails were sent this hour (Supabase built-in email limit reached). Wait a bit, configure custom SMTP, or disable 'Confirm email' in Supabase Auth → Sign In / Providers while testing.";
  }
  if (code === "email_address_not_authorized" || lower.includes("not authorized")) {
    return "Supabase's built-in email sender only delivers to project team members. Add custom SMTP or disable 'Confirm email' in Supabase Auth settings to test other emails.";
  }
  return msg;
}

function formatLoginError(error) {
  const code = error && error.code ? error.code : "";
  const msg = error && error.message ? error.message : "Unable to sign in.";
  const lower = msg.toLowerCase();

  if (code === "email_not_confirmed" || lower.includes("email not confirmed")) {
    return {
      isUnconfirmed: true,
      message:
        "Your email is not confirmed yet. Check your inbox (and spam folder) for the confirmation link, or click 'Resend confirmation email' below."
    };
  }
  if (code === "invalid_credentials" || lower.includes("invalid login credentials")) {
    return {
      isUnconfirmed: false,
      message:
        "Invalid email or password. If you just created an account, make sure you are using the right password or click 'Forgot password?'."
    };
  }
  return { isUnconfirmed: false, message: formatAuthError(error, msg) };
}

function setSubmitting(button, isBusy, idleLabel, busyLabel) {
  if (!button) return;
  button.disabled = isBusy;
  button.textContent = isBusy ? busyLabel : idleLabel;
}

function bindPasswordToggles() {
  document.querySelectorAll(".btn-toggle-password").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;

      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      btn.textContent = showing ? "Show" : "Hide";
      btn.setAttribute(
        "aria-label",
        showing ? "Show password" : "Hide password"
      );
      btn.setAttribute("aria-pressed", String(!showing));
    });
  });
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function buildPageUrl(filename) {
  return new URL(filename, window.location.href).href;
}

async function initSignedInView(client) {
  const sessionBox = document.getElementById("auth-session-box");
  const form = document.querySelector(".auth-form");
  const emailEl = document.getElementById("auth-session-email");
  const signOutBtn = document.getElementById("btn-sign-out");
  if (!client || !sessionBox || !form) return false;

  const { data } = await client.auth.getUser();
  const user = data && data.user;
  if (!user) return false;

  if (emailEl) {
    emailEl.textContent = user.email || "Signed-in account";
  }
  form.hidden = true;
  sessionBox.hidden = false;

  if (signOutBtn) {
    signOutBtn.addEventListener("click", async () => {
      setSubmitting(signOutBtn, true, "Sign out", "Signing out...");
      await signOutImmediately(client);
      setSubmitting(signOutBtn, false, "Sign out", "Signing out...");
      sessionBox.hidden = true;
      form.hidden = false;
      showAuthStatus("You have been signed out.");
    });
  }
  return true;
}

async function initLoginPage(client) {
  const form = document.getElementById("login-form");
  const resendBtn = document.getElementById("resend-confirmation-btn");
  if (!form) return;

  const urlError = getAuthUrlError();
  if (urlError) {
    showAuthError(urlError);
  }

  await initSignedInView(client);

  if (resendBtn && client) {
    resendBtn.addEventListener("click", async () => {
      const email = document.getElementById("login-email").value.trim();
      if (!isValidEmail(email)) {
        showAuthError("Enter your email address above, then click Resend.");
        document.getElementById("login-email").focus();
        return;
      }

      setSubmitting(resendBtn, true, "Resend confirmation email", "Sending...");
      const { error } = await client.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: buildPageUrl("login.html") }
      });
      setSubmitting(resendBtn, false, "Resend confirmation email", "Sending...");

      if (error) {
        showAuthError(formatAuthError(error));
        return;
      }

      resendBtn.hidden = true;
      showAuthStatus(
        "Confirmation email re-sent! Check your inbox and spam folder, then sign in."
      );
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessages();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const submitBtn = document.getElementById("login-submit");

    if (!isValidEmail(email)) {
      showAuthError("Please enter a valid email address.");
      document.getElementById("login-email").focus();
      return;
    }
    if (!password) {
      showAuthError("Please enter your password.");
      document.getElementById("login-password").focus();
      return;
    }
    if (!client) {
      showAuthError("Unable to reach authentication service. Check your connection.");
      return;
    }

    setSubmitting(submitBtn, true, "Sign in", "Signing in...");
    const { error } = await client.auth.signInWithPassword({ email, password });
    setSubmitting(submitBtn, false, "Sign in", "Signing in...");

    if (error) {
      const formatted = formatLoginError(error);
      showAuthError(formatted.message);
      if (resendBtn) {
        resendBtn.hidden = !formatted.isUnconfirmed;
      }
      return;
    }

    window.location.href = "index.html";
  });
}

async function initSignupPage(client) {
  const form = document.getElementById("signup-form");
  if (!form) return;

  await initSignedInView(client);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessages();

    const displayName = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const confirmPassword = document.getElementById("signup-confirm").value;
    const submitBtn = document.getElementById("signup-submit");

    if (displayName.length > 100) {
      showAuthError("Display name must be 100 characters or fewer.");
      document.getElementById("signup-name").focus();
      return;
    }
    if (!isValidEmail(email)) {
      showAuthError("Please enter a valid email address.");
      document.getElementById("signup-email").focus();
      return;
    }
    if (password.length < 6) {
      showAuthError("Password must be at least 6 characters.");
      document.getElementById("signup-password").focus();
      return;
    }
    if (password !== confirmPassword) {
      showAuthError("Passwords do not match.");
      document.getElementById("signup-confirm").focus();
      return;
    }
    if (!client) {
      showAuthError("Unable to reach authentication service. Check your connection.");
      return;
    }

    setSubmitting(submitBtn, true, "Create account", "Creating account...");
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: buildPageUrl("login.html"),
        data: displayName ? { full_name: displayName } : {}
      }
    });
    setSubmitting(submitBtn, false, "Create account", "Creating account...");

    if (error) {
      showAuthError(formatAuthError(error));
      return;
    }

    if (data && data.session) {
      window.location.href = "index.html";
      return;
    }

    form.reset();
    showAuthStatus(
      "Account created! Check your inbox for a confirmation link before signing in."
    );
  });
}

function showRecoveryUpdateForm(isRecovery) {
  const requestForm = document.getElementById("reset-request-form");
  const updateForm = document.getElementById("reset-update-form");
  const titleEl = document.getElementById("reset-heading");
  const subtitleEl = document.getElementById("reset-subtitle");
  if (!requestForm || !updateForm) return;

  requestForm.hidden = isRecovery;
  updateForm.hidden = !isRecovery;
  if (titleEl) {
    titleEl.textContent = isRecovery ? "Set a new password" : "Reset password";
  }
  if (subtitleEl) {
    subtitleEl.textContent = isRecovery
      ? "Choose a strong new password for your account."
      : "Enter your email and we will send you a reset link.";
  }
}

async function initForgotPasswordPage(client) {
  const requestForm = document.getElementById("reset-request-form");
  const updateForm = document.getElementById("reset-update-form");
  if (!requestForm || !updateForm) return;

  const isRecoveryHash =
    window.location.hash.includes("type=recovery") ||
    new URLSearchParams(window.location.search).get("type") === "recovery";
  if (isRecoveryHash) {
    showRecoveryUpdateForm(true);
  }

  if (client) {
    client.auth.onAuthStateChange((eventName) => {
      if (eventName === "PASSWORD_RECOVERY") {
        showRecoveryUpdateForm(true);
      }
    });
  }

  requestForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessages();

    const email = document.getElementById("reset-email").value.trim();
    const submitBtn = document.getElementById("reset-request-submit");

    if (!isValidEmail(email)) {
      showAuthError("Please enter a valid email address.");
      document.getElementById("reset-email").focus();
      return;
    }
    if (!client) {
      showAuthError("Unable to reach authentication service. Check your connection.");
      return;
    }

    setSubmitting(submitBtn, true, "Send reset link", "Sending...");
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: buildPageUrl("forgot-password.html")
    });
    setSubmitting(submitBtn, false, "Send reset link", "Sending...");

    if (error) {
      showAuthError(formatAuthError(error));
      return;
    }

    requestForm.reset();
    showAuthStatus(
      "If an account matches that email, a password reset link is on its way."
    );
  });

  updateForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessages();

    const password = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("new-password-confirm").value;
    const submitBtn = document.getElementById("reset-update-submit");

    if (password.length < 6) {
      showAuthError("New password must be at least 6 characters.");
      document.getElementById("new-password").focus();
      return;
    }
    if (password !== confirmPassword) {
      showAuthError("Passwords do not match.");
      document.getElementById("new-password-confirm").focus();
      return;
    }
    if (!client) {
      showAuthError("Unable to reach authentication service. Check your connection.");
      return;
    }

    setSubmitting(submitBtn, true, "Update password", "Updating...");
    const { error } = await client.auth.updateUser({ password });
    setSubmitting(submitBtn, false, "Update password", "Updating...");

    if (error) {
      showAuthError(error.message);
      return;
    }

    updateForm.reset();
    showAuthStatus("Password updated! You can now sign in with your new password.");
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  initAuthTheme();
  bindPasswordToggles();

  const client = getSupabaseClient();
  const page = document.body.dataset.authPage;

  if (page === "login") {
    await initLoginPage(client);
  } else if (page === "signup") {
    await initSignupPage(client);
  } else if (page === "forgot-password") {
    await initForgotPasswordPage(client);
  }
});
