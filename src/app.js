import './styles.css';

const app = document.querySelector('#app');
const seedLessons = [
  { id: 'sample-1', title: 'Profit and Loss — Introduction', topic: 'Mathematics', subtopic: 'Profit & Loss', day: 1, note: 'Sample lesson card. Add your own video as the teacher.' },
  { id: 'sample-2', title: 'Number Series — Daily Question', topic: 'Reasoning', subtopic: 'Series & Patterns', day: 2, note: 'Sample daily practice question.' },
  { id: 'sample-3', title: 'Algebra — Linear Equations', topic: 'Mathematics', subtopic: 'Algebra', day: 3, note: 'Sample lesson card. Add your own video as the teacher.' },
];
let user = null;
let activePage = 'Overview';
let selectedTopic = 'All topics';
let lessons = JSON.parse(localStorage.getItem('aptivio-lessons') || 'null') || seedLessons;
let videoUrls = new Map();

function saveLessons() { localStorage.setItem('aptivio-lessons', JSON.stringify(lessons)); }
function escapeHtml(value = '') { return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function logo() { return `<div class="brand"><span class="brand-mark">A</span><span>Aptivio<span class="period">.</span></span></div>`; }

function renderLogin() {
  app.innerHTML = `<main class="login-layout"><section class="login-visual">${logo()}<div class="visual-copy"><span class="overline">GATE APTITUDE CLASSROOM</span><h1>Make every day<br><em>a step forward.</em></h1><p>Organize lessons by topic. Practice one question at a time. Keep moving toward your goal.</p><div class="math-art"><div class="math-orbit"></div><span>∑</span><i>π</i><b>✓</b></div></div><small class="visual-footer">A focused place to learn, practice, and grow.</small></section><section class="login-panel"><form id="login-form" class="login-card"><span class="overline purple">WELCOME TO APTIVIO</span><h2>Sign in to your classroom</h2><p class="muted">This local prototype lets you explore the student and teacher screens.</p><label>Your name<input id="name" required placeholder="Enter your name" autocomplete="name"></label><label>Choose a demo role<select id="role"><option value="student">Student</option><option value="teacher">Teacher / Admin</option></select></label><button class="button primary full" type="submit">Continue <span>→</span></button><div class="prototype-note"><b>Prototype mode</b><br>This is a learning demo, not secure account authentication. Don't enter a real password or college data.</div></form></section></main>`;
  document.querySelector('#login-form').addEventListener('submit', e => {
    e.preventDefault();
    user = { name: document.querySelector('#name').value.trim(), role: document.querySelector('#role').value };
    activePage = 'Overview';
    renderApp();
  });
}

function renderApp() {
  const isTeacher = user.role === 'teacher';
  const topics = [...new Set(lessons.map(x => x.topic))];
  app.innerHTML = `<div class="app-shell"><aside class="sidebar">${logo()}<div class="side-label">LEARNING SPACE</div><nav><button class="nav-link ${activePage==='Overview'?'selected':''}" data-page="Overview"><span>⌂</span> Overview</button><button class="nav-link ${activePage==='Topics'?'selected':''}" data-page="Topics"><span>▦</span> Browse topics</button><button class="nav-link ${activePage==='Challenge'?'selected':''}" data-page="Challenge"><span>◷</span> Daily challenge <b class="count">60</b></button><button class="nav-link ${activePage==='My learning'?'selected':''}" data-page="My learning"><span>▤</span> My learning</button>${isTeacher?`<button class="nav-link ${activePage==='Upload videos'?'selected':''}" data-page="Upload videos"><span>↑</span> Teacher console</button>`:''}</nav><div class="side-bottom"><div class="demo-badge">LOCAL DEMO <span>ⓘ</span><p>Only this browser can see uploaded sample videos.</p></div><div class="user-row"><div class="avatar">${escapeHtml(user.name.slice(0,1).toUpperCase())}</div><div><b>${escapeHtml(user.name)}</b><small>${isTeacher?'Teacher / Admin':'Student'}</small></div><button id="sign-out" class="icon-button" title="Sign out">↗</button></div></div></aside><main class="main"><header class="topbar"><div class="breadcrumb">Aptivio <span>/</span> ${escapeHtml(activePage)}</div><div class="top-right"><span class="class-chip">GATE Aptitude</span><div class="avatar mini">${escapeHtml(user.name.slice(0,1).toUpperCase())}</div></div></header><div class="content">${renderPage(isTeacher, topics)}</div></main></div>`;
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => { activePage = button.dataset.page; renderApp(); }));
  document.querySelector('#sign-out').addEventListener('click', () => { user = null; renderLogin(); });
  document.querySelector('#upload-form')?.addEventListener('submit', onUpload);
  wirePageActions();
}

