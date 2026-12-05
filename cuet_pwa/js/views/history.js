import { SUBJECT_META, SUBJECT_ORDER } from '../syllabus.js';
import { progressRingSVG } from '../charts.js';
import { timer, PRESETS } from '../timer.js';
import {
  store, esc, todayISO, formatShortDate, formatMinutes, clampInt
} from '../store.js';

export function renderHistory(container, ctx, viewState) {
  const stats = store.overallStats();
  const subFilter = viewState.histSub || 'All';
  const sessions = store.state.studySessions.filter((s) =>
    subFilter === 'All' || s.subject === subFilter
  );

  const chapterOpts = (sub) =>
    '<option value="">General / All Chapters</option>' +
    store.getSubjectChapters(sub).map((c) =>
      `<option value="${esc(c)}" ${timer.chapter === c ? 'selected' : ''}>${esc(c)}</option>`
    ).join('');

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Study History & Focus Timer</h2>
          <p>Run structured Pomodoro or Deep Work sessions, or log completed study blocks.</p>
        </div>
        <button class="btn btn-primary" id="manualLogBtn">＋ Log Manual Session</button>
      </div>

      <div class="grid-2">
        <section class="panel panel-pad">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <div>
              <h3 class="panel-title">Focus Timer (${timer.phase === 'focus' ? 'Focus' : 'Break'})</h3>
              <p class="panel-sub">Abandoned or reset sessions are never counted.</p>
            </div>
            <div class="segmented">
              ${Object.entries(PRESETS).map(([k, p]) => `
                <button class="seg-btn ${timer.mode === k ? 'active' : ''}" data-tpreset="${k}">${p.label}</button>
              `).join('')}
            </div>
          </div>

          <div class="timer-ring-wrap">
            ${progressRingSVG(timer.progressPct(), 154, 9, timer.phase === 'focus' ? 'var(--accent)' : 'var(--amber)', timer.phase === 'focus' ? 'FOCUS' : 'BREAK')}
            <div class="timer-digits" id="histTimerDigits" style="margin-top:10px">${timer.formatRemaining()}</div>
            <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;justify-content:center">
              ${timer.running
                ? `<button class="btn btn-primary" id="tPauseBtn">Pause</button>`
                : `<button class="btn btn-primary" id="tStartBtn">${timer.elapsedFocusSec > 0 ? 'Resume' : 'Start Focus'}</button>`}
              <button class="btn" id="tResetBtn">Reset</button>
              ${timer.phase === 'focus' && timer.elapsedFocusSec >= 60
                ? `<button class="btn btn-soft" id="tFinishBtn">Finish & Save</button>`
                : ''}
            </div>
          </div>

          <div class="grid-2" style="margin-top:10px">
            <div class="field-group">
              <label class="field-label">Subject</label>
              <select class="select" id="tSubSel" ${timer.running ? 'disabled' : ''}>
                ${SUBJECT_ORDER.map((s) => `<option value="${esc(s)}" ${timer.subject === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
              </select>
            </div>
            <div class="field-group">
              <label class="field-label">Chapter (optional)</label>
              <select class="select" id="tChSel" ${timer.running ? 'disabled' : ''}>
                ${chapterOpts(timer.subject)}
              </select>
            </div>
          </div>
          ${timer.mode === 'custom' ? `
            <div class="field-group" style="margin-top:10px">
              <label class="field-label">Custom focus duration (minutes)</label>
              <div style="display:flex;gap:8px">
                <input type="number" class="input" id="tCustomMin" min="1" max="180" value="${timer.focusMinutes}" ${timer.running ? 'disabled' : ''}>
                <button class="btn" id="tCustomApply" ${timer.running ? 'disabled' : ''}>Set</button>
              </div>
            </div>
          ` : ''}
        </section>

        <section class="panel panel-pad stack-md">
          <div>
            <h3 class="panel-title">Focus Summary</h3>
            <p class="panel-sub">Completed study blocks across all subjects</p>
          </div>
          <div class="grid-2">
            <div class="tracker-box">
              <div class="metric-label">Today's Focus Time</div>
              <div class="metric-val">${formatMinutes(stats.todayMinutes)}</div>
              <div class="metric-meta tnum">Target: ${formatMinutes(store.state.settings.dailyTargetMinutes)}</div>
            </div>
            <div class="tracker-box">
              <div class="metric-label">This Week (7d)</div>
              <div class="metric-val">${formatMinutes(stats.weekMinutes)}</div>
              <div class="metric-meta tnum">${stats.streak ? `${stats.streak}-day streak` : 'Log a block today'}</div>
            </div>
          </div>
          <div>
            <div style="font-size:12.5px;font-weight:600;margin-bottom:8px">Time by Subject</div>
            <div class="stack-sm">
              ${SUBJECT_ORDER.map((sub) => {
                const mins = store.state.studySessions
                  .filter((s) => s.subject === sub)
                  .reduce((n, s) => n + (s.minutes || 0), 0);
                const totalMins = store.state.studySessions.reduce((n, s) => n + (s.minutes || 0), 0) || 1;
                const pct = Math.round((mins / totalMins) * 100);
                return `
                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:3px">
                      <span>${esc(sub)}</span>
                      <span class="tnum">${formatMinutes(mins)}</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${pct}%;background:${SUBJECT_META[sub].color}"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head" style="flex-wrap:wrap">
          <div>
            <h3 class="panel-title">Session Log</h3>
            <p class="panel-sub">${sessions.length} recorded study session${sessions.length === 1 ? '' : 's'}</p>
          </div>
          <div class="pill-bar">
            ${['All', ...SUBJECT_ORDER].map((s) =>
              `<button class="pill ${subFilter === s ? 'active' : ''}" data-hsub="${esc(s)}">${esc(s)}</button>`
            ).join('')}
          </div>
        </div>
        <div>
          ${sessions.length ? sessions.slice(0, 60).map((s) => `
            <div class="list-row">
              <div class="list-main">
                <div class="list-title">
                  <span class="sub-dot" style="background:${SUBJECT_META[s.subject]?.color || 'var(--muted)'};margin-right:6px"></span>
                  ${esc(s.subject)}${s.chapter ? ` — ${esc(s.chapter)}` : ''}
                </div>
                <div class="list-sub tnum">
                  ${formatShortDate(s.date)} · ${formatMinutes(s.minutes)} · ${s.source === 'timer' ? 'Focus timer' : 'Manual log'}
                  ${s.note ? ` · ${esc(s.note)}` : ''}
                </div>
              </div>
              <button class="btn btn-sm btn-ghost" data-del-hsess="${esc(s.id)}">Delete</button>
            </div>
          `).join('') : `<div class="empty-state"><strong>No study sessions logged yet</strong>Complete a Focus Timer block or click <strong>Log Manual Session</strong>.</div>`}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-tpreset]').forEach((btn) => {
    btn.onclick = () => {
      if (timer.running) return ctx.toast('Pause timer before switching presets');
      timer.setPreset(btn.dataset.tpreset);
      ctx.rerender();
    };
  });

  const applyCustom = container.querySelector('#tCustomApply');
  if (applyCustom) {
    applyCustom.onclick = () => {
      timer.setPreset('custom', container.querySelector('#tCustomMin').value);
      ctx.rerender();
    };
  }

  const startBtn = container.querySelector('#tStartBtn');
  if (startBtn) startBtn.onclick = () => { timer.start(); ctx.rerender(); };
  const pauseBtn = container.querySelector('#tPauseBtn');
  if (pauseBtn) pauseBtn.onclick = () => { timer.pause(); ctx.rerender(); };
  container.querySelector('#tResetBtn').onclick = () => { timer.reset(); ctx.rerender(); };
  const finBtn = container.querySelector('#tFinishBtn');
  if (finBtn) {
    finBtn.onclick = () => {
      if (timer.completeEarly()) ctx.checkPendingTimer();
    };
  }

  container.querySelector('#tSubSel').onchange = (e) => {
    timer.setTarget(e.target.value, '');
    ctx.rerender();
  };
  container.querySelector('#tChSel').onchange = (e) => {
    timer.setTarget(timer.subject, e.target.value);
  };

  container.querySelectorAll('[data-hsub]').forEach((btn) => {
    btn.onclick = () => ctx.setViewState({ histSub: btn.dataset.hsub });
  });

  container.querySelectorAll('[data-del-hsess]').forEach((btn) => {
    btn.onclick = () => {
      store.deleteStudySession(btn.dataset.delHsess);
      ctx.toast('Session deleted');
    };
  });

  container.querySelector('#manualLogBtn').onclick = () => openManualSessionModal(ctx);
}

