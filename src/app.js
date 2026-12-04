import './styles.css';
import { auth, currentSession, deleteVideo, isConfigured, rpc, signedVideoUrl, supabase, uploadVideo } from './lib/supabase.js';

const app = document.querySelector('#app');
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const allowedVideoTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'];
const state = { user: null, profile: null, classroom: null, lessons: [], page: 'Overview', selectedTopic: '', selectedSubtopic: '', authView: 'signin', loading: false };

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function logo() { return '<div class="brand"><span class="brand-mark">A</span><span>Aptivio<span class="period">.</span></span></div>'; }
function message(id, text, kind = 'error') {
  const el = document.querySelector(`#${id}`);
  if (!el) return;
  el.textContent = text;
  el.className = `form-message ${kind}`;
}
function setBusy(form, busy, label = 'Please wait…') {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  if (busy) { button.dataset.label = button.innerHTML; button.disabled = true; button.textContent = label; }
  else { button.disabled = false; if (button.dataset.label) button.innerHTML = button.dataset.label; }
}

function renderConfiguration() {
  app.innerHTML = `<main class="login-layout"><section class="login-visual">${logo()}<div class="visual-copy"><span class="overline">SECURE CLASSROOM LEARNING</span><h1>Make every day<br><em>a step forward.</em></h1><p>Organize lessons by topic. Practice one question at a time. Learn together in a focused classroom space.</p><div class="math-art"><div class="math-orbit"></div><span>∑</span><i>π</i><b>✓</b></div></div><small class="visual-footer">A focused place to learn, practice, and grow.</small></section><section class="login-panel"><div class="login-card"><span class="overline purple">ONE-TIME SETUP</span><h2>Connect your classroom</h2><p class="muted">Add your Supabase project URL and public anon key to the local <code>.env</code> file. Follow the setup guide in README.md. Never add a service-role key to this website.</p><div class="setup-steps"><div>1. Create or open your Supabase project</div><div>2. Run <code>supabase/setup.sql</code> in SQL Editor</div><div>3. Add the project URL and anon key to <code>.env</code></div><div>4. Add your local and Vercel site URLs to Auth redirect settings</div><div>5. Restart the local website or redeploy it</div></div><a class="button primary full setup-link" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase dashboard →</a><div class="secure-note">Your public browser key is protected by the database and storage access rules in the setup script. Never publish a secret or service-role key.</div></div></section></main>`;
}

function renderAuth() {
  if (!isConfigured) return renderConfiguration();
  const signup = state.authView === 'signup';
  const reset = state.authView === 'reset';
  app.innerHTML = `<main class="login-layout"><section class="login-visual">${logo()}<div class="visual-copy"><span class="overline">GATE APTITUDE CLASSROOM</span><h1>Make every day<br><em>a step forward.</em></h1><p>Organize lessons by topic. Practice one question at a time. Keep moving toward your goal.</p><div class="math-art"><div class="math-orbit"></div><span>∑</span><i>π</i><b>✓</b></div></div><small class="visual-footer">A focused place to learn, practice, and grow.</small></section><section class="login-panel"><form id="auth-form" class="login-card"><span class="overline purple">${reset ? 'ACCOUNT RECOVERY' : signup ? 'CREATE YOUR ACCOUNT' : 'WELCOME TO APTIVIO'}</span><h2>${reset ? 'Reset your password' : signup ? 'Join your classroom' : 'Sign in to your classroom'}</h2><p class="muted">${reset ? 'We’ll email a secure password reset link.' : 'Access lessons shared with your classroom.'}</p>${signup ? `<label>Your full name<input name="name" autocomplete="name" required maxlength="120" placeholder="Enter your name"></label>` : ''}<label>Email address<input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></label>${reset ? '' : `<label>Password<input name="password" type="password" required minlength="8" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="At least 8 characters"></label>`}<button class="button primary full" type="submit">${reset ? 'Send reset link' : signup ? 'Create account' : 'Sign in'} <span>→</span></button><div id="auth-message" class="form-message" role="status" aria-live="polite"></div><div class="auth-switch">${reset ? `<button type="button" data-auth-view="signin">Back to sign in</button>` : signup ? `Already registered? <button type="button" data-auth-view="signin">Sign in</button>` : `New to Aptivio? <button type="button" data-auth-view="signup">Create an account</button><br><button class="forgot-link" type="button" data-auth-view="reset">Forgot password?</button>`}</div><div class="secure-note">Aptivio uses email verification and classroom membership. Uploads stay private to authenticated members of your classroom.</div></form></section></main>`;
  document.querySelector('#auth-form').addEventListener('submit', onAuthSubmit);
  document.querySelectorAll('[data-auth-view]').forEach(button => button.addEventListener('click', () => { state.authView = button.dataset.authView; renderAuth(); }));
}