function renderPage(isTeacher, topics) {
  if (activePage === 'Upload videos' && isTeacher) return renderUpload();
  if (activePage === 'Topics') return `<div class="page-heading"><div><span class="overline purple">ORGANIZED FOR YOU</span><h1>Browse by topic</h1><p class="muted">Choose a subject and find its lessons.</p></div></div><div class="topic-grid">${['Mathematics','Reasoning','Verbal Ability'].map((topic,i)=>`<button class="topic-card" data-topic="${topic}"><span class="topic-symbol tone-${i}">${['∑','⌘','Aa'][i]}</span><b>${topic}</b><small>${lessons.filter(x=>x.topic===topic).length} lessons</small><span class="arrow">→</span></button>`).join('')}</div><div class="section-title"><h2>Lessons</h2><span>${lessons.length} available</span></div>${lessonRows(lessons)}`;
  if (activePage === 'Challenge') return `<div class="page-heading"><div><span class="overline purple">BUILD A DAILY HABIT</span><h1>60-day challenge</h1><p class="muted">Your teacher’s daily questions will appear here.</p></div></div><div class="challenge-banner"><div><span class="overline">YOUR PRACTICE PATH</span><h2>One question at a time.</h2><p>Lesson videos assigned to a challenge day show a Day label in the classroom library.</p></div><div class="challenge-number">60<small>DAYS</small></div></div>${lessonRows(lessons.filter(x=>x.day))}`;
  if (activePage === 'My learning') { const visibleLessons = selectedTopic === 'All topics' ? lessons : lessons.filter(x => x.topic === selectedTopic); return `<div class="page-heading"><div><span class="overline purple">YOUR CLASSROOM LIBRARY</span><h1>${selectedTopic === 'All topics' ? 'My learning' : selectedTopic}</h1><p class="muted">All videos shared in your class appear here.</p></div><select class="topic-select" id="topic-filter">${['All topics',...topics].map(t=>`<option ${t===selectedTopic?'selected':''}>${escapeHtml(t)}</option>`).join('')}</select></div>${lessonRows(visibleLessons)}`; }
  return `<section class="welcome"><div><span class="overline purple">YOUR GATE APTITUDE CLASSROOM</span><h1>Welcome, ${escapeHtml(user.name)} <span class="hello">✦</span></h1><p class="muted">Small steps every day. Keep your learning moving forward.</p></div><span class="date-pill">60-day learning plan</span></section><section class="hero"><div><span class="hero-tag">✦ &nbsp; YOUR DAILY JOURNEY</span><h2>One question today.<br><em>A stronger you tomorrow.</em></h2><p>Browse lessons by subject or follow your daily practice plan.</p><button class="button hero-button" data-open="Challenge">Explore daily challenge <span>→</span></button></div><div class="hero-shapes"><div class="big-sigma">∑</div><span class="math-float one">x² + y²</span><span class="math-float two">✓ Practice</span><span class="math-float three">π</span></div></section><div class="stat-grid"><div class="stat-card"><span class="stat-icon purple-bg">▦</span><div><small>Topics</small><b>03</b></div></div><div class="stat-card"><span class="stat-icon green-bg">▶</span><div><small>Class lessons</small><b>${lessons.length}</b></div></div><div class="stat-card"><span class="stat-icon peach-bg">◷</span><div><small>Daily challenge</small><b>Day 01 / 60</b></div></div></div><section class="section-title"><div><span class="overline">START EXPLORING</span><h2>Browse topics</h2></div><button class="text-link" data-open="Topics">All topics →</button></section><div class="topic-grid">${['Mathematics','Reasoning','Verbal Ability'].map((topic,i)=>`<button class="topic-card" data-topic="${topic}"><span class="topic-symbol tone-${i}">${['∑','⌘','Aa'][i]}</span><b>${topic}</b><small>${lessons.filter(x=>x.topic===topic).length} lessons</small><span class="arrow">→</span></button>`).join('')}</div><section class="section-title"><div><span class="overline">RECENTLY ADDED</span><h2>Latest lessons</h2></div><button class="text-link" data-open="My learning">My learning →</button></section>${lessonRows(lessons.slice(0,4))}${isTeacher?`<div class="teacher-cta"><div><b>Ready to share a lesson?</b><small>Upload a sample video for this local demonstration.</small></div><button class="button primary" data-open="Upload videos">Open teacher console →</button></div>`:''}`;
}

function lessonRows(list) {
  if (!list.length) return `<div class="empty-box">No lessons yet. Your teacher can add lessons from the Teacher console.</div>`;
  return `<div class="lesson-list">${list.map(item=>`<button class="lesson-row" data-video="${escapeHtml(item.id)}"><span class="lesson-thumb">${item.topic==='Reasoning'?'⌘':'∑'}<i>▶</i></span><span class="lesson-copy"><small>${escapeHtml(item.topic)} · ${escapeHtml(item.subtopic||item.topic)}</small><b>${escapeHtml(item.title)}</b><small>${item.day?`Day ${item.day} · `:''}${escapeHtml(item.note||'Video lesson')}</small></span><span class="row-arrow">→</span></button>`).join('')}</div>`;
}

