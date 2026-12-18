# User Testing and Autonomy Observations: Smart To-Do List

## 1. How We Tested the App
We tested the Smart To-Do List prototype ([index.html](index.html)) locally at `http://127.0.0.1:8000` with the 20 sample tasks loaded (`14` pending, `6` completed, `30%` progress). We went through both user types, **Structured Planner** and **Flexible Adapter**, and tested onboarding, adding tasks, responding to Smart Suggestions, checking the Decision Log, changing Settings, opening the full task list, reading the summaries, and deleting a task with Undo.

---

## 2. User Testing Results (Both User Types)

### Can users understand and use the app?
Yes. The onboarding screen (Figure 1) explains both profiles before you pick one, and the top bar keeps the active profile button, **Testing & Log**, and **Settings** in the same spot. Switching profiles changes the accent color (blue for Structured Planner, orange for Flexible Adapter), so you can tell which mode is on right away.

Two small things caused confusion during testing. First, the small tags under the mode bar (`Deadline Groups`, `Priority Matrix` in Figure 13) look like clickable tabs, but they are plain labels. Second, the Pending and Completed lists only show 5 tasks at a time (Figure 10), so you have to click **Show all** (Figure 12) or change the sort dropdown to find older or undated tasks.

### Does the app give helpful features for each user type?
Yes. Each profile changes both the add-task form and the suggestions:

- **Structured Planner (`structured_planner`):** Requires a `Due Date` and `Est. Minutes` when you add a task. Its Smart Suggestions show `Overdue Priority`, `Deadline Priority`, and `Workload Guard` cards (warning us when our 48-hour load hit `9.6h` against our `6h` limit in Figure 2). The summary focuses on `Due Today`, `Overdue`, and `On-Time Rate`.
- **Flexible Adapter (`flexible_adapter`):** Only requires a task title, and hides `Best Time of Day` and `Notes` behind a toggle button (Figure 8). Its Smart Suggestions show `What Fits Now` (`99% fit` and `95% fit` for a `30-min` morning gap), `Momentum Rescue` (shrinking tasks postponed 2 or 3 times into `15–20 min` starter steps), and 1 `Gentle Daily Nudge` (Figure 3). The summary focuses on `Wins Today`, `Minutes Logged`, and `Best Day`.

### Are the recommendations useful and appropriate?
Most of them are useful. Calling out overdue tasks (`Urgency 96/100`), warning about an overloaded 48-hour schedule (`9.6h / 48h`), matching tasks to free minutes, and turning postponed work into 15–20 minute starters all make sense for the two profiles. The cards also explain why they appeared (for example, *"Learned: morning is your peak completion window"*).

One detail is misleading. In Flexible Adapter mode, clicking **Accept (Focus Now)** on a `What Fits Now` card (Figure 3) quietly changes the task's priority to `High` (we saw `"Verify Mobile Responsive Layout on Chrome"` change from `Medium` to `High` in Figure 12), and the button label does not say that it will change priority.

### Can users accept, reject, or modify recommendations?
Yes. Every suggestion card has **Accept**, **Modify**, and **Reject** buttons under the note *"Suggestions never apply automatically — accept, modify, or reject each one."*

In Structured Planner mode, we tested all three buttons:
1. **Modify (Figure 4):** Opened **Modify Suggestion** on `"Submit HCI User Modeling Reflection Draft"`, changed Priority to `Low` and Est. Minutes from `90` to `75` instead of accepting `High`, and clicked **Apply My Changes**.
2. **Accept:** Clicked **Accept & Focus** on `"Finalize Elective 1 Prototype Screenshots"`.
3. **Reject:** Clicked **Reject** on `"Defer 'Prepare Sprint Demo Slide Deck' (150m) to 2026-12-22"`.

Opening **Testing & Autonomy Decision Log** (Figure 5) showed all three actions saved (`Total: 3`, `Accepted: 1`, `Modified: 1`, `Rejected: 1`).

### Do users feel in control of their tasks and decisions?
For the most part, yes. The app never edits tasks on its own, lets you adjust suggestions before applying them, keeps your tasks when you switch profiles, lets Flexible Adapters pause gentle nudges, and gives you an **Undo** button after deleting a task (Figure 9).

Control feels limited in a few places. You cannot turn off individual suggestion types (you have to stick with a whole profile bundle), you cannot undo a rejected suggestion, and Structured Planner blocks you from saving a quick task without a due date and minute estimate (Figure 11).

---

## 3. Examples That Support User Autonomy

