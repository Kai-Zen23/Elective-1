# Architecture & Data Model (Prompt 1.1)

## Stack
- Plain HTML5, CSS3, and vanilla ES Modules (`<script type="module">`)
- Persistence via browser `localStorage` under key `smartTodoApp_v1`
- Zero backend or build tools required (works on GitHub Pages or any local static HTTP server)

## Folder Structure

```text
e:\Elective 1-PIT\
├── index.html                  # App shell: onboarding, task workspace, summaries & testing views
├── css/
│   └── styles.css              # Responsive mobile-first styles, profile layouts & print rules
├── js/
│   ├── app.js                  # Entry point, state coordination, view routing, event wiring
│   ├── storage.js              # localStorage persistence (versioned load/save/reset)
│   ├── tasks.js                # Task CRUD, validation, sorting/grouping, completion stats
│   ├── ui.js                   # DOM rendering for task forms, pending/completed lists, progress bar
│   ├── userModels.js           # [Phase 2] Profile configs (required fields, widgets, rules, reminders)
│   ├── recommendations.js      # [Phase 3] Rules engine + Accept/Reject/Modify card actions
│   ├── reports.js              # [Phase 4] Daily & Weekly summaries, bar chart, print/export
│   └── testingSupport.js       # [Phase 5] Sample data seeder & hidden Testing/Decision Log view
├── docs/
│   ├── phase0-user-types.md    # Phase 0 table & feature justifications
│   └── architecture.md         # Folder layout & JSON schema reference
└── README.md                   # [Phase 6] Overview, user types, run steps, screenshots, limitations
```

## JSON Schemas (`smartTodoApp_v1`)

### Root Storage Envelope
```json
{
  "schemaVersion": 1,
  "userProfile": { "...": "UserProfile" },
  "tasks": ["...Task"],
  "decisionLog": ["...DecisionLogEntry"],
  "recommendationStates": {
    "<recommendationId>": {
      "status": "dismissed | snoozed | resolved",
      "until": "2026-12-17T08:00:00.000Z | null"
    }
  }
}
```

### Task
```json
{
  "id": "task_1797380243_a1b2",
  "title": "Finish HCI reflection draft",
  "notes": "Include decision-log numbers",
  "dueDate": "2026-12-18",
  "estimatedMinutes": 60,
  "priority": "high",
  "category": "School",
  "status": "pending",
  "createdAt": "2026-12-16T00:20:00.000Z",
  "completedAt": null,
  "preferredTimeOfDay": "any",
  "postponeCount": 0,
  "lastPostponedAt": null,
  "reminderSnoozedUntil": null,
  "remindersMuted": false
}
```

### UserProfile
```json
{
  "type": "structured_planner | flexible_adapter | null",
  "onboardingCompleted": false,
  "updatedAt": "2026-12-16T00:20:00.000Z",
  "preferences": {
    "overloadThresholdHours": 6,
    "scheduledReminderTimes": ["09:00", "18:00"],
    "lastTriggeredReminderSlot": null,
    "availableMinutes": 30,
    "timeOfDayOverride": "auto",
    "lastGentleNudgeDate": null,
    "gentleRemindersPaused": false
  }
}
```

### DecisionLogEntry
```json
{
  "id": "log_1797380243_x9y0",
  "recommendationId": "rec_overload_2026-12-16_task_123",
  "recommendationType": "prioritization | overload_warning | scheduled_reminder | what_fits_now | recurring_unfinished | gentle_reminder",
  "userType": "structured_planner | flexible_adapter",
  "targetTaskId": "task_123",
  "action": "accepted | rejected | modified",
  "proposedChange": {},
  "appliedChange": {},
  "timestamp": "2026-12-16T00:25:00.000Z"
}
```
