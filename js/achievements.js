// achievements.js – Achievements & Badges module for ProgressOS
// Uses Store and EventBus, defines badge list, checks conditions, awards badges, renders grid.

const Achievements = (() => {
  const STORAGE_KEY = 'achievements';
  const BADGES = [
    { id: 'first_task', name: 'First Step', desc: 'Complete your first task', icon: 'check-circle', color: '#10b981', check: () => (Store.get('tasks') || []).some(t => t.status === 'completed') },
    { id: 'first_problem', name: 'Code Initiate', desc: 'Solve your first coding problem', icon: 'code-2', color: '#3b82f6', check: () => (Store.get('coding_problems') || []).length > 0 },
    { id: 'streak_7', name: 'Week Warrior', desc: '7-day activity streak', icon: 'flame', color: '#ef4444', check: () => Store.getStreaks().current >= 7 },
    { id: 'streak_30', name: 'Consistency King', desc: '30-day activity streak', icon: 'crown', color: '#f59e0b', check: () => Store.getStreaks().current >= 30 },
    { id: 'active_30', name: 'Month Maker', desc: '30 active days total', icon: 'calendar-check', color: '#8b5cf6', check: () => Object.values(Store.get('activity') || {}).filter(a => a.intensity > 0).length >= 30 },
    { id: 'problems_10', name: 'Problem Solver', desc: 'Solve 10 problems', icon: 'cpu', color: '#3b82f6', check: () => (Store.get('coding_problems') || []).length >= 10 },
    { id: 'problems_50', name: 'Algorithm Ace', desc: 'Solve 50 problems', icon: 'zap', color: '#a3e635', check: () => (Store.get('coding_problems') || []).length >= 50 },
    { id: 'problems_100', name: 'Centennial Coder', desc: 'Solve 100 problems', icon: 'award', color: '#f59e0b', check: () => (Store.get('coding_problems') || []).length >= 100 },
    { id: 'first_project', name: 'Builder', desc: 'Complete your first project', icon: 'package', color: '#8b5cf6', check: () => (Store.get('projects') || []).some(p => p.status === 'completed') },
    { id: 'tasks_10', name: 'Task Machine', desc: 'Complete 10 tasks total', icon: 'list-checks', color: '#10b981', check: () => (Store.get('tasks') || []).filter(t => t.status === 'completed').length >= 10 },
    { id: 'tasks_50', name: 'Productivity Pro', desc: 'Complete 50 tasks total', icon: 'trending-up', color: '#a3e635', check: () => (Store.get('tasks') || []).filter(t => t.status === 'completed').length >= 50 },
    { id: 'focus_10h', name: 'Deep Focus', desc: 'Log 10 hours of focused work', icon: 'brain', color: '#8b5cf6', check: () => (Store.get('sessions') || []).reduce((s, r) => s + (r.actualMinutes || 0), 0) >= 600 },
    { id: 'journaler', name: 'Journaler', desc: 'Write 7 journal entries', icon: 'book-open', color: '#f59e0b', check: () => (Store.get('notes') || []).filter(n => n.isJournal).length >= 7 },
    { id: 'goal_complete', name: 'Goal Getter', desc: 'Complete your first goal', icon: 'target', color: '#10b981', check: () => (Store.get('goals') || []).some(g => g.status === 'completed') },
    { id: 'habit_streak_7', name: 'Habit Hero', desc: 'Maintain any habit for 7 days straight', icon: 'repeat', color: '#ef4444', check: () => {
        const habits = Store.get('habits') || [];
        const logs = Store.get('habit_logs') || [];
        return habits.some(h => {
          let streak = 0;
          for (let i = 0; i < 30; i++) {
            const d = new Date(); d.setDate(d.getDate() - i);
            const ds = d.toISOString().split('T')[0];
            if (logs.some(l => l.habitId === h.id && l.date === ds && l.completed)) streak++; else break;
          }
          return streak >= 7;
        });
      }
    }
  ];

  const loadEarned = () => Store.get(STORAGE_KEY) || [];
  const saveEarned = (list) => Store.set(STORAGE_KEY, list);

  const checkAndAward = () => {
    const earned = loadEarned();
    let changed = false;
    BADGES.forEach(b => {
      if (earned.some(e => e.id === b.id)) return; // already earned
      if (b.check()) {
        earned.push({ id: b.id, earnedAt: new Date().toISOString() });
        Toast.success(`🏆 Achievement unlocked: ${b.name}!`);
        changed = true;
      }
    });
    if (changed) {
      saveEarned(earned);
      EventBus.emit('achievements:changed', {});
    }
  };

  const render = (containerId = 'app') => {
    const container = document.getElementById(containerId);
    if (!container) return;
    // stats header
    const earned = loadEarned();
    const total = BADGES.length;
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Achievements</h1>
        <div>${earned.length} of ${total} unlocked</div>
      </div>
      <div class="page-body">
        <div class="achievements-grid">
          ${BADGES.map(renderBadge).join('')}
        </div>
      </div>`;
  };

  const renderBadge = (badge) => {
    const earned = loadEarned().find(e => e.id === badge.id);
    const earnedClass = earned ? 'badge-earned' : 'badge-locked';
    const style = badge.color;
    const iconSvg = `<i data-lucide='${badge.icon}' style="color:${earned ? style : '#999'}"></i>`;
    const desc = earned ? `Earned ${new Date(earned.earnedAt).toLocaleDateString()}` : badge.desc;
    return `
      <div class="badge-card card ${earnedClass}" data-id="${badge.id}">
        <div class="badge-icon" style="background:${earned ? style + '33' : '#333'}; border-radius:50%; width:60px; height:60px; display:flex; align-items:center; justify-content:center;">
          ${iconSvg}
        </div>
        <div class="badge-name">${escapeHtml(badge.name)}</div>
        <div class="badge-desc">${escapeHtml(desc)}</div>
      </div>`;
  };

  // helper escape
  const escapeHtml = (str) => String(str).replace(/[&<"'>]/g, (s) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[s]);

  // Listen to relevant data changes to re‑evaluate badges
  const listen = () => {
    const events = ['tasks:changed', 'coding:solved', 'projects:changed', 'sessions:changed', 'notes:changed', 'goals:changed', 'habits:changed'];
    events.forEach(ev => EventBus.on(ev, checkAndAward));
    // also check on initial load
    checkAndAward();
  };

  // Initialize listeners
  listen();

  return { render, checkAndAward, check: checkAndAward };
})();

window.Achievements = Achievements;
