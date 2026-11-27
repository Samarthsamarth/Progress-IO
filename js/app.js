/**
 * ProgressOS — App Core
 * Event bus, client-side router, toast system, modal system, global helpers.
 */

/* ══════════════════════════════════════════════════════════
   EVENT BUS
   ══════════════════════════════════════════════════════════ */
const EventBus = (() => {
  const listeners = {};
  function on(event, cb) {
    (listeners[event] = listeners[event] ?? []).push(cb);
    return () => off(event, cb);
  }
  function off(event, cb) {
    if (!listeners[event]) return;
    listeners[event] = listeners[event].filter(fn => fn !== cb);
  }
  function emit(event, data) {
    (listeners[event] ?? []).forEach(cb => { try { cb(data); } catch (e) { console.error(e); } });
    (listeners['*'] ?? []).forEach(cb => { try { cb(event, data); } catch (e) { console.error(e); } });
  }
  return { on, off, emit };
})();

/* ══════════════════════════════════════════════════════════
   TOAST NOTIFICATIONS
   ══════════════════════════════════════════════════════════ */
const Toast = (() => {
  function show(message, type = 'success', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { success: 'check-circle', error: 'x-circle', warning: 'alert-triangle', info: 'info' };
    toast.innerHTML = `
      <i data-lucide="${icons[type] ?? 'info'}" class="toast-icon"></i>
      <span>${message}</span>
      <button class="toast-close" onclick="this.closest('.toast').remove()"><i data-lucide="x"></i></button>
    `;
    container.appendChild(toast);
    if (window.lucide) lucide.createIcons({ icons: {}, elements: [toast] });
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, duration);
  }
  return { show, success: m => show(m, 'success'), error: m => show(m, 'error'), warning: m => show(m, 'warning'), info: m => show(m, 'info') };
})();

/* ══════════════════════════════════════════════════════════
   MODAL SYSTEM
   ══════════════════════════════════════════════════════════ */
const Modal = (() => {
  let onConfirmCb = null;

  function open(title, bodyHTML, opts = {}) {
    const overlay = document.getElementById('modal-overlay');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    const modalFooter = document.getElementById('modal-footer');
    const modalSize = document.getElementById('modal-dialog');

    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHTML;
    modalSize.className = 'modal-dialog ' + (opts.size ?? '');

    if (opts.footer !== undefined) {
      modalFooter.innerHTML = opts.footer;
    } else {
      modalFooter.innerHTML = `
        <button class="btn btn-ghost" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-primary" id="modal-confirm-btn">${opts.confirmText ?? 'Save'}</button>
      `;
    }

    overlay.classList.add('active');
    document.body.classList.add('modal-open');

    if (opts.onConfirm) {
      onConfirmCb = opts.onConfirm;
      document.getElementById('modal-confirm-btn')?.addEventListener('click', () => {
        if (onConfirmCb) onConfirmCb();
      });
    }

    if (window.lucide) setTimeout(() => lucide.createIcons({ elements: [overlay] }), 50);

    // Re-run page-specific after-open hooks
    if (opts.afterOpen) setTimeout(opts.afterOpen, 60);
  }

  function confirm(title, message, onConfirm, opts = {}) {
    open(title, `<p class="modal-confirm-msg">${message}</p>`, {
      confirmText: opts.confirmText ?? 'Confirm',
      footer: `
        <button class="btn btn-ghost" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-danger" id="modal-confirm-btn">${opts.confirmText ?? 'Confirm'}</button>
      `,
      onConfirm
    });
    document.getElementById('modal-confirm-btn')?.addEventListener('click', () => {
      onConfirm();
    });
  }

  function close() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.remove('active');
    document.body.classList.remove('modal-open');
    onConfirmCb = null;
  }

  return { open, confirm, close };
})();

/* ══════════════════════════════════════════════════════════
   THEME
   ══════════════════════════════════════════════════════════ */
const Theme = (() => {
  function init() {
    apply(Store.getSetting('theme', 'dark'));
  }
  function toggle() {
    const current = Store.getSetting('theme', 'dark');
    const next = current === 'dark' ? 'light' : 'dark';
    Store.setSetting('theme', next);
    apply(next);
  }
  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.querySelector('[data-lucide]')?.setAttribute('data-lucide', theme === 'dark' ? 'sun' : 'moon');
      if (window.lucide) lucide.createIcons({ elements: [btn] });
    }
  }
  return { init, toggle, apply };
})();

/* ══════════════════════════════════════════════════════════
   ROUTER
   ══════════════════════════════════════════════════════════ */
const Router = (() => {
  const routes = {
    '#dashboard':    () => Dashboard.render(),
    '#tasks':        () => Tasks.render(),
    '#heatmap':      () => Heatmap.renderPage(),
    '#coding':       () => Coding.render(),
    '#habits':       () => Habits.render(),
    '#goals':        () => Goals.render(),
    '#notes':        () => Notes.render(),
    '#timer':        () => Timer.render(),
    '#projects':     () => Projects.render(),
    '#analytics':    () => Analytics.render(),
    '#calendar':     () => Calendar.render(),
    '#achievements': () => Achievements.render(),
    '#settings':     () => Settings.render(),
  };

  function navigate(hash) { window.location.hash = hash; }

  function handleRoute() {
    const hash = window.location.hash || '#dashboard';
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.getAttribute('href') === hash);
    });
    const renderer = routes[hash] ?? routes['#dashboard'];
    renderer();
  }

  function init() {
    window.addEventListener('hashchange', handleRoute);
    handleRoute();
  }

  return { init, navigate, handleRoute };
})();

