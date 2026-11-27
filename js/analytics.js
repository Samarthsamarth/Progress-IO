/**
 * ProgressOS — Analytics & Reports Module
 * Visual charts powered by Chart.js: task velocity, coding problems, focus hours,
 * habit radar/bars, category donut, and 30-day productivity trend.
 * Includes period selector, stats summaries, and CSV/JSON data export.
 */
const Analytics = (() => {
  let selectedPeriod = 'month'; // 'week' | 'month' | 'year'
  let chartInstances = {};

  /* ── Date range generator ────────────────────────── */

  function getDatesRange(days) {
    const dates = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split('T')[0]);
    }
    return dates;
  }

  function formatDayLabel(dateStr) {
    const parts = dateStr.split('-');
    const d = new Date(parts[0], parseInt(parts[1], 10) - 1, parts[2]);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function formatWeekdayLabel(dateStr) {
    const parts = dateStr.split('-');
    const d = new Date(parts[0], parseInt(parts[1], 10) - 1, parts[2]);
    return d.toLocaleDateString('en-US', { weekday: 'short' });
  }

  /* ── Stats Summary Calculation ───────────────────── */

  function getMonthStats() {
    const today = Store.todayStr();
    const currentYearMonth = today.substring(0, 7); // 'YYYY-MM'

    // Tasks completed this month
    const tasks = Store.get('tasks') ?? [];
    const tasksThisMonth = tasks.filter(t =>
      t.status === 'completed' && t.completedAt && t.completedAt.startsWith(currentYearMonth)
    ).length;

    // Problems solved this month
    const problems = Store.get('coding_problems') ?? [];
    const problemsThisMonth = problems.filter(p =>
      p.dateSolved && p.dateSolved.startsWith(currentYearMonth)
    ).length;

    // Focus hours this month
    const sessions = Store.get('sessions') ?? [];
    const focusMinsThisMonth = sessions
      .filter(s => s.type === 'focus' && s.completedAt && s.completedAt.startsWith(currentYearMonth))
      .reduce((sum, s) => sum + (Number(s.actualMinutes) || 0), 0);
    const focusHoursThisMonth = Math.round((focusMinsThisMonth / 60) * 10) / 10;

    // Habit completion rate this month
    const habits = Store.get('habits') ?? [];
    const habitLogs = Store.get('habit_logs') ?? [];
    let habitRatePct = 0;
    if (habits.length > 0) {
      const logsThisMonth = habitLogs.filter(l => l.completed && l.date && l.date.startsWith(currentYearMonth)).length;
      const todayDayOfMonth = new Date().getDate();
      const possibleCheckins = habits.length * todayDayOfMonth;
      habitRatePct = possibleCheckins > 0 ? Math.min(100, Math.round((logsThisMonth / possibleCheckins) * 100)) : 0;
    }

    return { tasksThisMonth, problemsThisMonth, focusHoursThisMonth, habitRatePct };
  }

  /* ── Period Selector Change ──────────────────────── */

  function setPeriod(period) {
    selectedPeriod = period;
    render();
  }

  /* ── Chart Destruction & Clean up ─────────────────── */

  function destroyCharts() {
    Object.keys(chartInstances).forEach(key => {
      if (chartInstances[key]) {
        try {
          chartInstances[key].destroy();
        } catch (e) {
          console.warn('[Analytics] Failed to destroy chart:', key, e);
        }
      }
    });
    chartInstances = {};
  }

  /* ── Chart Rendering with Chart.js ───────────────── */

  function renderCharts() {
    destroyCharts();

    if (typeof Chart === 'undefined') {
      console.error('[Analytics] Chart.js is not loaded.');
      return;
    }

    const activity = Store.get('activity') ?? {};
    const gridColor = '#2a2a3a';
    const tickColor = '#94a3b8';

    const defaultScaleOptions = {
      x: {
        grid: { color: gridColor },
        ticks: { color: tickColor, font: { family: 'Inter', size: 11 } }
      },
      y: {
        grid: { color: gridColor },
        ticks: { color: tickColor, font: { family: 'Inter', size: 11 }, precision: 0 },
        beginAtZero: true
      }
    };

    const defaultPluginOptions = {
      legend: {
        labels: { color: tickColor, font: { family: 'Inter', size: 12 } }
      },
      tooltip: {
        backgroundColor: '#1a1a26',
        titleColor: '#f1f5f9',
        bodyColor: '#94a3b8',
        borderColor: '#2a2a3a',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8
      }
    };

    /* ── 1. 7-day task completion bar chart ────────── */
    const canvasTasks = document.getElementById('chart-tasks-7d');
    if (canvasTasks) {
      const dates7 = getDatesRange(7);
      const labels = dates7.map(d => `${formatWeekdayLabel(d)} (${formatDayLabel(d)})`);
      const data = dates7.map(d => activity[d]?.tasksCompleted ?? 0);

      chartInstances.tasks = new Chart(canvasTasks.getContext('2d'), {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Tasks Completed',
            data,
            backgroundColor: 'rgba(16, 185, 129, 0.75)',
            borderColor: '#10b981',
            borderWidth: 1.5,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: defaultScaleOptions,
          plugins: defaultPluginOptions
        }
      });
    }

    /* ── 2. Weekly coding activity bar chart ───────── */
    const canvasCoding = document.getElementById('chart-coding-7d');
    if (canvasCoding) {
      const dates7 = getDatesRange(7);
      const labels = dates7.map(d => `${formatWeekdayLabel(d)} (${formatDayLabel(d)})`);
      const data = dates7.map(d => activity[d]?.problemsSolved ?? 0);

      chartInstances.coding = new Chart(canvasCoding.getContext('2d'), {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Problems Solved',
            data,
            backgroundColor: 'rgba(59, 130, 246, 0.75)',
            borderColor: '#3b82f6',
            borderWidth: 1.5,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: defaultScaleOptions,
          plugins: defaultPluginOptions
        }
      });
    }

    /* ── 3. Focus hours line chart (14 days) ───────── */
    const canvasFocus = document.getElementById('chart-focus-14d');
    if (canvasFocus) {
      const focusDays = selectedPeriod === 'week' ? 7 : (selectedPeriod === 'year' ? 30 : 14);
      const datesFocus = getDatesRange(focusDays);
      const labels = datesFocus.map(d => formatDayLabel(d));
      const data = datesFocus.map(d => {
        const mins = activity[d]?.focusMinutes ?? 0;
        return Math.round((mins / 60) * 10) / 10;
      });

      chartInstances.focus = new Chart(canvasFocus.getContext('2d'), {
        type: 'line',
        data: {
          labels,
          datasets: [{
            label: 'Focus Hours',
            data,
            fill: true,
            backgroundColor: 'rgba(139, 92, 246, 0.15)',
            borderColor: '#8b5cf6',
            borderWidth: 2.5,
            tension: 0.35,
            pointBackgroundColor: '#8b5cf6',
            pointRadius: 4,
            pointHoverRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: defaultScaleOptions,
          plugins: defaultPluginOptions
        }
      });
    }

    /* ── 4. Habit completion chart (last 30 days) ──── */
    const canvasHabits = document.getElementById('chart-habits-30d');
    if (canvasHabits) {
      const habits = Store.get('habits') ?? [];
      const logs = Store.get('habit_logs') ?? [];
      const dates30 = getDatesRange(30);

      const habitLabels = [];
      const habitRates = [];

      habits.forEach(h => {
        habitLabels.push(h.name);
        const checkins = dates30.filter(d =>
          logs.some(l => l.habitId === h.id && l.date === d && l.completed)
        ).length;
        const pct = Math.round((checkins / 30) * 100);
        habitRates.push(pct);
      });

      if (habits.length >= 3) {
        chartInstances.habits = new Chart(canvasHabits.getContext('2d'), {
          type: 'radar',
          data: {
            labels: habitLabels,
            datasets: [{
              label: '30-Day Completion Rate (%)',
              data: habitRates,
              backgroundColor: 'rgba(245, 158, 11, 0.25)',
              borderColor: '#f59e0b',
              borderWidth: 2,
              pointBackgroundColor: '#f59e0b',
              pointRadius: 4
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              r: {
                angleLines: { color: gridColor },
                grid: { color: gridColor },
                pointLabels: { color: tickColor, font: { family: 'Inter', size: 11 } },
                ticks: { color: tickColor, backdropColor: 'transparent', stepSize: 20 },
                suggestedMin: 0,
                suggestedMax: 100
              }
            },
            plugins: defaultPluginOptions
          }
        });
      } else {
        // Fallback to horizontal bar chart if fewer than 3 habits
        chartInstances.habits = new Chart(canvasHabits.getContext('2d'), {
          type: 'bar',
          data: {
            labels: habitLabels.length ? habitLabels : ['No habits yet'],
            datasets: [{
              label: '30-Day Completion Rate (%)',
              data: habitRates.length ? habitRates : [0],
              backgroundColor: 'rgba(245, 158, 11, 0.75)',
              borderColor: '#f59e0b',
              borderWidth: 1.5,
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: {
                grid: { color: gridColor },
                ticks: { color: tickColor, font: { family: 'Inter', size: 11 } },
                suggestedMin: 0,
                suggestedMax: 100
              },
              y: {
                grid: { color: gridColor },
                ticks: { color: tickColor, font: { family: 'Inter', size: 11 } }
              }
            },
            plugins: defaultPluginOptions
          }
        });
      }
    }

    /* ── 5. Activity category donut chart ─────────── */
    const canvasDonut = document.getElementById('chart-activity-donut');
    if (canvasDonut) {
      const daysCount = selectedPeriod === 'week' ? 7 : (selectedPeriod === 'year' ? 365 : 30);
      const dates = getDatesRange(daysCount);

      let totalTasks = 0;
      let totalProblems = 0;
      let totalSessions = 0;
      let totalHabits = 0;

      dates.forEach(d => {
        const a = activity[d];
        if (a) {
          totalTasks += a.tasksCompleted ?? 0;
          totalProblems += a.problemsSolved ?? 0;
          totalHabits += a.habitsCompleted ?? 0;
        }
      });

      const sessions = Store.get('sessions') ?? [];
      const startDateStr = dates[0];
      totalSessions = sessions.filter(s =>
        s.completedAt && s.completedAt.split('T')[0] >= startDateStr
      ).length;

      const totalActivitySum = totalTasks + totalProblems + totalSessions + totalHabits;

      chartInstances.donut = new Chart(canvasDonut.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: ['Tasks Completed', 'Problems Solved', 'Focus Sessions', 'Habits Logged'],
          datasets: [{
            data: totalActivitySum > 0 ? [totalTasks, totalProblems, totalSessions, totalHabits] : [1, 1, 1, 1],
            backgroundColor: [
              '#10b981', // tasks - green
              '#3b82f6', // coding - blue
              '#8b5cf6', // focus - violet
              '#f59e0b'  // habits - orange
            ],
            borderColor: 'var(--bg-surface)',
            borderWidth: 2,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '70%',
          plugins: {
            ...defaultPluginOptions,
            legend: {
              position: 'bottom',
              labels: { color: tickColor, padding: 14, font: { family: 'Inter', size: 12 } }
            }
          }
        }
      });
    }

    /* ── 6. Productivity trend line ───────────────── */
    const canvasTrend = document.getElementById('chart-productivity-trend');
    if (canvasTrend) {
      const daysCount = selectedPeriod === 'week' ? 7 : (selectedPeriod === 'year' ? 90 : 30);
      const datesTrend = getDatesRange(daysCount);
      const labels = datesTrend.map(d => formatDayLabel(d));
      const data = datesTrend.map(d => {
        const a = activity[d] ?? { tasksCompleted: 0, problemsSolved: 0, focusMinutes: 0, habitsCompleted: 0, hasJournal: false };
        // Same formula as intensity score: tasks*2 + problems*3 + floor(mins/15) + habits + journal
        return (a.tasksCompleted * 2)
          + (a.problemsSolved * 3)
          + Math.floor((a.focusMinutes ?? 0) / 15)
          + (a.habitsCompleted ?? 0)
          + (a.hasJournal ? 1 : 0);
      });

      chartInstances.trend = new Chart(canvasTrend.getContext('2d'), {
        type: 'line',
        data: {
          labels,
          datasets: [{
            label: 'Productivity Score',
            data,
            fill: true,
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            borderColor: '#10b981',
            borderWidth: 2.5,
            tension: 0.35,
            pointBackgroundColor: '#10b981',
            pointRadius: daysCount > 30 ? 2 : 4,
            pointHoverRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: defaultScaleOptions,
          plugins: defaultPluginOptions
        }
      });
    }
  }

  /* ── Export Actions ──────────────────────────────── */

  function exportJSON() {
    try {
      const jsonStr = Store.exportAll();
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `progressos-backup-${Store.todayStr()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      Toast.success('Database backup exported as JSON!');
    } catch (e) {
      Toast.error('Export failed: ' + e.message);
    }
  }

  function exportCSV() {
    try {
      const tasks = Store.get('tasks') ?? [];
      if (tasks.length === 0) {
        Toast.info('No task records found to export.');
        return;
      }

      const headers = ['ID', 'Title', 'Description', 'Status', 'Priority', 'Category', 'Due Date', 'Completed At', 'Created At'];
      const rows = tasks.map(t => [
        t.id,
        `"${(t.title || '').replace(/"/g, '""')}"`,
        `"${(t.description || '').replace(/"/g, '""')}"`,
        t.status || 'planned',
        t.priority || 'medium',
        `"${(t.category || '').replace(/"/g, '""')}"`,
        t.dueDate || '',
        t.completedAt || '',
        t.createdAt || ''
      ]);

      const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `progressos-tasks-${Store.todayStr()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      Toast.success(`Exported ${tasks.length} tasks to CSV!`);
    } catch (e) {
      Toast.error('CSV export failed: ' + e.message);
    }
  }

  /* ── Main Render ────────────────────────────────── */

  function render() {
    const app = document.getElementById('app');
    if (!app) return;

    const stats = getMonthStats();

    app.innerHTML = `
      <div class="page-enter">
        <!-- Header -->
        <div class="page-header">
          <div class="flex items-center justify-between flex-wrap gap-12">
            <div>
              <h1 class="page-title">Analytics & Reports</h1>
              <p class="page-subtitle">Visual performance trends, habit consistency, and velocity metrics</p>
            </div>
            <div class="flex items-center gap-10 flex-wrap">
              <!-- Period Selector -->
              <div class="tabs">
                <button class="tab-btn ${selectedPeriod === 'week' ? 'active' : ''}" onclick="Analytics.setPeriod('week')">
                  Week
                </button>
                <button class="tab-btn ${selectedPeriod === 'month' ? 'active' : ''}" onclick="Analytics.setPeriod('month')">
                  Month
                </button>
                <button class="tab-btn ${selectedPeriod === 'year' ? 'active' : ''}" onclick="Analytics.setPeriod('year')">
                  Year
                </button>
              </div>

              <!-- Export buttons -->
              <button class="btn btn-ghost" onclick="Analytics.exportCSV()">
                <i data-lucide="file-spreadsheet"></i> Export CSV
              </button>
              <button class="btn btn-ghost" onclick="Analytics.exportJSON()">
                <i data-lucide="download"></i> Export JSON
              </button>
            </div>
          </div>
        </div>

        <div class="page-body">
          <!-- Stats Summary Cards (This Month) -->
          <div class="grid-4 mb-24">
            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(16,185,129,0.15);color:var(--accent-green)">
                <i data-lucide="check-circle-2"></i>
              </div>
              <div>
                <div class="stat-value">${stats.tasksThisMonth}</div>
                <div class="stat-label">Tasks This Month</div>
              </div>
            </div>

            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(59,130,246,0.15);color:var(--accent-blue)">
                <i data-lucide="code-2"></i>
              </div>
              <div>
                <div class="stat-value">${stats.problemsThisMonth}</div>
                <div class="stat-label">Problems This Month</div>
              </div>
            </div>

            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(139,92,246,0.15);color:var(--accent-violet)">
                <i data-lucide="clock"></i>
              </div>
              <div>
                <div class="stat-value">${stats.focusHoursThisMonth}h</div>
                <div class="stat-label">Focus Hours This Month</div>
              </div>
            </div>

            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(245,158,11,0.15);color:var(--accent-orange)">
                <i data-lucide="repeat"></i>
              </div>
              <div>
                <div class="stat-value">${stats.habitRatePct}%</div>
                <div class="stat-label">Habit Consistency</div>
              </div>
            </div>
          </div>

          <!-- Top Row Charts: 7-day Tasks & 7-day Coding Activity -->
          <div class="grid-2 mb-24">
            <div class="card chart-card">
              <div class="section-header" style="margin-bottom:12px">
                <span class="section-title">7-Day Task Completion</span>
                <span class="text-xs text-muted">Tasks marked completed per day</span>
              </div>
              <div class="chart-container">
                <canvas id="chart-tasks-7d"></canvas>
              </div>
            </div>

            <div class="card chart-card">
              <div class="section-header" style="margin-bottom:12px">
                <span class="section-title">Weekly Coding & DSA Activity</span>
                <span class="text-xs text-muted">Problems solved per day</span>
              </div>
              <div class="chart-container">
                <canvas id="chart-coding-7d"></canvas>
              </div>
            </div>
          </div>

          <!-- Middle Row Charts: Focus Hours & Habit Completion Radar/Bars -->
          <div class="grid-2 mb-24">
            <div class="card chart-card">
              <div class="section-header" style="margin-bottom:12px">
                <span class="section-title">Focus Hours Trend</span>
                <span class="text-xs text-muted">Daily deep work logged</span>
              </div>
              <div class="chart-container">
                <canvas id="chart-focus-14d"></canvas>
              </div>
            </div>

            <div class="card chart-card">
              <div class="section-header" style="margin-bottom:12px">
                <span class="section-title">Habit Consistency (Last 30 Days)</span>
                <span class="text-xs text-muted">Completion rate by habit</span>
              </div>
              <div class="chart-container">
                <canvas id="chart-habits-30d"></canvas>
              </div>
            </div>
          </div>

          <!-- Bottom Row: Productivity Trend Line (Wide) & Activity Category Donut -->
          <div class="grid-3 mb-24">
            <div class="card chart-card" style="grid-column:span 2">
              <div class="section-header" style="margin-bottom:12px">
                <span class="section-title">Overall Productivity Score Trend</span>
                <span class="text-xs text-muted">Weighted output (Tasks×2 + Problems×3 + Focus/15m + Habits)</span>
              </div>
              <div class="chart-container">
                <canvas id="chart-productivity-trend"></canvas>
              </div>
            </div>

            <div class="card chart-card">
              <div class="section-header" style="margin-bottom:12px">
                <span class="section-title">Activity Breakdown</span>
                <span class="text-xs text-muted">Ratio of accomplishments</span>
              </div>
              <div class="chart-container">
                <canvas id="chart-activity-donut"></canvas>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) {
      lucide.createIcons({ elements: [app] });
    }

    // Allow DOM to settle before instantiating Chart.js canvases
    setTimeout(() => {
      renderCharts();
    }, 100);
  }

  /* ── Public API ─────────────────────────────────── */
  return {
    render,
    setPeriod,
    exportJSON,
    exportCSV
  };
})();
