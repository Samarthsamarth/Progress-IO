/**
 * ProgressOS — Store
 * Persistent data layer backed by localStorage.
 * All keys are prefixed to avoid collisions.
 */
const Store = (() => {
  const PREFIX = 'progressos_';

  const DEFAULTS = {
    tasks: [],
    coding_problems: [],
    habits: [],
    habit_logs: [],
    goals: [],
    notes: [],
    sessions: [],
    projects: [],
    achievements: [],
    activity: {},   // keyed by 'YYYY-MM-DD'
    settings: {
      theme: 'dark',
      focusDuration: 25,
      shortBreak: 5,
      longBreak: 15,
      weeklyGoalProblems: 10,
      userName: 'Developer',
      accentColor: 'emerald'
    }
  };

  /* ── Core read / write ───────────────────────────── */

  function get(key) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw !== null) return JSON.parse(raw);
      const def = DEFAULTS[key];
      return def !== undefined ? JSON.parse(JSON.stringify(def)) : null;
    } catch (e) {
      console.error('[Store] get error', key, e);
      return DEFAULTS[key] ?? null;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.error('[Store] set error', key, e);
    }
  }

  /* ── Settings (object, not array) ───────────────── */

  function getSetting(field, fallback) {
    const s = get('settings');
    return s?.[field] ?? fallback;
  }

  function setSetting(field, value) {
    const s = get('settings');
    s[field] = value;
    set('settings', s);
  }

  /* ── Array CRUD ──────────────────────────────────── */

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
  }

  /**
   * Add a new item. Automatically stamps `id` and `createdAt`.
   * Returns the newly created item.
   */
  function add(key, item) {
    const items = get(key) ?? [];
    const newItem = {
      ...item,
      id: generateId(),
      createdAt: new Date().toISOString()
    };
    items.push(newItem);
    set(key, items);
    return newItem;
  }

  /**
   * Update an existing item by id. Merges `updates` into the existing object.
   * Returns the updated item or null if not found.
   */
  function update(key, id, updates) {
    const items = get(key) ?? [];
    const idx = items.findIndex(i => i.id === id);
    if (idx === -1) return null;
    items[idx] = { ...items[idx], ...updates, updatedAt: new Date().toISOString() };
    set(key, items);
    return items[idx];
  }

  /** Remove an item by id. */
  function remove(key, id) {
    const items = get(key) ?? [];
    set(key, items.filter(i => i.id !== id));
  }

  /** Find a single item by id. */
  function getById(key, id) {
    const items = get(key) ?? [];
    return items.find(i => i.id === id) ?? null;
  }

  /* ── Activity (heatmap source of truth) ─────────── */

  /**
   * Increment/merge into today's (or a specific date's) activity record.
   * `updates` can include increments like { tasksCompleted: 1 } or
   * absolute overrides like { hasJournal: true }.
   */
  function incrementActivity(date, field, delta = 1) {
    const activity = get('activity') ?? {};
    const key = date ?? todayStr();
    if (!activity[key]) {
      activity[key] = {
        tasksCompleted: 0,
        problemsSolved: 0,
        focusMinutes: 0,
        habitsCompleted: 0,
        hasJournal: false,
        intensity: 0
      };
    }
    if (typeof activity[key][field] === 'number') {
      activity[key][field] = Math.max(0, activity[key][field] + delta);
    } else {
      activity[key][field] = delta; // boolean fields: pass true/false
    }
    activity[key].intensity = calcIntensity(activity[key]);
    set('activity', activity);
    return activity[key];
  }

  function setActivity(date, field, value) {
    const activity = get('activity') ?? {};
    const key = date ?? todayStr();
    if (!activity[key]) {
      activity[key] = {
        tasksCompleted: 0,
        problemsSolved: 0,
        focusMinutes: 0,
        habitsCompleted: 0,
        hasJournal: false,
        intensity: 0
      };
    }
    activity[key][field] = value;
    activity[key].intensity = calcIntensity(activity[key]);
    set('activity', activity);
    return activity[key];
  }

  function getActivity(date) {
    const activity = get('activity') ?? {};
    return activity[date] ?? null;
  }

  function recomputeActivity() {
    // Rebuild activity object from raw records — call after bulk import
    const activity = {};

    const tasks = get('tasks') ?? [];
    tasks.filter(t => t.status === 'completed' && t.completedAt).forEach(t => {
      const d = t.completedAt.split('T')[0];
      if (!activity[d]) activity[d] = blankDay();
      activity[d].tasksCompleted++;
    });

    const problems = get('coding_problems') ?? [];
    problems.filter(p => p.dateSolved).forEach(p => {
      const d = p.dateSolved.split('T')[0];
      if (!activity[d]) activity[d] = blankDay();
      activity[d].problemsSolved++;
    });

    const sessions = get('sessions') ?? [];
    sessions.filter(s => s.completedAt).forEach(s => {
      const d = s.completedAt.split('T')[0];
      if (!activity[d]) activity[d] = blankDay();
      activity[d].focusMinutes += s.actualMinutes ?? 0;
    });

    const habitLogs = get('habit_logs') ?? [];
    habitLogs.filter(l => l.completed).forEach(l => {
      const d = l.date;
      if (!activity[d]) activity[d] = blankDay();
      activity[d].habitsCompleted++;
    });

    const notes = get('notes') ?? [];
    notes.filter(n => n.isJournal).forEach(n => {
      const d = (n.date ?? n.createdAt).split('T')[0];
      if (!activity[d]) activity[d] = blankDay();
      activity[d].hasJournal = true;
    });

    Object.values(activity).forEach(day => {
      day.intensity = calcIntensity(day);
    });

    set('activity', activity);
    return activity;
  }

  function blankDay() {
    return { tasksCompleted: 0, problemsSolved: 0, focusMinutes: 0, habitsCompleted: 0, hasJournal: false, intensity: 0 };
  }

  function calcIntensity(day) {
    const score = (day.tasksCompleted * 2)
      + (day.problemsSolved * 3)
      + Math.floor((day.focusMinutes ?? 0) / 15)
      + (day.habitsCompleted ?? 0)
      + (day.hasJournal ? 1 : 0);
    if (score === 0) return 0;
    if (score <= 2) return 1;
    if (score <= 5) return 2;
    if (score <= 10) return 3;
    return 4;
  }

  /* ── Streak helpers ──────────────────────────────── */

  function getStreaks() {
    const activity = get('activity') ?? {};
    const today = todayStr();
    const dates = Object.keys(activity).filter(d => activity[d].intensity > 0).sort();

    let current = 0;
    let longest = 0;
    let streak = 0;
    let cursor = new Date(today);

    while (true) {
      const d = cursor.toISOString().split('T')[0];
      if (activity[d] && activity[d].intensity > 0) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    current = streak;

    // Longest streak
    let tempStreak = 0;
    let prevDate = null;
    for (const d of dates) {
      if (prevDate) {
        const diff = (new Date(d) - new Date(prevDate)) / 86400000;
        if (diff === 1) {
          tempStreak++;
        } else {
          longest = Math.max(longest, tempStreak + 1);
          tempStreak = 0;
        }
      }
      prevDate = d;
    }
    longest = Math.max(longest, tempStreak + 1, current);

    return { current, longest };
  }

  /* ── Utilities ───────────────────────────────────── */

  function todayStr() {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }

  function formatDate(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  /* ── Export / Import ─────────────────────────────── */

  function exportAll() {
    const data = {};
    Object.keys(DEFAULTS).forEach(key => { data[key] = get(key); });
    return JSON.stringify({ version: '1.0', exportedAt: new Date().toISOString(), data }, null, 2);
  }

  function importAll(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    const data = parsed.data ?? parsed;
    let count = 0;
    Object.keys(data).forEach(key => {
      if (key in DEFAULTS) { set(key, data[key]); count++; }
    });
    recomputeActivity();
    return count;
  }

  function clearAll() {
    Object.keys(DEFAULTS).forEach(key => localStorage.removeItem(PREFIX + key));
  }

  function getStorageUsage() {
    let total = 0;
    for (const key in localStorage) {
      if (key.startsWith(PREFIX)) total += (localStorage[key].length + key.length) * 2;
    }
    return total; // bytes
  }

  /* ── Public API ──────────────────────────────────── */
  return {
    get, set,
    getSetting, setSetting,
    add, update, remove, getById,
    generateId, todayStr, formatDate,
    incrementActivity, setActivity, getActivity, recomputeActivity,
    getStreaks,
    exportAll, importAll, clearAll, getStorageUsage
  };
})();
