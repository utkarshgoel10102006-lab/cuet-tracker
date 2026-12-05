import {
  store, esc, ACCENTS, todayISO, clampInt
} from '../store.js';

export function renderSettings(container, ctx) {
  const s = store.state.settings;

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Personal Settings & Backup</h2>
          <p>Customize your study workspace, targets, appearance, revision intervals and local data backups.</p>
        </div>
      </div>

      <div class="grid-2">
        <section class="panel panel-pad stack-md">
          <div>
            <h3 class="panel-title">Study Profile & Targets</h3>
            <p class="panel-sub">Single-user personal preparation settings</p>
          </div>
          <div class="field-group">
            <label class="field-label">Student display name</label>
            <input class="input" id="setStudentName" maxlength="30" value="${esc(s.studentName || 'Butki')}">
          </div>
          <div class="grid-2">
            <div class="field-group">
              <label class="field-label">CUET Exam target date</label>
              <input type="date" class="input" id="setExamDate" value="${esc(s.examDate || '')}">
            </div>
            <div class="field-group">
              <label class="field-label">Daily study target (minutes)</label>
              <input type="number" class="input" id="setDailyTarget" min="15" max="900" value="${s.dailyTargetMinutes || 180}">
            </div>
          </div>
          <div class="field-group">
            <label class="field-label">Preferred study schedule</label>
            <select class="select" id="setSchedule">
              ${['Morning & Evening blocks', 'Early Morning focus', 'Afternoon deep work', 'Late Evening study', 'Flexible'].map((opt) =>
                `<option value="${esc(opt)}" ${s.preferredSchedule === opt ? 'selected' : ''}>${esc(opt)}</option>`
              ).join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Spaced-revision intervals (days, comma-separated)</label>
            <input class="input" id="setIntervals" value="${esc((s.revisionIntervals || [1, 3, 7, 15, 30]).join(', '))}">
          </div>
          <div>
            <button class="btn btn-primary" id="saveProfileSettings">Save Study Preferences</button>
          </div>
        </section>

        <section class="panel panel-pad stack-md">
          <div>
            <h3 class="panel-title">Appearance & Notifications</h3>
            <p class="panel-sub">Tailor theme, accent colour and timer alerts</p>
          </div>
          <div class="field-group">
            <label class="field-label">Theme</label>
            <div class="segmented">
              ${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) =>
                `<button class="seg-btn ${s.theme === k ? 'active' : ''}" data-set-theme="${k}">${l}</button>`
              ).join('')}
            </div>
          </div>
          <div class="field-group">
            <label class="field-label">Accent colour</label>
            <div class="pill-bar">
              ${Object.entries(ACCENTS).map(([k, info]) => `
                <button class="pill ${s.accent === k ? 'active' : ''}" data-set-accent="${k}">
                  <span class="sub-dot" style="background:${info.light};margin-right:4px"></span>
                  ${esc(info.label)}
                </button>
              `).join('')}
            </div>
          </div>
          <div class="stack-sm" style="padding-top:4px">
            <label class="check-row">
              <input type="checkbox" id="setSound" ${s.notifications?.sound ? 'checked' : ''}>
              <span>Play subtle chime when Focus Timer finishes</span>
            </label>
            <label class="check-row">
              <input type="checkbox" id="setBrowserNotif" ${s.notifications?.browserNotifications ? 'checked' : ''}>
              <span>Desktop / mobile notifications for completed focus blocks</span>
            </label>
            <label class="check-row">
              <input type="checkbox" id="setRevRem" ${s.notifications?.revisionReminder !== false ? 'checked' : ''}>
              <span>Highlight due & overdue revisions on Overview</span>
            </label>
          </div>
        </section>
      </div>

      <section class="panel panel-pad stack-md">
        <div>
          <h3 class="panel-title">Data Backup, Restore & Storage</h3>
          <p class="panel-sub">
            All data lives locally on your device (localStorage + IndexedDB for PDFs) with no remote server or cloud sync.
            Export JSON backups regularly before clearing browser data or switching devices.
          </p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary" id="setExportJson">Export Full JSON Backup</button>
          <button class="btn" id="setImportJson">Import JSON Backup</button>
          <input type="file" id="setImportFile" accept="application/json,.json" class="hidden">
          <button class="btn btn-danger" id="setResetAll" style="margin-left:auto">Reset All Progress</button>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#saveProfileSettings').onclick = () => {
    const name = container.querySelector('#setStudentName').value.trim() || 'Butki';
    const exam = container.querySelector('#setExamDate').value;
    const target = clampInt(container.querySelector('#setDailyTarget').value) || 180;
    const sched = container.querySelector('#setSchedule').value;
    const intervals = container.querySelector('#setIntervals').value
      .split(',')
      .map((x) => parseInt(x.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0);

    s.studentName = name;
    s.examDate = exam;
    s.dailyTargetMinutes = Math.max(15, target);
    s.preferredSchedule = sched;
    if (intervals.length) s.revisionIntervals = intervals;
    store.commit();
    ctx.toast('Preferences saved');
  };

  container.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.onclick = () => {
      s.theme = btn.dataset.setTheme;
      store.commit();
      ctx.applyTheme();
      ctx.toast('Theme: ' + s.theme);
    };
  });

  container.querySelectorAll('[data-set-accent]').forEach((btn) => {
    btn.onclick = () => {
      s.accent = btn.dataset.setAccent;
      store.commit();
      ctx.applyTheme();
      ctx.toast('Accent colour updated');
    };
  });

  container.querySelector('#setSound').onchange = (e) => {
    s.notifications.sound = e.target.checked;
    store.commit();
  };

  container.querySelector('#setBrowserNotif').onchange = async (e) => {
    if (e.target.checked && 'Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        e.target.checked = false;
        ctx.toast('Notification permission was not granted');
        return;
      }
    }
    s.notifications.browserNotifications = e.target.checked;
    store.commit();
  };

  container.querySelector('#setRevRem').onchange = (e) => {
    s.notifications.revisionReminder = e.target.checked;
    store.commit();
  };

  container.querySelector('#setExportJson').onclick = () => {
    const payload = store.exportJSON();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `butki-prep-tracker-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    ctx.toast('Full backup exported');
  };

  const fileInput = container.querySelector('#setImportFile');
  container.querySelector('#setImportJson').onclick = () => fileInput.click();
  fileInput.onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      if (!confirm('Import this backup? Existing local data will be replaced or updated with the backup file.')) return;
      const res = store.importJSON(json);
      ctx.applyTheme();
      ctx.toast(`Backup restored (${res.chapters} chapters)`);
    } catch (err) {
      ctx.toast('Invalid backup file');
    }
  };

  container.querySelector('#setResetAll').onclick = () => {
    ctx.openModal(`
      <h3>Reset All Progress</h3>
      <p class="panel-sub">This permanently clears all chapter progress, planner tasks, mock tests, study history and settings on this browser.</p>
      <div class="field-group" style="margin-top:12px">
        <label class="field-label">Type <strong>RESET</strong> to confirm</label>
        <input class="input" id="resetConfirmInput" placeholder="RESET">
      </div>
      <div class="modal-actions">
        <button class="btn" data-close-modal>Cancel</button>
        <button class="btn btn-danger" id="confirmResetBtn">Erase Everything</button>
      </div>
    `, (modal) => {
      modal.querySelector('#confirmResetBtn').onclick = () => {
        if (modal.querySelector('#resetConfirmInput').value.trim() !== 'RESET') {
          return ctx.toast('Type RESET exactly to confirm');
        }
        store.resetAll();
        ctx.applyTheme();
        ctx.closeModal();
        ctx.toast('All progress reset');
      };
    });
  };
}
