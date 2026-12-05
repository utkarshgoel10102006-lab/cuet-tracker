import { SUBJECT_META, SUBJECT_ORDER } from '../syllabus.js';
import {
  store, esc, todayISO, formatShortDate, uid, saveResourceFile, getResourceFile, deleteResourceFile
} from '../store.js';

const CATEGORIES = ['All', 'NCERT', 'PYQs', 'Practice Material', 'Notes', 'Formula Sheet', 'Other'];

export function renderResources(container, ctx, viewState) {
  const subFilter = viewState.resSub || 'All';
  const catFilter = viewState.resCat || 'All';
  const query = (viewState.resSearch || '').trim().toLowerCase();

  const items = store.state.resources.filter((r) => {
    if (subFilter !== 'All' && r.subject !== subFilter) return false;
    if (catFilter !== 'All' && r.category !== catFilter) return false;
    if (query) {
      const hay = `${r.title} ${r.description} ${(r.tags || []).join(' ')} ${r.subject} ${r.chapter}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  container.innerHTML = `
    <div class="stack-lg">
      <div class="section-header">
        <div>
          <h2>Resources & Study Library</h2>
          <p>Store personal notes, PDFs (offline in browser storage) and links attached to subjects and chapters.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="addPdfBtn">📄 Upload PDF</button>
          <button class="btn btn-primary" id="addResBtn">＋ Add Note / Link</button>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
        <div class="pill-bar">
          ${['All', ...SUBJECT_ORDER, 'General'].map((s) =>
            `<button class="pill ${subFilter === s ? 'active' : ''}" data-rsub="${esc(s)}">${esc(s)}</button>`
          ).join('')}
        </div>
        <input class="input" id="resSearchInp" value="${esc(viewState.resSearch || '')}" placeholder="Search resources or tags…" style="width:230px">
      </div>

      <div class="pill-bar">
        ${CATEGORIES.map((c) =>
          `<button class="pill ${catFilter === c ? 'active' : ''}" data-rcat="${esc(c)}">${esc(c)}</button>`
        ).join('')}
      </div>

      <div class="grid-2">
        ${items.length ? items.map((r) => {
          const meta = SUBJECT_META[r.subject];
          return `
            <article class="panel panel-pad stack-sm">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
                <div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                    <span class="tag">${r.kind === 'pdf' ? 'PDF' : r.kind === 'link' ? 'Link' : 'Note'}</span>
                    <span class="tag" style="${meta ? `background:${meta.soft};color:${meta.color}` : ''}">${esc(r.subject || 'General')}</span>
                    <span class="tag">${esc(r.category || 'Other')}</span>
                  </div>
                  <h3 style="margin:0;font-size:15px;font-weight:650">${esc(r.title)}</h3>
                </div>
                <span style="font-size:11.5px;color:var(--muted)" class="tnum">${formatShortDate(r.date)}</span>
              </div>

              ${r.chapter ? `<div style="font-size:12px;color:var(--muted)">Chapter: <strong>${esc(r.chapter)}</strong></div>` : ''}
              ${r.description ? `<p style="margin:0;font-size:13px;color:var(--muted)">${esc(r.description)}</p>` : ''}
              ${r.kind === 'note' && r.content ? `
                <div style="background:var(--surface-2);padding:10px 12px;border-radius:var(--radius-sm);font-size:13px;white-space:pre-wrap;max-height:130px;overflow-y:auto">${esc(r.content)}</div>
              ` : ''}
              ${r.tags && r.tags.length ? `
                <div style="display:flex;gap:5px;flex-wrap:wrap">
                  ${r.tags.map((tg) => `<span class="tag">#${esc(tg)}</span>`).join('')}
                </div>
              ` : ''}

              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;padding-top:10px;border-top:1px solid var(--border)">
                <div style="display:flex;gap:8px">
                  ${r.kind === 'link' ? `<a class="btn btn-sm btn-soft" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open Link ↗</a>` : ''}
                  ${r.kind === 'pdf' ? `<button class="btn btn-sm btn-soft" data-open-pdf="${esc(r.id)}">Open PDF (${formatBytes(r.fileSize)})</button>` : ''}
                  ${r.chapter && SUBJECT_META[r.subject] ? `<button class="btn btn-sm" data-open-ch="${esc(r.subject)}::${esc(r.chapter)}">Chapter</button>` : ''}
                </div>
                <button class="btn btn-sm btn-ghost" data-del-res="${esc(r.id)}">Delete</button>
              </div>
            </article>
          `;
        }).join('') : `
          <div class="panel empty-state" style="grid-column:1/-1">
            <strong>Your personal resource library is empty</strong>
            Upload your own PDFs, formula notes, or links for NCERT, PYQs, and practice material.
          </div>
        `}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-rsub]').forEach((b) => {
    b.onclick = () => ctx.setViewState({ resSub: b.dataset.rsub });
  });
  container.querySelectorAll('[data-rcat]').forEach((b) => {
    b.onclick = () => ctx.setViewState({ resCat: b.dataset.rcat });
  });
  container.querySelector('#resSearchInp').oninput = (e) => {
    ctx.setViewState({ resSearch: e.target.value }, { preserveFocusId: 'resSearchInp', cursor: e.target.selectionStart });
  };

  container.querySelector('#addResBtn').onclick = () => openResourceModal(ctx, 'note-or-link');
  container.querySelector('#addPdfBtn').onclick = () => openResourceModal(ctx, 'pdf');

  container.querySelectorAll('[data-open-pdf]').forEach((btn) => {
    btn.onclick = async () => {
      try {
        const rec = await getResourceFile(btn.dataset.openPdf);
        if (!rec || !rec.blob) return ctx.toast('PDF blob not found in local storage');
        const url = URL.createObjectURL(rec.blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (e) {
        ctx.toast('Could not open PDF');
      }
    };
  });

  container.querySelectorAll('[data-open-ch]').forEach((btn) => {
    btn.onclick = () => {
      const [sub, ...rest] = btn.dataset.openCh.split('::');
      ctx.openChapter(sub, rest.join('::'));
    };
  });

  container.querySelectorAll('[data-del-res]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.delRes;
      const item = store.state.resources.find((x) => x.id === id);
      if (item?.kind === 'pdf') await deleteResourceFile(id);
      store.state.resources = store.state.resources.filter((x) => x.id !== id);
      store.commit();
      ctx.toast('Resource removed');
    };
  });
}

