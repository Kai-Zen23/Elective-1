# User Modeling Documentation — Smart To-Do List & User Autonomy

## I. Overview
This document defines the two distinct user types supported by the **Smart To-Do List** prototype, explains how their user models meaningfully change application behavior (beyond surface-level themes or labels), and justifies the optional smart features selected for each profile.

---

## II. Identified User Types

### 1. User Type A: The Structured Planner (`structured_planner`)
*Example persona: A college student or project lead managing fixed academic/work deadlines.*

- **Goals and Motivations:**
  - Finish all deliverables on time with zero last-minute surprises.
  - Maintain a predictable, structured schedule and clear visibility over upcoming deadlines and remaining backlog.
- **Task Management Habits:**
  - Plans ahead by assigning firm due dates and realistic time estimates (`estimatedMinutes`) to every task.
  - Checks the task list at predictable daily intervals and sorts work by deadline proximity.
  - Evaluates weekly completion trends and deadline adherence to rebalance upcoming work proactively.
- **Preference and Interaction Patterns:**
  - Prefers structured forms that prompt for due dates and estimated durations upfront.
  - Prefers scheduled, predictable reminders at user-chosen times (e.g., `09:00, 18:00`) rather than ad hoc interruptions.
  - Uses priority levels (`High`, `Medium`, `Low`) and deadline sorting to sequence work.
- **Needs and Potential Difficulties:**
  - **Deadline clustering & workload overload:** Easily overcommits multiple heavy tasks into the same 48-hour window.
  - **Underestimating effort:** Needs visibility into total hours due soon (`overloadThresholdHours`) before a crunch occurs.
- **Preferred Type of Assistance and Recommendations:**
  - Multi-factor deadline & effort prioritization (`Urgency 0–100`).
  - 48-hour workload overload warnings suggesting which lower-priority task to defer—with full control to **Accept**, **Modify**, or **Reject**.
  - Scheduled check-in reminders at configured times and an on-demand weekly summary emphasizing deadline adherence (`On-Time Rate` and `Backlog Left`).

---

### 2. User Type B: The Flexible Adapter (`flexible_adapter`)
*Example persona: A freelancer or working student with an irregular, shifting schedule.*

- **Goals and Motivations:**
  - Make steady, low-pressure progress during unpredictable pockets of free time without feeling boxed in by rigid schedules.
  - Build daily momentum and celebrate completed wins without notification fatigue or guilt.
- **Task Management Habits:**
  - Captures tasks quickly on the fly, often without firm due dates at creation time.
  - Works based on available time windows (e.g., 15–30 minutes) and current energy/time of day (`Morning`, `Afternoon`, `Evening`).
  - Sometimes postpones or leaves larger, ambiguous tasks unfinished across several days.
- **Preference and Interaction Patterns:**
  - Prefers low-friction quick capture (only task title is required; optional time-of-day and notes stay collapsed by default).
  - Prefers context-aware suggestions (`What Fits Now?`) tailored to current free minutes and time of day.
  - Prefers low-frequency, gentle nudges (at most 1 per day) that can be paused or dismissed guilt-free.
- **Needs and Potential Difficulties:**
  - **Procrastination & task friction:** Large or vague tasks get postponed repeatedly or sit pending for 3+ days.
  - **Forgotten unscheduled tasks:** Tasks without deadlines can be overlooked without gentle, non-intrusive surfacing.
  - **Notification fatigue:** Strict, frequent reminders cause stress and disengagement.
- **Preferred Type of Assistance and Recommendations:**
  - Context-matched `"What Fits Now?"` task suggestions (`% fit` based on available minutes and time of day).
  - `"Momentum Rescue"` alerts for tasks pending 3+ days or postponed 2+ times, offering a smaller starter sprint (e.g., 15–20 minutes).
  - Gentle daily nudges (max 1/day, picking the easiest win) and summaries focused on momentum (`Wins Today`, `Minutes Logged`, `Best Day`).

---

## III. Side-by-Side Comparison