function renderPasswordChange() {
  app.innerHTML = `<main class="password-reset-page"><form id="password-change-form" class="login-card"><span class="overline purple">ACCOUNT RECOVERY</span><h2>Choose a new password</h2><p class="muted">Your secure recovery link is active. Choose a new password to finish.</p><label>New password<input name="password" type="password" required minlength="8" autocomplete="new-password" placeholder="At least 8 characters"></label><label>Confirm password<input name="confirm" type="password" required minlength="8" autocomplete="new-password" placeholder="Enter it again"></label><button class="button primary full" type="submit">Update password <span>→</span></button><div id="password-message" class="form-message" role="status" aria-live="polite"></div></form></main>`;
  document.querySelector('#password-change-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get('password') !== data.get('confirm')) { message('password-message', 'Those passwords do not match.'); return; }
    setBusy(form, true, 'Updating…');
    try {
      const session = await currentSession();
      if (!session) throw new Error('This recovery link has expired. Request a new one from the sign-in page.');
      await auth.hashPassword(data.get('password'));
      await auth.signOut();
      state.authView = 'signin';
      renderAuth();
      message('auth-message', 'Your password has been updated. Sign in with the new password.', 'success');
    } catch (error) { message('password-message', error.message || 'The password could not be updated.'); }
    finally { if (document.body.contains(form)) setBusy(form, false); }
  });
}

async function onAuthSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const mode = state.authView;
  setBusy(form, true, mode === 'signin' ? 'Signing in…' : mode === 'signup' ? 'Creating account…' : 'Sending…');
  try {
    if (mode === 'signup') {
      const result = await auth.signUp({ name: data.get('name').trim(), email: data.get('email').trim(), password: data.get('password') });
      if (result.access_token) await enterClassroom();
      else message('auth-message', 'Account created. Check your email to verify it, then return here and sign in.', 'success');
    } else if (mode === 'signin') {
      await auth.signIn({ email: data.get('email').trim(), password: data.get('password') });
      await enterClassroom();
    } else {
      await auth.sendPasswordReset(data.get('email').trim());
      message('auth-message', 'If that address has an account, a password reset link is on its way.', 'success');
    }
  } catch (error) { message('auth-message', error.message || 'We could not complete that request. Check the details and try again.'); }
  finally { if (document.body.contains(form)) setBusy(form, false); }
}

async function enterClassroom() {
  state.user = await auth.user();
  if (!state.user) throw new Error('Your sign-in session expired. Please sign in again.');
  const profileResult = await supabase.from('aptivio_profiles').select('id,full_name,role,classroom_id').eq('id', state.user.id).maybeSingle();
  if (profileResult.error) throw profileResult.error;
  state.profile = profileResult.data || null;
  if (!state.profile) throw new Error('Your account profile is still being prepared. Please try signing in again in a moment.');
  if (!state.profile.classroom_id) { renderOnboarding(); return; }
  const classResult = await supabase.from('aptivio_classrooms').select('id,name').eq('id', state.profile.classroom_id).maybeSingle();
  if (classResult.error) throw classResult.error;
  state.classroom = classResult.data || null;
  if (!state.classroom) throw new Error('This account has no active classroom. Contact your classroom administrator.');
  if (state.profile.role === 'admin') state.classroom.join_code = await rpc('aptivio_get_my_class_join_code', {});
  await loadLessons();
  state.page = 'Overview';
  renderApp();
}