/* ══════════════════════════════════════════════════════════
   GLOBAL HELPERS
   ══════════════════════════════════════════════════════════ */

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateShort(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function relativeTime(isoStr) {
  if (!isoStr) return '';
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function isToday(dateStr) {
  if (!dateStr) return false;
  return dateStr.split('T')[0] === Store.todayStr();
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return dateStr.split('T')[0] < Store.todayStr();
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date(Store.todayStr());
  const target = new Date(dateStr.split('T')[0]);
  return Math.round((target - today) / 86400000);
}

function priorityOrder(p) {
  return { urgent: 0, high: 1, medium: 2, low: 3 }[p] ?? 4;
}

function priorityClass(p) {
  return { urgent: 'priority-urgent', high: 'priority-high', medium: 'priority-medium', low: 'priority-low' }[p] ?? '';
}

function difficultyClass(d) {
  return { easy: 'diff-easy', medium: 'diff-medium', hard: 'diff-hard' }[d?.toLowerCase()] ?? '';
}

function renderProgressBar(pct, colorClass = '') {
  const clamped = Math.min(100, Math.max(0, pct));
  return `<div class="progress-bar-wrap"><div class="progress-bar-fill ${colorClass}" style="width:${clamped}%"></div></div>`;
}

function renderProgressRing(pct, size = 60, stroke = 5) {
  const r = (size - stroke * 2) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return `
    <svg class="progress-ring" width="${size}" height="${size}">
      <circle class="progress-ring-bg" cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke-width="${stroke}"/>
      <circle class="progress-ring-fill" cx="${size/2}" cy="${size/2}" r="${r}" fill="none"
        stroke-width="${stroke}" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
        transform="rotate(-90 ${size/2} ${size/2})"/>
      <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" class="ring-label">${Math.round(pct)}%</text>
    </svg>`;
}

function motivationalQuotes() {
  return [
    "Small steps every day lead to massive results.",
    "Discipline is choosing between what you want now and what you want most.",
    "Consistency beats intensity every single time.",
    "The best time to start was yesterday. The second best time is now.",
    "You don't rise to the level of your goals. You fall to the level of your systems.",
    "Show up. Stay consistent. Level up.",
    "Progress, not perfection.",
    "Each problem you solve makes you a better developer.",
    "Build something every day. Even if it's small.",
    "Your only competition is who you were yesterday.",
    "Hard work compounds. Start today.",
    "Code, learn, repeat.",
    "Every expert was once a beginner.",
    "Dream big. Start small. Act now.",
    "The secret to getting ahead is getting started."
  ];
}

function getDailyQuote() {
  const quotes = motivationalQuotes();
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  return quotes[dayOfYear % quotes.length];
}

/* ══════════════════════════════════════════════════════════
   APP BOOTSTRAP
   ══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  // Theme init
  Theme.init();

  // Modal close on overlay click
  document.getElementById('modal-overlay')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) Modal.close();
  });

  // Theme toggle
  document.getElementById('theme-toggle')?.addEventListener('click', Theme.toggle);

  // Mobile sidebar
  document.getElementById('menu-toggle')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
  document.getElementById('sidebar-overlay')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
  });

  // Nav link clicks (close mobile sidebar)
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
    });
  });

  // Cross-module event handlers for activity tracking
  EventBus.on('task:completed', ({ task }) => {
    Store.incrementActivity(Store.todayStr(), 'tasksCompleted', 1);
    Achievements.check();
    // Refresh dashboard if visible
    if (window.location.hash === '#dashboard' || !window.location.hash) {
      Dashboard.refreshStats();
    }
  });

  EventBus.on('task:uncompleted', ({ task }) => {
    Store.incrementActivity(Store.todayStr(), 'tasksCompleted', -1);
    if (window.location.hash === '#dashboard' || !window.location.hash) {
      Dashboard.refreshStats();
    }
  });

  EventBus.on('coding:solved', ({ problem }) => {
    const date = problem.dateSolved ?? Store.todayStr();
    Store.incrementActivity(date, 'problemsSolved', 1);
    Achievements.check();
  });

  EventBus.on('habit:toggled', ({ date, delta }) => {
    Store.incrementActivity(date, 'habitsCompleted', delta);
    Achievements.check();
  });

  EventBus.on('session:completed', ({ session }) => {
    const date = session.completedAt?.split('T')[0] ?? Store.todayStr();
    Store.incrementActivity(date, 'focusMinutes', session.actualMinutes ?? 0);
  });

  EventBus.on('journal:saved', () => {
    Store.setActivity(Store.todayStr(), 'hasJournal', true);
  });

  // Start router
  Router.init();

  // Init Lucide icons
  if (window.lucide) lucide.createIcons();
});
