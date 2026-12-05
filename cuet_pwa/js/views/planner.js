import { SUBJECT_META, SUBJECT_ORDER } from '../syllabus.js';
import {
  store, esc, todayISO, addDaysISO, formatDate, formatShortDate, uid, clampInt
} from '../store.js';

export function renderPlanner(container, ctx, viewState) {
  const t = todayISO();
  const selectedDate = viewState.plannerDate || t;
  const mode = viewState.plannerMode || 'daily'; // 'daily' | 'weekly'
  const tasks = store.state.plannerTasks;

  const dayTasks = tasks
    .filter((x) => x.date === selectedDate)
    .sort((a, b) => Number(a.done) - Number(b.done) || priorityWeight(b.priority) - priorityWeight(a.priority));

  const doneCount = dayTasks.filter((x) => x.done).length;
  const dayPct = dayTasks.length ? Math.round((doneCount / dayTasks.length) * 100) : 0;

  const weekStart = getWeekMonday(selectedDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Study Planner</h2>
          <p>Plan daily blocks, reschedule flexibly, or generate an explainable study plan.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="planMyDayBtn">✨ Plan My Day</button>
          <button class="btn btn-primary" id="addTaskBtn">＋ Add Task</button>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <div class="segmented">
            <button class="seg-btn ${mode === 'daily' ? 'active' : ''}" data-pmode="daily">Daily Timeline</button>
            <button class="seg-btn ${mode === 'weekly' ? 'active' : ''}" data-pmode="weekly">Weekly Calendar</button>
          </div>
          <input type="date" class="input" id="plannerDatePick" value="${esc(selectedDate)}" style="width:auto">
          <button class="btn btn-sm" id="plannerTodayBtn">Today</button>
        </div>
        <div style="display:flex;align-items:center;gap:10px;min-width:210px">
          <span style="font-size:12.5px;color:var(--muted)" class="tnum">${doneCount}/${dayTasks.length} done (${dayPct}%)</span>
          <div class="progress-track" style="flex:1;min-width:90px">
            <div class="progress-fill" style="width:${dayPct}%"></div>
          </div>
        </div>
      </div>

      ${mode === 'daily' ? `
        <section class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">${selectedDate === t ? 'Today' : formatDate(selectedDate)}</h3>
              <p class="panel-sub">${dayTasks.length} scheduled task${dayTasks.length === 1 ? '' : 's'}</p>
            </div>
          </div>
          <div>
            ${dayTasks.length ? dayTasks.map((task) => {
              const subColor = task.subject && SUBJECT_META[task.subject] ? SUBJECT_META[task.subject].color : 'var(--muted)';
              return `
                <div class="list-row">
                  <div style="display:flex;align-items:flex-start;gap:12px;flex:1;min-width:0">
                    <input type="checkbox" data-toggle-task="${esc(task.id)}" ${task.done ? 'checked' : ''} style="margin-top:3px;width:17px;height:17px;accent-color:var(--accent)">
                    <div class="list-main">
                      <div class="list-title" style="${task.done ? 'text-decoration:line-through;opacity:0.6' : ''}">
                        ${esc(task.title)}
                      </div>
                      <div class="list-sub">
                        ${task.subject ? `<span class="sub-dot" style="background:${subColor};margin-right:5px"></span>${esc(task.subject)}` : 'Custom task'}
                        ${task.chapter ? ` · ${esc(task.chapter)}` : ''}
                        ${task.timeSlot ? ` · ${esc(task.timeSlot)}` : ''}
                        · ${task.duration || 30}m
                        ${task.reason ? ` · <em>${esc(task.reason)}</em>` : ''}
                      </div>
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <span class="tag ${priorityClass(task.priority)}">${cap(task.priority || 'medium')}</span>
                    ${!task.done ? `<button class="btn btn-sm" data-move-tmrw="${esc(task.id)}" title="Reschedule to tomorrow">Tomorrow</button>` : ''}
                    ${task.subject && task.chapter ? `<button class="btn btn-sm btn-soft" data-open-ch="${esc(task.subject)}::${esc(task.chapter)}">Open</button>` : ''}
                    <button class="btn btn-sm btn-ghost" data-del-task="${esc(task.id)}">Delete</button>
                  </div>
                </div>
              `;
            }).join('') : `
              <div class="empty-state">
                <strong>No tasks planned for ${formatShortDate(selectedDate)}</strong>
                Use <strong>Add Task</strong> or <strong>Plan My Day</strong> to build your schedule.
              </div>
            `}
          </div>
        </section>
      ` : `
        <div class="cal-grid">
          ${weekDays.map((day) => {
            const items = tasks.filter((x) => x.date === day);
            const dObj = new Date(day + 'T00:00:00');
            const dayName = dObj.toLocaleDateString(undefined, { weekday: 'short' });
            return `
              <div class="cal-day ${day === t ? 'today' : ''}" data-pick-day="${day}" style="cursor:pointer">
                <div class="cal-day-head">
                  <span>${dayName}</span>
                  <span class="tnum">${dObj.getDate()}</span>
                </div>
                ${items.length ? items.map((x) => `
                  <div class="cal-chip ${x.done ? 'done' : ''}" title="${esc(x.title)}">${esc(x.title)}</div>
                `).join('') : `<span style="font-size:11px;color:var(--muted-2)">—</span>`}
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  container.querySelectorAll('[data-pmode]').forEach((btn) => {
    btn.onclick = () => ctx.setViewState({ plannerMode: btn.dataset.pmode });
  });

  container.querySelector('#plannerDatePick').onchange = (e) => {
    if (e.target.value) ctx.setViewState({ plannerDate: e.target.value });
  };

  container.querySelector('#plannerTodayBtn').onclick = () => {
    ctx.setViewState({ plannerDate: todayISO() });
  };

  container.querySelectorAll('[data-pick-day]').forEach((el) => {
    el.onclick = () => ctx.setViewState({ plannerDate: el.dataset.pickDay, plannerMode: 'daily' });
  });

  container.querySelectorAll('[data-toggle-task]').forEach((cb) => {
    cb.onchange = () => {
      const task = store.state.plannerTasks.find((x) => x.id === cb.dataset.toggleTask);
      if (!task) return;
      task.done = cb.checked;
      if (task.done) store.touchStudyDay();
      store.commit();
    };
  });

  container.querySelectorAll('[data-move-tmrw]').forEach((btn) => {
    btn.onclick = () => {
      const task = store.state.plannerTasks.find((x) => x.id === btn.dataset.moveTmrw);
      if (!task) return;
      task.date = addDaysISO(task.date || todayISO(), 1);
      store.commit();
      ctx.toast('Moved to ' + formatShortDate(task.date));
    };
  });

  container.querySelectorAll('[data-del-task]').forEach((btn) => {
    btn.onclick = () => {
      store.state.plannerTasks = store.state.plannerTasks.filter((x) => x.id !== btn.dataset.delTask);
      store.commit();
      ctx.toast('Task deleted');
    };
  });

  container.querySelectorAll('[data-open-ch]').forEach((btn) => {
    btn.onclick = () => {
      const [sub, ...rest] = btn.dataset.openCh.split('::');
      ctx.openChapter(sub, rest.join('::'));
    };
  });

  container.querySelector('#addTaskBtn').onclick = () => openAddTaskModal(ctx, selectedDate);
  container.querySelector('#planMyDayBtn').onclick = () => openPlanMyDayModal(ctx, selectedDate);

  if (viewState.openPlanMyDay) {
    viewState.openPlanMyDay = false;
    openPlanMyDayModal(ctx, selectedDate);
  }
}

function openAddTaskModal(ctx, defaultDate) {
  const buildChapterOpts = (sub) => {
    if (!sub) return '<option value="">None (Subject-level / custom)</option>';
    return '<option value="">All / General</option>' +
      store.getSubjectChapters(sub).map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  };

  ctx.openModal(`
    <h3>Add Study Task</h3>
    <p class="panel-sub">Link a syllabus chapter or add a custom study task.</p>
    <div class="stack-sm" style="margin-top:12px">
      <div class="field-group">
        <label class="field-label">Task title</label>
        <input class="input" id="mTaskTitle" placeholder="e.g. Solve 30 Cash Flow MCQs">
      </div>
      <div class="grid-2">
        <div class="field-group">
          <label class="field-label">Subject (optional)</label>
          <select class="select" id="mTaskSub">
            <option value="">Custom / General</option>
            ${SUBJECT_ORDER.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Chapter (optional)</label>
          <select class="select" id="mTaskCh">${buildChapterOpts('')}</select>
        </div>
      </div>
      <div class="grid-3">
        <div class="field-group">
          <label class="field-label">Planned date</label>
          <input type="date" class="input" id="mTaskDate" value="${esc(defaultDate)}">
        </div>
        <div class="field-group">
          <label class="field-label">Priority</label>
          <select class="select" id="mTaskPrio">
            <option value="high">High</option>
            <option value="medium" selected>Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Duration (mins)</label>
          <input type="number" class="input" id="mTaskDur" min="5" value="45">
        </div>
      </div>
      <div class="field-group">
        <label class="field-label">Time slot (optional)</label>
        <input class="input" id="mTaskSlot" placeholder="e.g. 09:00 AM">
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn" data-close-modal>Cancel</button>
      <button class="btn btn-primary" id="mTaskSave">Save Task</button>
    </div>
  `, (modal) => {
    const subEl = modal.querySelector('#mTaskSub');
    const chEl = modal.querySelector('#mTaskCh');
    subEl.onchange = () => {
      chEl.innerHTML = buildChapterOpts(subEl.value);
    };
    modal.querySelector('#mTaskSave').onclick = () => {
      const title = modal.querySelector('#mTaskTitle').value.trim();
      if (!title) return ctx.toast('Enter a task title');
      store.state.plannerTasks.push({
        id: uid('task'),
        title,
        subject: subEl.value,
        chapter: chEl.value,
        date: modal.querySelector('#mTaskDate').value || defaultDate,
        priority: modal.querySelector('#mTaskPrio').value,
        duration: clampInt(modal.querySelector('#mTaskDur').value) || 30,
        timeSlot: modal.querySelector('#mTaskSlot').value.trim(),
        done: false
      });
      store.commit();
      ctx.closeModal();
      ctx.toast('Task scheduled');
    };
  });
}

function openPlanMyDayModal(ctx, targetDate) {
  const recs = store.getRecommendations(6);
  ctx.openModal(`
    <h3>Plan My Day — ${formatShortDate(targetDate)}</h3>
    <p class="panel-sub">Select and edit the recommendations you want to add. Nothing is changed without your confirmation.</p>
    <div class="stack-sm" style="margin-top:12px">
      ${recs.map((r, i) => `
        <div style="border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px 12px;display:flex;gap:10px;align-items:flex-start">
          <input type="checkbox" data-rec-idx="${i}" ${i < 3 ? 'checked' : ''} style="margin-top:4px;accent-color:var(--accent)">
          <div style="flex:1;min-width:0">
            <input class="input" data-rec-title="${i}" value="${esc(r.title)}" style="padding:5px 8px;font-size:13px;font-weight:550">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;font-size:11.5px;color:var(--muted)">
              <span>${esc(r.subject)} · ${esc(r.reason)}</span>
              <input type="number" class="input" data-rec-dur="${i}" value="${r.duration}" min="10" style="width:68px;padding:3px 6px;font-size:12px">
            </div>
          </div>
        </div>
      `).join('')}
    </div>
    <div class="modal-actions">
      <button class="btn" data-close-modal>Cancel</button>
      <button class="btn btn-primary" id="confirmPlanBtn">Add Selected Tasks</button>
    </div>
  `, (modal) => {
    modal.querySelector('#confirmPlanBtn').onclick = () => {
      let added = 0;
      recs.forEach((r, i) => {
        const checked = modal.querySelector(`[data-rec-idx="${i}"]`).checked;
        if (!checked) return;
        const title = modal.querySelector(`[data-rec-title="${i}"]`).value.trim() || r.title;
        const duration = clampInt(modal.querySelector(`[data-rec-dur="${i}"]`).value) || r.duration;
        store.state.plannerTasks.push({
          id: uid('task'),
          title,
          subject: r.subject === 'All Subjects' ? '' : r.subject,
          chapter: r.chapter || '',
          date: targetDate,
          priority: r.priority || 'medium',
          duration,
          done: false,
          reason: r.reason
        });
        added++;
      });
      store.commit();
      ctx.closeModal();
      ctx.toast(added ? `Added ${added} tasks to ${formatShortDate(targetDate)}` : 'No tasks selected');
    };
  });
}

function getWeekMonday(iso) {
  const d = new Date(iso + 'T00:00:00');
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1 - day);
  d.setDate(d.getDate() + diff);
  return d.toLocaleDateString('en-CA');
}

function priorityWeight(p) {
  return p === 'high' ? 3 : p === 'low' ? 1 : 2;
}

function priorityClass(p) {
  return p === 'high' ? 'tag-weak' : p === 'low' ? '' : 'tag-average';
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