function renderOnboarding() {
  const name = state.profile?.full_name || state.user?.user_metadata?.full_name || '';
  app.innerHTML = `<main class="login-layout"><section class="login-visual">${logo()}<div class="visual-copy"><span class="overline">CLASSROOM MEMBERSHIP</span><h1>Learning works<br><em>better together.</em></h1><p>Create a classroom for your students, or join the one your teacher has created.</p><div class="math-art"><span>∑</span><i>π</i><b>✓</b></div></div><small class="visual-footer">A focused place to learn, practice, and grow.</small></section><section class="login-panel"><div class="login-card"><span class="overline purple">WELCOME${name ? `, ${escapeHtml(name)}` : ''}</span><h2>Choose your classroom</h2><p class="muted">Administrators create a classroom and share its code. Students enter the code provided by their teacher.</p><div class="onboard-card"><h3>Create a classroom</h3><form id="create-class-form"><label>Classroom or institution name<input name="name" required minlength="2" maxlength="120" placeholder="e.g. Aptitude — GATE 2026"></label><label>Private join code<input name="code" required minlength="12" maxlength="24" pattern="[A-Za-z0-9-]{12,24}" placeholder="Create a code (12–24 characters)"></label><p class="field-help">Use a hard-to-guess code and share it only with your students. It lets them join as students.</p><button class="button primary full" type="submit">Create classroom →</button><div id="create-message" class="form-message" role="status"></div></form></div><div class="or-divider">OR JOIN AN EXISTING CLASS</div><div class="onboard-card"><form id="join-class-form"><label>Classroom join code<input name="code" required minlength="12" maxlength="24" placeholder="Enter the code from your teacher"></label><button class="button secondary full" type="submit">Join as a student →</button><div id="join-message" class="form-message" role="status"></div></form></div><div class="auth-switch"><button id="onboard-signout" type="button">Sign out</button></div></div></section></main>`;
  document.querySelector('#create-class-form').addEventListener('submit', event => onClassroomSubmit(event, true));
  document.querySelector('#join-class-form').addEventListener('submit', event => onClassroomSubmit(event, false));
  document.querySelector('#onboard-signout').addEventListener('click', signOut);
}

async function onClassroomSubmit(event, create) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const messageId = create ? 'create-message' : 'join-message';
  setBusy(form, true, create ? 'Creating…' : 'Joining…');
  try {
    if (create) await rpc('aptivio_create_classroom', { p_name: data.get('name').trim(), p_join_code: data.get('code').trim().toUpperCase() });
    else await rpc('aptivio_join_classroom', { p_join_code: data.get('code').trim().toUpperCase() });
    await enterClassroom();
  } catch (error) { message(messageId, error.message || 'We could not complete that action.'); }
  finally { if (document.body.contains(form)) setBusy(form, false); }
}

async function loadLessons() {
  const { data, error } = await supabase.from('aptivio_lessons')
    .select('id,classroom_id,title,topic,subtopic,challenge_day,note,video_path,created_at')
    .eq('classroom_id', state.classroom.id).order('created_at', { ascending: false });
  if (error) throw error;
  state.lessons = data || [];
}

async function signOut() {
  try { await auth.signOut(); }
  catch (error) { console.warn('Sign out request did not complete:', error.message); }
  state.user = null; state.profile = null; state.classroom = null; state.lessons = []; state.authView = 'signin'; renderAuth();
}

