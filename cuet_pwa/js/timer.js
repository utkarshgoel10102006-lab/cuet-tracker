import { store, todayISO } from './store.js';

export const PRESETS = {
  pomodoro: { label: 'Pomodoro 25/5', focusMin: 25, breakMin: 5 },
  deep: { label: 'Deep Work 50/10', focusMin: 50, breakMin: 10 },
  custom: { label: 'Custom', focusMin: 35, breakMin: 5 }
};

class FocusTimer {
  constructor() {
    this.mode = 'pomodoro';
    this.phase = 'focus'; // 'focus' | 'break'
    this.focusMinutes = 25;
    this.breakMinutes = 5;
    this.remainingSec = 25 * 60;
    this.elapsedFocusSec = 0;
    this.running = false;
    this.subject = 'Accountancy';
    this.chapter = '';
    this.interval = null;
    this.listeners = new Set();
    this.pendingCompletion = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) fn(this);
  }

  setPreset(mode, customMin = null) {
    if (this.running) return;
    this.mode = mode;
    if (mode === 'custom' && customMin) {
      this.focusMinutes = Math.max(1, Math.min(180, Number(customMin) || 35));
      this.breakMinutes = 5;
    } else {
      const p = PRESETS[mode] || PRESETS.pomodoro;
      this.focusMinutes = p.focusMin;
      this.breakMinutes = p.breakMin;
    }
    this.phase = 'focus';
    this.remainingSec = this.focusMinutes * 60;
    this.elapsedFocusSec = 0;
    this.notify();
  }

  setTarget(subject, chapter) {
    this.subject = subject;
    this.chapter = chapter || '';
    this.notify();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.interval = setInterval(() => this._tick(), 1000);
    this.notify();
  }

  pause() {
    this.running = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.notify();
  }

  reset() {
    // Abandoned sessions are never counted as completed study time
    this.pause();
    this.phase = 'focus';
    this.remainingSec = this.focusMinutes * 60;
    this.elapsedFocusSec = 0;
    this.notify();
  }

  _tick() {
    if (!this.running) return;
    if (this.remainingSec > 0) {
      this.remainingSec -= 1;
      if (this.phase === 'focus') this.elapsedFocusSec += 1;
      this.notify();
      return;
    }
    this.pause();
    this._playChime();
    if (this.phase === 'focus') {
      const mins = Math.max(1, Math.round(this.elapsedFocusSec / 60) || this.focusMinutes);
      this.pendingCompletion = {
        subject: this.subject,
        chapter: this.chapter,
        minutes: mins,
        date: todayISO()
      };
      this.phase = 'break';
      this.remainingSec = this.breakMinutes * 60;
      this.elapsedFocusSec = 0;
      this._sendNotification('Focus session complete', `${mins} minutes completed. Save this session?`);
    } else {
      this.phase = 'focus';
      this.remainingSec = this.focusMinutes * 60;
      this._sendNotification('Break finished', 'Ready for your next focus block.');
    }
    this.notify();
  }

  completeEarly() {
    if (this.phase !== 'focus' || this.elapsedFocusSec < 60) return false;
    this.pause();
    const mins = Math.round(this.elapsedFocusSec / 60);
    this.pendingCompletion = {
      subject: this.subject,
      chapter: this.chapter,
      minutes: mins,
      date: todayISO()
    };
    this.remainingSec = this.focusMinutes * 60;
    this.elapsedFocusSec = 0;
    this.notify();
    return true;
  }

  resolvePending(saveSession, note = '') {
    const p = this.pendingCompletion;
    this.pendingCompletion = null;
    if (saveSession && p) {
      store.logStudySession({
        subject: p.subject,
        chapter: p.chapter,
        minutes: p.minutes,
        date: p.date,
        note,
        source: 'timer'
      });
    }
    this.notify();
  }

  formatRemaining() {
    const m = Math.floor(this.remainingSec / 60);
    const s = this.remainingSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  progressPct() {
    const total = (this.phase === 'focus' ? this.focusMinutes : this.breakMinutes) * 60;
    return total ? Math.round(((total - this.remainingSec) / total) * 100) : 0;
  }

  _playChime() {
    if (!store.state.settings.notifications?.sound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.7);
    } catch (e) {}
  }

  _sendNotification(title, body) {
    if (!store.state.settings.notifications?.browserNotifications) return;
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: './icon-192.png' });
      } catch (e) {}
    }
  }
}

export const timer = new FocusTimer();
