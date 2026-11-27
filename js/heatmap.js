/**
 * ProgressOS — Contribution Heatmap
 * GitHub-style full-year activity calendar.
 */
const Heatmap = (() => {

  /* ── build the grid ──────────────────────────────── */
  function buildGrid() {
    const activity = Store.get('activity') ?? {};
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    // Start from 52 weeks ago, on the Sunday of that week
    const start = new Date(today);
    start.setDate(start.getDate() - 364);
    // Align to Sunday
    start.setDate(start.getDate() - start.getDay());
    start.setHours(0, 0, 0, 0);

    const todayStr = Store.todayStr();
    const weeks = [];
    let current = new Date(start);

    while (current <= today) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = current.toISOString().split('T')[0];
        const isFuture = dateStr > todayStr;
        const rec = activity[dateStr];
        week.push({
          date: dateStr,
          intensity: isFuture ? -1 : (rec?.intensity ?? 0),
          data: rec ?? null,
          isToday: dateStr === todayStr,
          isFuture
        });
        current.setDate(current.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }

  /* ── month labels ────────────────────────────────── */
  function buildMonthLabels(weeks) {
    const labels = new Array(weeks.length).fill('');
    let lastMonth = -1;
    weeks.forEach((week, i) => {
      const d = new Date(week[0].date);
      if (d.getMonth() !== lastMonth) {
        labels[i] = d.toLocaleDateString('en-US', { month: 'short' });
        lastMonth = d.getMonth();
      }
    });
    return labels;
  }

  /* ── streak & summary stats ──────────────────────── */
  function getStats() {
    const activity = Store.get('activity') ?? {};
    const streaks = Store.getStreaks();

    const activeDays = Object.values(activity).filter(a => a.intensity > 0).length;
    const allDates = Object.keys(activity).filter(d => (activity[d]?.intensity ?? 0) > 0).sort();

    let mostProductiveDay = null;
    let maxScore = 0;
    Object.entries(activity).forEach(([date, a]) => {
      const score = (a.tasksCompleted ?? 0) * 2 + (a.problemsSolved ?? 0) * 3 + Math.floor((a.focusMinutes ?? 0) / 15) + (a.habitsCompleted ?? 0);
      if (score > maxScore) { maxScore = score; mostProductiveDay = date; }
    });

    const totalTasks    = Object.values(activity).reduce((s, a) => s + (a.tasksCompleted ?? 0), 0);
    const totalProblems = Object.values(activity).reduce((s, a) => s + (a.problemsSolved ?? 0), 0);
    const totalMinutes  = Object.values(activity).reduce((s, a) => s + (a.focusMinutes ?? 0), 0);

    return { ...streaks, activeDays, mostProductiveDay, totalTasks, totalProblems, totalMinutes };
  }

  /* ── full page render ────────────────────────────── */
  function renderPage() {
    const app = document.getElementById('app');
    const weeks = buildGrid();
    const monthLabels = buildMonthLabels(weeks);
    const stats = getStats();

    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Render month label row
    const monthRow = monthLabels.map((label, i) =>
      `<div style="width:17px;text-align:left;font-size:11px;color:var(--text-muted)">${label}</div>`
    ).join('');

    // Render grid columns (one per week)
    const gridCols = weeks.map(week => {
      const cells = week.map(day => {
        const cls = day.intensity === -1 ? 'heat-future' : `heat-${day.intensity}`;
        const border = day.isToday ? 'outline:2px solid var(--accent-green);outline-offset:1px;' : '';
        const detail = day.data
          ? `${day.data.tasksCompleted ?? 0} tasks, ${day.data.problemsSolved ?? 0} problems, ${day.data.focusMinutes ?? 0}min focus, ${day.data.habitsCompleted ?? 0} habits`
          : 'No activity';
        return `<div class="heatmap-cell ${cls}" style="${border}" 
          data-date="${day.date}" 
          data-tooltip="${day.date}: ${detail}"
          onclick="Heatmap.showDayDetail('${day.date}')">
        </div>`;
      }).join('');
      return `<div class="heatmap-col">${cells}</div>`;
    }).join('');

    app.innerHTML = `
      <div class="page-enter">
        <div class="page-header">
          <h1 class="page-title">Activity Heatmap</h1>
          <p class="page-subtitle">Your year of productivity at a glance</p>
        </div>

        <div class="page-body">
          <!-- Stats row -->
          <div class="grid-4 mb-24">
            ${[
              ['flame', 'Current Streak', `${stats.current} days`, 'var(--accent-red)', 'rgba(239,68,68,0.15)'],
              ['trophy', 'Longest Streak', `${stats.longest} days`, 'var(--accent-orange)', 'rgba(245,158,11,0.15)'],
              ['calendar-check', 'Active Days', `${stats.activeDays}`, 'var(--accent-green)', 'rgba(16,185,129,0.15)'],
              ['star', 'Best Day', stats.mostProductiveDay ? formatDateShort(stats.mostProductiveDay) : 'None yet', 'var(--accent-violet)', 'rgba(139,92,246,0.15)'],
            ].map(([icon, label, val, color, bg]) => `
              <div class="stat-card card">
                <div class="stat-icon" style="background:${bg};color:${color}"><i data-lucide="${icon}"></i></div>
                <div><div class="stat-value">${val}</div><div class="stat-label">${label}</div></div>
              </div>
            `).join('')}
          </div>

          <!-- Heatmap -->
          <div class="card" style="overflow-x:auto">
            <div class="heatmap-container">
              <!-- Month labels -->
              <div style="display:flex;margin-left:32px;gap:0;margin-bottom:4px">
                ${monthLabels.map(l => `<div style="min-width:17px;font-size:11px;color:var(--text-muted)">${l}</div>`).join('')}
              </div>
              <div style="display:flex;gap:0">
                <!-- Day labels -->
                <div style="display:flex;flex-direction:column;gap:3px;margin-right:6px;padding-top:0px">
                  ${dayLabels.map((d, i) => `<div style="height:14px;line-height:14px;font-size:10px;color:var(--text-muted);width:26px">${i % 2 !== 0 ? d : ''}</div>`).join('')}
                </div>
                <!-- Grid -->
                <div class="heatmap-grid" id="heatmap-grid">
                  ${gridCols}
                </div>
              </div>

              <!-- Legend -->
              <div class="heatmap-legend">
                <span>Less</span>
                ${[0,1,2,3,4].map(i => `<div class="legend-square heat-${i}" title="Intensity ${i}"></div>`).join('')}
                <span>More</span>
              </div>
            </div>
          </div>

          <!-- Totals -->
          <div class="grid-3 mt-24">
            <div class="card text-center">
              <div class="stat-value">${stats.totalTasks}</div>
              <div class="stat-label">Total Tasks Completed</div>
            </div>
            <div class="card text-center">
              <div class="stat-value">${stats.totalProblems}</div>
              <div class="stat-label">Total Problems Solved</div>
            </div>
            <div class="card text-center">
              <div class="stat-value">${Math.round(stats.totalMinutes / 60 * 10) / 10}h</div>
              <div class="stat-label">Total Focus Hours</div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Add tooltip behavior
    setupTooltips();
    if (window.lucide) lucide.createIcons({ elements: [app] });
  }

  /* ── tooltip ─────────────────────────────────────── */
  function setupTooltips() {
    let tooltip = document.getElementById('heatmap-tooltip');
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.id = 'heatmap-tooltip';
      tooltip.style.cssText = `
        position:fixed;pointer-events:none;z-index:500;
        background:var(--bg-elevated);border:1px solid var(--border);
        color:var(--text-primary);font-size:12px;padding:8px 12px;
        border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,0.4);
        display:none;max-width:220px;line-height:1.5;
      `;
      document.body.appendChild(tooltip);
    }

    document.querySelectorAll('.heatmap-cell').forEach(cell => {
      cell.addEventListener('mouseenter', e => {
        tooltip.textContent = cell.getAttribute('data-tooltip') ?? '';
        tooltip.style.display = 'block';
      });
      cell.addEventListener('mousemove', e => {
        tooltip.style.left = (e.clientX + 12) + 'px';
        tooltip.style.top  = (e.clientY + 12) + 'px';
      });
      cell.addEventListener('mouseleave', () => {
        tooltip.style.display = 'none';
      });
    });
  }

  /* ── day detail modal ────────────────────────────── */
  function showDayDetail(dateStr) {
    const activity = Store.get('activity') ?? {};
    const tasks    = Store.get('tasks') ?? [];
    const problems = Store.get('coding_problems') ?? [];
    const sessions = Store.get('sessions') ?? [];
    const habits   = Store.get('habit_logs') ?? [];
    const notes    = Store.get('notes') ?? [];

    const a = activity[dateStr] ?? {};
    const dayTasks    = tasks.filter(t => t.completedAt?.split('T')[0] === dateStr);
    const dayProblems = problems.filter(p => p.dateSolved?.split('T')[0] === dateStr);
    const daySessions = sessions.filter(s => s.completedAt?.split('T')[0] === dateStr);
    const dayHabits   = habits.filter(h => h.date === dateStr && h.completed);
    const dayNotes    = notes.filter(n => (n.date ?? n.createdAt)?.split('T')[0] === dateStr);

    const dateLabel = new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    const body = `
      <div class="flex items-center gap-12 mb-16">
        <div class="stat-icon" style="background:rgba(16,185,129,0.15);color:var(--accent-green);width:48px;height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center">
          <i data-lucide="calendar-days"></i>
        </div>
        <div>
          <div class="font-semibold">${dateLabel}</div>
          <div class="text-sm text-secondary">Intensity level: ${a.intensity ?? 0}/4</div>
        </div>
      </div>

      <div class="grid-2 mb-16">
        ${[
          ['check-square', `${a.tasksCompleted ?? 0} tasks`, 'var(--accent-green)'],
          ['code-2', `${a.problemsSolved ?? 0} problems`, 'var(--accent-blue)'],
          ['timer', `${a.focusMinutes ?? 0}min focus`, 'var(--accent-violet)'],
          ['repeat', `${a.habitsCompleted ?? 0} habits`, 'var(--accent-orange)'],
        ].map(([icon, val, color]) => `
          <div class="card-sm card flex items-center gap-10">
            <i data-lucide="${icon}" style="color:${color};width:18px;height:18px"></i>
            <span class="font-medium text-sm">${val}</span>
          </div>
        `).join('')}
      </div>

      ${dayTasks.length > 0 ? `
        <div class="mb-12">
          <div class="text-sm font-semibold mb-8">✅ Completed Tasks</div>
          ${dayTasks.map(t => `<div class="text-sm text-secondary mb-4">· ${escapeHtml(t.title)}</div>`).join('')}
        </div>` : ''}

      ${dayProblems.length > 0 ? `
        <div class="mb-12">
          <div class="text-sm font-semibold mb-8">💻 Problems Solved</div>
          ${dayProblems.map(p => `<div class="text-sm text-secondary mb-4">· ${escapeHtml(p.title)} <span class="chip ${difficultyClass(p.difficulty)}">${p.difficulty}</span></div>`).join('')}
        </div>` : ''}

      ${daySessions.length > 0 ? `
        <div class="mb-12">
          <div class="text-sm font-semibold mb-8">⏱ Focus Sessions</div>
          ${daySessions.map(s => `<div class="text-sm text-secondary mb-4">· ${s.actualMinutes}min${s.taskTitle ? ' — ' + escapeHtml(s.taskTitle) : ''}</div>`).join('')}
        </div>` : ''}

      ${dayNotes.length > 0 ? `
        <div class="mb-12">
          <div class="text-sm font-semibold mb-8">📝 Notes / Journal</div>
          ${dayNotes.map(n => `<div class="text-sm text-secondary mb-4">· ${escapeHtml(n.title || n.content?.substring(0, 60) || 'Note')}</div>`).join('')}
        </div>` : ''}

      ${!a.intensity && !dayTasks.length && !dayProblems.length ? `
        <div class="text-center text-muted" style="padding:24px 0">No activity recorded for this day.</div>
      ` : ''}
    `;

    Modal.open(dateLabel, body, { footer: '<button class="btn btn-ghost" onclick="Modal.close()">Close</button>' });
  }

  return { renderPage, showDayDetail };
})();
