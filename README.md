# Aptivio — GATE Aptitude Learning Dashboard

**A focused classroom experience for topic-based lessons, daily practice, and teacher-led video learning.**

Aptivio is a responsive front-end prototype for organizing GATE aptitude preparation. Students can explore lessons by topic and follow a 60-day practice path. Teachers can add lesson videos to demonstrate the classroom workflow.

> **Prototype status:** this version runs locally in one browser. The teacher/student selector is a demo shortcut, not secure authentication. Lesson details and video files stay in the browser where they were added; students on other devices cannot access them yet. Do not use real student records or private college videos in this prototype.

## Highlights

- Responsive learning dashboard for desktop and mobile screens
- Topic browsing for Mathematics, Reasoning, and Verbal Ability
- 60-day challenge view with day-tagged lessons
- Teacher demo console for adding video lessons and descriptions
- Student demo view for opening lessons and playing locally saved clips
- Browser storage using `localStorage` for lesson metadata and IndexedDB for video files
- Built with plain HTML, CSS, and JavaScript, served by Vite

## Run locally

### Requirements

- Node.js LTS
- npm (included with Node.js)

### Start the development server

Open this folder in Visual Studio Code. Choose **Terminal → New Terminal**, then run:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173/`. Keep the terminal open while using the app.

## Try the classroom flow

1. On the welcome screen, enter a display name and choose **Teacher / Admin**.
2. Open **Teacher console** and add a small sample video with a title and topic.
3. Sign out and choose **Student** in the same browser on the same computer.
4. Open the lesson from the dashboard or **My learning**.

For this browser demo, uploaded video files should be under 60 MB. The app stores them on the current browser profile, not in a cloud service.

## Project structure

```text
index.html       Page shell
src/app.js       Screens, navigation, lesson data, and browser storage
src/styles.css   Responsive interface styles
```

## Learning roadmap

The prototype is intentionally built with browser fundamentals so the interface is easy to study and explain. The next engineering stages are:

1. Replace the demo role switch with real student and teacher authentication.
2. Move lesson records and progress from browser storage into a shared database.
3. Store videos privately and grant access only to enrolled classroom members.
4. Add quizzes, completion tracking, and a teacher content-management view.
5. Deploy the app and review access rules before using real college content.

## Repository description

Suggested GitHub description: **Responsive GATE aptitude classroom dashboard prototype with topic-based lessons, a 60-day practice path, and teacher-led video uploads.**