| Dimension | Structured Planner (`structured_planner`) | Flexible Adapter (`flexible_adapter`) |
| :--- | :--- | :--- |
| **Core Goal** | Finish on time with zero surprises | Make steady progress in free pockets of time |
| **Task Form Behavior** | `Title`, `Due Date`, and `Est. Minutes` required; extra details expanded by default | Only `Title` required (quick capture); extra details collapsed by default |
| **Recommendation Engines** | `prioritization`, `overload_warning`, `scheduled_reminder` | `what_fits_now`, `recurring_unfinished`, `gentle_reminder` |
| **Reminder Policy** | Scheduled check-ins at user-configured times (e.g., `09:00, 18:00`) | Low-frequency gentle nudges (max 1/day; pauseable in Settings) |
| **Summary Emphasis** | Deadline adherence (`Due Today`, `Overdue`, `On-Time Rate`, `Backlog Left`) | Momentum & wins (`Wins Today`, `Minutes Logged`, `Choices Made`, `Best Day`) |
| **Profile Settings** | Overload threshold (hours / 48h) & scheduled reminder times | Default available minutes, time-of-day mode, & gentle nudge pause toggle |

---

## IV. How the User Models Influence System Behavior (Preserving Autonomy)

1. **Adaptive Input & Validation (`js/userModels.js`, `js/tasks.js`):**
   - Switching profiles immediately changes required fields (`["title", "dueDate", "estimatedMinutes"]` vs. `["title"]`) and whether optional details (`Best Time of Day`, `Notes`) are expanded or collapsed.
2. **Distinct Rules-Based & Personalized Suggestion Models (`js/recommendations.js`):**
   - Each profile activates a different set of rule engines and scoring weights.
   - `learnUserPatterns(tasks, decisionLog)` learns from actual user behavior: peak completion time-of-day (`morning` / `afternoon` / `evening`), priority completion habits, category attention scores, typical completed duration, and **completion attitude** (`Early`, `On time`, `Late` tagged with priority and category).
   - Structured Planners receive urgency boosts for categories they historically finish late; Flexible Adapters receive context-fit boosts for their peak window and categories they finish early.
3. **Strict User Autonomy (`Accept / Modify / Reject` + `decisionLog`):**
   - No recommendation is ever applied automatically. Every suggestion card provides **Accept**, **Modify** (opens a modal to customize due date, minutes, priority, time of day, or notes before applying), and **Reject** (dismisses the suggestion).
   - Every decision is recorded in `decisionLog` and viewable in the **Testing & Log** modal, and repeated rejections adapt future engine thresholds (e.g., raising the overload warning threshold if the user prefers their denser schedule).

---

## V. Justification of Selected Optional Features

From the six optional features listed in the project brief, only the features directly aligned with the two user types were implemented:

1. **Weekly Summary (Optional Feature #1 — *Structured Planner*):**
   - *Justification:* An on-demand 7-day weekly summary with completion counts, bar chart, on-time rate, and remaining backlog lets Structured Planners inspect completion trends and rebalance upcoming deadlines proactively without the system altering their schedule automatically.
2. **Prioritization by Deadline & Workload (Optional Feature #2 — *Structured Planner*):**
   - *Justification:* Ranking pending tasks by deadline proximity, priority, effort, and 48-hour workload helps Structured Planners prevent last-minute deadline clustering while preserving their right to accept, modify, or reject the suggested order.
3. **Activity by Available Time & Time of Day (Optional Feature #3 — *Flexible Adapter*):**
   - *Justification:* Matching tasks to available minutes and current time of day (`What Fits Now?`) helps Flexible Adapters make meaningful progress during unpredictable schedule gaps without forcing rigid due dates.
4. **Personalized Reminders by Schedule & Frequency (Optional Feature #4 — *Both Profiles, Distinct Policies*):**
   - *Justification:* User-configured scheduled reminder times match a Structured Planner's daily check-in routine, whereas capping nudges to at most 1 gentle prompt per day (with a pause toggle) prevents notification fatigue for Flexible Adapters.
5. **Recurring Unfinished Tasks Detection (Optional Feature #6 — *Flexible Adapter*):**
   - *Justification:* Flagging tasks left pending for 3+ days or postponed 2+ times (`Momentum Rescue`) counters procrastination and forgetfulness by inviting Flexible Adapters to shrink the first step into a manageable 15–20 minute sprint on their own terms.
