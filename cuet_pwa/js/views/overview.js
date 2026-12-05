import { SUBJECT_META, SUBJECT_ORDER } from '../syllabus.js';
import {
  store, esc, todayISO, formatDate, formatShortDate, formatMinutes, diffDaysISO, uid
} from '../store.js';

export function renderOverview(container, ctx) {
  const stats = store.overallStats();
  const s = store.state;
  const t = todayISO();
  const targetMin = s.settings.dailyTargetMinutes || 180;
  const targetPct = Math.min(100, Math.round((stats.todayMinutes / targetMin) * 100));

  const last = s.lastStudied && store.getSubjectChapters(s.lastStudied.subject).includes(s.lastStudied.chapter)
    ? s.lastStudied
    : null;
  const lastData = last ? store.getChapter(last.subject, last.chapter) : null;
  const lastPct = lastData ? store.chapterPercent(lastData) : 0;
  const lastMeta = last ? SUBJECT_META[last.subject] : null;

  const focusTasks = store.getRecommendations(3);

  const upcomingRevs = store.allChapterEntries()
    .filter((e) => e.data.nextRevisionDate)
    .sort((a, b) => a.data.nextRevisionDate.localeCompare(b.data.nextRevisionDate))
    .slice(0, 5);

  const upcomingMocks = s.mockTests
    .filter((m) => m.status === 'upcoming' && m.date >= t)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  const recentChapters = store.allChapterEntries()
    .filter((e) => e.data.lastStudied)
    .sort((a, b) => b.data.lastStudied.localeCompare(a.data.lastStudied))
    .slice(0, 5);

  const pendingPlanner = s.plannerTasks
    .filter((p) => !p.done)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .slice(0, 5);

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Good ${greeting()}, ${esc(s.settings.studentName || 'Student')}</h2>
          <p>${examBannerText(s.settings.examDate)} · ${stats.overallPct}% of your CUET syllabus complete</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="ovOpenTimer">Start Focus Timer</button>
          <button class="btn btn-primary" id="ovPlanDay">Plan My Day</button>
        </div>
      </div>

      ${last ? `
        <div class="continue-card">
          <div>
            <div class="continue-eyebrow">Continue Where You Left Off</div>
            <div class="continue-title">${esc(last.chapter)}</div>
            <div class="continue-meta">
              <span class="sub-dot" style="background:${lastMeta?.color || 'var(--accent)'};margin-right:4px"></span>
              ${esc(last.subject)} · <span class="tnum">${lastPct}%</span> complete
              ${lastData.lastStudied ? ` · Last studied ${formatShortDate(lastData.lastStudied)}` : ''}
            </div>
          </div>
          <button class="btn btn-primary" data-open-ch="${esc(last.subject)}::${esc(last.chapter)}">Continue Chapter →</button>
        </div>
      ` : `
        <div class="continue-card">
          <div>
            <div class="continue-eyebrow">Continue Where You Left Off</div>
            <div class="continue-title">Pick your first chapter to begin</div>
            <div class="continue-meta">All 4 CUET subjects and ${stats.totalChapters} syllabus chapters are ready.</div>
          </div>
          <button class="btn btn-primary" data-nav="subjects">Browse Subjects →</button>
        </div>
      `}

      <div class="metric-strip">
        <div class="metric-cell">
          <div class="metric-label">Syllabus Progress</div>
          <div class="metric-val">${stats.overallPct}%</div>
          <div class="metric-meta tnum">${stats.completedChapters}/${stats.totalChapters} chapters done · ${stats.remainingChapters} left</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Today's Study Target</div>
          <div class="metric-val">${formatMinutes(stats.todayMinutes)}</div>
          <div class="metric-meta tnum">of ${formatMinutes(targetMin)} (${targetPct}%)</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Study Time (7d)</div>
          <div class="metric-val">${formatMinutes(stats.weekMinutes)}</div>
          <div class="metric-meta tnum">${stats.streak ? `🔥 ${stats.streak}-day streak` : 'No streak yet today'}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Lectures & Sheets</div>
          <div class="metric-val">${stats.lecturesDone} / ${stats.sheetsDone}</div>
          <div class="metric-meta tnum">Lectures · Practice sheets</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">PYQs & NCERT</div>
          <div class="metric-val">${stats.pyqsDone} / ${stats.ncertDone}</div>
          <div class="metric-meta tnum">${stats.revisionsDone} total revisions</div>
        </div>
      </div>

      <div class="grid-2">
        <section class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Today's Focus</h3>
              <p class="panel-sub">Three highest-impact tasks based on revisions, weak areas & pending sheets</p>
            </div>
            <button class="btn btn-sm btn-ghost" data-nav="planner">Open Planner</button>
          </div>
          <div>
            ${focusTasks.map((rec, i) => `
              <div class="list-row">
                <div class="list-main">
                  <div class="list-title">
                    <span class="sub-dot" style="background:${SUBJECT_META[rec.subject]?.color || 'var(--accent)'};margin-right:6px"></span>
                    ${esc(rec.title)}
                  </div>
                  <div class="list-sub">${esc(rec.subject)} · ${esc(rec.reason)} · ~${rec.duration}m</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0">
                  <button class="btn btn-sm" data-add-focus="${i}">+ Today</button>
                  ${rec.chapter ? `<button class="btn btn-sm btn-soft" data-open-ch="${esc(rec.subject)}::${esc(rec.chapter)}">Open</button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">Subject-wise Completion</h3>
              <p class="panel-sub">Click any subject to inspect its chapters</p>
            </div>
            <button class="btn btn-sm btn-ghost" data-nav="subjects">View All</button>
          </div>
          <div class="panel-pad stack-md">
            ${SUBJECT_ORDER.map((sub) => {
              const st = store.subjectStats(sub);
              const meta = SUBJECT_META[sub];
              return `
                <div style="cursor:pointer" data-jump-sub="${esc(sub)}">
                  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px">
                    <span style="font-weight:600;font-size:13.5px;display:flex;align-items:center;gap:8px">
                      <span class="sub-dot" style="background:${meta.color}"></span>
                      ${esc(sub)}
                    </span>
                    <span class="tnum" style="font-size:12.5px;color:var(--muted)">
                      <strong style="color:var(--ink)">${st.pct}%</strong> · ${st.completed}/${st.total} chapters
                    </span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${st.pct}%;background:${meta.color}"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      </div>

      <div class="grid-3">
        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Upcoming Revisions</h3>
            <button class="btn btn-sm btn-ghost" data-nav="revisions">Revision Centre</button>
          </div>
          <div>
            ${upcomingRevs.length ? upcomingRevs.map((e) => {
              const diff = diffDaysISO(e.data.nextRevisionDate, t);
              const badge = diff < 0 ? `<span class="tag tag-weak">${Math.abs(diff)}d overdue</span>`
                : diff === 0 ? `<span class="tag tag-average">Due today</span>`
                : `<span class="tag">In ${diff}d</span>`;
              return `
                <div class="list-row clickable" data-open-ch="${esc(e.subject)}::${esc(e.chapter)}">
                  <div class="list-main">
                    <div class="list-title">${esc(e.chapter)}</div>
                    <div class="list-sub">${esc(e.subject)} · ${formatShortDate(e.data.nextRevisionDate)}</div>
                  </div>
                  ${badge}
                </div>`;
            }).join('') : `<div class="empty-state">No scheduled revisions yet. Log a revision in any chapter to auto-schedule.</div>`}
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Recently Studied</h3>
            <button class="btn btn-sm btn-ghost" data-nav="history">History</button>
          </div>
          <div>
            ${recentChapters.length ? recentChapters.map((e) => `
              <div class="list-row clickable" data-open-ch="${esc(e.subject)}::${esc(e.chapter)}">
                <div class="list-main">
                  <div class="list-title">${esc(e.chapter)}</div>
                  <div class="list-sub">${esc(e.subject)} · ${formatShortDate(e.data.lastStudied)}</div>
                </div>
                <span class="tnum" style="font-size:12px;font-weight:600;color:var(--muted)">${store.chapterPercent(e.data)}%</span>
              </div>
            `).join('') : `<div class="empty-state">No chapters studied yet. Open a chapter to track progress.</div>`}
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Pending Tasks & Mocks</h3>
            <button class="btn btn-sm btn-ghost" data-nav="mocks">Mock Tests</button>
          </div>
          <div>
            ${upcomingMocks.map((m) => `
              <div class="list-row clickable" data-nav="mocks">
                <div class="list-main">
                  <div class="list-title">📝 ${esc(m.name)}</div>
                  <div class="list-sub">${esc(m.subject)} · ${formatShortDate(m.date)}</div>
                </div>
                <span class="tag tag-average">Mock</span>
              </div>
            `).join('')}
            ${pendingPlanner.map((p) => `
              <div class="list-row">
                <div class="list-main">
                  <div class="list-title">${esc(p.title)}</div>
                  <div class="list-sub">${p.subject ? esc(p.subject) + ' · ' : ''}${formatShortDate(p.date)} · ${p.duration || 30}m</div>
                </div>
                <button class="btn btn-sm" data-done-task="${esc(p.id)}">Done</button>
              </div>
            `).join('')}
            ${!upcomingMocks.length && !pendingPlanner.length ? `<div class="empty-state">All clear. Use <strong>Plan My Day</strong> to schedule tasks.</div>` : ''}
          </div>
        </section>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-open-ch]').forEach((el) => {
    el.onclick = () => {
      const [subject, ...rest] = el.dataset.openCh.split('::');
      ctx.openChapter(subject, rest.join('::'));
    };
  });

  container.querySelectorAll('[data-jump-sub]').forEach((el) => {
    el.onclick = () => ctx.openSubject(el.dataset.jumpSub);
  });

  container.querySelectorAll('[data-nav]').forEach((el) => {
    el.onclick = () => ctx.navigate(el.dataset.nav);
  });

  container.querySelectorAll('[data-add-focus]').forEach((el) => {
    el.onclick = () => {
      const rec = focusTasks[Number(el.dataset.addFocus)];
      if (!rec) return;
      store.state.plannerTasks.push({
        id: uid('task'),
        title: rec.title,
        subject: rec.subject === 'All Subjects' ? '' : rec.subject,
        chapter: rec.chapter || '',
        priority: rec.priority || 'medium',
        date: todayISO(),
        duration: rec.duration || 40,
        done: false,
        reason: rec.reason
      });
      store.commit();
      ctx.toast('Added to today\'s planner');
    };
  });

  container.querySelectorAll('[data-done-task]').forEach((el) => {
    el.onclick = () => {
      const task = store.state.plannerTasks.find((x) => x.id === el.dataset.doneTask);
      if (!task) return;
      task.done = true;
      store.touchStudyDay();
      store.commit();
      ctx.toast('Task completed');
    };
  });

  container.querySelector('#ovOpenTimer').onclick = () => ctx.openTimerModal();
  container.querySelector('#ovPlanDay').onclick = () => {
    ctx.navigate('planner', { openPlanMyDay: true });
  };
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function examBannerText(examDate) {
  if (!examDate) return 'Set your exam date in Settings';
  const days = diffDaysISO(examDate, todayISO());
  if (days > 0) return `${days} days until CUET (${formatDate(examDate)})`;
  if (days === 0) return 'Exam day — stay calm and focused';
  return `Target date ${formatDate(examDate)}`;
}