function iconFor(topic) {
  const text = topic.toLowerCase();
  return text.includes('math') ? '∑' : text.includes('reason') ? '⌘' : text.includes('verbal') ? 'Aa' : '◈';
}
function lessonRows(list) {
  if (!list.length) return `<div class="empty-box">No lessons here yet. Your classroom administrator can add a lesson from Teacher console.</div>`;
  return `<div class="lesson-list">${list.map(item => `<article class="lesson-row-wrap"><button class="lesson-row" data-video="${escapeHtml(item.id)}"><span class="lesson-thumb">${iconFor(item.topic)}<i>▶</i></span><span class="lesson-copy"><small>${escapeHtml(item.topic)} · ${escapeHtml(item.subtopic)}</small><b>${escapeHtml(item.title)}</b><small>${item.challenge_day ? `Day ${item.challenge_day} · ` : ''}${escapeHtml(item.note || 'Video lesson')}</small></span><span class="row-arrow">→</span></button></article>`).join('')}</div>`;
}

function topicCards() {
  const topics = [...new Set(state.lessons.map(lesson => lesson.topic))].sort((a, b) => a.localeCompare(b));
  if (!topics.length) return '<div class="empty-box">Your classroom library is ready. Lessons added by your teacher will appear here.</div>';
  return `<div class="topic-grid">${topics.map((topic, i) => `<button class="topic-card" data-topic="${escapeHtml(topic)}"><span class="topic-symbol tone-${i % 3}">${iconFor(topic)}</span><b>${escapeHtml(topic)}</b><small>${state.lessons.filter(item => item.topic === topic).length} lesson${state.lessons.filter(item => item.topic === topic).length === 1 ? '' : 's'}</small><span class="arrow">→</span></button>`).join('')}</div>`;
}

function renderTopicPage() {
  if (!state.selectedTopic) return `<div class="page-heading"><div><span class="overline purple">YOUR CLASSROOM LIBRARY</span><h1>Browse topics</h1><p class="muted">Choose a topic to explore its subtopics and video lessons.</p></div></div>${topicCards()}`;
  const topicLessons = state.lessons.filter(item => item.topic === state.selectedTopic);
  const subtopics = [...new Set(topicLessons.map(item => item.subtopic))].sort((a, b) => a.localeCompare(b));
  const filtered = state.selectedSubtopic ? topicLessons.filter(item => item.subtopic === state.selectedSubtopic) : topicLessons;
  return `<div class="page-heading"><div><button class="back-link" data-topics-back>← All topics</button><span class="overline purple">TOPIC</span><h1>${escapeHtml(state.selectedTopic)}</h1><p class="muted">Choose a subtopic to narrow down the lessons.</p></div></div><div class="subtopic-chips"><button class="chip ${!state.selectedSubtopic ? 'active' : ''}" data-subtopic="">All subtopics</button>${subtopics.map(item => `<button class="chip ${item === state.selectedSubtopic ? 'active' : ''}" data-subtopic="${escapeHtml(item)}">${escapeHtml(item)} <span>${topicLessons.filter(lesson => lesson.subtopic === item).length}</span></button>`).join('')}</div><div class="section-title"><h2>${state.selectedSubtopic ? escapeHtml(state.selectedSubtopic) : 'All lessons'}</h2><span>${filtered.length} lesson${filtered.length === 1 ? '' : 's'}</span></div>${lessonRows(filtered)}`;
}