### 1. Clear profile choice and safe switching
On first load, you pick between **Structured Planner** and **Flexible Adapter** with short bullet points explaining what each one does. Switching profiles in Settings keeps all your tasks, and editing an existing task only requires a title, so tasks created in Flexible Adapter still open and save in Structured Planner.

![Onboarding screen showing Structured Planner and Flexible Adapter choices](screenshots/01-onboarding-profiles.png)
*Figure 1 (`01-onboarding-profiles.png`): Onboarding screen showing both profiles and stating that your task data stays the same.*

### 2. Suggestions wait for your choice
Smart Suggestions do not apply automatically. Each card shows a score and reason, then lets you click **Accept**, **Modify**, or **Reject**.

![Structured Planner Smart Suggestions showing Accept, Modify, and Reject buttons](screenshots/03-planner-smart-suggestions.png)
*Figure 2 (`03-planner-smart-suggestions.png`): Structured Planner suggestions (`Overdue Priority`, `Deadline Priority`, `Workload Guard`) with decision buttons.*

![Flexible Adapter Smart Suggestions showing What Fits Now, Momentum Rescue, and Gentle Daily Nudge](screenshots/10-adapter-smart-suggestions.png)
*Figure 3 (`10-adapter-smart-suggestions.png`): Flexible Adapter suggestions matched to a 30-minute morning window.*

### 3. Editing a suggestion before applying it
Clicking **Modify** opens the **Modify Suggestion** pop-up with the task's current details filled in. You can change the title, due date, minutes, priority, time of day, or notes before clicking **Apply My Changes**.

![Modify Suggestion modal letting the user customize priority and duration before saving](screenshots/05-modify-suggestion-modal.png)
*Figure 4 (`05-modify-suggestion-modal.png`): Overriding the suggestion's priority (`Low`) and duration (`75` minutes) before saving.*

### 4. Decision Log and adapting to rejections
**Testing & Autonomy Decision Log** lists your **Accepted**, **Modified**, and **Rejected** choices with counts at the top. In the background, rejecting `overload_warning` twice raises the 48-hour warning limit by 25%, and rejecting `gentle_reminder` 5 times stops gentle daily nudges.

![Testing and Autonomy Decision Log showing Total, Accepted, Modified, and Rejected counts](screenshots/06-testing-decision-log.png)
*Figure 5 (`06-testing-decision-log.png`): Decision Log showing `Total: 3`, `Accepted: 1`, `Modified: 1`, and `Rejected: 1`.*

### 5. Custom settings and quick capture in Flexible Adapter
In **Profile & Settings**, Structured Planners can change their overload hours and reminder times. Flexible Adapters can pick their default time window, override the time of day, or check **Pause gentle daily reminders**. Flexible Adapter also lets you add a task with only a title. When we typed `"Quick capture without deadline"` and submitted, it saved right away and raised `Pending` from `14` to `15`.

![Settings modal showing Structured Planner preferences](screenshots/07-settings-planner-bundle.png)
*Figure 6 (`07-settings-planner-bundle.png`): Structured Planner settings for overload hours and reminder times.*

![Settings modal showing Flexible Adapter preferences and pause toggle](screenshots/08-settings-adapter-bundle.png)
*Figure 7 (`08-settings-adapter-bundle.png`): Flexible Adapter settings with the "Pause gentle daily reminders" checkbox.*

![Flexible Adapter quick-capture form with optional fields collapsed](screenshots/09-adapter-workspace-form.png)
*Figure 8 (`09-adapter-workspace-form.png`): Flexible Adapter add form requiring only a task title.*

### 6. Undo after deleting and user-triggered reports
Deleting `"Quick capture without deadline"` dropped `Pending` from `15` to `14` and popped up a toast with an **Undo** button (`Deleted "Quick capture without deadline". Undo`). Clicking **Undo** put the task back (`15`). The **Accomplishment Summary** also gives you **Copy Summary** and **Print Report** buttons to export stats when you want them.

![Toast notification with Undo button after deleting a task](screenshots/13-delete-undo-toast.png)
*Figure 9 (`13-delete-undo-toast.png`): Undo toast after deleting a task.*

![Accomplishment Summary showing Daily Overview and 7-day Weekly Summary bar chart](screenshots/12-lists-truncation-and-summary.png)
*Figure 10 (`12-lists-truncation-and-summary.png`): Daily and Weekly summaries with Copy Summary and Print Report buttons.*

---

## 4. Examples That Limit User Autonomy

