# Habit Tracker — Pages & Google Stitch UI Prompts

> **Scope Note (from [pr.md](file:///c:/Users/PC/Desktop/HABIT%20TRACKER/pr.md) and [architecture.md](file:///c:/Users/PC/Desktop/HABIT%20TRACKER/architecture.md)):**
> The MVP Habit Tracker is a **single-page client-side application** (`index.html`) with no login, backend, or multi-page router. Because UI design tools like **Google Stitch** work screen-by-screen, this document breaks the entire project into:
> 1. **Core MVP Screens (5 screens)** representing every required UI state and responsive breakpoint of `index.html`.
> 2. **Future / v2+ Screens (3 optional screens)** covering the post-MVP upgrades explicitly planned in [pr.md](file:///c:/Users/PC/Desktop/HABIT%20TRACKER/pr.md#L27-L31) and [architecture.md](file:///c:/Users/PC/Desktop/HABIT%20TRACKER/architecture.md#L417-L426).

---

## Shared Design System (Use Across All Stitch Screens)

Every screen in this project shares the exact visual system defined in `architecture.md` (§4) and `pr.md` (§6):

- **Layout:** Centered single column, `max-width: 500px`, mobile-first (works cleanly from `320px` phones up to desktop).
- **Color Tokens:**
  - Page Background (`--bg`): `#f4f6f8` (soft cool light gray)
  - Card / Surface (`--card`): `#ffffff` (crisp white)
  - Primary Text (`--text`): `#1f2933` (deep charcoal slate)
  - Secondary / Muted Text (`--muted`): `#7b8794`
  - Accent / Done State (`--accent`): `#2f9e6b` (calm emerald green)
  - Danger / Error / Delete (`--danger`): `#d64545` (clear red)
  - Corner Radius (`--radius`): `12px`
- **Typography & Accessibility:** Clean sans-serif system font, base body text `>= 16px`, minimum `4.5:1` contrast ratio, visible `:focus` outlines for keyboard users, and large touch-friendly click targets (`>= 44px`).
- **How to run in Google Stitch:**
  1. Generate **Screen 1 (Main Daily Habit Tracker)** first so Stitch creates a cohesive Design System.
  2. Reuse that **same Design System** for **Screens 2–5** (and any Future screens) so spacing, typography, cards, and colors remain consistent.
  3. Generate **Screen 1** in `DESKTOP` (or `AGNOSTIC`) first, and **Screen 5** specifically with `MOBILE` device type to validate the `320px–375px` layout.

---

## Core MVP Screens (`index.html`)

### Screen 1: Main Daily Habit Tracker (Active List View)
**Role:** The primary `index.html` screen when the user has habits saved in `localStorage`.

#### Full Details & Included Elements
1. **App Header (`.app-header`):**
   - App title (`<h1>`): `Habit Tracker`
   - Current local date (`#today-date`): formatted full date, e.g. `Monday, 21 December 2026` (always local timezone, never UTC).
2. **Daily Progress Card (`.progress`, `aria-live="polite"`):**
   - Progress summary text (`#progress-text`): e.g. `3 / 5 done today` (and percentage `60%`).
   - Progress bar container (`.progress-bar`) with animated emerald fill (`#progress-fill` at `60%` width in `#2f9e6b`).
3. **Add-Habit Form (`#habit-form`):**
   - Screen-reader-only label (`.sr-only`) `"New habit"` paired with `#habit-input` (`type="text"`, `maxlength="60"`, placeholder `"e.g. Read 10 pages"`, `required`).
   - Primary submit button: `Add` (styled with `--accent` `#2f9e6b`).
   - Hidden error slot (`#error-message.error[hidden]`) directly below the form.
4. **Habit List (`#habit-list`):**
   - Vertical stack of white habit row cards (`.habit-item`, `data-id="..."`).
   - Each row contains from left to right:
     - Checkbox (`.habit-check`)
     - Habit name (`.habit-name`)
     - Current consecutive streak badge (`.habit-streak`), e.g. `🔥 3`
     - Edit icon button (`.btn-edit`, `aria-label="Edit habit"`, `✏️`)
     - Delete icon button (`.btn-delete`, `aria-label="Delete habit"`, `🗑`)
   - **Completed State (`.habit-item.done`):** Checked emerald checkbox, strike-through muted text, and a subtle soft green background tint.
   - **Sample Data for Preview:**
     - `[x]` `Drink 2L of water` — `🔥 3` (done)
     - `[x]` `Read 10 pages` — `🔥 7` (done)
     - `[ ]` `Exercise` — `🔥 0`
     - `[ ]` `Meditate` — `🔥 2`
     - `[x]` `Sleep before 11pm` — `🔥 1` (done)

#### Google Stitch Prompt
```text
Design a clean, minimalist, beginner-friendly single-page web app called "Habit Tracker" for desktop and mobile web.
Layout: A single centered column (max-width 500px) on a soft cool light-gray background (#f4f6f8), using crisp white cards (#ffffff) with 12px rounded corners, subtle shadows, and generous padding. Typography should be a clean modern sans-serif at 16px+ with dark charcoal text (#1f2933) and muted slate secondary text (#7b8794).

From top to bottom inside the centered column:
1. Header: Bold title "Habit Tracker" and below it today's full date "Monday, 21 December 2026" in muted text.
2. Daily Progress Card: A white card showing "3 / 5 done today" on the left, "60%" on the right, and a clean horizontal progress bar underneath filled 60% in calm emerald green (#2f9e6b).
3. Add Habit Form: A clean single-row input field with placeholder "e.g. Read 10 pages" paired with a solid emerald green (#2f9e6b) "Add" button.
4. Habit List: 5 separated white list row cards with spacious touch-friendly padding:
   - Row 1 (completed): Checked emerald checkbox, strike-through text "Drink 2L of water" with subtle light-green card tint, streak badge "🔥 3", edit pencil icon button, trash delete icon button.
   - Row 2 (completed): Checked emerald checkbox, strike-through text "Read 10 pages" with subtle light-green tint, streak badge "🔥 7", edit and delete icon buttons.
   - Row 3 (pending): Unchecked checkbox, crisp dark text "Exercise", streak badge "🔥 0", edit and delete icon buttons.
   - Row 4 (pending): Unchecked checkbox, crisp dark text "Meditate", streak badge "🔥 2", edit and delete icon buttons.
   - Row 5 (completed): Checked emerald checkbox, strike-through text "Sleep before 11pm" with subtle light-green tint, streak badge "🔥 1", edit and delete icon buttons.

Keep the UI clutter-free with high contrast (at least 4.5:1), no sidebar, no navigation bar, no login button, and no charts.
```

---

### Screen 2: Empty State (First-Time User / Zero Habits)
**Role:** What the user sees on first visit or after clearing browser `localStorage` / deleting all habits (`FR9`).

#### Full Details & Included Elements
1. **App Header (`.app-header`):**
   - `Habit Tracker` and today's full date (`Monday, 21 December 2026`).
2. **Zero Progress Card (`.progress`):**
   - Text: `0 / 0 done today` (`0%`).
   - Empty track progress bar (`0%` fill).
3. **Add-Habit Form (`#habit-form`):**
   - Input focused (visible emerald focus ring) with placeholder `"e.g. Read 10 pages"` and `"Add"` button.
4. **Empty State Container (`#empty-state`):**
   - `#habit-list` is empty; `#empty-state` is visible (`hidden` removed).
   - Centered friendly card/container with subtle illustration or clean checkmark/sparkle icon and exact copy: `"No habits yet. Add your first one!"`.

#### Google Stitch Prompt
```text
Using the same Habit Tracker design system (centered 500px column, #f4f6f8 background, #ffffff cards, #2f9e6b emerald accent, #1f2933 text, 12px radius), design the Empty State of the single-page Habit Tracker app:

From top to bottom:
1. Header: Title "Habit Tracker" and subtitle date "Monday, 21 December 2026".
2. Progress Card: Shows "0 / 0 done today" and "0%" with an empty light-gray progress bar track.
3. Add Habit Form: Text input with placeholder "e.g. Read 10 pages" showing an active emerald (#2f9e6b) focus ring, next to the emerald "Add" button.
4. Empty State Area: Below the form, instead of a habit list, show a calm, centered white card or dashed empty container with a minimal line icon (such as a small checklist or sprout) and the friendly centered message: "No habits yet. Add your first one!" in muted slate text (#7b8794).

Keep it clean, welcoming, and free of extra navigation or onboarding modals.
```

---

### Screen 3: Inline Edit, Validation Error & Delete Confirmation States
**Role:** Covers the interactive feedback states on `index.html`: inline editing (`FR3`, `.habit-item.editing`), validation error banner (`#error-message`), and delete confirmation (`FR4`).

#### Full Details & Included Elements
1. **Validation Error State (`#error-message.error`):**
   - Displayed directly below `#habit-form` when submitting an empty/whitespace name or a duplicate habit name (case-insensitive).
   - Clear red text (`--danger`: `#d64545`) with subtle red tint/alert icon, e.g. `"That habit already exists."` or `"Please enter a habit name."`, and red border highlight on `#habit-input`.
2. **Inline Edit Mode (`.habit-item.editing`):**
   - Clicking `✏️` on a habit row transforms the habit name `<span>` into an inline text input pre-filled with the current habit name (e.g. `"Exercise"`), `maxlength="60"`.
   - Action buttons switch to clear **Save** (emerald `#2f9e6b`) and **Cancel** (neutral muted outline/ghost) buttons.
3. **Delete Confirmation State (`FR4`):**
   - Triggered when clicking `🗑`: shows a clean confirmation prompt `"Are you sure you want to delete 'Meditate'? This will remove the habit and its streak history."` with **Cancel** and destructive red **Delete** (`#d64545`) buttons (representing either the browser `confirm()` flow or an accessible lightweight inline/modal confirmation).

#### Google Stitch Prompt
```text
Using the same Habit Tracker design system (centered 500px column, #f4f6f8 background, #ffffff cards, #2f9e6b emerald accent, #d64545 red danger, 12px radius), design the interactive editing and validation states of the Habit Tracker screen:

1. Header & Progress Card: "Habit Tracker", "Monday, 21 December 2026", and "2 / 4 done today" (50% green progress bar).
2. Add Habit Form with Validation Error: Input contains "Drink 2L of water" with a subtle red border (#d64545), and directly below the form show an inline red error message: "That habit already exists." in #d64545.
3. Habit List showing one row in Inline Edit Mode:
   - Row 1 (normal completed): Checked "Drink 2L of water", "🔥 3", edit and delete icons.
   - Row 2 (ACTIVE INLINE EDIT MODE): White card highlighted with a subtle focus border; the habit name is replaced by an inline text input containing "Exercise", paired with a compact emerald "Save" button and a subtle gray "Cancel" button.
   - Row 3 (normal pending): Unchecked "Meditate", "🔥 2", edit and delete icons.
4. Lightweight Delete Confirmation Overlay (centered over a softly dimmed backdrop): A compact white confirmation card asking "Delete habit?" with body text "Are you sure? This will remove 'Meditate' and its streak history.", a neutral "Cancel" button, and a solid red (#d64545) "Delete" button.
```

---

### Screen 4: All Done Today Celebration State (100% Completion)
**Role:** Motivates the user when every habit for today is checked off (`pr.md` §6: *"At 100%, show a small celebration message such as 'All done today! 🎉'"*).

#### Full Details & Included Elements
1. **App Header (`.app-header`):**
   - `Habit Tracker` and today's full date.
2. **100% Progress Card (`.progress`):**
   - Summary text: `5 / 5 done today` and `100%`.
   - Full `#2f9e6b` emerald progress bar (`width: 100%`).
   - Highlighted celebration banner/badge inside the progress card: `"All done today! 🎉"` with a soft emerald tint (`rgba(47, 158, 107, 0.12)`).
3. **Completed Habit List (`#habit-list`):**
   - All 5 rows have `.habit-item.done` styling (checked boxes, strike-through text, soft green tint, incremented `🔥` streaks).

#### Google Stitch Prompt
```text
Using the same Habit Tracker design system (centered 500px column, #f4f6f8 background, #ffffff cards, #2f9e6b emerald accent, #1f2933 text, 12px radius), design the 100% Daily Completion Celebration state:

1. Header: "Habit Tracker" and "Monday, 21 December 2026".
2. Progress Card (100% Complete): Displays "5 / 5 done today" and "100%", a completely filled emerald green (#2f9e6b) progress bar, and a cheerful subtle green pill/banner directly below the bar reading "All done today! 🎉" in dark emerald text.
3. Habit List: All 5 habit rows ("Drink 2L of water 🔥 3", "Read 10 pages 🔥 7", "Exercise 🔥 1", "Meditate 🔥 3", "Sleep before 11pm 🔥 1") are in their completed state with checked emerald checkboxes, muted strike-through names, and a soft mint-green card background tint, keeping edit and delete icons unobtrusive on the right.
```

---

### Screen 5: Responsive Mobile Layout (`320px–375px` Narrow Viewport)
**Role:** Validates mobile-first ergonomics (`pr.md` §7, `architecture.md` §11: tested at `320px` width, large touch targets, long name text wrapping with `word-break`).

#### Full Details & Included Elements
1. **Viewport:** `360px` / `320px` mobile screen with comfortable outer padding (`16px`).
2. **Stacked / Compact Controls:**
   - Form input and `Add` button fit cleanly without horizontal overflow (full-width or snug flex row).
   - Long habit name (up to `60` characters, e.g. `"Practice acoustic guitar scales and chords for 20 minutes"`) wraps cleanly onto two lines without pushing the streak badge (`🔥 4`) or edit/delete buttons off-screen.
   - Touch targets for checkbox, `✏️`, and `🗑` remain easy to tap (`>= 44x44px` hit area).

#### Google Stitch Prompt
```text
Using the same Habit Tracker design system (#f4f6f8 background, #ffffff cards, #2f9e6b accent, #1f2933 text, 12px radius), design a narrow Mobile Phone layout (360px width) to verify responsiveness and long-text wrapping:

1. Compact Header: "Habit Tracker" and "Monday, 21 Dec 2026".
2. Progress Card: "2 / 4 done today" with "50%" and full-width emerald progress bar.
3. Add Habit Form: Input "e.g. Read 10 pages" and "Add" button sized cleanly inside the 360px mobile padding with zero horizontal overflow.
4. Habit List with Long Text Wrapping:
   - Row 1 (completed): Checked box, "Drink 2L of water", "🔥 3", edit and delete buttons.
   - Row 2 (pending, long 60-char name): Unchecked box aligned cleanly at the top-left, habit name "Practice acoustic guitar scales and chords for 20 minutes" wrapping gracefully across 2 lines without overlapping or clipping, followed by "🔥 4" badge and spacious tap-friendly edit/delete icon buttons on the right.
   - Row 3 (pending): Unchecked box, "Read 10 pages", "🔥 7", edit and delete buttons.
   - Row 4 (pending): Unchecked box, "Meditate", "🔥 2", edit and delete buttons.

Ensure all interactive controls have generous touch spacing and nothing overflows horizontally.
```

---

## Future / v2+ Screens (Out of MVP Scope — Planned in Specs)

> Only generate these in Google Stitch when moving beyond MVP into the future upgrades listed in `pr.md` (§2) and `architecture.md` (§12).

### Future Screen A: Dark Mode Theme (`index.html` — Dark Palette)
- **Basis:** `pr.md` §6 (*"Optional later: dark mode toggle"*) and `architecture.md` §12 (*"Swap CSS variables, save the choice in localStorage"*).
- **Included Details:** Top-right sun/moon theme toggle button in `.app-header`; dark slate background (`#111827`), elevated dark card surfaces (`#1f2937`), crisp light text (`#f3f4f6`), muted gray (`#9ca3af`), and accessible emerald green accent (`#34d399`).

#### Google Stitch Prompt
```text
Create a Dark Mode variant of the single-page Habit Tracker app matching the exact layout of the light version (centered 500px column, 12px rounded cards):
- Background: Deep slate (#111827), Cards: Elevated dark charcoal (#1f2937) with subtle 1px border (#374151), Primary text: Soft off-white (#f3f4f6), Muted text: (#9ca3af), Emerald accent: (#34d399), Danger red: (#f87171).
- Header includes "Habit Tracker", "Monday, 21 December 2026", and a small minimal Sun/Moon dark-mode toggle icon button in the top-right corner.
- Keep the Progress Card ("3 / 5 done today", 60% emerald bar), Add Habit form, and 5 habit rows with completed rows having a subtle dark-emerald tint and strike-through text.
```

---

### Future Screen B: Weekly / Monthly Progress & Stats (`stats.js` View)
- **Basis:** `pr.md` §2 (*"Charts and monthly reports"*) and `architecture.md` §12 (*"Weekly/monthly charts: New stats.js reading completedDates"*).
- **Included Details:** Simple top tab switch (`Today` | `Stats`), summary metric cards (Best Streak, 30-Day Completion Rate, Total Check-ins), a 7-day weekly consistency bar chart, and a per-habit monthly heatmap grid generated from `completedDates`.

#### Google Stitch Prompt
```text
Using the same Habit Tracker design system (centered 500px column, #f4f6f8 background, #ffffff cards, #2f9e6b emerald accent, #1f2933 text, 12px radius), design the future "Stats" view for Habit Tracker:

1. Header with a clean segmented tab switcher: "Today" and "Stats" (with "Stats" active).
2. Summary KPI row (3 compact white cards): "Best Streak: 🔥 14", "This Week: 82%", "Total Done: 126".
3. Weekly Consistency Card: Minimal 7-day bar chart (Mon–Sun) using emerald green (#2f9e6b) bars showing daily completion percentage.
4. Monthly Habit Grid Card: Per-habit mini calendar/heatmap dots for the current month ("Drink 2L of water", "Read 10 pages", "Exercise") with filled emerald squares for completedDates and light-gray squares for missed days.
```

---

### Future Screen C: Data Backup & Reminders Modal (`storage.js` Export/Import + Notifications)
- **Basis:** `architecture.md` §12 (*"Export/import data: Two functions in storage.js (JSON download/upload)"* and *"Reminders: New module using the Notifications API"*).
- **Included Details:** Gear icon (`⚙️`) in `.app-header` opening a clean settings drawer/modal with:
  - **Backup & Restore:** `"Export JSON"` download button and `"Import JSON"` file picker button with warning note about overwriting local data.
  - **Daily Reminder (Optional):** Toggle switch + time picker (`e.g. 20:00`) using browser Notifications API.

#### Google Stitch Prompt
```text
Using the same Habit Tracker design system (centered 500px column, #f4f6f8 background, #ffffff cards, #2f9e6b emerald accent, #1f2933 text, 12px radius), design a clean Settings & Backup modal over the dimmed Habit Tracker screen:

Inside a centered white modal card (max-width 420px, 12px radius) titled "Settings & Data" with a close "×" button:
1. "Data Backup" section: Short explanation "Your habits are saved locally in this browser." with two clean side-by-side buttons: "Export JSON" (emerald outline) and "Import JSON" (neutral outline).
2. "Daily Reminder" section: Simple toggle switch "Browser reminder" (enabled in #2f9e6b) paired with a time selector set to "08:00 PM".
3. "Reset" section at bottom: Subtle danger text button "Clear all habits" in #d64545.
```
