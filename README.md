# Aptivio

### A more focused way to prepare for GATE aptitude.

Aptivio is a learning dashboard concept that brings subject-based lessons, daily practice, and teacher-led video learning into one clear experience. It is designed to help learners move from a broad syllabus to a consistent, organized study routine.

## Learning experience

- **Explore by subject** — find lessons across Mathematics, Reasoning, and Verbal Ability.
- **Follow a daily path** — organize practice around a 60-day challenge.
- **Learn with video** — instructors can add a lesson title, topic, study day, notes, and video.
- **Return to the classroom library** — students can revisit lessons from the dashboard or their learning page.
- **Use it on different screen sizes** — the interface adapts to desktop and mobile layouts.

## Product preview

The current release demonstrates the student and instructor workflows in a local browser environment. Select a role on the welcome screen to explore each experience. Lesson details and uploaded clips are stored in that browser, making this version suitable for interface review and project demonstrations.

The next product stages include verified accounts, shared classroom data, protected video delivery, and learner progress tracking.

## Technology

- HTML5
- CSS3
- JavaScript (ES modules)
- Vite
- IndexedDB and Local Storage for local demonstration data

## Run locally

### Prerequisites

- Node.js LTS
- npm

### Start the application

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, typically `http://localhost:5173/`.

## Project structure

```text
index.html       Application entry page
src/app.js       Interface, navigation, and lesson workflows
src/styles.css   Responsive design system and page styles
```

## Explore the workflows

1. Enter a display name and choose a role on the welcome page.
2. In the instructor experience, open **Teacher console** and add a sample lesson video.
3. Switch to the student experience in the same browser to find and play the lesson.

## GitHub summary

**A responsive GATE aptitude learning dashboard concept for subject-based lessons, daily practice, and instructor-led video learning.**
