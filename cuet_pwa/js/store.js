import { BASE_SYLLABUS, SUBJECT_ORDER } from './syllabus.js';

const LEGACY_KEY = 'cuetPrepTracker_v1';
const STORE_KEY = 'butkiPrepTracker_v2';
const IDB_NAME = 'butki_prep_db';
const IDB_VERSION = 1;

export const ACCENTS = {
  forest: { label: 'Forest Green', light: '#28745B', dark: '#4AA382', softLight: '#E9F3EF', softDark: 'rgba(74, 163, 130, 0.16)' },
  blue: { label: 'Muted Blue', light: '#4E6B99', dark: '#7E9BC8', softLight: '#ECF1F8', softDark: 'rgba(126, 155, 200, 0.16)' },
  amber: { label: 'Warm Ochre', light: '#A87628', dark: '#DFB162', softLight: '#F8F1E3', softDark: 'rgba(223, 177, 98, 0.16)' },
  violet: { label: 'Dusty Violet', light: '#6B5C8E', dark: '#9D8FC2', softLight: '#F0EDF6', softDark: 'rgba(157, 143, 194, 0.16)' }
};

export function todayISO(d = new Date()) {
  return d.toLocaleDateString('en-CA');
}

export function addDaysISO(iso, days) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return todayISO(d);
}

export function diffDaysISO(a, b) {
  const da = new Date(a + 'T00:00:00');
  const db = new Date(b + 'T00:00:00');
  return Math.round((da - db) / 86400000);
}