function renderPage() {
  const lessons = state.lessons;
  const isAdmin = state.profile.role === 'admin';
  if (state.page === 'Teacher console' && isAdmin) return renderUpload();
  if (state.page === 'Browse topics') return renderTopicPage();
  if (state.page === 'Daily challenge') {
    const planned = lessons.filter(item => item.challenge_day).sort((a, b) => a.challenge_day - b.challenge_day);
    return `<div class="page-heading"><div><span class="overline purple">BUILD A DAILY HABIT</span><h1>60-day challenge</h1><p class="muted">Follow the questions and lessons assigned by your teacher.</p></div></div><div class="challenge-banner"><div><span class="overline">YOUR PRACTICE PATH</span><h2>One question at a time.</h2><p>Your classroom's day-by-day lessons appear below. Keep a steady routine and revisit earlier lessons whenever you need.</p></div><div class="challenge-number">60<small>DAYS</small></div></div>${planned.length ? lessonRows(planned) : '<div class="empty-box">Your teacher has not added any day-based lessons yet.</div>'}`;
  }
  if (state.page === 'My learning') return `<div class="page-heading"><div><span class="overline purple">YOUR CLASSROOM LIBRARY</span><h1>My learning</h1><p class="muted">All lessons shared in ${escapeHtml(state.classroom.name)} appear here.</p></div></div>${lessonRows(lessons)}`;
  return `<section class="welcome"><div><span class="overline purple">YOUR GATE APTITUDE CLASSROOM</span><h1>Welcome, ${escapeHtml(state.profile.full_name || state.user.email)} <span class="hello">✦</span></h1><p class="muted">Small steps every day. Keep your learning moving forward.</p></div><span class="date-pill">${escapeHtml(state.classroom.name)}</span></section><section class="hero"><div><span class="hero-tag">✦ &nbsp; YOUR DAILY JOURNEY</span><h2>One question today.<br><em>A stronger you tomorrow.</em></h2><p>Browse lessons by subject or follow your daily practice plan.</p><button class="button hero-button" data-open="Daily challenge">Explore daily challenge <span>→</span></button></div><div class="hero-shapes"><div class="big-sigma">∑</div><span class="math-float one">x² + y²</span><span class="math-float two">✓ Practice</span><span class="math-float three">π</span></div></section><div class="stat-grid"><div class="stat-card"><span class="stat-icon purple-bg">▦</span><div><small>Topics</small><b>${new Set(lessons.map(item => item.topic)).size}</b></div></div><div class="stat-card"><span class="stat-icon green-bg">▶</span><div><small>Class lessons</small><b>${lessons.length}</b></div></div><div class="stat-card"><span class="stat-icon peach-bg">◷</span><div><small>Challenge plan</small><b>60 days</b></div></div></div><section class="section-title"><div><span class="overline">START EXPLORING</span><h2>Browse topics</h2></div><button class="text-link" data-open="Browse topics">All topics →</button></section>${topicCards()}<section class="section-title"><div><span class="overline">RECENTLY ADDED</span><h2>Latest lessons</h2></div><button class="text-link" data-open="My learning">My learning →</button></section>${lessonRows(lessons.slice(0, 4))}${isAdmin ? `<div class="teacher-cta"><div><b>Ready to share a lesson?</b><small>Upload a video for verified members of ${escapeHtml(state.classroom.name)}.</small></div><button class="button primary" data-open="Teacher console">Open teacher console →</button></div>` : ''}`;
}

function renderUpload() {
  const topics = [...new Set(state.lessons.map(item => item.topic))].sort((a, b) => a.localeCompare(b));
  return `<div class="page-heading"><div><span class="overline purple">TEACHER CONSOLE</span><h1>Upload a lesson</h1><p class="muted">Add a video and organize it for ${escapeHtml(state.classroom.name)}.</p></div></div><div class="upload-layout"><form id="upload-form" class="upload-card"><label>Lesson title<input name="title" required minlength="2" maxlength="180" placeholder="e.g. Profit and Loss — Fast Methods"></label><div class="form-row"><label>Topic<input name="topic" required list="topic-options" maxlength="100" placeholder="e.g. Mathematics"><datalist id="topic-options">${topics.map(topic => `<option value="${escapeHtml(topic)}"></option>`).join('')}<option value="Mathematics"></option><option value="Reasoning"></option><option value="Verbal Ability"></option></datalist></label><label>Subtopic<input name="subtopic" required maxlength="120" placeholder="e.g. Profit & Loss"></label></div><div class="form-row"><label>Challenge day <span class="optional">Optional</span><input name="day" type="number" min="1" max="60" placeholder="1–60"></label><label>Choose a video<input name="video" type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v" required><small class="field-help">MP4, WebM or MOV · up to 50 MB</small></label></div><label>Lesson note <span class="optional">Optional</span><textarea name="note" rows="3" maxlength="2000" placeholder="What should students learn in this video?"></textarea></label><button class="button primary" type="submit">Upload lesson securely <span>↑</span></button><div id="upload-message" class="form-message" role="status" aria-live="polite"></div></form><aside class="info-card"><span class="topic-symbol tone-0">↑</span><h3>Classroom upload</h3><p>Your lesson is shared only with signed-in members of this classroom. The video is stored in private cloud storage and delivered through a short-lived viewing link.</p><div class="class-code-card"><small>STUDENT JOIN CODE</small><b>${escapeHtml(state.classroom.join_code)}</b><button class="copy-code" id="copy-code" type="button">Copy code</button></div><p class="field-help">Give this code to students you want to admit to your classroom.</p></aside></div>${state.lessons.length ? `<section class="section-title"><div><span class="overline">CLASS LIBRARY</span><h2>Manage lessons</h2></div><span>${state.lessons.length} total</span></section><div class="lesson-list">${state.lessons.map(item => `<article class="manage-row"><span><small>${escapeHtml(item.topic)} · ${escapeHtml(item.subtopic)}${item.challenge_day ? ` · Day ${item.challenge_day}` : ''}</small><b>${escapeHtml(item.title)}</b></span><button class="danger-link" type="button" data-delete-lesson="${escapeHtml(item.id)}">Remove</button></article>`).join('')}</div>` : ''}`;
}