function openManualSessionModal(ctx) {
  const buildCh = (sub) =>
    '<option value="">General / No specific chapter</option>' +
    store.getSubjectChapters(sub).map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');

  ctx.openModal(`
    <h3>Log Study Session</h3>
    <div class="stack-sm" style="margin-top:12px">
      <div class="grid-2">
        <div class="field-group">
          <label class="field-label">Subject</label>
          <select class="select" id="msSub">
            ${SUBJECT_ORDER.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Chapter</label>
          <select class="select" id="msCh">${buildCh(SUBJECT_ORDER[0])}</select>
        </div>
      </div>
      <div class="grid-2">
        <div class="field-group">
          <label class="field-label">Duration (minutes)</label>
          <input type="number" class="input" id="msMin" min="1" value="45">
        </div>
        <div class="field-group">
          <label class="field-label">Date</label>
          <input type="date" class="input" id="msDate" value="${todayISO()}">
        </div>
      </div>
      <div class="field-group">
        <label class="field-label">Session notes</label>
        <textarea class="textarea" id="msNote" placeholder="Topics studied, key takeaways…"></textarea>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn" data-close-modal>Cancel</button>
      <button class="btn btn-primary" id="msSave">Save Session</button>
    </div>
  `, (modal) => {
    const subEl = modal.querySelector('#msSub');
    const chEl = modal.querySelector('#msCh');
    subEl.onchange = () => { chEl.innerHTML = buildCh(subEl.value); };
    modal.querySelector('#msSave').onclick = () => {
      const mins = clampInt(modal.querySelector('#msMin').value);
      if (!mins) return ctx.toast('Enter valid minutes');
      store.logStudySession({
        subject: subEl.value,
        chapter: chEl.value,
        minutes: mins,
        date: modal.querySelector('#msDate').value || todayISO(),
        note: modal.querySelector('#msNote').value,
        source: 'manual'
      });
      ctx.closeModal();
      ctx.toast('Study session logged');
    };
  });
}