### 1. Required fields block quick notes in Structured Planner
In Structured Planner mode, typing `"Quick unscheduled idea"` and clicking **+ Add to List** without a due date or duration triggers a red error: *"Please enter estimated minutes (required for Structured Planner)."* You cannot save a quick thought without inventing a deadline and duration or switching profiles.

![Inline error blocking title-only task creation in Structured Planner](screenshots/04-planner-validation-error.png)
*Figure 11 (`04-planner-validation-error.png`): Inline error blocking a title-only task in Structured Planner.*

### 2. Fixed profile bundles in Settings
Features are tied to the two preset profiles in Settings (Figures 6 and 7). You cannot mix Flexible Adapter's title-only quick capture with Structured Planner's `Workload Guard`, and you cannot turn off individual suggestion types like `Deadline Priority` or `Momentum Rescue` (only gentle daily nudges have a pause checkbox).

### 3. Rejected suggestions cannot be undone
When you click **Reject** on a Smart Suggestion, the card disappears and only shows a *"Suggestion dismissed."* toast. There is no **Undo** button, no **Snooze** button, and no way to bring dismissed cards back unless you click **Populate 20 Sample Tasks** or **Reset All Data** in Testing & Log (Figure 5), which erases your current tasks.

### 4. Hidden priority change on "Accept (Focus Now)" and missing Category
In Flexible Adapter mode (Figure 3), clicking **Accept (Focus Now)** quietly sets the task's priority to `High`. We saw `"Verify Mobile Responsive Layout on Chrome"` change from `Medium priority` to `High priority` in Figure 12, even though the button never warns you. Also, the **Modify Suggestion** pop-up (Figure 4) leaves out the `Category` field, and the `Due Date` text slightly overlaps the calendar icon.

![All Pending Tasks modal showing all 15 tasks and elevated High priority](screenshots/11-all-tasks-modal.png)
*Figure 12 (`11-all-tasks-modal.png`): "Verify Mobile Responsive Layout on Chrome" shown as `High priority` after clicking "Accept (Focus Now)".*

### 5. Top-5 list cap hides new undated tasks
Both Pending and Completed lists only show 5 tasks and sort by **Closest to Deadline** by default. When we added `"Quick capture without deadline"` with no due date in Flexible Adapter, it sorted to position 15 at the bottom. It stayed hidden from the main dashboard (`Showing top 5 of 15 tasks` in Figure 10) until we clicked **Show all (15)** (Figure 12) or switched the sort dropdown to **Recent**.

### 6. Fixed minute dropdown, static header chips, and no reset confirmation
- **Fixed window choices:** Flexible Adapter Settings (Figure 7) only lets you pick `15`, `30`, `45`, `60`, or `90` minutes from a dropdown, with no custom number input or quick selector on the main page.
- **Static header chips:** In Figure 13, `Deadline Groups` and `Priority Matrix` look like feature tabs, but clicking them does nothing.
- **No confirmation on resets:** In **Testing & Log** (Figure 5), clicking **Populate 20 Sample Tasks** or **Reset All Data** replaces or wipes all tasks right away without asking *"Are you sure?"*.

![Structured Planner header showing non-clickable Deadline Groups and Priority Matrix chips](screenshots/02-planner-workspace-form.png)
*Figure 13 (`02-planner-workspace-form.png`): Header behavior bar showing non-clickable `Deadline Groups` and `Priority Matrix` chips.*

---

## 5. Summary Table

| Area | Supports User Autonomy | Limits User Autonomy | Photo Evidence |
| :--- | :--- | :--- | :--- |
| **Profiles & Settings** | Clear profile choice, safe switching, pause toggle for gentle nudges | Locked into two preset bundles, no per-engine switches, fixed 15–90m dropdown | Fig. 1, 6, 7, 8 |
| **Adding Tasks** | Title-only quick capture in Flexible Adapter, quick date and minute buttons | Structured Planner blocks saving tasks without both due date and minutes | Fig. 2, 8, 11 |
| **Smart Suggestions** | No auto-changes, shows score and reason, Accept / Modify / Reject, adapts to rejections | Reject is permanent (no Undo or Snooze), Accept (Focus Now) quietly sets High priority, Modify lacks Category | Fig. 2–5, 12 |
| **Task Lists & Safety** | Decision Log history, All Tasks pop-up, Undo after deleting, Copy/Print reports | Top-5 cap plus deadline sort hides new undated tasks, static header chips, no confirmation on Reset All Data | Fig. 5, 9, 10, 12, 13 |