function openResourceModal(ctx, presetMode) {
  const buildCh = (sub) =>
    '<option value="">All / Subject-level</option>' +
    (SUBJECT_ORDER.includes(sub)
      ? store.getSubjectChapters(sub).map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')
      : '');

  ctx.openModal(`
    <h3>${presetMode === 'pdf' ? 'Upload PDF Resource' : 'Add Note or Link'}</h3>
    <p class="panel-sub">${presetMode === 'pdf' ? 'PDFs are saved offline in IndexedDB inside your browser.' : 'Save study links or personal revision snippets.'}</p>
    <div class="stack-sm" style="margin-top:12px">
      ${presetMode !== 'pdf' ? `
        <div class="field-group">
          <label class="field-label">Type</label>
          <select class="select" id="resKind">
            <option value="note">Personal Note</option>
            <option value="link">Important Link</option>
          </select>
        </div>
      ` : ''}
      <div class="field-group">
        <label class="field-label">Title</label>
        <input class="input" id="resTitle" placeholder="e.g. Financial Ratios Quick Sheet">
      </div>
      <div class="grid-3">
        <div class="field-group">
          <label class="field-label">Subject</label>
          <select class="select" id="resSub">
            ${SUBJECT_ORDER.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}
            <option value="General">General</option>
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Chapter</label>
          <select class="select" id="resCh">${buildCh(SUBJECT_ORDER[0])}</select>
        </div>
        <div class="field-group">
          <label class="field-label">Category</label>
          <select class="select" id="resCat">
            ${CATEGORIES.filter((c) => c !== 'All').map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
          </select>
        </div>
      </div>
      ${presetMode === 'pdf' ? `
        <div class="field-group">
          <label class="field-label">Select PDF file</label>
          <input type="file" class="input" id="resPdfFile" accept="application/pdf,.pdf">
        </div>
      ` : `
        <div class="field-group hidden" id="resUrlWrap">
          <label class="field-label">URL</label>
          <input type="url" class="input" id="resUrl" placeholder="https://…">
        </div>
        <div class="field-group" id="resNoteWrap">
          <label class="field-label">Note content</label>
          <textarea class="textarea" id="resContent" placeholder="Write formulas, definitions, or summary…"></textarea>
        </div>
      `}
      <div class="field-group">
        <label class="field-label">Description (optional)</label>
        <input class="input" id="resDesc" placeholder="Short summary">
      </div>
      <div class="field-group">
        <label class="field-label">Tags (comma separated)</label>
        <input class="input" id="resTags" placeholder="ncert, formulas, revision">
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn" data-close-modal>Cancel</button>
      <button class="btn btn-primary" id="resSaveBtn">Save Resource</button>
    </div>
  `, (modal) => {
    const subEl = modal.querySelector('#resSub');
    const chEl = modal.querySelector('#resCh');
    subEl.onchange = () => { chEl.innerHTML = buildCh(subEl.value); };

    const kindEl = modal.querySelector('#resKind');
    if (kindEl) {
      kindEl.onchange = () => {
        const isLink = kindEl.value === 'link';
        modal.querySelector('#resUrlWrap').classList.toggle('hidden', !isLink);
        modal.querySelector('#resNoteWrap').classList.toggle('hidden', isLink);
      };
    }

    modal.querySelector('#resSaveBtn').onclick = async () => {
      const title = modal.querySelector('#resTitle').value.trim();
      const tags = modal.querySelector('#resTags').value.split(',').map((t) => t.trim()).filter(Boolean);
      const id = uid('res');

      if (presetMode === 'pdf') {
        const file = modal.querySelector('#resPdfFile').files[0];
        if (!file) return ctx.toast('Choose a PDF file first');
        try {
          await saveResourceFile(id, file);
        } catch (e) {
          return ctx.toast('Failed to store PDF in browser IndexedDB');
        }
        store.state.resources.unshift({
          id,
          kind: 'pdf',
          title: title || file.name,
          subject: subEl.value,
          chapter: chEl.value,
          category: modal.querySelector('#resCat').value,
          description: modal.querySelector('#resDesc').value.trim(),
          tags,
          fileName: file.name,
          fileSize: file.size,
          date: todayISO()
        });
      } else {
        const kind = kindEl.value;
        if (!title) return ctx.toast('Enter a title');
        const url = kind === 'link' ? modal.querySelector('#resUrl').value.trim() : '';
        if (kind === 'link' && !/^https?:\/\//i.test(url)) return ctx.toast('Enter a valid https:// URL');
        const content = kind === 'note' ? modal.querySelector('#resContent').value.trim() : '';
        store.state.resources.unshift({
          id,
          kind,
          title,
          subject: subEl.value,
          chapter: chEl.value,
          category: modal.querySelector('#resCat').value,
          description: modal.querySelector('#resDesc').value.trim(),
          url,
          content,
          tags,
          date: todayISO()
        });
      }
      store.commit();
      ctx.closeModal();
      ctx.toast('Resource saved');
    };
  });
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
