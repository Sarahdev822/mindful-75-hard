/* Balanced Mind Edition - v2
   Vanilla JS app:
   - loads quotes.json
   - stores state in localStorage under key 'mindful75_v2'
   - progress, streaks, confetti, editable tasks, reflections
*/

const TOTAL = 75;
const START = new Date(2025,9,21); // Oct 21 (month index 9)
const STORAGE_KEY = 'mindful75_v2';

const dom = {
  dayLabel: document.getElementById('dayLabel'),
  dateLabel: document.getElementById('dateLabel'),
  quoteText: document.getElementById('quoteText'),
  tasksEl: document.getElementById('tasks'),
  prevBtn: document.getElementById('prevBtn'),
  nextBtn: document.getElementById('nextBtn'),
  addTask: document.getElementById('addTask'),
  resetBtn: document.getElementById('resetBtn'),
  finishDay: document.getElementById('finishDay'),
  reflection: document.getElementById('reflectionInput'),
  progressFill: document.getElementById('progressFill'),
  progressLabel: document.getElementById('progressLabel'),
  completedCount: document.getElementById('completedCount'),
  streak: document.getElementById('streak'),
  quoteBox: document.querySelector('.quote-card'),
  confettiCanvas: document.getElementById('confettiCanvas')
};

let quotes = [];
let state = null;

// default tasks
const DEFAULT_TASKS = ["Coding","Thai Practice","Yoga","Job Hunting","Buddhism Study","Self-care"];

/* --------- storage helpers --------- */
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch(e) {
    console.error(e);
    return null;
  }
}

/* ------- date helpers ------- */
function formatDate(dayIndex) {
  const d = new Date(START.getTime());
  d.setDate(d.getDate() + (dayIndex - 1));
  return d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
}
function isRecal(day) { return day <= 14; }