function renderUpload() {
  return `<div class="page-heading"><div><span class="overline purple">TEACHER CONSOLE</span><h1>Upload a lesson</h1><p class="muted">Add a video and organize it for your students.</p></div></div><div class="upload-layout"><form id="upload-form" class="upload-card"><label>Lesson title<input name="title" required placeholder="e.g. Profit and Loss — Fast Methods"></label><div class="form-row"><label>Topic<select name="topic"><option>Mathematics</option><option>Reasoning</option><option>Verbal Ability</option></select></label><label>Subtopic<input name="subtopic" placeholder="e.g. Profit & Loss"></label></div><div class="form-row"><label>Challenge day<input name="day" type="number" min="1" max="60" placeholder="Optional: 1–60"></label><label>Choose video<input name="video" type="file" accept="video/*" required></label></div><label>Lesson note<textarea name="note" rows="3" placeholder="What should students learn in this video?"></textarea></label><button class="button primary" type="submit">Add lesson to demo library <span>↑</span></button><div id="upload-message" class="form-message"></div></form><aside class="info-card"><span class="topic-symbol tone-0">↑</span><h3>Teacher preview</h3><p>After you add a lesson, sign out and choose Student to see it in the classroom library.</p><div class="prototype-note"><b>Local demo only</b><br>The video is saved in this browser. It is not sent to students on other computers.</div></aside></div>`;
}

async function onUpload(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const file = data.get('video');
  if (!file || !file.size) return;
  if (file.size > 60 * 1024 * 1024) { document.querySelector('#upload-message').textContent = 'Choose a clip under 60 MB for this local demo.'; return; }
  const id = `lesson-${Date.now()}`;
  const lesson = { id, title: data.get('title'), topic: data.get('topic'), subtopic: data.get('subtopic') || data.get('topic'), day: data.get('day') || '', note: data.get('note') || '', fileName: file.name };
  try {
    await saveVideo(id, file);
    lessons.unshift(lesson); saveLessons();
    document.querySelector('#upload-message').textContent = 'Lesson added. Sign out and choose Student to view it.';
    form.reset();
  } catch (error) { document.querySelector('#upload-message').textContent = `Could not save this clip in the browser: ${error.message}`; }
}

function openDatabase() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('aptivio-local-demo',1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function saveVideo(id,file) {
  const db = await openDatabase();
  return new Promise((resolve,reject) => { const tx=db.transaction('videos','readwrite'); tx.objectStore('videos').put(file,id); tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); });
}
async function getVideo(id) {
  const db = await openDatabase();
  return new Promise((resolve,reject) => { const request=db.transaction('videos').objectStore('videos').get(id); request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error); });
}

async function showLesson(id) {
  const lesson = lessons.find(x=>x.id===id);
  if (!lesson) return;
  const file = await getVideo(id).catch(()=>null);
  if (file) videoUrls.set(id,URL.createObjectURL(file));
  const modal = document.createElement('div');
  modal.className='modal-backdrop';
  modal.innerHTML=`<section class="lesson-modal"><button class="close-modal" aria-label="Close">×</button>${file?`<video src="${videoUrls.get(id)}" controls></video>`:`<div class="video-missing">This is a sample lesson. A teacher can attach a clip from Teacher console.</div>`}<div class="modal-copy"><span class="overline purple">${escapeHtml(lesson.topic)} · ${escapeHtml(lesson.subtopic||'')}</span><h2>${escapeHtml(lesson.title)}</h2><p>${escapeHtml(lesson.note||'Watch the lesson and practice the related question.')}</p>${lesson.day?`<small>Day ${escapeHtml(lesson.day)} of 60</small>`:''}</div></section>`;
  document.body.append(modal);
  modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('.close-modal')){modal.remove();if(videoUrls.has(id)){URL.revokeObjectURL(videoUrls.get(id));videoUrls.delete(id);}}});
}

function wirePageActions() {
  document.querySelectorAll('[data-open]').forEach(btn=>btn.addEventListener('click',()=>{activePage=btn.dataset.open;renderApp();}));
  document.querySelectorAll('[data-topic]').forEach(btn=>btn.addEventListener('click',()=>{selectedTopic=btn.dataset.topic;activePage='My learning';renderApp();}));
  document.querySelector('#topic-filter')?.addEventListener('change',e=>{selectedTopic=e.target.value;renderApp();});
  document.querySelectorAll('[data-video]').forEach(btn=>btn.addEventListener('click',()=>showLesson(btn.dataset.video)));
}

renderLogin();
