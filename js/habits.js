// Logic layer: single source of truth + habit operations (no DOM code)

let habits = [];
let activeUserId = null;

async function initHabits(user = undefined) {
  habits = [];
  activeUserId = null;

  const resolvedUser =
    user !== undefined
      ? user
      : typeof getAuthenticatedUser === "function"
      ? await getAuthenticatedUser()
      : null;

  if (resolvedUser && resolvedUser.id) {
    activeUserId = resolvedUser.id;
    const result = await loadRemoteHabits(getToday());
    habits = result.ok ? result.habits : [];
    return result;
  }

  habits = loadHabits();
  return { ok: true, habits };
}

function getActiveUserId() {
  return activeUserId;
}

function clearHabitsState() {
  habits = [];
  activeUserId = null;
}

function getHabits() {
  return habits;
}

function isDuplicateName(name, excludeId = null) {
  const target = name.toLowerCase();
  return habits.some(
    (h) => h.id !== excludeId && h.name.toLowerCase() === target
  );
}

async function addHabit(name) {
  const clean = name.trim();
  if (!clean) {
    return { ok: false, error: "Please enter a habit name." };
  }
  if (isDuplicateName(clean)) {
    return { ok: false, error: "That habit already exists." };
  }

  const today = getToday();
  if (activeUserId) {
    const result = await createRemoteHabit(clean, today);
    if (!result.ok) {
      return result;
    }
    habits.push(result.habit);
    return { ok: true };
  }

  habits.push({
    id: generateId(),
    name: clean,
    createdAt: today,
    completedDates: []
  });
  saveHabits(habits);
  return { ok: true };
}

async function toggleHabit(id) {
  const habit = habits.find((h) => h.id === id);
  if (!habit) return { ok: false, error: "Habit not found." };

  const today = getToday();
  if (activeUserId) {
    const result = await toggleRemoteHabit(id, today);
    if (!result.ok) {
      return result;
    }
    const index = habit.completedDates.indexOf(today);
    if (result.isCompleted && index === -1) {
      habit.completedDates.push(today);
    } else if (!result.isCompleted && index !== -1) {
      habit.completedDates.splice(index, 1);
    }
    return { ok: true };
  }

  const index = habit.completedDates.indexOf(today);
  if (index === -1) {
    habit.completedDates.push(today);
  } else {
    habit.completedDates.splice(index, 1);
  }
  saveHabits(habits);
  return { ok: true };
}

async function editHabit(id, newName) {
  const habit = habits.find((h) => h.id === id);
  if (!habit) {
    return { ok: false, error: "Habit not found." };
  }

  const clean = newName.trim();
  if (!clean) {
    return { ok: false, error: "Please enter a habit name." };
  }
  if (isDuplicateName(clean, id)) {
    return { ok: false, error: "That habit already exists." };
  }

  if (activeUserId) {
    const result = await updateRemoteHabit(id, clean);
    if (!result.ok) {
      return result;
    }
    habit.name = result.name;
    return { ok: true };
  }

  habit.name = clean;
  saveHabits(habits);
  return { ok: true };
}

async function deleteHabit(id) {
  const exists = habits.some((h) => h.id === id);
  if (!exists) return { ok: true };

  if (activeUserId) {
    const result = await deleteRemoteHabit(id);
    if (!result.ok) {
      return result;
    }
    habits = habits.filter((h) => h.id !== id);
    return { ok: true };
  }

  habits = habits.filter((h) => h.id !== id);
  saveHabits(habits);
  return { ok: true };
}

function isDoneToday(habit) {
  return habit.completedDates.includes(getToday());
}

function getStreak(habit) {
  const today = getToday();
  let cursor = habit.completedDates.includes(today)
    ? today
    : shiftDate(today, -1);
  let streak = 0;

  while (habit.completedDates.includes(cursor)) {
    streak++;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

function getProgress() {
  const total = habits.length;
  const done = habits.filter(isDoneToday).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { done, total, percent };
}
