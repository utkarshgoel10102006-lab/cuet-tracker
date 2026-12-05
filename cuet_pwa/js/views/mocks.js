import { SUBJECT_META, SUBJECT_ORDER } from '../syllabus.js';
import { lineChartSVG } from '../charts.js';
import {
  store, esc, todayISO, formatShortDate, clampFloat, clampInt, uid
} from '../store.js';

export function computeMockMetrics(m) {
  const total = Number(m.totalMarks) || 0;
  const obtained = Number(m.marksObtained) || 0;
  const attempted = Number(m.attempted) || 0;
  const correct = Number(m.correct) || 0;
  const incorrect = Number(m.incorrect) || 0;
  const pct = total > 0 ? Math.round((obtained / total) * 1000) / 10 : 0;
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 1000) / 10 : 0;
  const incorrectRate = attempted > 0 ? Math.round((incorrect / attempted) * 1000) / 10 : 0;
  return { pct, accuracy, incorrectRate };
}

export function renderMocks(container, ctx) {
  const mocks = [...store.state.mockTests].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const completed = mocks.filter((m) => m.status !== 'upcoming');
  const upcoming = mocks.filter((m) => m.status === 'upcoming');

  const chronological = [...completed].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const pcts = chronological.map((m) => ({ m, ...computeMockMetrics(m) }));

  const bestScore = pcts.length ? Math.max(...pcts.map((x) => x.pct)) : 0;
  const avgScore = pcts.length ? Math.round((pcts.reduce((n, x) => n + x.pct, 0) / pcts.length) * 10) / 10 : 0;
  const latest = pcts.length ? pcts[pcts.length - 1] : null;
  const prev = pcts.length > 1 ? pcts[pcts.length - 2] : null;
  const improvement = latest && prev ? Math.round((latest.pct - prev.pct) * 10) / 10 : null;

  // Subject-wise breakdown
  const bySubject = {};
  for (const item of pcts) {
    const sub = item.m.subject || 'Full Mock';
    bySubject[sub] ||= [];
    bySubject[sub].push(item.pct);
  }
  const subjectAverages = Object.entries(bySubject).map(([subject, arr]) => ({
    subject,
    count: arr.length,
    avg: Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10
  })).sort((a, b) => a.avg - b.avg);

  const chartPoints = pcts.map((x) => ({
    label: `${x.m.name} (${formatShortDate(x.m.date)})`,
    shortLabel: formatShortDate(x.m.date),
    value: x.pct
  }));

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Mock Tests & Analysis</h2>
          <p>Log scores, accuracy, negative-marking rate and lessons learned across full and subject mocks.</p>
        </div>
        <button class="btn btn-primary" id="addMockBtn">＋ Add Mock Test</button>
      </div>

      <div class="metric-strip" style="grid-template-columns:repeat(4,1fr)">
        <div class="metric-cell">
          <div class="metric-label">Best Score</div>
          <div class="metric-val">${bestScore}%</div>
          <div class="metric-meta tnum">${completed.length} completed tests</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Average Score</div>
          <div class="metric-val">${avgScore}%</div>
          <div class="metric-meta">Across all logged mocks</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Latest Score</div>
          <div class="metric-val">${latest ? latest.pct + '%' : '—'}</div>
          <div class="metric-meta tnum">${latest ? `Accuracy ${latest.accuracy}%` : 'No completed mock yet'}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Score Trend</div>
          <div class="metric-val" style="color:${improvement > 0 ? 'var(--success)' : improvement < 0 ? 'var(--danger)' : 'var(--ink)'}">
            ${improvement === null ? '—' : `${improvement > 0 ? '+' : ''}${improvement}%`}
          </div>
          <div class="metric-meta">vs previous mock</div>
        </div>
      </div>

      <div class="grid-2">
        <section class="panel panel-pad">
          <div style="margin-bottom:10px">
            <h3 class="panel-title">Score History Trend</h3>
            <p class="panel-sub">Percentage progression over completed mock tests</p>
          </div>
          ${lineChartSVG(chartPoints, { height: 190, unit: '%', maxY: 100 })}
        </section>

        <section class="panel panel-pad">
          <div style="margin-bottom:10px">
            <h3 class="panel-title">Subject-wise Mock Performance</h3>
            <p class="panel-sub">Sorted from lowest to highest average to spotlight weak areas</p>
          </div>
          ${subjectAverages.length ? `
            <div class="stack-sm">
              ${subjectAverages.map((sa) => `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
                    <span style="font-weight:550">
                      <span class="sub-dot" style="background:${SUBJECT_META[sa.subject]?.color || 'var(--accent)'};margin-right:6px"></span>
                      ${esc(sa.subject)} <span style="color:var(--muted);font-weight:400">(${sa.count})</span>
                    </span>
                    <strong class="tnum">${sa.avg}%</strong>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${sa.avg}%;background:${SUBJECT_META[sa.subject]?.color || 'var(--accent)'}"></div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<div class="empty-state">Complete a mock test to view subject performance.</div>`}
        </section>
      </div>

      ${upcoming.length ? `
        <section class="panel">
          <div class="panel-head"><h3 class="panel-title">Upcoming Mock Tests</h3></div>
          <div>
            ${upcoming.map((m) => `
              <div class="list-row">
                <div class="list-main">
                  <div class="list-title">${esc(m.name)}</div>
                  <div class="list-sub">${esc(m.subject)} · Scheduled ${formatShortDate(m.date)} · ${m.totalMarks || 200} marks</div>
                </div>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-sm btn-primary" data-edit-mock="${esc(m.id)}">Enter Score</button>
                  <button class="btn btn-sm btn-ghost" data-del-mock="${esc(m.id)}">Delete</button>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      ` : ''}

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Test Records & Mistakes Log</h3>
            <p class="panel-sub">Click Edit to update any test or record lessons learned</p>
          </div>
        </div>
        ${completed.length ? `
          <div class="table-wrap">
            <table class="clean-table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Score</th>
                  <th>%</th>
                  <th>Accuracy</th>
                  <th>Incorrect Rate</th>
                  <th>Time</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${completed.map((m) => {
                  const met = computeMockMetrics(m);
                  return `
                    <tr>
                      <td>
                        <strong>${esc(m.name)}</strong>
                        ${m.lessons ? `<div style="font-size:11.5px;color:var(--muted);margin-top:2px">${esc(m.lessons)}</div>` : ''}
                      </td>
                      <td>${esc(m.subject)}</td>
                      <td class="tnum">${formatShortDate(m.date)}</td>
                      <td class="tnum">${m.marksObtained}/${m.totalMarks}</td>
                      <td class="tnum"><strong>${met.pct}%</strong></td>
                      <td class="tnum">${met.accuracy}%</td>
                      <td class="tnum">${met.incorrectRate}%</td>
                      <td class="tnum">${m.timeTaken ? m.timeTaken + 'm' : '—'}</td>
                      <td style="white-space:nowrap">
                        <button class="btn btn-sm" data-edit-mock="${esc(m.id)}">Edit</button>
                        <button class="btn btn-sm btn-ghost" data-del-mock="${esc(m.id)}">Delete</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state"><strong>No completed mock tests logged yet</strong>Click <strong>Add Mock Test</strong> to record your first score or schedule an upcoming test.</div>`}
      </section>
    </div>
  `;

  container.querySelector('#addMockBtn').onclick = () => openMockModal(ctx, null);
  container.querySelectorAll('[data-edit-mock]').forEach((btn) => {
    btn.onclick = () => {
      const m = store.state.mockTests.find((x) => x.id === btn.dataset.editMock);
      if (m) openMockModal(ctx, m);
    };
  });
  container.querySelectorAll('[data-del-mock]').forEach((btn) => {
    btn.onclick = () => {
      if (!confirm('Delete this mock test record?')) return;
      store.state.mockTests = store.state.mockTests.filter((x) => x.id !== btn.dataset.delMock);
      store.commit();
      ctx.toast('Mock test deleted');
    };
  });
}

function openMockModal(ctx, existing) {
  const m = existing || {
    name: '',
    date: todayISO(),
    subject: 'Full Mock',
    status: 'completed',
    totalMarks: 200,
    marksObtained: 0,
    attempted: 0,
    correct: 0,
    incorrect: 0,
    unattempted: 0,
    timeTaken: 45,
    lessons: ''
  };

  ctx.openModal(`
    <h3>${existing ? 'Edit Mock Test' : 'Add Mock Test'}</h3>
    <div class="stack-sm" style="margin-top:12px">
      <div class="grid-2">
        <div class="field-group">
          <label class="field-label">Test name</label>
          <input class="input" id="mkName" value="${esc(m.name)}" placeholder="e.g. NTA Mock #4">
        </div>
        <div class="field-group">
          <label class="field-label">Status</label>
          <select class="select" id="mkStatus">
            <option value="completed" ${m.status !== 'upcoming' ? 'selected' : ''}>Completed</option>
            <option value="upcoming" ${m.status === 'upcoming' ? 'selected' : ''}>Upcoming (scheduled)</option>
          </select>
        </div>
      </div>
      <div class="grid-2">
        <div class="field-group">
          <label class="field-label">Subject</label>
          <select class="select" id="mkSub">
            <option value="Full Mock" ${m.subject === 'Full Mock' ? 'selected' : ''}>Full Mock / Combined</option>
            ${SUBJECT_ORDER.map((s) => `<option value="${esc(s)}" ${m.subject === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Test date</label>
          <input type="date" class="input" id="mkDate" value="${esc(m.date)}">
        </div>
      </div>
      <div class="grid-3">
        <div class="field-group">
          <label class="field-label">Total marks</label>
          <input type="number" class="input" id="mkTotal" value="${m.totalMarks}">
        </div>
        <div class="field-group">
          <label class="field-label">Marks obtained</label>
          <input type="number" step="0.5" class="input" id="mkObt" value="${m.marksObtained}">
        </div>
        <div class="field-group">
          <label class="field-label">Time taken (mins)</label>
          <input type="number" class="input" id="mkTime" value="${m.timeTaken}">
        </div>
      </div>
      <div class="grid-4">
        <div class="field-group">
          <label class="field-label">Attempted</label>
          <input type="number" class="input" id="mkAtt" value="${m.attempted}">
        </div>
        <div class="field-group">
          <label class="field-label">Correct</label>
          <input type="number" class="input" id="mkCor" value="${m.correct}">
        </div>
        <div class="field-group">
          <label class="field-label">Incorrect</label>
          <input type="number" class="input" id="mkInc" value="${m.incorrect}">
        </div>
        <div class="field-group">
          <label class="field-label">Unattempted</label>
          <input type="number" class="input" id="mkUn" value="${m.unattempted}">
        </div>
      </div>
      <div class="field-group">
        <label class="field-label">Mistakes & lessons learned</label>
        <textarea class="textarea" id="mkLessons" placeholder="Silly calculation errors, weak topics to revise…">${esc(m.lessons)}</textarea>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn" data-close-modal>Cancel</button>
      <button class="btn btn-primary" id="mkSaveBtn">Save Record</button>
    </div>
  `, (modal) => {
    modal.querySelector('#mkSaveBtn').onclick = () => {
      const name = modal.querySelector('#mkName').value.trim();
      if (!name) return ctx.toast('Enter a test name');
      const payload = {
        id: existing ? existing.id : uid('mock'),
        name,
        status: modal.querySelector('#mkStatus').value,
        subject: modal.querySelector('#mkSub').value,
        date: modal.querySelector('#mkDate').value || todayISO(),
        totalMarks: clampFloat(modal.querySelector('#mkTotal').value) || 200,
        marksObtained: clampFloat(modal.querySelector('#mkObt').value),
        timeTaken: clampInt(modal.querySelector('#mkTime').value),
        attempted: clampInt(modal.querySelector('#mkAtt').value),
        correct: clampInt(modal.querySelector('#mkCor').value),
        incorrect: clampInt(modal.querySelector('#mkInc').value),
        unattempted: clampInt(modal.querySelector('#mkUn').value),
        lessons: modal.querySelector('#mkLessons').value.trim()
      };
      if (existing) {
        Object.assign(existing, payload);
      } else {
        store.state.mockTests.push(payload);
      }
      if (payload.status === 'completed') store.touchStudyDay(payload.date);
      store.commit();
      ctx.closeModal();
      ctx.toast(existing ? 'Mock test updated' : 'Mock test saved');
    };
  });
}
