import { SUBJECT_META, SUBJECT_ORDER } from './syllabus.js';
import { store, ACCENTS, esc, todayISO, diffDaysISO } from './store.js';
import { timer, PRESETS } from './timer.js';
import { renderOverview } from './views/overview.js';
import { renderSubjects } from './views/subjects.js';
import { renderPlanner } from './views/planner.js';
import { renderRevisions } from './views/revisions.js';
import { renderMocks } from './views/mocks.js';
import { renderAnalytics } from './views/analytics.js';
import { renderHistory } from './views/history.js';
import { renderResources } from './views/resources.js';
import { renderSettings } from './views/settings.js';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', group: 'Workspace', icon: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>' },
  { id: 'subjects', label: 'My Subjects', group: 'Workspace', icon: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>' },
  { id: 'planner', label: 'Study Planner', group: 'Workspace', icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>' },
  { id: 'revisions', label: 'Revision Centre', group: 'Workspace', icon: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>' },
  { id: 'mocks', label: 'Mock Tests', group: 'Performance', icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>' },
  { id: 'analytics', label: 'Analytics', group: 'Performance', icon: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>' },
  { id: 'history', label: 'Study History', group: 'Performance', icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' },
  { id: 'resources', label: 'Resources', group: 'Library', icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>' },
  { id: 'settings', label: 'Settings', group: 'Library', icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>' }
];

const VIEW_RENDERERS = {
  overview: renderOverview,
  subjects: renderSubjects,
  planner: renderPlanner,
  revisions: renderRevisions,
  mocks: renderMocks,
  analytics: renderAnalytics,
  history: renderHistory,
  resources: renderResources,
  settings: renderSettings
};

let currentPage = 'overview';
let viewState = {
  subject: 'Accountancy',
  chapter: null
};
let scrollBackup = 0;
let installPrompt = null;
let toastTimer = null;

const shell = document.getElementById('appShell');
const sidebarNav = document.getElementById('sidebarNav');
const viewContainer = document.getElementById('viewContainer');
const pageTitleEl = document.getElementById('pageTitle');
const bottomNav = document.getElementById('bottomNav');
const modalBackdrop = document.getElementById('modalBackdrop');
const modalCard = document.getElementById('modalCard');

function iconSvg(path) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}

const ctx = {
  navigate(page, extra = {}) {
    if (!VIEW_RENDERERS[page]) return;
    currentPage = page;
    if (page !== 'subjects') viewState.chapter = null;
    Object.assign(viewState, extra);
    render();
    window.scrollTo(0, 0);
  },
  openSubject(subject) {
    currentPage = 'subjects';
    viewState.subject = subject;
    viewState.chapter = null;
    render();
    window.scrollTo(0, 0);
  },
  openChapter(subject, chapter) {
    scrollBackup = window.scrollY || 0;
    currentPage = 'subjects';
    viewState.subject = subject;
    viewState.chapter = chapter;
    store.touchChapter(subject, chapter);
    store.commit(true);
    history.pushState({ page: 'subjects', subject, chapter }, '');
    render();
    window.scrollTo(0, 0);
  },
  closeChapter(fromPop = false) {
    if (!fromPop && history.state && history.state.chapter) {
      history.back();
      return;
    }
    viewState.chapter = null;
    render();
    window.scrollTo(0, scrollBackup);
  },
  setViewState(patch, focusOpts = null) {
    Object.assign(viewState, patch);
    render();
    if (focusOpts && focusOpts.preserveFocusId) {
      const el = document.getElementById(focusOpts.preserveFocusId);
      if (el) {
        el.focus();
        if (typeof focusOpts.cursor === 'number' && el.setSelectionRange) {
          el.setSelectionRange(focusOpts.cursor, focusOpts.cursor);
        }
      }
    }
  },
  rerender() {
    render();
  },
  toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  },
  openModal(html, onMount) {
    modalCard.innerHTML = html;
    modalBackdrop.classList.add('open');
    modalCard.querySelectorAll('[data-close-modal]').forEach((b) => {
      b.onclick = () => ctx.closeModal();
    });
    if (onMount) onMount(modalCard);
  },
  closeModal() {
    modalBackdrop.classList.remove('open');
    modalCard.innerHTML = '';
  },
  openAddChapterModal(defaultSubject = SUBJECT_ORDER[0]) {
    ctx.openModal(`
      <h3>Add Custom Chapter</h3>
      <p class="panel-sub">Add an extra topic or sub-chapter to any CUET subject.</p>
      <div class="stack-sm" style="margin-top:12px">
        <div class="field-group">
          <label class="field-label">Subject</label>
          <select class="select" id="addChSub">
            ${SUBJECT_ORDER.map((s) => `<option value="${esc(s)}" ${s === defaultSubject ? 'selected' : ''}>${esc(s)}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Chapter name</label>
          <input class="input" id="addChName" placeholder="Enter chapter or topic name">
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="addChSave">Save Chapter</button>
      </div>
    `, (modal) => {
      const inp = modal.querySelector('#addChName');
      setTimeout(() => inp.focus(), 40);
      const submit = () => {
        const sub = modal.querySelector('#addChSub').value;
        try {
          store.addCustomChapter(sub, inp.value);
          ctx.closeModal();
          ctx.openSubject(sub);
          ctx.toast('Custom chapter added');
        } catch (err) {
          ctx.toast(err.message);
        }
      };
      modal.querySelector('#addChSave').onclick = submit;
      inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
    });
  },
  openTimerModal(subject = timer.subject, chapter = timer.chapter) {
    if (!timer.running && subject) timer.setTarget(subject, chapter);
    const buildCh = (sub, selected) =>
      '<option value="">General / All Chapters</option>' +
      store.getSubjectChapters(sub).map((c) =>
        `<option value="${esc(c)}" ${selected === c ? 'selected' : ''}>${esc(c)}</option>`
      ).join('');

    ctx.openModal(`
      <h3>Focus Timer</h3>
      <p class="panel-sub">${timer.phase === 'focus' ? 'Focus session' : 'Break'} · Abandoned sessions are not counted.</p>
      <div class="stack-md" style="margin-top:12px">
        <div class="segmented" style="justify-content:center">
          ${Object.entries(PRESETS).map(([k, p]) =>
            `<button class="seg-btn ${timer.mode === k ? 'active' : ''}" data-m-preset="${k}">${p.label}</button>`
          ).join('')}
        </div>
        <div style="text-align:center;padding:8px 0">
          <div class="timer-digits" id="mTimerDigits">${timer.formatRemaining()}</div>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label class="field-label">Subject</label>
            <select class="select" id="mTimerSub" ${timer.running ? 'disabled' : ''}>
              ${SUBJECT_ORDER.map((s) => `<option value="${esc(s)}" ${timer.subject === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Chapter</label>
            <select class="select" id="mTimerCh" ${timer.running ? 'disabled' : ''}>
              ${buildCh(timer.subject, timer.chapter)}
            </select>
          </div>
        </div>
        <div id="mCustomWrap" class="${timer.mode === 'custom' ? '' : 'hidden'} field-group">
          <label class="field-label">Custom minutes</label>
          <div style="display:flex;gap:8px">
            <input type="number" class="input" id="mCustomMins" min="1" max="180" value="${timer.focusMinutes}">
            <button class="btn" id="mCustomSet">Apply</button>
          </div>
        </div>
      </div>
      <div class="modal-actions" style="justify-content:space-between">
        <button class="btn" id="mTimerReset">Reset</button>
        <div style="display:flex;gap:8px">
          ${timer.phase === 'focus' && timer.elapsedFocusSec >= 60 ? `<button class="btn btn-soft" id="mTimerFinish">Finish & Save</button>` : ''}
          <button class="btn btn-primary" id="mTimerToggle">${timer.running ? 'Pause' : (timer.elapsedFocusSec > 0 ? 'Resume' : 'Start')}</button>
        </div>
      </div>
    `, (modal) => {
      modal.querySelectorAll('[data-m-preset]').forEach((b) => {
        b.onclick = () => {
          if (timer.running) return ctx.toast('Pause timer first');
          timer.setPreset(b.dataset.mPreset);
          ctx.openTimerModal();
        };
      });
      modal.querySelector('#mTimerSub').onchange = (e) => {
        timer.setTarget(e.target.value, '');
        modal.querySelector('#mTimerCh').innerHTML = buildCh(e.target.value, '');
      };
      modal.querySelector('#mTimerCh').onchange = (e) => {
        timer.setTarget(timer.subject, e.target.value);
      };
      const customSet = modal.querySelector('#mCustomSet');
      if (customSet) {
        customSet.onclick = () => {
          timer.setPreset('custom', modal.querySelector('#mCustomMins').value);
          modal.querySelector('#mTimerDigits').textContent = timer.formatRemaining();
        };
      }
      modal.querySelector('#mTimerToggle').onclick = () => {
        if (timer.running) timer.pause(); else timer.start();
        ctx.openTimerModal();
      };
      modal.querySelector('#mTimerReset').onclick = () => {
        timer.reset();
        ctx.openTimerModal();
      };
      const fin = modal.querySelector('#mTimerFinish');
      if (fin) {
        fin.onclick = () => {
          if (timer.completeEarly()) {
            ctx.closeModal();
            ctx.checkPendingTimer();
          }
        };
      }
    });
  },
  checkPendingTimer() {
    const p = timer.pendingCompletion;
    if (!p) return;
    ctx.openModal(`
      <h3>Focus Session Complete</h3>
      <p class="panel-sub">You completed <strong>${p.minutes} minutes</strong> on <strong>${esc(p.subject)}${p.chapter ? ` — ${esc(p.chapter)}` : ''}</strong>. Save this session to your study history?</p>
      <div class="field-group" style="margin-top:12px">
        <label class="field-label">Session note (optional)</label>
        <input class="input" id="pendingSessNote" placeholder="What did you finish?">
      </div>
      <div class="modal-actions">
        <button class="btn" id="discardTimerBtn">Discard</button>
        <button class="btn btn-primary" id="saveTimerBtn">Save Study Session</button>
      </div>
    `, (modal) => {
      modal.querySelector('#discardTimerBtn').onclick = () => {
        timer.resolvePending(false);
        ctx.closeModal();
        ctx.toast('Session discarded');
      };
      modal.querySelector('#saveTimerBtn').onclick = () => {
        const note = modal.querySelector('#pendingSessNote').value;
        timer.resolvePending(true, note);
        ctx.closeModal();
        ctx.toast(`Saved ${p.minutes}m study session`);
      };
    });
  },
  applyTheme() {
    const { theme, accent } = store.state.settings;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const effective = theme === 'dark' || (theme === 'system' && prefersDark) ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', effective);

    const acc = ACCENTS[accent] || ACCENTS.forest;
    const root = document.documentElement.style;
    root.setProperty('--accent', effective === 'dark' ? acc.dark : acc.light);
    root.setProperty('--accent-soft', effective === 'dark' ? acc.softDark : acc.softLight);
    root.setProperty('--accent-ink', effective === 'dark' ? '#111614' : '#FFFFFF');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', effective === 'dark' ? '#141514' : acc.light);
  }
};

function renderSidebar() {
  const t = todayISO();
  const dueRevCount = store.allChapterEntries().filter((e) => e.data.nextRevisionDate && e.data.nextRevisionDate <= t).length;
  const pendingTaskCount = store.state.plannerTasks.filter((p) => !p.done && p.date <= t).length;

  const groups = ['Workspace', 'Performance', 'Library'];
  sidebarNav.innerHTML = groups.map((g) => `
    <div class="nav-section-label">${g}</div>
    ${NAV_ITEMS.filter((n) => n.group === g).map((item) => {
      const badge = item.id === 'revisions' && dueRevCount ? dueRevCount
        : item.id === 'planner' && pendingTaskCount ? pendingTaskCount
        : '';
      return `
        <button class="nav-item ${currentPage === item.id ? 'active' : ''}" data-nav-page="${item.id}" title="${item.label}">
          ${iconSvg(item.icon)}
          <span class="nav-label">${item.label}</span>
          ${badge ? `<span class="nav-badge">${badge}</span>` : ''}
        </button>
      `;
    }).join('')}
  `).join('');

  sidebarNav.querySelectorAll('[data-nav-page]').forEach((btn) => {
    btn.onclick = () => ctx.navigate(btn.dataset.navPage);
  });

  const examDate = store.state.settings.examDate;
  const examEl = document.getElementById('sidebarExamPill');
  if (examDate) {
    const days = diffDaysISO(examDate, t);
    examEl.innerHTML = `<span class="sidebar-foot-text">CUET Exam</span><strong>${days > 0 ? `${days}d left` : days === 0 ? 'Today' : 'Done'}</strong>`;
  } else {
    examEl.innerHTML = `<span class="sidebar-foot-text">Exam Date</span><strong>Set date</strong>`;
  }
  examEl.onclick = () => ctx.navigate('settings');
}

function renderBottomNav() {
  const primary = [
    { id: 'overview', label: 'Overview', icon: NAV_ITEMS[0].icon },
    { id: 'subjects', label: 'Subjects', icon: NAV_ITEMS[1].icon },
    { id: 'planner', label: 'Planner', icon: NAV_ITEMS[2].icon },
    { id: 'revisions', label: 'Revise', icon: NAV_ITEMS[3].icon },
    { id: 'more', label: 'More', icon: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>' }
  ];
  const isMore = ['mocks', 'analytics', 'history', 'resources', 'settings'].includes(currentPage);

  bottomNav.innerHTML = primary.map((p) => {
    const active = p.id === 'more' ? isMore : currentPage === p.id;
    return `
      <button class="bnav-btn ${active ? 'active' : ''}" data-bnav="${p.id}">
        ${iconSvg(p.icon)}
        <span>${p.label}</span>
      </button>
    `;
  }).join('');

  bottomNav.querySelectorAll('[data-bnav]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.bnav === 'more') {
        ctx.openModal(`
          <h3>More Sections</h3>
          <div class="stack-sm" style="margin-top:12px">
            ${NAV_ITEMS.slice(4).map((item) => `
              <button class="btn" style="justify-content:flex-start;height:42px" data-more-nav="${item.id}">
                ${iconSvg(item.icon)}
                <span>${item.label}</span>
              </button>
            `).join('')}
          </div>
          <div class="modal-actions">
            <button class="btn" data-close-modal>Close</button>
          </div>
        `, (modal) => {
          modal.querySelectorAll('[data-more-nav]').forEach((b) => {
            b.onclick = () => {
              ctx.closeModal();
              ctx.navigate(b.dataset.moreNav);
            };
          });
        });
      } else {
        ctx.navigate(btn.dataset.bnav);
      }
    };
  });
}

function updateTimerChrome() {
  const pill = document.getElementById('topTimerBtn');
  const txt = document.getElementById('topTimerText');
  if (pill && txt) {
    pill.classList.toggle('running', timer.running);
    txt.textContent = timer.running || timer.elapsedFocusSec > 0 ? timer.formatRemaining() : 'Focus';
  }
  const mDigits = document.getElementById('mTimerDigits');
  if (mDigits) mDigits.textContent = timer.formatRemaining();
  const hDigits = document.getElementById('histTimerDigits');
  if (hDigits) hDigits.textContent = timer.formatRemaining();
}

function openQuickSearch() {
  const chapters = store.allChapterEntries();
  ctx.openModal(`
    <h3>Quick Jump</h3>
    <input class="input" id="qsInput" placeholder="Search chapters, subjects, or resources…" style="margin-top:8px">
    <div id="qsResults" class="stack-sm" style="margin-top:12px;max-height:320px;overflow-y:auto"></div>
  `, (modal) => {
    const inp = modal.querySelector('#qsInput');
    const res = modal.querySelector('#qsResults');
    const draw = (q) => {
      const needle = q.trim().toLowerCase();
      const hits = chapters
        .filter((e) => !needle || `${e.subject} ${e.chapter}`.toLowerCase().includes(needle))
        .slice(0, 12);
      res.innerHTML = hits.length ? hits.map((e) => `
        <div class="list-row clickable" data-qs-ch="${esc(e.subject)}::${esc(e.chapter)}" style="border:1px solid var(--border);border-radius:var(--radius-sm)">
          <div class="list-main">
            <div class="list-title">${esc(e.chapter)}</div>
            <div class="list-sub">${esc(e.subject)}</div>
          </div>
          <span class="tnum" style="font-size:12px;color:var(--muted)">${store.chapterPercent(e.data)}%</span>
        </div>
      `).join('') : `<div class="empty-state">No matching chapters found.</div>`;

      res.querySelectorAll('[data-qs-ch]').forEach((row) => {
        row.onclick = () => {
          const [sub, ...rest] = row.dataset.qsCh.split('::');
          ctx.closeModal();
          ctx.openChapter(sub, rest.join('::'));
        };
      });
    };
    draw('');
    setTimeout(() => inp.focus(), 40);
    inp.oninput = () => draw(inp.value);
  });
}

function render() {
  renderSidebar();
  renderBottomNav();
  const item = NAV_ITEMS.find((n) => n.id === currentPage);
  pageTitleEl.textContent = viewState.chapter ? viewState.chapter : (item ? item.label : 'Overview');
  document.getElementById('topProfileBtn').textContent = store.state.settings.studentName || 'Butki';

  const renderer = VIEW_RENDERERS[currentPage];
  if (renderer) renderer(viewContainer, ctx, viewState);
  updateTimerChrome();
}

// Event wiring
document.getElementById('sidebarToggle').onclick = () => {
  shell.classList.toggle('sidebar-collapsed');
  try {
    localStorage.setItem('butkiSidebarCollapsed', shell.classList.contains('sidebar-collapsed') ? '1' : '0');
  } catch (e) {}
};
if (localStorage.getItem('butkiSidebarCollapsed') === '1') {
  shell.classList.add('sidebar-collapsed');
}

document.getElementById('quickSearchBtn').onclick = openQuickSearch;
document.getElementById('topTimerBtn').onclick = () => ctx.openTimerModal();
document.getElementById('topProfileBtn').onclick = () => ctx.navigate('settings');

modalBackdrop.onclick = (e) => {
  if (e.target === modalBackdrop) ctx.closeModal();
};

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openQuickSearch();
  } else if (e.key === 'Escape' && modalBackdrop.classList.contains('open')) {
    ctx.closeModal();
  }
});

window.addEventListener('popstate', () => {
  if (viewState.chapter) ctx.closeChapter(true);
});

// Store & Timer subscriptions
store.subscribe((_, event) => {
  if (event === 'storage-error') {
    ctx.toast('Browser storage full — export a backup');
    return;
  }
  render();
});

timer.subscribe(() => {
  updateTimerChrome();
  if (timer.pendingCompletion && !modalBackdrop.classList.contains('open')) {
    ctx.checkPendingTimer();
  }
});

// Online / Offline indicator
function syncOnline() {
  document.getElementById('offlineBadge').classList.toggle('hidden', navigator.onLine);
}
window.addEventListener('online', syncOnline);
window.addEventListener('offline', syncOnline);
syncOnline();

// Theme sync
ctx.applyTheme();
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => ctx.applyTheme());

// PWA Add to Home / Install handling
const installBtn = document.getElementById('topInstallBtn');
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

if (!isStandalone) {
  installBtn.classList.remove('hidden');
}

installBtn.onclick = async () => {
  if (installPrompt) {
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      installPrompt = null;
      installBtn.classList.add('hidden');
    }
  } else {
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    ctx.openModal(`
      <h3>Add Butki Prep Tracker to Home</h3>
      <p class="panel-sub" style="margin-top:8px">
        ${isIOS
          ? 'In Safari, tap the <strong>Share</strong> icon and select <strong>Add to Home Screen</strong>.'
          : 'In Chrome, tap the <strong>⋮</strong> menu (top-right) and choose <strong>Add to home screen</strong> or <strong>Install app</strong>.'}
      </p>
      <div class="modal-actions">
        <button class="btn btn-primary" data-close-modal>Got it</button>
      </div>
    `);
  }
};

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  if (!isStandalone) installBtn.classList.remove('hidden');
});

window.addEventListener('appinstalled', () => {
  installPrompt = null;
  installBtn.classList.add('hidden');
  ctx.toast('Butki Prep Tracker installed!');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

navigator.storage && navigator.storage.persist && navigator.storage.persist();
render();
