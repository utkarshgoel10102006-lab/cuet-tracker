import { SUBJECT_META, SUBJECT_ORDER } from '../syllabus.js';
import { progressRingSVG, barChartSVG, lineChartSVG } from '../charts.js';
import { computeMockMetrics } from './mocks.js';
import {
  store, esc, todayISO, addDaysISO, formatShortDate, formatMinutes
} from '../store.js';

export function renderAnalytics(container, ctx, viewState) {
  const range = viewState.analyticsRange || '30'; // '7' | '30' | '90' | 'all'
  const reportPeriod = viewState.reportPeriod || 'weekly'; // 'weekly' | 'monthly'
  const t = todayISO();
  const cutoff = range === 'all' ? '0000-00-00' : addDaysISO(t, -(Number(range) - 1));

  const overall = store.overallStats();
  const entries = store.allChapterEntries();
  const subStats = SUBJECT_ORDER.map((s) => store.subjectStats(s));

  // Study time chart buckets
  const sessionsInRange = store.state.studySessions.filter((s) => s.date >= cutoff && s.date <= t);
  const studyBars = buildStudyBars(sessionsInRange, range, t);

  // Mock test trend
  const mocksInRange = store.state.mockTests
    .filter((m) => m.status !== 'upcoming' && m.date >= cutoff)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const mockPoints = mocksInRange.map((m) => ({
    label: `${m.name} (${formatShortDate(m.date)})`,
    shortLabel: formatShortDate(m.date),
    value: computeMockMetrics(m).pct
  }));

  // Strength breakdown
  const weakCount = entries.filter((e) => e.data.strength === 'weak').length;
  const avgCount = entries.filter((e) => e.data.strength === 'average').length;
  const strongCount = entries.filter((e) => e.data.strength === 'strong').length;

  // Consistency heatmap (last 56 days = 8 weeks x 7 days -> 4 rows of 14 cells)
  const heatDays = Array.from({ length: 56 }, (_, i) => {
    const d = addDaysISO(t, -(55 - i));
    const mins = store.state.studySessions
      .filter((s) => s.date === d)
      .reduce((n, s) => n + (s.minutes || 0), 0);
    const active = !!store.state.days[d];
    const level = mins >= 180 ? 4 : mins >= 90 ? 3 : mins >= 30 ? 2 : (active || mins > 0) ? 1 : 0;
    return { date: d, mins, level };
  });

  // Weekly & Monthly report summary
  const rDays = reportPeriod === 'weekly' ? 7 : 30;
  const rCutoff = addDaysISO(t, -(rDays - 1));
  const rSessions = store.state.studySessions.filter((s) => s.date >= rCutoff && s.date <= t);
  const rMinutes = rSessions.reduce((n, s) => n + (s.minutes || 0), 0);
  const rTasksDone = store.state.plannerTasks.filter((p) => p.done && p.date >= rCutoff && p.date <= t).length;
  const rChaptersProgressed = entries.filter((e) => e.data.lastStudied && e.data.lastStudied >= rCutoff).length;
  const rRevisions = entries.reduce(
    (n, e) => n + (e.data.revisionHistory || []).filter((rh) => rh.date >= rCutoff).length,
    0
  );
  const rMocks = store.state.mockTests.filter((m) => m.status !== 'upcoming' && m.date >= rCutoff);
  const rMockAvg = rMocks.length
    ? Math.round((rMocks.reduce((n, m) => n + computeMockMetrics(m).pct, 0) / rMocks.length) * 10) / 10
    : null;
  const rActiveDays = Object.keys(store.state.days).filter((d) => d >= rCutoff && d <= t).length;
  const sortedSubs = [...subStats].sort((a, b) => b.pct - a.pct);
  const strongestSub = sortedSubs[0];
  const weakestSub = sortedSubs[sortedSubs.length - 1];

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Analytics & Reports</h2>
          <p>Meaningful insights across syllabus completion, consistency, revisions and mock tests.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap" class="no-print">
          <div class="segmented">
            ${[['7', '7 Days'], ['30', '30 Days'], ['90', '3 Months'], ['all', 'All Time']].map(([k, l]) =>
              `<button class="seg-btn ${range === k ? 'active' : ''}" data-range="${k}">${l}</button>`
            ).join('')}
          </div>
          <button class="btn" id="dlCsvBtn">Download CSV</button>
          <button class="btn btn-primary" id="printPdfBtn">Export PDF Report</button>
        </div>
      </div>

      <div class="grid-3">
        <section class="panel panel-pad" style="display:flex;align-items:center;gap:18px">
          ${progressRingSVG(overall.overallPct, 108, 9, 'var(--accent)', 'Syllabus')}
          <div>
            <div style="font-size:14px;font-weight:650">Syllabus Completion</div>
            <div style="font-size:12.5px;color:var(--muted);margin-top:4px" class="tnum">
              ${overall.completedChapters} of ${overall.totalChapters} chapters at 100%<br>
              ${overall.sheetsDone} practice sheets · ${overall.revisionsDone} revisions
            </div>
          </div>
        </section>

        <section class="panel panel-pad">
          <div style="font-size:14px;font-weight:650;margin-bottom:10px">Chapter Strength Balance</div>
          <div class="stack-sm">
            ${[
              ['Strong', strongCount, 'var(--accent)'],
              ['Average', avgCount, 'var(--amber)'],
              ['Weak', weakCount, 'var(--danger)']
            ].map(([label, cnt, col]) => {
              const p = entries.length ? Math.round((cnt / entries.length) * 100) : 0;
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:3px">
                    <span>${label}</span>
                    <span class="tnum"><strong>${cnt}</strong> (${p}%)</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${p}%;background:${col}"></div></div>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <section class="panel panel-pad">
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px">
            <span style="font-size:14px;font-weight:650">56-Day Consistency</span>
            <span style="font-size:11.5px;color:var(--muted)" class="tnum">${overall.streak}d streak</span>
          </div>
          <div class="heatmap">
            ${heatDays.map((hd) => `
              <div class="heat-cell" data-level="${hd.level}" title="${hd.date}: ${formatMinutes(hd.mins)}"></div>
            `).join('')}
          </div>
        </section>
      </div>

      <div class="grid-2">
        <section class="panel panel-pad">
          <div style="margin-bottom:10px">
            <h3 class="panel-title">Subject-wise Progress Comparison</h3>
            <p class="panel-sub">Completion percentage across all 4 CUET subjects</p>
          </div>
          ${barChartSVG(subStats.map((st) => ({
            label: st.subject,
            shortLabel: SUBJECT_META[st.subject].code,
            value: st.pct,
            color: SUBJECT_META[st.subject].color
          })), { height: 175, unit: '%' })}
        </section>

        <section class="panel panel-pad">
          <div style="margin-bottom:10px">
            <h3 class="panel-title">Study Time (${range === 'all' ? 'All Time' : `Last ${range} Days`})</h3>
            <p class="panel-sub">Logged minutes from Focus Timer & manual study sessions</p>
          </div>
          ${barChartSVG(studyBars, { height: 175, unit: 'm', emptyText: 'Log focus or manual sessions to chart study time' })}
        </section>
      </div>

      <section class="panel panel-pad">
        <div style="margin-bottom:10px">
          <h3 class="panel-title">Mock Test Score Trend</h3>
          <p class="panel-sub">Percentage across completed mock tests in the selected period</p>
        </div>
        ${lineChartSVG(mockPoints, { height: 185, unit: '%', maxY: 100 })}
      </section>

      <section class="panel panel-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <h3 class="panel-title">${reportPeriod === 'weekly' ? 'Weekly' : 'Monthly'} Preparation Report</h3>
            <p class="panel-sub">${formatShortDate(rCutoff)} – ${formatShortDate(t)} · Printable via Export PDF Report</p>
          </div>
          <div class="segmented no-print">
            <button class="seg-btn ${reportPeriod === 'weekly' ? 'active' : ''}" data-rperiod="weekly">Weekly</button>
            <button class="seg-btn ${reportPeriod === 'monthly' ? 'active' : ''}" data-rperiod="monthly">Monthly</button>
          </div>
        </div>
        <div class="grid-3">
          <div class="tracker-box">
            <div class="metric-label">Study Hours & Consistency</div>
            <div class="metric-val">${formatMinutes(rMinutes)}</div>
            <div class="metric-meta tnum">${rActiveDays} of ${rDays} active days (${Math.round((rActiveDays / rDays) * 100)}%)</div>
          </div>
          <div class="tracker-box">
            <div class="metric-label">Output & Revisions</div>
            <div class="metric-val">${rTasksDone} tasks · ${rRevisions} rev</div>
            <div class="metric-meta tnum">${rChaptersProgressed} chapters touched</div>
          </div>
          <div class="tracker-box">
            <div class="metric-label">Mock Performance & Focus Areas</div>
            <div class="metric-val">${rMockAvg !== null ? rMockAvg + '%' : 'No mocks'}</div>
            <div class="metric-meta">Strongest: ${esc(strongestSub.subject)} · Attention: ${esc(weakestSub.subject)}</div>
          </div>
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-range]').forEach((btn) => {
    btn.onclick = () => ctx.setViewState({ analyticsRange: btn.dataset.range });
  });

  container.querySelectorAll('[data-rperiod]').forEach((btn) => {
    btn.onclick = () => ctx.setViewState({ reportPeriod: btn.dataset.rperiod });
  });

  container.querySelector('#printPdfBtn').onclick = () => window.print();

  container.querySelector('#dlCsvBtn').onclick = () => {
    const rows = [
      ['Subject', 'Chapter', 'Completion %', 'Strength', 'Lectures Done', 'Lectures Total', 'Tests Done', 'Sheets Done', 'PYQ', 'NCERT', 'Rev 1', 'Rev 2', 'Study Minutes', 'Last Studied']
    ];
    for (const e of entries) {
      const d = e.data;
      rows.push([
        e.subject,
        e.chapter,
        store.chapterPercent(d),
        d.strength,
        d.lecture.done,
        d.lecture.total,
        d.test.done,
        d.sheet.done,
        d.pyq ? 'Yes' : 'No',
        d.ncert ? 'Yes' : 'No',
        d.r1,
        d.r2,
        d.studyMinutes || 0,
        d.lastStudied || ''
      ]);
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `butki-prep-report-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    ctx.toast('CSV report downloaded');
  };
}

function buildStudyBars(sessions, range, today) {
  if (range === '7') {
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDaysISO(today, -(6 - i));
      const mins = sessions.filter((s) => s.date === d).reduce((n, s) => n + (s.minutes || 0), 0);
      return { label: d, shortLabel: formatShortDate(d), value: mins, color: 'var(--accent)' };
    });
  }
  const bucketCount = range === '30' ? 10 : 12;
  const spanDays = range === '30' ? 3 : range === '90' ? 8 : 14;
  return Array.from({ length: bucketCount }, (_, idx) => {
    const end = addDaysISO(today, -((bucketCount - 1 - idx) * spanDays));
    const start = addDaysISO(end, -(spanDays - 1));
    const mins = sessions
      .filter((s) => s.date >= start && s.date <= end)
      .reduce((n, s) => n + (s.minutes || 0), 0);
    return { label: `${formatShortDate(start)}–${formatShortDate(end)}`, shortLabel: formatShortDate(end), value: mins, color: 'var(--accent)' };
  });
}
