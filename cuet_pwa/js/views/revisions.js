import { SUBJECT_META } from '../syllabus.js';
import {
  store, esc, todayISO, addDaysISO, diffDaysISO, formatShortDate
} from '../store.js';

export function renderRevisions(container, ctx, viewState) {
  const t = todayISO();
  const tab = viewState.revTab || 'queue'; // 'queue' | 'calendar' | 'history' | 'counts'
  const intervals = store.state.settings.revisionIntervals || [1, 3, 7, 15, 30];
  const entries = store.allChapterEntries();

  const dueToday = entries.filter((e) => e.data.nextRevisionDate === t);
  const overdue = entries
    .filter((e) => e.data.nextRevisionDate && e.data.nextRevisionDate < t)
    .sort((a, b) => a.data.nextRevisionDate.localeCompare(b.data.nextRevisionDate));
  const upcoming = entries
    .filter((e) => e.data.nextRevisionDate && e.data.nextRevisionDate > t)
    .sort((a, b) => a.data.nextRevisionDate.localeCompare(b.data.nextRevisionDate));

  const allHistory = entries
    .flatMap((e) => (e.data.revisionHistory || []).map((rh) => ({
      ...rh,
      subject: e.subject,
      chapter: e.chapter
    })))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const calDays = Array.from({ length: 14 }, (_, i) => addDaysISO(t, i));

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Revision Centre</h2>
          <p>Spaced revision schedule (${intervals.join(' / ')} days) to keep concepts sharp without overwhelm.</p>
        </div>
        <button class="btn" id="editIntervalsBtn">Customize Intervals</button>
      </div>

      <div class="metric-strip" style="grid-template-columns:repeat(4,1fr)">
        <div class="metric-cell">
          <div class="metric-label">Due Today</div>
          <div class="metric-val">${dueToday.length}</div>
          <div class="metric-meta">Scheduled for today</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Overdue</div>
          <div class="metric-val" style="color:${overdue.length ? 'var(--amber)' : 'var(--ink)'}">${overdue.length}</div>
          <div class="metric-meta">Ready for a quick refresh</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Upcoming</div>
          <div class="metric-val">${upcoming.length}</div>
          <div class="metric-meta">Scheduled ahead</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Revisions Logged</div>
          <div class="metric-val">${allHistory.length}</div>
          <div class="metric-meta">Across all chapters</div>
        </div>
      </div>

      <div class="segmented">
        <button class="seg-btn ${tab === 'queue' ? 'active' : ''}" data-rev-tab="queue">Revision Queue</button>
        <button class="seg-btn ${tab === 'calendar' ? 'active' : ''}" data-rev-tab="calendar">14-Day Calendar</button>
        <button class="seg-btn ${tab === 'history' ? 'active' : ''}" data-rev-tab="history">Revision History</button>
        <button class="seg-btn ${tab === 'counts' ? 'active' : ''}" data-rev-tab="counts">Chapter Counts</button>
      </div>

      ${tab === 'queue' ? `
        <div class="grid-2">
          <section class="panel">
            <div class="panel-head">
              <div>
                <h3 class="panel-title">Due Today & Overdue</h3>
                <p class="panel-sub">Mark revised to log today's date and auto-schedule the next interval.</p>
              </div>
            </div>
            <div>
              ${[...overdue, ...dueToday].length ? [...overdue, ...dueToday].map((e) => {
                const diff = diffDaysISO(t, e.data.nextRevisionDate);
                return `
                  <div class="list-row">
                    <div class="list-main">
                      <div class="list-title">
                        <span class="sub-dot" style="background:${SUBJECT_META[e.subject]?.color};margin-right:6px"></span>
                        ${esc(e.chapter)}
                      </div>
                      <div class="list-sub">
                        ${esc(e.subject)} · R1: ${e.data.r1} · R2: ${e.data.r2}
                        · ${diff > 0 ? `<span style="color:var(--amber);font-weight:600">${diff}d overdue</span>` : 'Due today'}
                      </div>
                    </div>
                    <div style="display:flex;gap:6px;flex-shrink:0">
                      <button class="btn btn-sm btn-primary" data-mark-rev="${esc(e.subject)}::${esc(e.chapter)}">Mark Revised</button>
                      <button class="btn btn-sm" data-open-ch="${esc(e.subject)}::${esc(e.chapter)}">Open</button>
                    </div>
                  </div>
                `;
              }).join('') : `<div class="empty-state"><strong>Nothing overdue or due today</strong>Log a revision inside any chapter or schedule upcoming dates.</div>`}
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <div>
                <h3 class="panel-title">Upcoming Revisions</h3>
                <p class="panel-sub">Next scheduled dates across your syllabus</p>
              </div>
            </div>
            <div>
              ${upcoming.length ? upcoming.slice(0, 14).map((e) => {
                const days = diffDaysISO(e.data.nextRevisionDate, t);
                return `
                  <div class="list-row clickable" data-open-ch="${esc(e.subject)}::${esc(e.chapter)}">
                    <div class="list-main">
                      <div class="list-title">${esc(e.chapter)}</div>
                      <div class="list-sub">${esc(e.subject)} · ${formatShortDate(e.data.nextRevisionDate)}</div>
                    </div>
                    <span class="tag tnum">In ${days}d</span>
                  </div>
                `;
              }).join('') : `<div class="empty-state">No future revisions scheduled yet.</div>`}
            </div>
          </section>
        </div>
      ` : ''}

      ${tab === 'calendar' ? `
        <section class="panel panel-pad">
          <div style="margin-bottom:12px">
            <h3 class="panel-title">Next 14 Days</h3>
            <p class="panel-sub">Chapters scheduled by spaced-revision dates</p>
          </div>
          <div class="cal-grid">
            ${calDays.map((day) => {
              const items = entries.filter((e) => e.data.nextRevisionDate === day);
              const dObj = new Date(day + 'T00:00:00');
              return `
                <div class="cal-day ${day === t ? 'today' : ''}">
                  <div class="cal-day-head">
                    <span>${dObj.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                    <span class="tnum">${dObj.getDate()} ${dObj.toLocaleDateString(undefined, { month: 'short' })}</span>
                  </div>
                  ${items.length ? items.map((x) => `
                    <div class="cal-chip" style="cursor:pointer" data-open-ch="${esc(x.subject)}::${esc(x.chapter)}" title="${esc(x.subject)}: ${esc(x.chapter)}">
                      ${esc(x.chapter)}
                    </div>
                  `).join('') : `<span style="font-size:11px;color:var(--muted-2)">—</span>`}
                </div>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}

      ${tab === 'history' ? `
        <section class="panel">
          <div class="panel-head"><h3 class="panel-title">Revision History</h3></div>
          <div>
            ${allHistory.length ? allHistory.slice(0, 40).map((rh) => `
              <div class="list-row clickable" data-open-ch="${esc(rh.subject)}::${esc(rh.chapter)}">
                <div class="list-main">
                  <div class="list-title">${esc(rh.chapter)}</div>
                  <div class="list-sub">${esc(rh.subject)} · ${rh.slot === 'r2' ? 'Revision 2' : 'Revision 1'}${rh.note ? ` · ${esc(rh.note)}` : ''}</div>
                </div>
                <span class="tag tnum">${formatShortDate(rh.date)}</span>
              </div>
            `).join('') : `<div class="empty-state">No revisions logged yet.</div>`}
          </div>
        </section>
      ` : ''}

      ${tab === 'counts' ? `
        <section class="panel">
          <div class="panel-head"><h3 class="panel-title">Chapter-wise Revision Count</h3></div>
          <div class="table-wrap">
            <table class="clean-table">
              <thead>
                <tr><th>Chapter</th><th>Subject</th><th>Rev 1</th><th>Rev 2</th><th>Total</th><th>Next Date</th><th></th></tr>
              </thead>
              <tbody>
                ${entries.slice().sort((a, b) => (b.data.r1 + b.data.r2) - (a.data.r1 + a.data.r2)).map((e) => `
                  <tr>
                    <td><strong>${esc(e.chapter)}</strong></td>
                    <td>${esc(e.subject)}</td>
                    <td class="tnum">${e.data.r1}</td>
                    <td class="tnum">${e.data.r2}</td>
                    <td class="tnum"><strong>${e.data.r1 + e.data.r2}</strong></td>
                    <td class="tnum">${e.data.nextRevisionDate ? formatShortDate(e.data.nextRevisionDate) : '—'}</td>
                    <td><button class="btn btn-sm" data-mark-rev="${esc(e.subject)}::${esc(e.chapter)}">+1 Rev</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      ` : ''}
    </div>
  `;

  container.querySelectorAll('[data-rev-tab]').forEach((btn) => {
    btn.onclick = () => ctx.setViewState({ revTab: btn.dataset.revTab });
  });

  container.querySelectorAll('[data-mark-rev]').forEach((btn) => {
    btn.onclick = () => {
      const [sub, ...rest] = btn.dataset.markRev.split('::');
      store.recordRevision(sub, rest.join('::'), 'r1', 1);
      ctx.toast('Revision logged & next date scheduled');
    };
  });

  container.querySelectorAll('[data-open-ch]').forEach((el) => {
    el.onclick = () => {
      const [sub, ...rest] = el.dataset.openCh.split('::');
      ctx.openChapter(sub, rest.join('::'));
    };
  });

  container.querySelector('#editIntervalsBtn').onclick = () => {
    ctx.openModal(`
      <h3>Spaced-Revision Intervals</h3>
      <p class="panel-sub">Comma-separated days after each revision (default: 1, 3, 7, 15, 30).</p>
      <div class="field-group" style="margin-top:12px">
        <label class="field-label">Intervals (days)</label>
        <input class="input" id="revIntervalsInput" value="${esc(intervals.join(', '))}">
      </div>
      <div class="modal-actions">
        <button class="btn" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="saveIntervalsBtn">Save Intervals</button>
      </div>
    `, (modal) => {
      modal.querySelector('#saveIntervalsBtn').onclick = () => {
        const nums = modal.querySelector('#revIntervalsInput').value
          .split(',')
          .map((x) => parseInt(x.trim(), 10))
          .filter((n) => Number.isFinite(n) && n > 0);
        if (!nums.length) return ctx.toast('Enter at least one valid positive number');
        store.state.settings.revisionIntervals = nums;
        store.commit();
        ctx.closeModal();
        ctx.toast('Revision intervals updated');
      };
    });
  };
}
