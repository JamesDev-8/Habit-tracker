# Habit Tracker: Product Requirements

## 1. Overview

**Product:** A simple web app where a person adds daily habits, ticks them off each day, and sees their progress. Everything runs in the browser and is saved in `localStorage`.

**Goal:** Help someone build consistency by making it quick to log habits and see streaks.

**Target user:** Anyone who wants to track habits like drinking water, exercising or reading, with no account and no setup.

**Beginner-friendly constraints**
- Plain HTML, CSS and JavaScript only
- No database, no login, no backend
- One page, three files: `index.html`, `style.css`, `script.js`

## 2. Scope

**In scope (MVP)**
1. Add a habit
2. Mark a habit done or not done for today
3. Edit a habit's name
4. Delete a habit
5. Show the current streak per habit
6. Show today's progress (e.g. "3 of 5 done")
7. Save everything in `localStorage` so it survives refresh and closing the browser
8. Reset the checkmarks automatically on a new day

**Out of scope (later versions)**
- Login and syncing across devices
- Reminders or notifications
- Charts and monthly reports
- Categories, tags or custom frequencies (weekly, etc.)

## 3. User Stories

| # | As a user, I want to... | So that... |
|---|---|---|
| 1 | add a habit | I can track it daily |
| 2 | tick a habit as done today | I can record my progress |
| 3 | untick a habit | I can fix a mistake |
| 4 | see my streak | I stay motivated |
| 5 | edit or delete a habit | my list stays relevant |
| 6 | see how many habits I finished today | I know how my day is going |
| 7 | find my habits still there tomorrow | I don't have to re-enter them |

## 4. Functional Requirements

| ID | Requirement | Behaviour |
|---|---|---|
| FR1 | Add habit | Text input plus "Add" button. Empty names are rejected. Pressing Enter also adds. |
| FR2 | Toggle today | A checkbox per habit. Checking records today's date for that habit; unchecking removes it. |
| FR3 | Edit habit | An edit button turns the name into an input; saving updates it. |
| FR4 | Delete habit | A delete button asks "Are you sure?" and then removes the habit and its history. |
| FR5 | Streak | Number of consecutive days, ending today (or yesterday if today isn't done yet), on which the habit was completed. |
| FR6 | Daily progress | A summary such as "3 / 5 done today" with a progress bar. |
| FR7 | Persistence | Every change is written to `localStorage` immediately; data loads on page open. |
| FR8 | New-day reset | Checkboxes show unchecked on a new day because completion is looked up by today's date. |
| FR9 | Empty state | With no habits, show a friendly message: "No habits yet. Add your first one!" |

## 5. Data Model

Stored in `localStorage` under one key, `habits`, as a JSON array:

```json
[
  {
    "id": 1734780000000,
    "name": "Drink 2L of water",
    "createdAt": "2026-12-21",
    "completedDates": ["2026-12-19", "2026-12-20", "2026-12-21"]
  }
]
```

Why `completedDates`? Storing dates, rather than a simple true/false, makes streaks easy to calculate and keeps history for later features.

## 6. How the Product Should Look

### Page layout (top to bottom)

```
┌──────────────────────────────────────┐
│  Habit Tracker                        │
│  Monday, 21 December 2026             │
├──────────────────────────────────────┤
│  Today: 3 / 5 done                    │
│  [██████████░░░░░░] 60%               │
├──────────────────────────────────────┤
│  [ Add a new habit...       ] [Add]   │
├──────────────────────────────────────┤
│  ☑  Drink 2L of water     🔥 3  ✏️ 🗑 │
│  ☑  Read 10 pages         🔥 7  ✏️ 🗑 │
│  ☐  Exercise              🔥 0  ✏️ 🗑 │
│  ☐  Meditate              🔥 2  ✏️ 🗑 │
│  ☑  Sleep before 11pm     🔥 1  ✏️ 🗑 │
└──────────────────────────────────────┘
```

### Feature details

**Header**
- App title and today's full date, so the user knows which day they're logging.

**Progress summary**
- Text ("3 / 5 done") and a bar that fills as habits are completed.
- At 100%, show a small celebration message such as "All done today! 🎉".

**Add-habit form**
- One text input and an Add button, with a placeholder like "e.g. Read 10 pages".
- The input clears and refocuses after adding.

**Habit list**
- Each row has a checkbox, the habit name, the streak (🔥 + number), an edit button and a delete button.
- Completed habits get a strike-through and a lighter colour or green tint.
- Rows have clear spacing and large click targets, so they work on a phone.

**Edit mode**
- The name becomes an input with Save and Cancel buttons.

**Empty state**
- A centred friendly message when the list is empty.

### Visual style
- Single centred column, max width about 500px, mobile-first
- Light background, white cards, one accent colour (e.g. green for "done")
- Readable font size (16px or more) and good contrast
- Optional later: dark mode toggle

## 7. Non-Functional Requirements
- **Works offline:** no network calls
- **Fast:** loads instantly and updates without page reloads
- **Responsive:** works from 320px phones to desktops
- **Accessible:** labelled inputs, keyboard-usable buttons, visible focus
- **Safe data handling:** wrap `JSON.parse` in a try/catch so corrupted storage doesn't break the app

## 8. Edge Cases to Handle
- Duplicate habit names (warn or allow, your choice)
- Very long names (wrap text)
- User clears browser data (the app starts empty, with no errors)
- Date changes while the page is open (re-check the date when the page regains focus)
- Use the local date, not UTC, to avoid streaks breaking at odd hours

## 9. Suggested Build Order for Beginners

1. HTML structure and CSS styling with hard-coded sample habits
2. Add a habit: array in JS, render the list
3. Save and load with `localStorage`
4. Checkbox toggle with today's date
5. Delete and edit
6. Progress summary and bar
7. Streak calculation
8. Empty state, validation and polish

## 10. Success Criteria
- A new user can add a habit and tick it in under 10 seconds
- Data is still there after refreshing or reopening the browser
- Checkboxes are clear again the next day, and streaks are correct
- The whole project is small enough to read and understand in one sitting
