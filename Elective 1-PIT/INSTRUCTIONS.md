# How to Run the Smart To-Do List App Locally

This project uses plain HTML, CSS, and vanilla JavaScript ES Modules (`<script type="module">`), with no build tools or backend required.

Because browsers block ES Module imports over `file://` URLs due to CORS rules, serve the folder using any local static HTTP server:

## Option 1: Python (Recommended)
1. Open a terminal in the project root folder (`Elective 1-PIT`).
2. Run:
   ```bash
   python -m http.server 8000
   ```
3. Open `http://localhost:8000` in your browser.

## Option 2: Node.js
1. Open a terminal in the project root folder.
2. Run:
   ```bash
   npx serve .
   ```
   *(Or `npx http-server -p 8000`)*
3. Open the local URL shown in the terminal (e.g., `http://localhost:3000` or `http://localhost:8000`).

## Option 3: VS Code Live Server
1. Install the **Live Server** extension in VS Code.
2. Right-click `index.html` and select **Open with Live Server**.

---

## Quick Testing Tips
- **First Load:** If no tasks exist yet, the app automatically populates 20 sample tasks so you can immediately test both **Structured Planner** and **Flexible Adapter** profiles.
- **Switch Profiles Anytime:** Click the active profile badge or **Settings** in the top-right header.
- **Testing & Decision Log:** Click **Testing & Log** in the header to re-seed the 20 sample tasks, reset all `localStorage` data (`smartTodoApp_v1`), or inspect recorded `Accepted`, `Modified`, and `Rejected` recommendation decisions.