export function uid(prefix = 'id') {
  return prefix + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

export function clampInt(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function clampFloat(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function esc(x) {
  return String(x ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

export function formatMinutes(mins) {
  const m = Math.max(0, Math.round(mins || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function chapterKey(subject, chapter) {
  return `${subject}::${chapter}`;
}

function defaultChapter(raw = {}) {
  const noteText = typeof raw.note === 'string' ? raw.note : '';
  const notes = raw.notes && typeof raw.notes === 'object'
    ? {
        concepts: String(raw.notes.concepts ?? noteText),
        formulas: String(raw.notes.formulas ?? ''),
        questions: String(raw.notes.questions ?? ''),
        mistakes: String(raw.notes.mistakes ?? '')
      }
    : {
        concepts: noteText,
        formulas: '',
        questions: '',
        mistakes: ''
      };

  let strength = raw.strength;
  if (!['weak', 'average', 'strong'].includes(strength)) {
    strength = raw.weak ? 'weak' : 'average';
  }

  return {
    lecture: {
      mode: raw.lecture?.mode === 'done' ? 'done' : 'count',
      done: clampInt(raw.lecture?.done),
      total: clampInt(raw.lecture?.total)
    },
    test: {
      mode: raw.test?.mode === 'done' ? 'done' : 'count',
      done: clampInt(raw.test?.done),
      total: clampInt(raw.test?.total)
    },
    sheet: {
      mode: raw.sheet?.mode === 'done' ? 'done' : 'count',
      done: clampInt(raw.sheet?.done),
      total: clampInt(raw.sheet?.total)
    },
    pyq: !!raw.pyq,
    pyqYears: Array.isArray(raw.pyqYears) ? [...new Set(raw.pyqYears.map(String))] : [],
    ncert: !!raw.ncert,
    r1: clampInt(raw.r1),
    r2: clampInt(raw.r2),
    revisionHistory: Array.isArray(raw.revisionHistory) ? raw.revisionHistory : [],
    nextRevisionDate: typeof raw.nextRevisionDate === 'string' ? raw.nextRevisionDate : '',
    revisionStep: clampInt(raw.revisionStep),
    strength,
    favourite: !!raw.favourite,
    lastStudied: typeof raw.lastStudied === 'string' ? raw.lastStudied : '',
    studyMinutes: clampInt(raw.studyMinutes),
    notes
  };
}

function defaultState() {
  return {
    version: 2,
    settings: {
      studentName: 'Butki',
      examDate: '',
      dailyTargetMinutes: 180,
      preferredSchedule: 'Morning & Evening blocks',
      theme: 'system',
      accent: 'forest',
      notifications: {
        sound: true,
        browserNotifications: false,
        revisionReminder: true
      },
      revisionIntervals: [1, 3, 7, 15, 30]
    },
    customChapters: {},
    chapters: {},
    days: {},
    lastStudied: null,
    plannerTasks: [],
    mockTests: [],
    studySessions: [],
    resources: []
  };
}

function migrateLegacyIfNeeded(state) {
  let legacyRaw = null;
  try {
    legacyRaw = JSON.parse(localStorage.getItem(LEGACY_KEY));
  } catch (e) {}
  if (!legacyRaw || typeof legacyRaw !== 'object') return state;

  const currentName = legacyRaw.current || 'Me';
  if (currentName && currentName !== 'Me') {
    state.settings.studentName = currentName;
  }
  if (legacyRaw.exam) state.settings.examDate = legacyRaw.exam;
  if (legacyRaw.days && typeof legacyRaw.days === 'object') {
    Object.assign(state.days, legacyRaw.days);
  }
  if (legacyRaw.last && legacyRaw.last.s && legacyRaw.last.c) {
    state.lastStudied = { subject: legacyRaw.last.s, chapter: legacyRaw.last.c };
  }
  if (legacyRaw.custom && typeof legacyRaw.custom === 'object') {
    for (const [sub, list] of Object.entries(legacyRaw.custom)) {
      if (BASE_SYLLABUS[sub] && Array.isArray(list)) {
        state.customChapters[sub] = [...new Set(list.filter((c) => !BASE_SYLLABUS[sub].includes(c)))];
      }
    }
  }
  const studentMap = legacyRaw.students?.[currentName] || legacyRaw.students?.Me || {};
  if (studentMap && typeof studentMap === 'object') {
    for (const [k, v] of Object.entries(studentMap)) {
      state.chapters[k] = defaultChapter(v);
    }
  }
  return state;
}

class Store {
  constructor() {
    this.listeners = new Set();
    this.state = this._load();
    this._saveTimeout = null;
  }

  _load() {
    let parsed = null;
    try {
      parsed = JSON.parse(localStorage.getItem(STORE_KEY));
    } catch (e) {}
    if (parsed && typeof parsed === 'object') {
      const base = defaultState();
      base.settings = {
        ...base.settings,
        ...(parsed.settings || {}),
        notifications: {
          ...base.settings.notifications,
          ...(parsed.settings?.notifications || {})
        }
      };
      if (!Array.isArray(base.settings.revisionIntervals) || !base.settings.revisionIntervals.length) {
        base.settings.revisionIntervals = [1, 3, 7, 15, 30];
      }
      base.customChapters = parsed.customChapters || {};
      base.days = parsed.days || {};
      base.lastStudied = parsed.lastStudied || null;
      base.plannerTasks = Array.isArray(parsed.plannerTasks) ? parsed.plannerTasks : [];
      base.mockTests = Array.isArray(parsed.mockTests) ? parsed.mockTests : [];
      base.studySessions = Array.isArray(parsed.studySessions) ? parsed.studySessions : [];
      base.resources = Array.isArray(parsed.resources) ? parsed.resources : [];
      base.chapters = {};
      for (const [k, v] of Object.entries(parsed.chapters || {})) {
        base.chapters[k] = defaultChapter(v);
      }
      return base;
    }
    const fresh = migrateLegacyIfNeeded(defaultState());
    this._persistRaw(fresh);
    return fresh;
  }

  _persistRaw(s = this.state) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(s));
      this._syncLegacyBridge(s);
    } catch (e) {
      this.emit('storage-error', e);
    }
  }

  _syncLegacyBridge(s) {
    // Keep v1 backup lightweight & readable if user rolls back or checks old key
    try {
      const legacy = {
        current: s.settings.studentName || 'Butki',
        exam: s.settings.examDate || '',
        days: s.days,
        custom: s.customChapters,
        last: s.lastStudied ? { s: s.lastStudied.subject, c: s.lastStudied.chapter } : undefined,
        students: {
          [s.settings.studentName || 'Butki']: Object.fromEntries(
            Object.entries(s.chapters).map(([k, ch]) => [
              k,
              {
                lecture: ch.lecture,
                test: ch.test,
                sheet: ch.sheet,
                pyq: ch.pyq,
                ncert: ch.ncert,
                r1: ch.r1,
                r2: ch.r2,
                weak: ch.strength === 'weak',
                note: ch.notes?.concepts || ''
              }
            ])
          )
        }
      };
      localStorage.setItem(LEGACY_KEY, JSON.stringify(legacy));
    } catch (e) {}
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = 'change', payload = null) {
    for (const fn of this.listeners) fn(this.state, event, payload);
  }

  commit(silent = false) {
    this._persistRaw();
    if (!silent) this.emit('change');
  }

  touchStudyDay(date = todayISO()) {
    this.state.days[date] = 1;
  }

  getSubjectChapters(subject) {
    const base = BASE_SYLLABUS[subject] || [];
    const custom = Array.isArray(this.state.customChapters[subject]) ? this.state.customChapters[subject] : [];
    const seen = new Set(base);
    const merged = [...base];
    for (const c of custom) {
      if (!seen.has(c)) {
        seen.add(c);
        merged.push(c);
      }
    }
    return merged;
  }

  isCustomChapter(subject, chapter) {
    return Array.isArray(this.state.customChapters[subject]) && this.state.customChapters[subject].includes(chapter);
  }

  getChapter(subject, chapter) {
    const k = chapterKey(subject, chapter);
    if (!this.state.chapters[k]) {
      this.state.chapters[k] = defaultChapter();
    }
    return this.state.chapters[k];
  }

  allChapterEntries() {
    return SUBJECT_ORDER.flatMap((subject) =>
      this.getSubjectChapters(subject).map((chapter) => ({
        subject,
        chapter,
        data: this.getChapter(subject, chapter)
      }))
    );
  }

  touchChapter(subject, chapter) {
    const d = this.getChapter(subject, chapter);
    const t = todayISO();
    d.lastStudied = t;
    this.state.lastStudied = { subject, chapter };
    this.touchStudyDay(t);
  }

  taskPercent(t) {
    if (!t) return 0;
    if (t.mode === 'done') return t.done ? 100 : 0;
    return t.total > 0 ? Math.min(100, (t.done / t.total) * 100) : 0;
  }

  chapterPercent(d) {
    const vals = [
      this.taskPercent(d.lecture),
      this.taskPercent(d.test),
      this.taskPercent(d.sheet),
      d.pyq ? 100 : 0,
      d.ncert ? 100 : 0,
      Math.min(100, ((d.r1 + d.r2) / 4) * 100)
    ];
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }

  subjectStats(subject) {
    const list = this.getSubjectChapters(subject).map((c) => ({
      chapter: c,
      data: this.getChapter(subject, c)
    }));
    const total = list.length;
    const completed = list.filter((x) => this.chapterPercent(x.data) === 100).length;
    const pct = total ? Math.round(list.reduce((n, x) => n + this.chapterPercent(x.data), 0) / total) : 0;
    const studyMinutes = list.reduce((n, x) => n + (x.data.studyMinutes || 0), 0);
    const weak = list.filter((x) => x.data.strength === 'weak').length;
    const strong = list.filter((x) => x.data.strength === 'strong').length;
    const average = total - weak - strong;
    return { subject, total, completed, remaining: total - completed, pct, studyMinutes, weak, average, strong };
  }

  overallStats() {
    const entries = this.allChapterEntries();
    const totalChapters = entries.length;
    const completedChapters = entries.filter((x) => this.chapterPercent(x.data) === 100).length;
    const overallPct = totalChapters
      ? Math.round(entries.reduce((n, x) => n + this.chapterPercent(x.data), 0) / totalChapters)
      : 0;
    const lecturesDone = entries.reduce((n, x) => n + (x.data.lecture.done || 0), 0);
    const sheetsDone = entries.reduce((n, x) => n + (x.data.sheet.done || 0), 0);
    const testsDone = entries.reduce((n, x) => n + (x.data.test.done || 0), 0);
    const pyqsDone = entries.filter((x) => x.data.pyq).length;
    const ncertDone = entries.filter((x) => x.data.ncert).length;
    const revisionsDone = entries.reduce((n, x) => n + x.data.r1 + x.data.r2, 0);

    const t = todayISO();
    const weekAgo = addDaysISO(t, -6);
    const todayMinutes = this.state.studySessions
      .filter((s) => s.date === t)
      .reduce((n, s) => n + (s.minutes || 0), 0);
    const weekMinutes = this.state.studySessions
      .filter((s) => s.date >= weekAgo && s.date <= t)
      .reduce((n, s) => n + (s.minutes || 0), 0);

    return {
      totalChapters,
      completedChapters,
      remainingChapters: totalChapters - completedChapters,
      overallPct,
      lecturesDone,
      sheetsDone,
      testsDone,
      pyqsDone,
      ncertDone,
      revisionsDone,
      todayMinutes,
      weekMinutes,
      streak: this.streak()
    };
  }

  streak() {
    let n = 0;
    let cursor = todayISO();
    if (!this.state.days[cursor]) cursor = addDaysISO(cursor, -1);
    while (this.state.days[cursor]) {
      n++;
      cursor = addDaysISO(cursor, -1);
    }
    return n;
  }

  addCustomChapter(subject, name) {
    const clean = name.trim();
    if (!clean) throw new Error('Enter a chapter name');
    const existing = this.getSubjectChapters(subject);
    if (existing.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Chapter already exists in ' + subject);
    }
    this.state.customChapters[subject] ||= [];
    this.state.customChapters[subject].push(clean);
    this.getChapter(subject, clean);
    this.commit();
  }

  deleteCustomChapter(subject, name) {
    if (!this.isCustomChapter(subject, name)) return false;
    this.state.customChapters[subject] = this.state.customChapters[subject].filter((x) => x !== name);
    delete this.state.chapters[chapterKey(subject, name)];
    if (this.state.lastStudied?.subject === subject && this.state.lastStudied?.chapter === name) {
      this.state.lastStudied = null;
    }
    this.commit();
    return true;
  }

  recordRevision(subject, chapter, slot = 'r1', delta = 1, note = '') {
    const d = this.getChapter(subject, chapter);
    const t = todayISO();
    if (delta > 0) {
      d[slot] = d[slot] + delta;
      d.revisionHistory.unshift({
        id: uid('rev'),
        date: t,
        slot,
        note: note.trim()
      });
      const intervals = this.state.settings.revisionIntervals || [1, 3, 7, 15, 30];
      const idx = Math.min(d.revisionStep, intervals.length - 1);
      const nextDays = intervals[idx] || 7;
      d.nextRevisionDate = addDaysISO(t, nextDays);
      d.revisionStep = Math.min(d.revisionStep + 1, intervals.length);
      this.touchChapter(subject, chapter);
    } else if (delta < 0) {
      d[slot] = Math.max(0, d[slot] + delta);
    }
    this.commit();
  }

  scheduleChapterRevision(subject, chapter, date) {
    const d = this.getChapter(subject, chapter);
    d.nextRevisionDate = date;
    this.commit();
  }

  logStudySession({ subject, chapter, minutes, date = todayISO(), note = '', source = 'manual' }) {
    const mins = clampInt(minutes);
    if (mins <= 0) return null;
    const entry = {
      id: uid('sess'),
      subject: subject || 'General',
      chapter: chapter || '',
      minutes: mins,
      date,
      note: note.trim(),
      source,
      createdAt: new Date().toISOString()
    };
    this.state.studySessions.unshift(entry);
    this.touchStudyDay(date);
    if (subject && chapter && BASE_SYLLABUS[subject] || this.getSubjectChapters(subject).includes(chapter)) {
      const ch = this.getChapter(subject, chapter);
      ch.studyMinutes = (ch.studyMinutes || 0) + mins;
      if (date >= (ch.lastStudied || '')) {
        ch.lastStudied = date;
      }
      this.state.lastStudied = { subject, chapter };
    }
    this.commit();
    return entry;
  }

  deleteStudySession(id) {
    const idx = this.state.studySessions.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const sess = this.state.studySessions[idx];
    if (sess.subject && sess.chapter) {
      const k = chapterKey(sess.subject, sess.chapter);
      if (this.state.chapters[k]) {
        this.state.chapters[k].studyMinutes = Math.max(0, (this.state.chapters[k].studyMinutes || 0) - (sess.minutes || 0));
      }
    }
    this.state.studySessions.splice(idx, 1);
    this.commit();
  }

  getRecommendations(limit = 3) {
    const t = todayISO();
    const recs = [];
    const entries = this.allChapterEntries();

    // 1. Overdue or due revisions
    for (const e of entries) {
      if (e.data.nextRevisionDate && e.data.nextRevisionDate <= t) {
        const overdue = diffDaysISO(t, e.data.nextRevisionDate);
        recs.push({
          type: 'revision',
          score: 100 + overdue * 5,
          subject: e.subject,
          chapter: e.chapter,
          title: `Revise ${e.chapter}`,
          reason: overdue > 0 ? `Revision overdue by ${overdue}d` : 'Spaced revision due today',
          duration: 35,
          priority: 'high'
        });
      }
    }

    // 2. Weak chapters with incomplete progress
    for (const e of entries) {
      const pct = this.chapterPercent(e.data);
      if (e.data.strength === 'weak' && pct < 100) {
        recs.push({
          type: 'weak',
          score: 80 + (100 - pct) * 0.2,
          subject: e.subject,
          chapter: e.chapter,
          title: `Strengthen ${e.chapter}`,
          reason: `Marked weak · ${pct}% complete`,
          duration: 45,
          priority: 'high'
        });
      }
    }

    // 3. Incomplete practice sheets or in-progress chapters
    for (const e of entries) {
      const pct = this.chapterPercent(e.data);
      const sheetPct = this.taskPercent(e.data.sheet);
      if (pct > 0 && pct < 100 && sheetPct < 100) {
        recs.push({
          type: 'sheet',
          score: 65 + (100 - sheetPct) * 0.15,
          subject: e.subject,
          chapter: e.chapter,
          title: `Complete practice sheets: ${e.chapter}`,
          reason: `In progress (${pct}%) · Sheets incomplete`,
          duration: 40,
          priority: 'medium'
        });
      }
    }

    // 4. Upcoming mock tests
    for (const m of this.state.mockTests) {
      if (m.status === 'upcoming' && m.date >= t) {
        const days = diffDaysISO(m.date, t);
        if (days <= 7) {
          recs.push({
            type: 'mock',
            score: 75 - days * 3,
            subject: m.subject || 'All Subjects',
            chapter: '',
            title: `Prepare for ${m.name}`,
            reason: days === 0 ? 'Mock test scheduled today' : `Upcoming mock test in ${days}d`,
            duration: 50,
            priority: days <= 2 ? 'high' : 'medium'
          });
        }
      }
    }

    // 5. Fallback untouched chapters across subjects
    if (recs.length < limit) {
      for (const e of entries) {
        if (this.chapterPercent(e.data) === 0) {
          recs.push({
            type: 'new',
            score: 20,
            subject: e.subject,
            chapter: e.chapter,
            title: `Start ${e.chapter}`,
            reason: `Not started yet in ${e.subject}`,
            duration: 45,
            priority: 'medium'
          });
        }
      }
    }

    // Deduplicate by title/chapter
    const seen = new Set();
    return recs
      .sort((a, b) => b.score - a.score)
      .filter((r) => {
        const k = r.subject + '::' + r.chapter + '::' + r.type;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, limit);
  }

  exportJSON() {
    return {
      app: 'Butki Prep Tracker',
      version: 2,
      exportedAt: new Date().toISOString(),
      state: this.state
    };
  }

  importJSON(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('Invalid JSON file');
    // Support both v2 full backups and legacy v1 backups
    if (raw.state && raw.version === 2) {
      const incoming = raw.state;
      const base = defaultState();
      base.settings = { ...base.settings, ...(incoming.settings || {}) };
      base.customChapters = incoming.customChapters || {};
      base.days = incoming.days || {};
      base.lastStudied = incoming.lastStudied || null;
      base.plannerTasks = Array.isArray(incoming.plannerTasks) ? incoming.plannerTasks : [];
      base.mockTests = Array.isArray(incoming.mockTests) ? incoming.mockTests : [];
      base.studySessions = Array.isArray(incoming.studySessions) ? incoming.studySessions : [];
      base.resources = Array.isArray(incoming.resources) ? incoming.resources : [];
      for (const [k, v] of Object.entries(incoming.chapters || {})) {
        base.chapters[k] = defaultChapter(v);
      }
      this.state = base;
      this.commit();
      return { kind: 'v2', chapters: Object.keys(base.chapters).length };
    }

    if (raw.subjects && typeof raw.subjects === 'object') {
      let count = 0;
      for (const [sub, list] of Object.entries(raw.subjects)) {
        if (!BASE_SYLLABUS[sub] || !Array.isArray(list)) continue;
        for (const item of list) {
          if (!item || !item.chapter) continue;
          const { chapter, ...rest } = item;
          if (!this.getSubjectChapters(sub).includes(chapter)) {
            this.state.customChapters[sub] ||= [];
            this.state.customChapters[sub].push(chapter);
          }
          this.state.chapters[chapterKey(sub, chapter)] = defaultChapter(rest);
          count++;
        }
      }
      if (raw.days && typeof raw.days === 'object') Object.assign(this.state.days, raw.days);
      if (raw.exam && !this.state.settings.examDate) this.state.settings.examDate = raw.exam;
      if (raw.student) this.state.settings.studentName = raw.student;
      this.commit();
      return { kind: 'v1', chapters: count };
    }

    throw new Error('Unrecognized backup format');
  }

  resetAll() {
    this.state = defaultState();
    this.commit();
  }
}

// IndexedDB for PDF binary blobs in Resources Library
function openIDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('files')) {
        db.createObjectStore('files', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveResourceFile(id, file) {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put({ id, name: file.name, type: file.type, size: file.size, blob: file });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getResourceFile(id) {
  const db = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readonly');
    const req = tx.objectStore('files').get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteResourceFile(id) {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (e) {}
}

export const store = new Store();
