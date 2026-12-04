# Aptivio

### A focused learning space for structured classroom practice.

Aptivio is a classroom learning platform for organizing instructor-led video lessons, subject topics, subtopics, and a 60-day practice plan. Teachers create a classroom and publish lessons to its members. Students join with a classroom code and browse the shared lesson library.

## Product capabilities

- **Verified accounts** — email and password sign-up, email verification, sign-in, sign-out, and password recovery.
- **Classroom setup** — instructors create a classroom and share its private join code with their learners.
- **Topic-based learning** — browse lessons by topic and narrow them to subtopics.
- **Teacher publishing** — add lesson title, custom topic, subtopic, challenge day, notes, and video.
- **Shared private video library** — classroom videos are stored in a private bucket and served through short-lived signed URLs.
- **Access control** — PostgreSQL Row Level Security limits classroom data to its members and teacher actions to its administrator.
- **Responsive interface** — designed for desktop and mobile screens.

## Architecture

| Layer | Technology |
| --- | --- |
| User interface | HTML, CSS, JavaScript ES modules, Vite |
| User accounts | Supabase Auth |
| Classroom and lesson records | Supabase Postgres with Row Level Security |
| Video files | Supabase Storage private bucket and signed URLs |
| Hosting | Vercel or another static host |

The browser uses only the Supabase publishable/anon key. The database and storage policies in `supabase/setup.sql` enforce access. **Never put a Supabase service-role key in frontend code or a `VITE_` variable.**

## Requirements

- Node.js LTS and npm
- A Supabase project

## Run locally

```bash
npm install
Copy-Item .env.example .env
npm run dev
```

Open the local address printed by Vite, usually `http://localhost:5173`.

In `.env`, replace the example values with the Supabase project URL and the project's **publishable** key (or legacy **anon/public** key):

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

Restart Vite after changing `.env`. The `.env` file is ignored by Git. Do not commit it.

## Configure Supabase

1. Create a Supabase project and keep its database password private.
2. In **SQL Editor**, open `supabase/setup.sql`, paste the full script, and run it once. It creates the classroom, profile, lesson, access-control, and private video-storage setup.
3. In **Project Settings → API**, copy the **Project URL** and **publishable key** (or legacy **anon/public key**) into `.env` as shown above. Do not use the `service_role` or secret key.
4. In **Authentication → URL Configuration**, set the Site URL to your production website and add these Redirect URLs:
   - `http://localhost:5173/**`
   - `https://aptivio-gate-classroom.vercel.app/**`
5. Keep email confirmation enabled for account verification. Ensure the confirmation email redirects back to the site URL.
6. Start the app and create the first account. Choose **Create a classroom**, enter the classroom name and a hard-to-guess join code of at least 12 characters, then share that code privately with your students.
7. Students create their own accounts, choose **Join an existing class**, and enter the code from their teacher.

### Publish the connected site

In Vercel, open the Aptivio project’s **Settings → Environment Variables**. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the Production environment (and Preview if you use preview deployments). Redeploy after setting the variables. Configure the production URL in Supabase Auth as described above.

Only the public project URL and publishable/anon key belong in these client settings. The service-role key bypasses access controls and must stay private; Aptivio does not need it in the browser.

## Instructor workflow

1. Create an account and create a classroom.
2. Share the displayed classroom code privately with enrolled students.
3. Open **Teacher console** and add a lesson with a title, topic, subtopic, optional challenge day, lesson note, and video.
4. Students in the same classroom sign in and browse **Browse topics**, **Daily challenge**, or **My learning**.

The initial implementation accepts MP4, WebM, and MOV files up to 50 MB. Larger uploads can be added later with resumable upload support and a storage plan sized for the class.

## Security model

- Account passwords are handled by Supabase Auth; Aptivio does not store passwords.
- The account that creates a classroom becomes its administrator. Joining a classroom always assigns the student role; it cannot grant administrator rights.
- Lesson rows and video objects are protected by database/storage policies and scoped to one classroom.
- Videos are held in a private bucket. The app requests a temporary signed viewing URL only after authentication.
- Classroom codes are invitation credentials. Use a random code of at least 12 characters, share it only with intended students, and rotate it if exposed. A code is not a substitute for college identity verification.
- Public repository settings must never contain passwords, service-role keys, database secrets, or private video files.

## Repository structure

```text
index.html
src/
  app.js                 User interface, accounts, lessons, and navigation
  styles.css             Responsive visual design
  lib/supabase.js         Auth, database, and private storage requests
supabase/
  setup.sql               Database schema and row/storage access policies
.env.example              Local environment variable template
```

## Development commands

```bash
npm run dev       # Start the local development server
npm run build     # Create the production build in dist/
npm run preview   # Preview the production build locally
```

## Notes

Aptivio requires a configured Supabase project for account creation, shared classrooms, and video uploads. Without the project URL and publishable key, the site displays the one-time setup guide. The deployment needs its own environment variables; setting them locally does not configure Vercel automatically.
