/**
 * ProgressOS — Dashboard (Redesigned)
 * Editorial layout: header → stat strip → heatmap+today → 3 bottom cards.
 * All new classes use `dash-` prefix. Keeps the same public API.
 */
const Dashboard = (() => {

  /* ── helpers ──────────────────────────────────────── */
  function getTodayStats() {
    const tasks     = Store.get('tasks') ?? [];
    const today     = Store.todayStr();
    const todayTasks = tasks.filter(t => {
      const due = t.dueDate?.split('T')[0];
      const created = t.createdAt?.split('T')[0];
      return due === today || created === today;
    });
    const completed  = todayTasks.filter(t => t.status === 'completed');
    const total      = todayTasks.length;
    const pct        = total > 0 ? Math.round((completed.length / total) * 100) : 0;

    const allCompleted = tasks.filter(t => t.status === 'completed' && t.completedAt?.split('T')[0] === today);

    const problems  = Store.get('coding_problems') ?? [];
    const sessions  = Store.get('sessions') ?? [];
    const goals     = Store.get('goals') ?? [];
    const projects  = Store.get('projects') ?? [];
    const activity  = Store.get('activity') ?? {};

    const totalProblems = problems.length;
    const todayProblems = problems.filter(p => (p.dateSolved ?? '').split('T')[0] === today).length;

    const focusMinsToday = sessions
      .filter(s => s.completedAt?.split('T')[0] === today)
      .reduce((s, r) => s + (r.actualMinutes ?? 0), 0);
    const focusHrsTotal = Math.round(sessions.reduce((s, r) => s + (r.actualMinutes ?? 0), 0) / 60 * 10) / 10;

    const activeGoals     = goals.filter(g => g.status === 'active').length;
    const projectsDone    = projects.filter(p => p.status === 'completed').length;
    const projectsActive  = projects.filter(p => p.status === 'in_progress').length;

    // Weekly score
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);
    const weekDates = new Set();
    for (let d = new Date(weekStart); d <= new Date(); d.setDate(d.getDate() + 1)) {
      weekDates.add(d.toISOString().split('T')[0]);
    }
    let weekScore = 0;
    weekDates.forEach(d => {
      const a = activity[d];
      if (a) weekScore += (a.tasksCompleted ?? 0) * 2 + (a.problemsSolved ?? 0) * 3 + Math.floor((a.focusMinutes ?? 0) / 15);
    });

    // Focus minutes for each day of the last 7 days
    const weekFocus = [];
    const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dStr = d.toISOString().split('T')[0];
      const mins = sessions
        .filter(s => s.completedAt?.split('T')[0] === dStr)
        .reduce((sum, r) => sum + (r.actualMinutes ?? 0), 0);
      weekFocus.push({ day: dayNames[d.getDay()], mins, isToday: i === 0 });
    }

    const streaks = Store.getStreaks();

    // Difficulty breakdown
    const easy   = problems.filter(p => p.difficulty?.toLowerCase() === 'easy').length;
    const medium = problems.filter(p => p.difficulty?.toLowerCase() === 'medium').length;
    const hard   = problems.filter(p => p.difficulty?.toLowerCase() === 'hard').length;

    return {
      todayTotal: total, todayCompleted: completed.length, allCompletedToday: allCompleted.length,
      pct, totalProblems, todayProblems,
      focusMinsToday, focusHrsTotal,
      activeGoals, projectsDone, projectsActive,
      weekScore, streaks, weekFocus,
      easy, medium, hard
    };
  }

  function getGreeting() {
    const name = Store.getSetting('userName', 'Developer');
    const h = new Date().getHours();
    let time;
    if (h < 12) time = 'Good morning';
    else if (h < 17) time = 'Good afternoon';
    else if (h < 21) time = 'Good evening';
    else time = 'Late night';
    return { time, name };
  }

  function getDateStr() {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  /* ── mini heatmap (last 16 weeks) with month labels ── */
  function renderHeatmap() {
    const activity = Store.get('activity') ?? {};
    const today = new Date();
    const WEEKS = 16;
    const startDay = new Date(today);
    startDay.setDate(startDay.getDate() - (WEEKS * 7 - 1));

    // Month labels — track which month each column starts in
    let monthLabels = [];
    let lastMonth = -1;

    let cols = [];
    for (let w = 0; w < WEEKS; w++) {
      let cells = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(startDay);
        date.setDate(startDay.getDate() + w * 7 + d);
        const dateStr = date.toISOString().split('T')[0];
        const rec = activity[dateStr];
        const intensity = rec?.intensity ?? 0;
        const isFuture = date > today;
        cells.push(`<div class="heatmap-cell heat-${isFuture ? 'future' : intensity}" title="${dateStr}: ${intensity > 0 ? 'Level ' + intensity : 'No activity'}"></div>`);
      }

      // Check month of first day of this week
      const weekFirstDay = new Date(startDay);
      weekFirstDay.setDate(startDay.getDate() + w * 7);
      const mo = weekFirstDay.getMonth();
      if (mo !== lastMonth) {
        const moName = weekFirstDay.toLocaleString('default', { month: 'short' });
        monthLabels.push(`<span class="month-label" style="grid-column:${w + 1}">${moName}</span>`);
        lastMonth = mo;
      }

      cols.push(`<div class="heatmap-col">${cells.join('')}</div>`);
    }

    return `
      <div class="dash-heatmap-months" style="display:grid;grid-template-columns:repeat(${WEEKS}, 15px);gap:3px;">${monthLabels.join('')}</div>
      <div class="dash-heatmap-wrap">
        <div style="display:flex;gap:3px;min-width:max-content">${cols.join('')}</div>
      </div>
      <div class="heatmap-legend" style="margin-top:8px">
        <span>Less</span>
        <div class="heatmap-cell heat-0" style="width:10px;height:10px"></div>
        <div class="heatmap-cell heat-1" style="width:10px;height:10px"></div>
        <div class="heatmap-cell heat-2" style="width:10px;height:10px"></div>
        <div class="heatmap-cell heat-3" style="width:10px;height:10px"></div>
        <div class="heatmap-cell heat-4" style="width:10px;height:10px"></div>
        <span>More</span>
      </div>`;
  }

  /* ── stat strip (1 featured + 5 secondary) ───────── */
  function buildStatStrip(s) {
    function tile(icon, label, value, sub, featured = false) {
      const cls = featured ? 'dash-stat-tile dash-stat-featured dash-animate-in' : 'dash-stat-tile dash-animate-in';
      return `
        <div class="${cls}">
          <div class="dash-stat-icon"><i data-lucide="${icon}"></i></div>
          <div class="dash-stat-value" data-countup="${value}">${value}</div>
          <div class="dash-stat-label">${label}</div>
          ${sub ? `<div class="dash-stat-sub">${sub}</div>` : ''}
        </div>`;
    }

    return `
      ${tile('check-square', 'Tasks Today', `${s.allCompletedToday}/${s.todayTotal}`, `${s.pct}% complete`, true)}
      ${tile('code-2', 'Problems Solved', s.totalProblems, `+${s.todayProblems} today`)}
      ${tile('timer', 'Focus Hours', s.focusHrsTotal + 'h', `${s.focusMinsToday}m today`)}
      ${tile('target', 'Active Goals', s.activeGoals, '')}
      ${tile('folder-open', 'Projects', s.projectsActive, `${s.projectsDone} done`)}
      ${tile('activity', 'Week Score', s.weekScore, 'Last 7 days')}
    `;
  }

  /* ── bottom cards ─────────────────────────────────── */
  function renderCodingCard(s) {
    if (s.totalProblems === 0) {
      return `
        <div class="dash-empty">
          <i data-lucide="code-2" class="dash-empty-icon"></i>
          <div class="dash-empty-text">No problems solved yet. Head to Coding & DSA to log your first.</div>
        </div>`;
    }

    const max = Math.max(s.easy, s.medium, s.hard, 1);
    return `
      <div class="dash-inline-stat">
        <span class="dash-inline-stat-value" data-countup="${s.totalProblems}">${s.totalProblems}</span>
        <span class="dash-inline-stat-unit">problems total</span>
      </div>
      <div class="dash-diff-bars">
        <div class="dash-diff-row">
          <span class="dash-diff-label">Easy</span>
          <div class="dash-diff-track"><div class="dash-diff-fill diff-easy" style="width:${(s.easy / max * 100)}%"></div></div>
          <span class="dash-diff-count">${s.easy}</span>
        </div>
        <div class="dash-diff-row">
          <span class="dash-diff-label">Medium</span>
          <div class="dash-diff-track"><div class="dash-diff-fill diff-medium" style="width:${(s.medium / max * 100)}%"></div></div>
          <span class="dash-diff-count">${s.medium}</span>
        </div>
        <div class="dash-diff-row">
          <span class="dash-diff-label">Hard</span>
          <div class="dash-diff-track"><div class="dash-diff-fill diff-hard" style="width:${(s.hard / max * 100)}%"></div></div>
          <span class="dash-diff-count">${s.hard}</span>
        </div>
      </div>`;
  }

  function renderFocusCard(s) {
    const maxMins = Math.max(...s.weekFocus.map(f => f.mins), 1);

    if (s.focusHrsTotal === 0 && s.focusMinsToday === 0) {
      return `
        <div class="dash-empty">
          <i data-lucide="timer" class="dash-empty-icon"></i>
          <div class="dash-empty-text">No focus sessions yet. Start a timer to begin tracking.</div>
        </div>`;
    }

    return `
      <div class="dash-inline-stat">
        <span class="dash-inline-stat-value" data-countup="${s.focusMinsToday}">${s.focusMinsToday}</span>
        <span class="dash-inline-stat-unit">min today</span>
      </div>
      <div class="dash-week-bars">
        ${s.weekFocus.map(f => `
          <div class="dash-week-bar">
            <div class="dash-week-bar-fill ${f.isToday ? 'bar-today' : ''}" style="height:${Math.max(3, (f.mins / maxMins) * 100)}%"></div>
            <span class="dash-week-day">${f.day}</span>
          </div>
        `).join('')}
      </div>`;
  }

  function renderGoalsCard(s) {
    const goals = (Store.get('goals') ?? []).filter(g => g.status === 'active').slice(0, 4);

    if (goals.length === 0) {
      return `
        <div class="dash-empty">
          <i data-lucide="target" class="dash-empty-icon"></i>
          <div class="dash-empty-text">No active goals. Set one in the Goals page to track progress here.</div>
        </div>`;
    }

    return `
      <div class="dash-goal-list">
        ${goals.map(g => {
          const pct = g.progress ?? 0;
          return `
            <div class="dash-goal-row">
              <div class="dash-goal-name">${escapeHtml(g.title)}</div>
              <div class="dash-goal-meta">
                <div class="dash-goal-track"><div class="dash-goal-fill" style="width:${pct}%"></div></div>
                <span class="dash-goal-pct">${pct}%</span>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  /* ── today's tasks ───────────────────────────────── */
  function renderTodayTasks() {
    const tasks = Store.get('tasks') ?? [];
    const today = Store.todayStr();
    const todayTasks = tasks.filter(t => {
      const due = t.dueDate?.split('T')[0];
      const created = t.createdAt?.split('T')[0];
      return due === today || created === today;
    }).sort((a, b) => priorityOrder(a.priority) - priorityOrder(b.priority)).slice(0, 8);

    if (todayTasks.length === 0) {
      return `<div class="dash-empty" style="padding:24px 16px">
        <i data-lucide="clipboard" class="dash-empty-icon"></i>
        <div class="dash-empty-text">No tasks today. Add one above to get started.</div>
      </div>`;
    }

    return `<div class="dash-task-list">
      ${todayTasks.map(t => `
        <div class="dash-task-item" id="task-dash-${t.id}">
          <label class="task-checkbox">
            <input type="checkbox" ${t.status === 'completed' ? 'checked' : ''} onchange="Dashboard.toggleTask('${t.id}', this.checked)">
            <span class="checkbox-visual">
              <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                <path d="M1 5L4.5 8.5L11 1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>
          </label>
          <div class="dash-task-title ${t.status === 'completed' ? 'task-completed' : ''}">${escapeHtml(t.title)}</div>
          ${t.priority ? `<span class="priority-pill ${priorityClass(t.priority)}">${t.priority}</span>` : ''}
        </div>
      `).join('')}
    </div>`;
  }

  /* ── animations ──────────────────────────────────── */
  function animateEntrance() {
    // Skip if user prefers reduced motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Staggered fade-up
    const items = document.querySelectorAll('.dash-animate-in');
    items.forEach((el, i) => {
      el.style.animationDelay = `${i * 40}ms`;
    });

    // Count-up animation on stat values
    document.querySelectorAll('[data-countup]').forEach(el => {
      const raw = el.getAttribute('data-countup');
      const text = el.textContent;

      // Try to parse a number from the value
      const match = raw.match(/^(\d+(?:\.\d+)?)/);
      if (!match) return;

      const target = parseFloat(match[1]);
      const suffix = raw.slice(match[0].length); // e.g. "h", "/5"
      const isFloat = raw.includes('.');
      const duration = 600;
      const start = performance.now();

      function update(now) {
        const progress = Math.min((now - start) / duration, 1);
        // Ease-out quad
        const eased = 1 - (1 - progress) * (1 - progress);
        const current = eased * target;
        el.textContent = (isFloat ? current.toFixed(1) : Math.round(current)) + suffix;
        if (progress < 1) requestAnimationFrame(update);
      }

      el.textContent = (isFloat ? '0.0' : '0') + suffix;
      requestAnimationFrame(update);
    });
  }

  /* ── main render ─────────────────────────────────── */
  function render() {
    const app = document.getElementById('app');
    const s = getTodayStats();
    const { time, name } = getGreeting();
    const dateStr = getDateStr();
    const quote = getDailyQuote();

    const streakActive = s.streaks.current > 0;
    const streakText = streakActive
      ? `${s.streaks.current} day${s.streaks.current !== 1 ? 's' : ''}`
      : 'Start a streak';

    app.innerHTML = `
      <div class="page-enter dash-page">

        <!-- ── Header ── -->
        <div class="dash-header dash-animate-in">
          <div class="dash-header-left">
            <div class="dash-greeting">${time}, <strong>${escapeHtml(name)}</strong></div>
            <div class="dash-date">${dateStr}</div>
            <div class="dash-quote">${escapeHtml(quote)}</div>
          </div>
          <div class="dash-header-right">
            <div class="dash-streak" data-active="${streakActive}">
              <i data-lucide="flame"></i>
              <span>${streakText}</span>
            </div>
            <div class="dash-ring-wrap">
              ${renderProgressRing(s.pct, 72, 5)}
              <span class="dash-ring-caption">Today</span>
            </div>
          </div>
        </div>

        <!-- ── Stat Strip ── -->
        <div class="dash-stat-strip" id="stats-grid">
          ${buildStatStrip(s)}
        </div>

        <!-- ── Row 3: Heatmap + Today's Tasks ── -->
        <div class="dash-row-mid">
          <div class="dash-card dash-animate-in">
            <div class="dash-card-header">
              <span class="dash-card-title">Activity</span>
              <a href="#heatmap" class="btn btn-ghost btn-sm">Full heatmap <i data-lucide="arrow-right"></i></a>
            </div>
            <div id="dash-heatmap">${renderHeatmap()}</div>
          </div>
          <div class="dash-card dash-animate-in">
            <div class="dash-card-header">
              <span class="dash-card-title">Today's Tasks</span>
              <a href="#tasks" class="btn btn-ghost btn-sm">All <i data-lucide="arrow-right"></i></a>
            </div>
            <div class="dash-quick-add">
              <input id="quick-task-input" class="form-input" placeholder="Add a task..." maxlength="200" />
              <button class="btn btn-primary" onclick="Dashboard.quickAddTask()">
                <i data-lucide="plus"></i>
              </button>
            </div>
            <div id="dashboard-task-list">${renderTodayTasks()}</div>
          </div>
        </div>

        <!-- ── Row 4: Bottom Cards ── -->
        <div class="dash-row-bottom">
          <div class="dash-card dash-animate-in">
            <div class="dash-card-header">
              <span class="dash-card-title">Coding & DSA</span>
              <a href="#coding" class="btn btn-ghost btn-sm">View <i data-lucide="arrow-right"></i></a>
            </div>
            ${renderCodingCard(s)}
          </div>
          <div class="dash-card dash-animate-in">
            <div class="dash-card-header">
              <span class="dash-card-title">Focus</span>
              <a href="#timer" class="btn btn-ghost btn-sm">Timer <i data-lucide="arrow-right"></i></a>
            </div>
            ${renderFocusCard(s)}
          </div>
          <div class="dash-card dash-animate-in">
            <div class="dash-card-header">
              <span class="dash-card-title">Goals</span>
              <a href="#goals" class="btn btn-ghost btn-sm">View <i data-lucide="arrow-right"></i></a>
            </div>
            ${renderGoalsCard(s)}
          </div>
        </div>

      </div>
    `;

    // Enter key for quick-add
    document.getElementById('quick-task-input')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') Dashboard.quickAddTask();
    });

    if (window.lucide) lucide.createIcons({ elements: [app] });

    // Trigger entrance animations after a frame
    requestAnimationFrame(() => animateEntrance());
  }

  /* ── actions ─────────────────────────────────────── */
  function quickAddTask() {
    const input = document.getElementById('quick-task-input');
    const title = input?.value.trim();
    if (!title) { input?.focus(); return; }

    Store.add('tasks', {
      title,
      description: '',
      category: 'General',
      priority: 'medium',
      dueDate: Store.todayStr(),
      status: 'not_started',
      tags: [],
      notes: ''
    });

    input.value = '';
    Toast.success('Task added!');
    EventBus.emit('data:changed', {});
    refreshDashboardTasks();
    refreshStats();
  }

  function toggleTask(id, checked) {
    const now = new Date().toISOString();
    const task = Store.getById('tasks', id);
    if (!task) return;
    const wasCompleted = task.status === 'completed';

    Store.update('tasks', id, {
      status: checked ? 'completed' : 'not_started',
      completedAt: checked ? now : null
    });

    if (checked && !wasCompleted) {
      EventBus.emit('task:completed', { task: Store.getById('tasks', id) });
      Toast.success('Task completed!');
    } else if (!checked && wasCompleted) {
      EventBus.emit('task:uncompleted', { task: Store.getById('tasks', id) });
    }

    // Update visual inline
    const row = document.getElementById(`task-dash-${id}`);
    if (row) {
      const title = row.querySelector('.dash-task-title');
      if (title) title.classList.toggle('task-completed', checked);
    }
    refreshStats();
  }

  function refreshDashboardTasks() {
    const el = document.getElementById('dashboard-task-list');
    if (el) {
      el.innerHTML = renderTodayTasks();
      if (window.lucide) lucide.createIcons({ elements: [el] });
    }
  }

  function refreshStats() {
    const grid = document.getElementById('stats-grid');
    if (!grid) return;
    const s = getTodayStats();
    grid.innerHTML = buildStatStrip(s);
    if (window.lucide) lucide.createIcons({ elements: [grid] });
  }

  return { render, quickAddTask, toggleTask, refreshStats, refreshDashboardTasks };
})();