function bindAppActions() {
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => { state.page = button.dataset.page; if (state.page === 'Browse topics') { state.selectedTopic = ''; state.selectedSubtopic = ''; } renderApp(); }));
  document.querySelector('#sign-out')?.addEventListener('click', signOut);
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => { state.page = button.dataset.open; renderApp(); }));
  document.querySelectorAll('[data-topic]').forEach(button => button.addEventListener('click', () => { state.page = 'Browse topics'; state.selectedTopic = button.dataset.topic; state.selectedSubtopic = ''; renderApp(); }));
  document.querySelector('[data-topics-back]')?.addEventListener('click', () => { state.selectedTopic = ''; state.selectedSubtopic = ''; renderApp(); });
  document.querySelectorAll('[data-subtopic]').forEach(button => button.addEventListener('click', () => { state.selectedSubtopic = button.dataset.subtopic; renderApp(); }));
  document.querySelectorAll('[data-video]').forEach(button => button.addEventListener('click', () => showLesson(button.dataset.video)));
  document.querySelector('#upload-form')?.addEventListener('submit', onUpload);
  document.querySelector('#copy-code')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(state.classroom.join_code); message('upload-message', 'Join code copied.', 'success'); }
    catch { message('upload-message', 'Copy the join code shown in the classroom card.'); }
  });
  document.querySelectorAll('[data-delete-lesson]').forEach(button => button.addEventListener('click', () => onDeleteLesson(button.dataset.deleteLesson)));
}

function renderApp() {
  const isAdmin = state.profile.role === 'admin';
  const nav = [ ['Overview','⌂'], ['Browse topics','▦'], ['Daily challenge','◷'], ['My learning','▤'] ];
  if (isAdmin) nav.push(['Teacher console','↑']);
  const initials = escapeHtml((state.profile.full_name || state.user.email || 'A').slice(0, 1).toUpperCase());
  app.innerHTML = `<div class="app-shell"><aside class="sidebar">${logo()}<div class="side-label">LEARNING SPACE</div><nav>${nav.map(([page, icon]) => `<button class="nav-link ${state.page === page ? 'selected' : ''}" data-page="${page}"><span>${icon}</span>${page === 'Daily challenge' ? 'Daily challenge' : page}<b class="count" ${page === 'Daily challenge' ? '' : 'hidden'}>60</b></button>`).join('')}</nav><div class="side-bottom"><div class="demo-badge live-badge">SECURE CLASSROOM <span>●</span><p>${escapeHtml(state.classroom.name)} · Private member access.</p></div><div class="user-row"><div class="avatar">${initials}</div><div><b>${escapeHtml(state.profile.full_name || state.user.email)}</b><small>${isAdmin ? 'Classroom admin' : 'Student'}</small></div><button id="sign-out" class="icon-button" title="Sign out" aria-label="Sign out">↗</button></div></div></aside><main class="main"><header class="topbar"><div class="breadcrumb">Aptivio <span>/</span> ${escapeHtml(state.page)}</div><div class="top-right"><span class="class-chip">${escapeHtml(state.classroom.name)}</span><div class="avatar mini">${initials}</div></div></header><div class="content">${renderPage()}</div></main></div>`;
  bindAppActions();
}

