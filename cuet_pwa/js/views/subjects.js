import { SUBJECT_META, SUBJECT_ORDER } from '../syllabus.js';
import {
  store, esc, clampInt, formatDate, formatShortDate, formatMinutes, todayISO
} from '../store.js';

export function renderSubjects(container, ctx, viewState) {
  if (viewState.chapter) {
    renderChapterDetail(container, ctx, viewState.subject || SUBJECT_ORDER[0], viewState.chapter);
    return;
  }

  const activeSub = viewState.subject || 'Accountancy';
  const statusFilter = viewState.statusFilter || 'all';
  const strengthFilter = viewState.strengthFilter || 'all';
  const favOnly = !!viewState.favOnly;
  const sortBy = viewState.sortBy || 'order';
  const query = (viewState.search || '').trim().toLowerCase();

  const recentChapters = store.allChapterEntries()
    .filter((e) => e.data.lastStudied)
    .sort((a, b) => b.data.lastStudied.localeCompare(a.data.lastStudied))
    .slice(0, 4);

  const subChapters = store.getSubjectChapters(activeSub).map((chapter, idx) => ({
    idx,
    subject: activeSub,
    chapter,
    data: store.getChapter(activeSub, chapter),
    pct: store.chapterPercent(store.getChapter(activeSub, chapter))
  }));

  let filtered = subChapters.filter((item) => {
    if (query && !item.chapter.toLowerCase().includes(query)) return false;
    if (statusFilter === 'todo' && item.pct !== 0) return false;
    if (statusFilter === 'doing' && !(item.pct > 0 && item.pct < 100)) return false;
    if (statusFilter === 'done' && item.pct !== 100) return false;
    if (strengthFilter !== 'all' && item.data.strength !== strengthFilter) return false;
    if (favOnly && !item.data.favourite) return false;
    return true;
  });

  if (sortBy === 'progress-desc') filtered.sort((a, b) => b.pct - a.pct || a.idx - b.idx);
  else if (sortBy === 'progress-asc') filtered.sort((a, b) => a.pct - b.pct || a.idx - b.idx);
  else if (sortBy === 'recent') filtered.sort((a, b) => (b.data.lastStudied || '').localeCompare(a.data.lastStudied || '') || a.idx - b.idx);

  const meta = SUBJECT_META[activeSub];

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>My Subjects</h2>
          <p>Select a subject to manage chapters, lectures, sheets, PYQs, NCERT and revisions.</p>
        </div>
        <button class="btn btn-primary" id="addChapterBtn">＋ Add Custom Chapter</button>
      </div>

      <div class="grid-4">
        ${SUBJECT_ORDER.map((sub) => {
          const st = store.subjectStats(sub);
          const m = SUBJECT_META[sub];
          const isActive = sub === activeSub;
          return `
            <div class="subject-card ${isActive ? 'active' : ''}" data-select-sub="${esc(sub)}"
                 style="${isActive ? `border-color:${m.color}` : ''}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <div class="subject-code" style="background:${m.soft};color:${m.color}">${m.code}</div>
                <span class="tnum" style="font-weight:700;font-size:15px;color:${m.color}">${st.pct}%</span>
              </div>
              <div>
                <div style="font-weight:650;font-size:14.5px">${esc(sub)}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px" class="tnum">
                  ${st.completed} done · ${st.remaining} left · ${formatMinutes(st.studyMinutes)}
                </div>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${st.pct}%;background:${m.color}"></div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:11px">
                <span class="tag tag-strong tnum">${st.strong} strong</span>
                <span class="tag tag-weak tnum">${st.weak} weak</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${recentChapters.length ? `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-size:12px;color:var(--muted);font-weight:600">Recent:</span>
          ${recentChapters.map((r) => `
            <button class="pill" data-open-ch="${esc(r.subject)}::${esc(r.chapter)}">
              <span class="sub-dot" style="background:${SUBJECT_META[r.subject]?.color};margin-right:4px"></span>
              ${esc(r.chapter)}
            </button>
          `).join('')}
        </div>
      ` : ''}

      <section class="panel">
        <div class="panel-head" style="flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:10px">
            <div class="subject-code" style="background:${meta.soft};color:${meta.color}">${meta.code}</div>
            <div>
              <h3 class="panel-title">${esc(activeSub)}</h3>
              <p class="panel-sub">${esc(meta.description)} · ${filtered.length} of ${subChapters.length} chapters shown</p>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input class="input" id="chSearchInput" placeholder="Search in ${esc(activeSub)}…" value="${esc(viewState.search || '')}" style="width:210px">
            <select class="select" id="chSortSelect" style="width:auto">
              <option value="order" ${sortBy === 'order' ? 'selected' : ''}>Original order</option>
              <option value="progress-desc" ${sortBy === 'progress-desc' ? 'selected' : ''}>Progress (High → Low)</option>
              <option value="progress-asc" ${sortBy === 'progress-asc' ? 'selected' : ''}>Progress (Low → High)</option>
              <option value="recent" ${sortBy === 'recent' ? 'selected' : ''}>Recently studied</option>
            </select>
          </div>
        </div>

        <div style="padding:10px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;background:var(--surface-hover)">
          <div class="pill-bar">
            ${[['all', 'All'], ['todo', 'Not started'], ['doing', 'In progress'], ['done', 'Completed']].map(([k, l]) =>
              `<button class="pill ${statusFilter === k ? 'active' : ''}" data-status-f="${k}">${l}</button>`
            ).join('')}
          </div>
          <div class="pill-bar">
            ${[['all', 'All strengths'], ['weak', 'Weak'], ['average', 'Average'], ['strong', 'Strong']].map(([k, l]) =>
              `<button class="pill ${strengthFilter === k ? 'active' : ''}" data-str-f="${k}">${l}</button>`
            ).join('')}
            <button class="pill ${favOnly ? 'active' : ''}" id="favFilterBtn">★ Favourites</button>
          </div>
        </div>

        <div>
          ${filtered.length ? filtered.map((item) => {
            const d = item.data;
            const strengthTag = `<span class="tag tag-${d.strength}">${cap(d.strength)}</span>`;
            const revTotal = d.r1 + d.r2;
            return `
              <div class="list-row clickable" data-open-ch="${esc(item.subject)}::${esc(item.chapter)}">
                <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1">
                  <button class="icon-btn" data-toggle-fav="${esc(item.chapter)}" title="Toggle favourite" style="color:${d.favourite ? 'var(--amber)' : 'var(--muted-2)'}">
                    ${d.favourite ? '★' : '☆'}
                  </button>
                  <div class="list-main">
                    <div class="list-title">${esc(item.chapter)}</div>
                    <div class="list-sub tnum">
                      Lec ${d.lecture.mode === 'done' ? (d.lecture.done ? '✓' : '—') : `${d.lecture.done}/${d.lecture.total}`}
                      · Sheets ${d.sheet.mode === 'done' ? (d.sheet.done ? '✓' : '—') : `${d.sheet.done}/${d.sheet.total}`}
                      · PYQ ${d.pyq ? '✓' : '—'}
                      · NCERT ${d.ncert ? '✓' : '—'}
                      · Rev ${revTotal}
                      ${d.studyMinutes ? ` · ${formatMinutes(d.studyMinutes)}` : ''}
                    </div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:12px;flex-shrink:0">
                  ${strengthTag}
                  <div style="width:74px">
                    <div style="font-size:12px;font-weight:650;text-align:right" class="tnum">${item.pct}%</div>
                    <div class="progress-track" style="margin-top:3px">
                      <div class="progress-fill" style="width:${item.pct}%;background:${meta.color}"></div>
                    </div>
                  </div>
                  <span style="color:var(--muted-2)">›</span>
                </div>
              </div>
            `;
          }).join('') : `<div class="empty-state"><strong>No chapters match these filters</strong>Try clearing your search or filter selection.</div>`}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-select-sub]').forEach((el) => {
    el.onclick = () => ctx.setViewState({ subject: el.dataset.selectSub, chapter: null });
  });

  container.querySelectorAll('[data-status-f]').forEach((el) => {
    el.onclick = () => ctx.setViewState({ statusFilter: el.dataset.statusF });
  });

  container.querySelectorAll('[data-str-f]').forEach((el) => {
    el.onclick = () => ctx.setViewState({ strengthFilter: el.dataset.strF });
  });

  container.querySelector('#favFilterBtn').onclick = () => {
    ctx.setViewState({ favOnly: !favOnly });
  };

  const searchInput = container.querySelector('#chSearchInput');
  searchInput.oninput = (e) => {
    ctx.setViewState({ search: e.target.value }, { preserveFocusId: 'chSearchInput', cursor: e.target.selectionStart });
  };

  container.querySelector('#chSortSelect').onchange = (e) => {
    ctx.setViewState({ sortBy: e.target.value });
  };

  container.querySelectorAll('[data-toggle-fav]').forEach((el) => {
    el.onclick = (e) => {
      e.stopPropagation();
      const ch = el.dataset.toggleFav;
      const d = store.getChapter(activeSub, ch);
      d.favourite = !d.favourite;
      store.commit();
    };
  });

  container.querySelectorAll('[data-open-ch]').forEach((el) => {
    el.onclick = () => {
      const [sub, ...rest] = el.dataset.openCh.split('::');
      ctx.openChapter(sub, rest.join('::'));
    };
  });

  container.querySelector('#addChapterBtn').onclick = () => ctx.openAddChapterModal(activeSub);
}

function renderChapterDetail(container, ctx, subject, chapter) {
  const d = store.getChapter(subject, chapter);
  const pct = store.chapterPercent(d);
  const meta = SUBJECT_META[subject] || { color: 'var(--accent)', soft: 'var(--accent-soft)' };
  const isCustom = store.isCustomChapter(subject, chapter);
  const chapterSessions = store.state.studySessions.filter(
    (s) => s.subject === subject && s.chapter === chapter
  );
  const defaultYears = ['2022', '2023', '2024', '2025', '2026'];
  const allYears = [...new Set([...defaultYears, ...(d.pyqYears || [])])].sort();

  container.innerHTML = `
    <div class="stack-lg">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <button class="btn" id="chBackBtn">← Back to ${esc(subject)}</button>
          <span class="tag" style="background:${meta.soft};color:${meta.color}">${esc(subject)}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="chFavBtn">${d.favourite ? '★ Favourited' : '☆ Favourite'}</button>
          <button class="btn btn-soft" id="chTimerBtn">Start Focus Timer</button>
          ${isCustom ? `<button class="btn btn-danger" id="chDeleteBtn">Delete Chapter</button>` : ''}
        </div>
      </div>

      <section class="panel panel-pad">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap">
          <div style="flex:1;min-width:220px">
            <h2 style="margin:0;font-size:21px;font-weight:650;letter-spacing:-0.02em">${esc(chapter)}</h2>
            <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:12.5px;color:var(--muted)">
              <span>Last studied: <strong style="color:var(--ink)">${d.lastStudied ? formatDate(d.lastStudied) : 'Not yet'}</strong></span>
              <span>Logged study time: <strong style="color:var(--ink)" class="tnum">${formatMinutes(d.studyMinutes)}</strong></span>
              <span>Next revision: <strong style="color:var(--ink)">${d.nextRevisionDate ? formatShortDate(d.nextRevisionDate) : 'Not scheduled'}</strong></span>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:12px;color:var(--muted);font-weight:550">Strength</span>
            <div class="segmented" id="strengthSeg">
              ${['weak', 'average', 'strong'].map((st) => `
                <button class="seg-btn ${d.strength === st ? 'active' : ''}" data-set-strength="${st}">${cap(st)}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <div style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px">
            <span style="color:var(--muted);font-weight:550">Overall Chapter Completion</span>
            <strong class="tnum" id="chPctLabel" style="color:${meta.color}">${pct}%</strong>
          </div>
          <div class="progress-track" style="height:8px">
            <div class="progress-fill" id="chPctBar" style="width:${pct}%;background:${meta.color}"></div>
          </div>
        </div>
      </section>

      <div class="tracker-grid">
        ${renderCountOrDoneBox('Lectures', 'lecture', d.lecture)}
        ${renderCountOrDoneBox('Chapter Tests', 'test', d.test)}
        ${renderCountOrDoneBox('Practice Sheets', 'sheet', d.sheet)}

        <div class="tracker-box">
          <div class="tracker-box-head">
            <span class="tracker-box-title">PYQs & NCERT</span>
          </div>
          <div class="stack-sm">
            <label class="check-row">
              <input type="checkbox" data-bool="pyq" ${d.pyq ? 'checked' : ''}>
              <span>PYQs completed</span>
            </label>
            <label class="check-row">
              <input type="checkbox" data-bool="ncert" ${d.ncert ? 'checked' : ''}>
              <span>NCERT completed</span>
            </label>
            <div style="margin-top:6px">
              <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">Year-wise PYQ records</div>
              <div class="pill-bar">
                ${allYears.map((yr) => {
                  const on = (d.pyqYears || []).includes(yr);
                  return `<button class="pill ${on ? 'active' : ''}" data-pyq-year="${esc(yr)}">${esc(yr)}</button>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>

      <section class="panel panel-pad">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <h3 class="panel-title">Revision Tracker & Spaced Schedule</h3>
            <p class="panel-sub">Incrementing records today's date and updates your next spaced-revision date.</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <label style="font-size:12px;color:var(--muted)">Next revision</label>
            <input type="date" class="input" id="chNextRevDate" value="${esc(d.nextRevisionDate || '')}" style="width:auto;padding:5px 8px;font-size:12.5px">
          </div>
        </div>

        <div class="grid-2">
          <div class="tracker-box">
            <div class="tracker-box-head">
              <span class="tracker-box-title">Revision 1</span>
              <strong class="tnum">${d.r1} logged</strong>
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn btn-sm" data-rev-slot="r1" data-delta="-1">− 1</button>
              <button class="btn btn-sm btn-primary" data-rev-slot="r1" data-delta="1">+1 Revision</button>
            </div>
          </div>
          <div class="tracker-box">
            <div class="tracker-box-head">
              <span class="tracker-box-title">Revision 2</span>
              <strong class="tnum">${d.r2} logged</strong>
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn btn-sm" data-rev-slot="r2" data-delta="-1">− 1</button>
              <button class="btn btn-sm btn-primary" data-rev-slot="r2" data-delta="1">+1 Revision</button>
            </div>
          </div>
        </div>

        ${d.revisionHistory.length ? `
          <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px">
            <div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:6px">Revision History</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${d.revisionHistory.slice(0, 10).map((rh) => `
                <span class="tag">${rh.slot === 'r2' ? 'Rev 2' : 'Rev 1'} · ${formatShortDate(rh.date)}${rh.note ? ` — ${esc(rh.note)}` : ''}</span>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </section>

      <section class="panel panel-pad">
        <div style="margin-bottom:12px">
          <h3 class="panel-title">Personal Chapter Notes</h3>
          <p class="panel-sub">Auto-saved as you type. Organize key concepts, formulas, tough questions and mistakes.</p>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label class="field-label">Important Concepts (Markdown / text)</label>
            <textarea class="textarea" data-note-field="concepts" placeholder="Key definitions, principles, summaries…">${esc(d.notes.concepts)}</textarea>
          </div>
          <div class="field-group">
            <label class="field-label">Formulas & Frameworks</label>
            <textarea class="textarea" data-note-field="formulas" placeholder="Ratios, equations, diagrams, acronyms…">${esc(d.notes.formulas)}</textarea>
          </div>
          <div class="field-group">
            <label class="field-label">Difficult Questions</label>
            <textarea class="textarea" data-note-field="questions" placeholder="Tricky NCERT/PYQ examples to revisit…">${esc(d.notes.questions)}</textarea>
          </div>
          <div class="field-group">
            <label class="field-label">Mistakes to Avoid</label>
            <textarea class="textarea" data-note-field="mistakes" placeholder="Common traps, sign errors, exceptions…">${esc(d.notes.mistakes)}</textarea>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Chapter Study Sessions</h3>
            <p class="panel-sub">Log time spent on this chapter or use the Focus Timer.</p>
          </div>
        </div>
        <div class="panel-pad" style="border-bottom:1px solid var(--border);display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input type="number" min="1" max="600" class="input" id="sessMinInput" placeholder="Minutes (e.g. 45)" style="width:150px">
          <input type="text" class="input" id="sessNoteInput" placeholder="What did you cover?" style="flex:1;min-width:180px">
          <button class="btn btn-primary" id="logSessBtn">Log Session</button>
        </div>
        <div>
          ${chapterSessions.length ? chapterSessions.slice(0, 8).map((s) => `
            <div class="list-row">
              <div class="list-main">
                <div class="list-title tnum">${formatMinutes(s.minutes)} · ${formatShortDate(s.date)}</div>
                <div class="list-sub">${s.note ? esc(s.note) : (s.source === 'timer' ? 'Focus timer session' : 'Study session')}</div>
              </div>
              <button class="btn btn-sm btn-ghost" data-del-sess="${esc(s.id)}">Remove</button>
            </div>
          `).join('') : `<div class="empty-state">No study sessions logged for this chapter yet.</div>`}
        </div>
      </section>
    </div>
  `;

  container.querySelector('#chBackBtn').onclick = () => ctx.closeChapter();

  container.querySelector('#chFavBtn').onclick = () => {
    d.favourite = !d.favourite;
    store.commit();
  };

  container.querySelector('#chTimerBtn').onclick = () => {
    ctx.openTimerModal(subject, chapter);
  };

  const delBtn = container.querySelector('#chDeleteBtn');
  if (delBtn) {
    delBtn.onclick = () => {
      if (!confirm(`Delete custom chapter "${chapter}"? Your notes and progress for it will be removed.`)) return;
      store.deleteCustomChapter(subject, chapter);
      ctx.closeChapter();
      ctx.toast('Custom chapter deleted');
    };
  }

  container.querySelectorAll('[data-set-strength]').forEach((btn) => {
    btn.onclick = () => {
      d.strength = btn.dataset.setStrength;
      store.touchChapter(subject, chapter);
      store.commit();
    };
  });

  container.querySelectorAll('[data-toggle-mode]').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.toggleMode;
      const t = d[k];
      t.mode = t.mode === 'count' ? 'done' : 'count';
      if (t.mode === 'done') t.done = t.total > 0 && t.done >= t.total ? 1 : 0;
      store.touchChapter(subject, chapter);
      store.commit();
    };
  });

  container.querySelectorAll('[data-check-task]').forEach((cb) => {
    cb.onchange = () => {
      d[cb.dataset.checkTask].done = cb.checked ? 1 : 0;
      store.touchChapter(subject, chapter);
      store.commit();
    };
  });

  const refreshLivePct = () => {
    const p = store.chapterPercent(d);
    const lbl = container.querySelector('#chPctLabel');
    const bar = container.querySelector('#chPctBar');
    if (lbl) lbl.textContent = p + '%';
    if (bar) bar.style.width = p + '%';
  };

  container.querySelectorAll('[data-num-task]').forEach((inp) => {
    inp.oninput = () => {
      d[inp.dataset.numTask][inp.dataset.numField] = clampInt(inp.value);
      store.touchChapter(subject, chapter);
      store.commit(true);
      refreshLivePct();
    };
    inp.onchange = () => {
      inp.value = clampInt(inp.value);
      store.commit();
    };
  });

  container.querySelectorAll('[data-bool]').forEach((cb) => {
    cb.onchange = () => {
      d[cb.dataset.bool] = cb.checked;
      store.touchChapter(subject, chapter);
      store.commit();
    };
  });

  container.querySelectorAll('[data-pyq-year]').forEach((btn) => {
    btn.onclick = () => {
      const yr = btn.dataset.pyqYear;
      d.pyqYears ||= [];
      if (d.pyqYears.includes(yr)) {
        d.pyqYears = d.pyqYears.filter((y) => y !== yr);
      } else {
        d.pyqYears.push(yr);
        d.pyq = true;
      }
      store.touchChapter(subject, chapter);
      store.commit();
    };
  });

  container.querySelectorAll('[data-rev-slot]').forEach((btn) => {
    btn.onclick = () => {
      const delta = Number(btn.dataset.delta);
      store.recordRevision(subject, chapter, btn.dataset.revSlot, delta);
      ctx.toast(delta > 0 ? 'Revision recorded & next date scheduled' : 'Revision count updated');
    };
  });

  container.querySelector('#chNextRevDate').onchange = (e) => {
    store.scheduleChapterRevision(subject, chapter, e.target.value);
    ctx.toast('Revision date updated');
  };

  container.querySelectorAll('[data-note-field]').forEach((ta) => {
    ta.oninput = () => {
      d.notes[ta.dataset.noteField] = ta.value;
      store.touchChapter(subject, chapter);
      store.commit(true);
    };
  });

  container.querySelector('#logSessBtn').onclick = () => {
    const min = clampInt(container.querySelector('#sessMinInput').value);
    const note = container.querySelector('#sessNoteInput').value;
    if (!min) return ctx.toast('Enter study duration in minutes');
    store.logStudySession({ subject, chapter, minutes: min, date: todayISO(), note, source: 'manual' });
    ctx.toast(`Logged ${min}m study session`);
  };

  container.querySelectorAll('[data-del-sess]').forEach((btn) => {
    btn.onclick = () => {
      store.deleteStudySession(btn.dataset.delSess);
      ctx.toast('Session removed');
    };
  });
}

function renderCountOrDoneBox(title, key, obj) {
  return `
    <div class="tracker-box">
      <div class="tracker-box-head">
        <span class="tracker-box-title">${title}</span>
        <button class="btn btn-sm btn-ghost" data-toggle-mode="${key}">
          ${obj.mode === 'done' ? 'Use numbers' : 'Use Done toggle'}
        </button>
      </div>
      ${obj.mode === 'done'
        ? `<label class="check-row">
            <input type="checkbox" data-check-task="${key}" ${obj.done ? 'checked' : ''}>
            <span>Marked as completed</span>
          </label>`
        : `<div class="num-pair">
            <input type="number" inputmode="numeric" min="0" value="${obj.done}" data-num-task="${key}" data-num-field="done" aria-label="${title} completed">
            <span style="color:var(--muted)">/</span>
            <input type="number" inputmode="numeric" min="0" value="${obj.total}" data-num-task="${key}" data-num-field="total" aria-label="${title} total">
            <span style="font-size:12px;color:var(--muted)">completed / total</span>
          </div>`
      }
    </div>
  `;
}

function cap(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