/* ------- init store ------- */
function makeStore() {
  // create shuffled mapping of quotes indices
  const qLen = quotes.length || 1;
  const indices = Array.from({length: qLen}, (_,i)=>i);
  for (let i = indices.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const days = {};
  for (let d=1; d<=TOTAL; d++){
    days[d] = {
      tasks: DEFAULT_TASKS.slice(),
      checked: Array(DEFAULT_TASKS.length).fill(false),
      notes: '',
      quoteIndex: indices[(d-1) % indices.length]
    };
  }
  return { current: 1, days, created: new Date().toISOString(), streak: 0 };
}

/* ------- rendering ------- */
function renderHeader() {
  const day = state.current;
  dom.dayLabel.textContent = `Day ${day} of ${TOTAL}`;
  dom.dateLabel.textContent = formatDate(day);
  // recal glow
  if (isRecal(day)) dom.quoteBox.classList.add('glow-quote'); else dom.quoteBox.classList.remove('glow-quote');
}

function renderQuote() {
  const day = state.current;
  const idx = state.days[day].quoteIndex % quotes.length;
  dom.quoteText.textContent = quotes[idx] || "Be present today.";
}

function renderTasks() {
  const day = state.current;
  dom.tasksEl.innerHTML = '';
  const dayObj = state.days[day];

  dayObj.tasks.forEach((t, i) => {
    const li = document.createElement('li');
    li.className = 'task';

    const box = document.createElement('div');
    box.className = 'checkbox' + (dayObj.checked[i] ? ' checked' : '');
    box.tabIndex = 0;
    box.addEventListener('click', ()=> {
      dayObj.checked[i] = !dayObj.checked[i];
      save();
      renderTasks();
      renderProgress();
      checkCompleteCelebrate();
    });

    const title = document.createElement('div');
    title.className = 'task-title';
    title.contentEditable = true;
    title.spellcheck = false;
    title.innerText = t;
    title.addEventListener('blur', ()=> {
      dayObj.tasks[i] = title.innerText.trim() || 'Untitled';
      save();
    });

    const actions = document.createElement('div');
    actions.className = 'task-actions';
    const del = document.createElement('button');
    del.className = 'icon';
    del.title = 'Remove';
    del.innerText = '🗑';
    del.addEventListener('click', ()=>{
      dayObj.tasks.splice(i,1);
      dayObj.checked.splice(i,1);
      save();
      renderTasks();
      renderProgress();
    });

    actions.appendChild(del);
    li.appendChild(box);
    li.appendChild(title);
    li.appendChild(actions);
    dom.tasksEl.appendChild(li);
  });

  if (dayObj.tasks.length === 0) {
    const hint = document.createElement('div');
    hint.style.color = 'var(--muted)';
    hint.style.padding = '8px';
    hint.innerText = 'No tasks — add one with + Add task';
    dom.tasksEl.appendChild(hint);
  }
}

function renderReflection() {
  dom.reflection.value = state.days[state.current].notes || '';
}

function renderProgress() {
  const dayObj = state.days[state.current];
  const total = dayObj.tasks.length || 1;
  const done = dayObj.checked.filter(Boolean).length;
  const pct = Math.round((done/total)*100);
  dom.progressFill.style.width = pct + '%';
  dom.progressLabel.textContent = `Progress: ${pct}%`;
  dom.completedCount.textContent = `${done} / ${total}`;
}

function renderStreak() {
  dom.streak.textContent = `Streak: ${state.streak} 🔥`;
}

/* ------- actions ------- */
dom.prevBtn.addEventListener('click', ()=> {
  if (state.current > 1) {
    state.current--;
    save(); loadCurrent();
  }
});
dom.nextBtn.addEventListener('click', ()=> {
  if (state.current < TOTAL) {
    state.current++;
    save(); loadCurrent();
  }
});

dom.addTask.addEventListener('click', ()=>{
  const dayObj = state.days[state.current];
  dayObj.tasks.push('New Task');
  dayObj.checked.push(false);
  save();
  renderTasks();
  renderProgress();
});

dom.finishDay.addEventListener('click', ()=> {
  const dayObj = state.days[state.current];
  dayObj.checked = dayObj.tasks.map(()=>true);
  save();
  renderTasks();
  renderProgress();
  checkCompleteCelebrate();
});

dom.reflection.addEventListener('input', ()=> {
  state.days[state.current].notes = dom.reflection.value;
  save();
});

dom.resetBtn.addEventListener('click', ()=> {
  if (!confirm('Reset all progress and return to Day 1?')) return;
  state = makeStore();
  save();
  loadCurrent();
});

/* ------- completion & streak logic ------- */
function checkCompleteCelebrate() {
  const dayObj = state.days[state.current];
  const all = dayObj.tasks.length > 0 && dayObj.checked.every(Boolean);
  if (all) {
    // if previous day completed -> update streak
    const yesterday = state.current - 1;
    const prevDone = (yesterday >= 1) && state.days[yesterday] && state.days[yesterday].checked.every(Boolean);
    if (state.current === 1 || prevDone) state.streak = (state.streak || 0) + 1;
    else if (state.streak === 0) state.streak = 1;
    save();
    renderStreak();
    launchConfetti();
  }
}

/* ------- confetti (simple burst) ------- */
function launchConfetti() {
  const c = dom.confettiCanvas;
  const dpr = window.devicePixelRatio || 1;
  c.width = window.innerWidth * dpr;
  c.height = window.innerHeight * dpr;
  c.style.width = window.innerWidth + 'px';
  c.style.height = window.innerHeight + 'px';
  const ctx = c.getContext('2d');
  ctx.scale(dpr,dpr);

  const particles = [];
  const colors = ['#FDE68A','#FBCFE8','#C7F9DB','#C4B5FD','#FECACA'];

  for (let i=0;i<80;i++){
    particles.push({
      x: Math.random()*window.innerWidth,
      y: -10 - Math.random()*200,
      vx: (Math.random()-0.5)*6,
      vy: 2 + Math.random()*4,
      size: 6 + Math.random()*6,
      color: colors[Math.floor(Math.random()*colors.length)],
      rot: Math.random()*360,
      life: 80 + Math.random()*40
    });
  }

  let frame=0;
  function step(){
    frame++;
    ctx.clearRect(0,0,window.innerWidth,window.innerHeight);
    particles.forEach(p=>{
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.rot += 6;
      p.life--;
      ctx.save();
      ctx.translate(p.x,p.y);
      ctx.rotate(p.rot*Math.PI/180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size);
      ctx.restore();
    });
    // remove dead
    for (let i=particles.length-1;i>=0;i--) if (particles[i].life<=0) particles.splice(i,1);
    if (particles.length>0 && frame < 300) requestAnimationFrame(step); else { ctx.clearRect(0,0,window.innerWidth,window.innerHeight); }
  }
  requestAnimationFrame(step);
}

/* ------- load / init ------- */
function loadCurrent() {
  renderHeader();
  renderQuote();
  renderTasks();
  renderReflection();
  renderProgress();
  renderStreak();
}

async function init() {
  // load quotes
  try {
    const r = await fetch('quotes.json');
    quotes = await r.json();
  } catch(e) {
    quotes = ["Be present."];
  }

  const saved = load();
  if (saved && saved.days && Object.keys(saved.days).length === TOTAL) {
    state = saved;
  } else {
    state = makeStore();
    save();
  }

  // ensure tasks exist
  for (let d=1; d<=TOTAL; d++){
    if (!state.days[d].tasks || state.days[d].tasks.length===0) {
      state.days[d].tasks = DEFAULT_TASKS.slice();
      state.days[d].checked = Array(DEFAULT_TASKS.length).fill(false);
    }
  }

  // initial render
  loadCurrent();
}

// window resize for confetti canvas
window.addEventListener('resize', ()=> {
  const c = dom.confettiCanvas;
  c.width = window.innerWidth;
  c.height = window.innerHeight;
});

init();