async function onUpload(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const file = data.get('video');
  if (!(file instanceof File) || !file.size) { message('upload-message', 'Choose a video file first.'); return; }
  if (!allowedVideoTypes.includes(file.type)) { message('upload-message', 'Choose an MP4, WebM or MOV video.'); return; }
  if (file.size > MAX_VIDEO_BYTES) { message('upload-message', 'This file is larger than 50 MB. Compress it or choose a smaller video.'); return; }
  const lessonId = crypto.randomUUID();
  const button = form.querySelector('button[type="submit"]');
  setBusy(form, true, 'Uploading video…');
  try {
    const path = await uploadVideo(state.classroom.id, lessonId, file);
    try {
      const { error: insertError } = await supabase.from('aptivio_lessons').insert({
        id: lessonId, classroom_id: state.classroom.id, title: data.get('title').trim(),
        topic: data.get('topic').trim(), subtopic: data.get('subtopic').trim(),
        challenge_day: data.get('day') ? Number(data.get('day')) : null,
        note: data.get('note').trim(), video_path: path, created_by: state.user.id,
      });
      if (insertError) throw insertError;
    } catch (error) { await deleteVideo(path).catch(() => {}); throw error; }
    await loadLessons();
    renderApp();
    message('upload-message', 'Lesson uploaded and shared with your classroom.', 'success');
  } catch (error) { message('upload-message', error.message || 'The video could not be uploaded. Check your connection and classroom permissions.'); }
  finally { if (document.body.contains(form)) setBusy(form, false); else if (button) button.disabled = false; }
}

async function onDeleteLesson(id) {
  const lesson = state.lessons.find(item => item.id === id);
  if (!lesson || !window.confirm(`Remove “${lesson.title}” and its video from this classroom?`)) return;
  try {
    if (lesson.video_path) await deleteVideo(lesson.video_path);
    const { error } = await supabase.from('aptivio_lessons').delete().eq('id', id);
    if (error) throw error;
    await loadLessons(); renderApp();
  } catch (error) { window.alert(error.message || 'The lesson could not be removed.'); }
}

async function showLesson(id) {
  const lesson = state.lessons.find(item => item.id === id);
  if (!lesson) return;
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `<section class="lesson-modal"><button class="close-modal" aria-label="Close">×</button><div class="video-loading">Opening private classroom video…</div><div class="modal-copy"><span class="overline purple">${escapeHtml(lesson.topic)} · ${escapeHtml(lesson.subtopic)}</span><h2>${escapeHtml(lesson.title)}</h2><p>${escapeHtml(lesson.note || 'Watch the lesson and practice the related question.')}</p>${lesson.challenge_day ? `<small>Day ${lesson.challenge_day} of 60</small>` : ''}</div></section>`;
  document.body.append(modal);
  const close = () => modal.remove();
  modal.addEventListener('click', event => { if (event.target === modal || event.target.closest('.close-modal')) close(); });
  try {
    const url = await signedVideoUrl(lesson.video_path);
    if (!document.body.contains(modal)) return;
    const player = document.createElement('video');
    player.src = url; player.controls = true; player.playsInline = true;
    modal.querySelector('.video-loading').replaceWith(player);
  } catch (error) {
    if (document.body.contains(modal)) modal.querySelector('.video-loading').textContent = error.message || 'This video is not available to your account.';
  }
}

async function bootstrap() {
  if (!isConfigured) { renderConfiguration(); return; }
  renderAuth();
  try {
    const session = await currentSession();
    if (session?.recovery) { renderPasswordChange(); return; }
    if (session) await enterClassroom();
  } catch (error) {
    console.warn('Aptivio could not restore your session:', error.message);
    renderAuth();
  }
}

bootstrap();
