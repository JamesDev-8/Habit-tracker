// Storage layer: handles localStorage (guest/offline) and Supabase (signed-in accounts)

const STORAGE_KEY = "habitTracker.v1";
const THEME_STORAGE_KEY = "habitTracker.theme";

function loadHabits() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Could not read habits:", error);
    return [];
  }
}

function saveHabits(habits) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  } catch (error) {
    console.error("Could not save habits:", error);
  }
}

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch (error) {
    console.error("Could not read theme:", error);
    return "light";
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme === "dark" ? "dark" : "light");
  } catch (error) {
    console.error("Could not save theme:", error);
  }
}

async function getAuthenticatedUser() {
  if (typeof getSupabaseClient !== "function") return null;
  const client = getSupabaseClient();
  if (!client || !client.auth) return null;

  try {
    const { data: sessionData } = await client.auth.getSession();
    if (!sessionData || !sessionData.session) return null;

    const { data, error } = await client.auth.getUser();
    if (error || !data || !data.user) {
      return null;
    }
    return data.user;
  } catch (error) {
    console.error("Could not verify active user:", error);
    return null;
  }
}

async function loadRemoteHabits(todayStr) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, habits: [], error: "Supabase client unavailable." };

  const { data, error } = await client.rpc("get_habits_dashboard", {
    p_today: todayStr
  });

  if (error) {
    console.error("Could not load habits from Supabase:", error);
    return { ok: false, habits: [], error: error.message };
  }

  const mapped = (Array.isArray(data) ? data : []).map((row) => ({
    id: Number(row.id),
    name: row.name,
    createdAt: row.created_date,
    completedDates: Array.isArray(row.completed_dates) ? row.completed_dates : []
  }));

  return { ok: true, habits: mapped };
}

async function createRemoteHabit(name, createdDate) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase client unavailable." };

  const { data, error } = await client
    .from("habits")
    .insert({ name, created_date: createdDate })
    .select("id, name, created_date")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "That habit already exists." };
    }
    return { ok: false, error: error.message || "Could not add habit." };
  }

  return {
    ok: true,
    habit: {
      id: Number(data.id),
      name: data.name,
      createdAt: data.created_date,
      completedDates: []
    }
  };
}

async function toggleRemoteHabit(habitId, dateStr) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase client unavailable." };

  const { data, error } = await client.rpc("toggle_habit_completion", {
    p_habit_id: habitId,
    p_date: dateStr
  });

  if (error) {
    return { ok: false, error: error.message || "Could not update habit." };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return { ok: true, isCompleted: Boolean(row && row.is_completed) };
}

async function updateRemoteHabit(habitId, newName) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase client unavailable." };

  const { data, error } = await client
    .from("habits")
    .update({ name: newName })
    .eq("id", habitId)
    .select("id, name")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "That habit already exists." };
    }
    return { ok: false, error: error.message || "Could not update habit." };
  }

  return { ok: true, name: data.name };
}

async function deleteRemoteHabit(habitId) {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "Supabase client unavailable." };

  const { error } = await client.from("habits").delete().eq("id", habitId);
  if (error) {
    return { ok: false, error: error.message || "Could not delete habit." };
  }
  return { ok: true };
}

async function loadRemoteTheme() {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from("user_preferences")
    .select("theme")
    .maybeSingle();

  if (error || !data) return null;
  return data.theme === "dark" ? "dark" : "light";
}

async function saveRemoteTheme(theme, userId) {
  const client = getSupabaseClient();
  if (!client || !userId) return;

  const normalized = theme === "dark" ? "dark" : "light";
  const { error } = await client
    .from("user_preferences")
    .upsert({ user_id: userId, theme: normalized }, { onConflict: "user_id" });

  if (error) {
    console.error("Could not sync theme preference:", error);
  }
}
