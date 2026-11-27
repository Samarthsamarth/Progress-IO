/**
 * ProgressOS — Habit Tracker Module
 * Daily habits grid, streaks, weekly summary matrix, 30-day consistency stats, and habit management.
 */
const Habits = (() => {
  const DEFAULT_HABITS = [
    { name: 'DSA Practice', icon: 'code-2', color: '#10b981' },
    { name: 'College Study', icon: 'book-open', color: '#3b82f6' },
    { name: 'Project Dev', icon: 'layers', color: '#8b5cf6' },
    { name: 'Reading', icon: 'bookmark', color: '#f59e0b' },
    { name: 'Exercise', icon: 'activity', color: '#ef4444' },
    { name: 'Review Notes', icon: 'file-text', color: '#06b6d4' },
    { name: 'Plan Tomorrow', icon: 'calendar', color: '#ec4899' }
  ];

  const ICONS = [
    'code-2', 'book-open', 'layers', 'bookmark', 'activity',
    'file-text', 'calendar', 'dumbbell', 'heart', 'flame',
    'coffee', 'sun', 'moon', 'zap', 'target', 'check-circle'
  ];

  const COLORS = [
    '#10b981', '#3b82f6', '#8b5cf6', '#f59e0b',
    '#ef4444', '#06b6d4', '#ec4899', '#84cc16'
  ];

  let currentTab = 'today'; // 'today' | 'weekly' | 'archive'

  /* ── Initialization ─────────────────────────────── */

  function initDefaults() {
    const habits = Store.get('habits');
    if (!habits || habits.length === 0) {
      DEFAULT_HABITS.forEach((h, idx) => {
        Store.add('habits', {
          name: h.name,
          icon: h.icon,
          color: h.color,
          order: idx + 1,
          archived: false
        });
      });
    }
  }

  /* ── Calculations & Helpers ──────────────────────── */

  function getActiveHabits() {
    initDefaults();
    const habits = Store.get('habits') ?? [];
    return habits
      .filter(h => !h.archived)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  function getArchivedHabits() {
    const habits = Store.get('habits') ?? [];
    return habits.filter(h => h.archived);
  }

  function getHabitStreak(habitId, logs) {
    const habitLogs = logs.filter(l => l.habitId === habitId && l.completed);
    const dates = new Set(habitLogs.map(l => l.date));
    const today = Store.todayStr();

    let streak = 0;
    let cursor = new Date(today);

    // If completed today, count today. If not yet completed today, check from yesterday
    if (!dates.has(today)) {
      cursor.setDate(cursor.getDate() - 1);
    }

    while (true) {
      const dStr = cursor.toISOString().split('T')[0];
      if (dates.has(dStr)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function getHabit30DayRate(habitId, logs) {
    const today = new Date();
    const past30 = new Date(today);
    past30.setDate(past30.getDate() - 29);
    const past30Str = past30.toISOString().split('T')[0];
    const todayStr = Store.todayStr();

    const completedDates = new Set(
      logs
        .filter(l => l.habitId === habitId && l.completed && l.date >= past30Str && l.date <= todayStr)
        .map(l => l.date)
    );

    return Math.round((completedDates.size / 30) * 100);
  }

  function getTotalCompletions(habitId, logs) {
    return logs.filter(l => l.habitId === habitId && l.completed).length;
  }

  function getWeekDays() {
    const now = new Date();
    const day = now.getDay();
    const diffToMon = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.getFullYear(), now.getMonth(), diffToMon);
    monday.setHours(0, 0, 0, 0);

    const days = [];
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      days.push({
        dateStr,
        dayName: dayNames[i],
        dayNum: d.getDate(),
        isToday: dateStr === Store.todayStr(),
        isFuture: dateStr > Store.todayStr()
      });
    }
    return days;
  }

  /* ── Main Render ─────────────────────────────────── */

  function render() {
    initDefaults();
    const app = document.getElementById('app');
    if (!app) return;

    const habits = getActiveHabits();
    const archived = getArchivedHabits();
    const logs = Store.get('habit_logs') ?? [];
    const today = Store.todayStr();

    // Today's summary stats
    const todayLogs = logs.filter(l => l.date === today && l.completed);
    const completedTodayCount = habits.filter(h =>
      todayLogs.some(l => l.habitId === h.id)
    ).length;
    const totalActive = habits.length;
    const todayPct = totalActive > 0 ? Math.round((completedTodayCount / totalActive) * 100) : 0;

    app.innerHTML = `
      <div class="page-enter">
        <!-- Page Header -->
        <div class="page-header">
          <div class="flex items-center justify-between flex-wrap gap-16">
            <div>
              <h1 class="page-title">Daily Habits</h1>
              <p class="page-subtitle">Build momentum with daily micro-habits and track streaks</p>
            </div>
            <button class="btn btn-primary" onclick="Habits.openAddModal()">
              <i data-lucide="plus"></i> New Habit
            </button>
          </div>
        </div>

        <div class="page-body">
          <!-- Daily Progress Banner -->
          <div class="card mb-24">
            <div class="flex items-center justify-between flex-wrap gap-16">
              <div class="flex items-center gap-16" style="flex:1;min-width:240px">
                <div class="stat-icon" style="background:rgba(16,185,129,0.15);color:var(--accent-green);width:48px;height:48px;min-width:48px">
                  <i data-lucide="check-check"></i>
                </div>
                <div style="flex:1">
                  <div class="flex items-center justify-between mb-8">
                    <span class="font-semibold text-sm">Today's Habit Completion</span>
                    <span class="font-bold text-sm text-green">${completedTodayCount} of ${totalActive} done (${todayPct}%)</span>
                  </div>
                  ${renderProgressBar(todayPct, 'fill-green')}
                </div>
              </div>

              <div class="flex items-center gap-24">
                <div class="text-right">
                  <div class="text-xs text-muted">Active Habits</div>
                  <div class="font-bold text-sm">${totalActive}</div>
                </div>
                <div class="text-right">
                  <div class="text-xs text-muted">Completed Today</div>
                  <div class="font-bold text-sm text-green">${completedTodayCount}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Tabs -->
          <div class="flex items-center justify-between flex-wrap gap-12 mb-20">
            <div class="tabs">
              <button class="tab-btn ${currentTab === 'today' ? 'active' : ''}" onclick="Habits.setTab('today')">
                <span class="flex items-center gap-6">
                  <i data-lucide="check-square" style="width:14px;height:14px"></i>
                  Today's Habits (${totalActive})
                </span>
              </button>
              <button class="tab-btn ${currentTab === 'weekly' ? 'active' : ''}" onclick="Habits.setTab('weekly')">
                <span class="flex items-center gap-6">
                  <i data-lucide="calendar" style="width:14px;height:14px"></i>
                  Weekly Matrix (Mon - Sun)
                </span>
              </button>
              <button class="tab-btn ${currentTab === 'archive' ? 'active' : ''}" onclick="Habits.setTab('archive')">
                <span class="flex items-center gap-6">
                  <i data-lucide="archive" style="width:14px;height:14px"></i>
                  Archived (${archived.length})
                </span>
              </button>
            </div>
          </div>

          <!-- Main View -->
          <div id="habits-view-container">
            ${renderCurrentTabContent()}
          </div>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons({ elements: [app] });
  }

  function renderCurrentTabContent() {
    if (currentTab === 'weekly') {
      return renderWeeklyView();
    }
    if (currentTab === 'archive') {
      return renderArchiveView();
    }
    return renderTodayView();
  }

  /* ── View 1: Today's Habits Grid ─────────────────── */

  function renderTodayView() {
    const habits = getActiveHabits();
    const logs = Store.get('habit_logs') ?? [];
    const today = Store.todayStr();

    if (habits.length === 0) {
      return `
        <div class="empty-state card">
          <i data-lucide="repeat" class="empty-icon"></i>
          <div class="empty-title">No Active Habits</div>
          <div class="empty-desc">Create your daily routines like study, coding, reading, or exercise to build streaks.</div>
          <button class="btn btn-primary mt-12" onclick="Habits.openAddModal()">
            <i data-lucide="plus"></i> Add First Habit
          </button>
        </div>
      `;
    }

    return `
      <div class="habits-grid">
        ${habits.map((h, idx) => {
          const isDone = logs.some(l => l.habitId === h.id && l.date === today && l.completed);
          const streak = getHabitStreak(h.id, logs);
          const rate30 = getHabit30DayRate(h.id, logs);
          const totalDone = getTotalCompletions(h.id, logs);

          return `
            <div class="habit-card ${isDone ? 'habit-done' : ''}" id="habit-card-${h.id}">
              <!-- Top Row: Icon, Name, Checkbox -->
              <div class="flex items-center justify-between gap-12">
                <div class="flex items-center gap-12" style="min-width:0;flex:1">
                  <div class="habit-icon-wrap" style="background:${h.color}20;color:${h.color}">
                    <i data-lucide="${escapeHtml(h.icon || 'check-circle')}"></i>
                  </div>
                  <div style="min-width:0;flex:1">
                    <div class="font-semibold text-sm truncate" style="color:var(--text-primary)">
                      ${escapeHtml(h.name)}
                    </div>
                    <div class="flex items-center gap-8 mt-2">
                      <span class="text-xs text-orange font-medium flex items-center gap-4">
                        <i data-lucide="flame" style="width:12px;height:12px"></i>
                        ${streak}d streak
                      </span>
                      <span class="text-xs text-muted">· ${rate30}% 30d</span>
                    </div>
                  </div>
                </div>

                <!-- Checkbox Button -->
                <button
                  class="habit-toggle-btn ${isDone ? 'completed' : ''}"
                  onclick="Habits.toggleHabitToday('${h.id}')"
                  title="${isDone ? 'Marked done for today (click to undo)' : 'Click to complete for today'}"
                  aria-label="Toggle habit completion"
                >
                  <i data-lucide="check" style="width:18px;height:18px;stroke-width:2.5"></i>
                </button>
              </div>

              <!-- Stats & Actions Row -->
              <div class="flex items-center justify-between pt-10" style="border-top:1px solid var(--border)">
                <span class="text-xs text-muted">${totalDone} all-time completions</span>
                <div class="flex items-center gap-4">
                  <!-- Reorder buttons -->
                  <button class="btn-icon btn-sm" onclick="Habits.moveHabit('${h.id}', 'up')" title="Move up" ${idx === 0 ? 'disabled style="opacity:0.3;cursor:not-allowed"' : ''}>
                    <i data-lucide="chevron-up"></i>
                  </button>
                  <button class="btn-icon btn-sm" onclick="Habits.moveHabit('${h.id}', 'down')" title="Move down" ${idx === habits.length - 1 ? 'disabled style="opacity:0.3;cursor:not-allowed"' : ''}>
                    <i data-lucide="chevron-down"></i>
                  </button>
                  <!-- Edit / Archive / Delete -->
                  <button class="btn-icon btn-sm" onclick="Habits.openEditModal('${h.id}')" title="Edit habit">
                    <i data-lucide="pencil"></i>
                  </button>
                  <button class="btn-icon btn-sm" onclick="Habits.archiveHabit('${h.id}')" title="Archive habit">
                    <i data-lucide="archive"></i>
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  /* ── View 2: Weekly Matrix Table ─────────────────── */

  function renderWeeklyView() {
    const habits = getActiveHabits();
    const logs = Store.get('habit_logs') ?? [];
    const weekDays = getWeekDays();

    if (habits.length === 0) {
      return renderTodayView();
    }

    return `
      <div class="card mb-16">
        <div class="section-header mb-12">
          <div>
            <h2 class="section-title">Weekly Habit Consistency</h2>
            <p class="text-xs text-secondary">Click any day bubble to toggle completion history for this week</p>
          </div>
        </div>

        <div class="habit-matrix-wrap">
          <table class="habit-matrix">
            <thead>
              <tr>
                <th style="min-width:180px">Habit</th>
                ${weekDays.map(d => `
                  <th style="${d.isToday ? 'background:rgba(16,185,129,0.1);color:var(--accent-green);font-weight:700' : ''}">
                    <div>${d.dayName}</div>
                    <div class="text-xs text-muted" style="margin-top:2px">${d.dayNum}</div>
                  </th>
                `).join('')}
                <th>30d %</th>
                <th>Streak</th>
              </tr>
            </thead>
            <tbody>
              ${habits.map(h => {
                const streak = getHabitStreak(h.id, logs);
                const rate30 = getHabit30DayRate(h.id, logs);

                return `
                  <tr>
                    <td>
                      <div class="flex items-center gap-10">
                        <div class="habit-icon-wrap" style="width:30px;height:30px;border-radius:8px;background:${h.color}20;color:${h.color}">
                          <i data-lucide="${escapeHtml(h.icon || 'check-circle')}" style="width:16px;height:16px"></i>
                        </div>
                        <span class="font-medium text-sm truncate" style="max-width:160px">${escapeHtml(h.name)}</span>
                      </div>
                    </td>

                    ${weekDays.map(d => {
                      const isDone = logs.some(l => l.habitId === h.id && l.date === d.dateStr && l.completed);
                      return `
                        <td>
                          <button
                            class="habit-day-bubble ${isDone ? 'done' : ''}"
                            onclick="Habits.toggleHabitDate('${h.id}', '${d.dateStr}')"
                            title="${escapeHtml(h.name)} on ${d.dayName} (${d.dateStr}): ${isDone ? 'Completed' : 'Not completed'}"
                          >
                            <i data-lucide="check" style="width:14px;height:14px;stroke-width:3"></i>
                          </button>
                        </td>
                      `;
                    }).join('')}

                    <td>
                      <span class="chip" style="background:var(--bg-elevated);color:var(--text-secondary);font-size:11px">
                        ${rate30}%
                      </span>
                    </td>
                    <td>
                      <span class="text-xs font-semibold text-orange flex items-center justify-center gap-4">
                        <i data-lucide="flame" style="width:12px;height:12px"></i> ${streak}d
                      </span>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ── View 3: Archived Habits ─────────────────────── */

  function renderArchiveView() {
    const archived = getArchivedHabits();

    if (archived.length === 0) {
      return `
        <div class="empty-state card">
          <i data-lucide="archive" class="empty-icon"></i>
          <div class="empty-title">No Archived Habits</div>
          <div class="empty-desc">Habits you archive will be stored here safely without deleting their historical streak and completion logs.</div>
        </div>
      `;
    }

    return `
      <div class="card">
        <div class="section-header mb-16">
          <h2 class="section-title">Archived Habits (${archived.length})</h2>
        </div>
        <div class="flex flex-col gap-10">
          ${archived.map(h => `
            <div class="card-sm card flex items-center justify-between gap-12" style="background:var(--bg-elevated)">
              <div class="flex items-center gap-12">
                <div class="habit-icon-wrap" style="width:36px;height:36px;background:${h.color}15;color:${h.color}">
                  <i data-lucide="${escapeHtml(h.icon || 'check-circle')}"></i>
                </div>
                <div>
                  <div class="font-semibold text-sm">${escapeHtml(h.name)}</div>
                  <div class="text-xs text-muted">Archived on ${h.updatedAt ? formatDateShort(h.updatedAt) : 'earlier'}</div>
                </div>
              </div>
              <div class="flex items-center gap-8">
                <button class="btn btn-ghost btn-sm" onclick="Habits.restoreHabit('${h.id}')">
                  <i data-lucide="rotate-ccw"></i> Restore
                </button>
                <button class="btn btn-danger btn-sm" onclick="Habits.deleteHabitPermanently('${h.id}')">
                  <i data-lucide="trash-2"></i> Delete
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  /* ── Habit Toggle Logic ──────────────────────────── */

  function toggleHabitToday(habitId) {
    toggleHabitDate(habitId, Store.todayStr());
  }

  function toggleHabitDate(habitId, targetDate) {
    const logs = Store.get('habit_logs') ?? [];
    // Check if log already exists before creating a new one
    const existingLog = logs.find(l => l.habitId === habitId && l.date === targetDate);

    let delta = 0;
    if (existingLog) {
      const nextCompleted = !existingLog.completed;
      delta = nextCompleted ? 1 : -1;
      Store.update('habit_logs', existingLog.id, {
        completed: nextCompleted,
        completedAt: nextCompleted ? new Date().toISOString() : null
      });
    } else {
      delta = 1;
      Store.add('habit_logs', {
        habitId,
        date: targetDate,
        completed: true,
        completedAt: new Date().toISOString()
      });
    }

    // Increment activity and emit events
    Store.incrementActivity(targetDate, 'habitsCompleted', delta);
    EventBus.emit('habit:toggled', { date: targetDate, delta });
    EventBus.emit('data:changed', {});

    render();
  }

  /* ── Tab Controls ────────────────────────────────── */

  function setTab(tab) {
    currentTab = tab;
    render();
  }

  /* ── Reorder Habits ──────────────────────────────── */

  function moveHabit(id, direction) {
    const habits = getActiveHabits();
    const idx = habits.findIndex(h => h.id === id);
    if (idx === -1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= habits.length) return;

    const currentOrder = habits[idx].order ?? idx;
    const targetOrder = habits[targetIdx].order ?? targetIdx;

    Store.update('habits', habits[idx].id, { order: targetOrder });
    Store.update('habits', habits[targetIdx].id, { order: currentOrder });

    render();
  }

  /* ── Modals: Add / Edit / Archive / Delete ───────── */

  function habitFormHTML(habit = null) {
    const h = habit ?? {
      name: '',
      icon: 'check-circle',
      color: '#10b981'
    };

    return `
      <div class="form-group">
        <label class="form-label">Habit Name *</label>
        <input class="form-input" id="hb-name" value="${escapeHtml(h.name)}" placeholder="e.g. Read 20 mins, Cold Shower, LeetCode" maxlength="100" required />
      </div>

      <div class="form-group">
        <label class="form-label">Choose Icon</label>
        <div class="flex items-center flex-wrap gap-8 p-10" style="background:var(--bg-elevated);border-radius:10px;border:1px solid var(--border)">
          ${ICONS.map(ic => `
            <label style="cursor:pointer;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:8px;transition:all 0.15s ease;" class="habit-icon-choice">
              <input type="radio" name="hb-icon-radio" value="${ic}" ${h.icon === ic ? 'checked' : ''} style="display:none" onchange="document.querySelectorAll('.habit-icon-choice').forEach(e => e.style.border='none'); this.parentElement.style.border='2px solid var(--accent-green)';" />
              <i data-lucide="${ic}"></i>
            </label>
          `).join('')}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Accent Color</label>
        <div class="flex items-center flex-wrap gap-10">
          ${COLORS.map(c => `
            <label style="cursor:pointer;display:inline-block;width:30px;height:30px;border-radius:50%;background:${c};box-shadow:${h.color === c ? '0 0 0 3px var(--bg-surface), 0 0 0 5px ' + c : 'none'};transition:all 0.15s ease;" class="habit-color-choice">
              <input type="radio" name="hb-color-radio" value="${c}" ${h.color === c ? 'checked' : ''} style="display:none" onchange="document.querySelectorAll('.habit-color-choice').forEach(e => e.style.boxShadow='none'); this.parentElement.style.boxShadow='0 0 0 3px var(--bg-surface), 0 0 0 5px ${c}';" />
            </label>
          `).join('')}
        </div>
      </div>
    `;
  }

  function openAddModal() {
    Modal.open('Create New Habit', habitFormHTML(), {
      confirmText: 'Create Habit',
      onConfirm: () => {
        const name = document.getElementById('hb-name')?.value.trim();
        if (!name) {
          Toast.error('Please enter a habit name.');
          return;
        }

        const icon = document.querySelector('input[name="hb-icon-radio"]:checked')?.value || 'check-circle';
        const color = document.querySelector('input[name="hb-color-radio"]:checked')?.value || '#10b981';

        const habits = Store.get('habits') ?? [];
        const nextOrder = habits.length + 1;

        Store.add('habits', {
          name,
          icon,
          color,
          order: nextOrder,
          archived: false
        });

        EventBus.emit('data:changed', {});
        Modal.close();
        Toast.success(`Habit "${name}" created!`);
        render();
      }
    });
  }

  function openEditModal(id) {
    const habit = Store.getById('habits', id);
    if (!habit) return;

    Modal.open('Edit Habit', habitFormHTML(habit), {
      confirmText: 'Save Changes',
      onConfirm: () => {
        const name = document.getElementById('hb-name')?.value.trim();
        if (!name) {
          Toast.error('Please enter a habit name.');
          return;
        }

        const icon = document.querySelector('input[name="hb-icon-radio"]:checked')?.value || habit.icon;
        const color = document.querySelector('input[name="hb-color-radio"]:checked')?.value || habit.color;

        Store.update('habits', id, { name, icon, color });
        EventBus.emit('data:changed', {});
        Modal.close();
        Toast.success('Habit updated.');
        render();
      }
    });
  }

  function archiveHabit(id) {
    const habit = Store.getById('habits', id);
    if (!habit) return;

    Modal.confirm('Archive Habit', `Archive "${escapeHtml(habit.name)}"? It will be hidden from the daily view.`, () => {
      Store.update('habits', id, { archived: true });
      EventBus.emit('data:changed', {});
      Modal.close();
      Toast.info(`"${habit.name}" archived.`);
      render();
    }, { confirmText: 'Archive' });
  }

  function restoreHabit(id) {
    Store.update('habits', id, { archived: false });
    EventBus.emit('data:changed', {});
    Toast.success('Habit restored!');
    render();
  }

  function deleteHabitPermanently(id) {
    const habit = Store.getById('habits', id);
    if (!habit) return;

    Modal.confirm('Permanently Delete Habit', `Delete "${escapeHtml(habit.name)}" and its history permanently?`, () => {
      // Remove logs for this habit
      const logs = Store.get('habit_logs') ?? [];
      Store.set('habit_logs', logs.filter(l => l.habitId !== id));

      // Remove habit
      Store.remove('habits', id);
      EventBus.emit('data:changed', {});
      Modal.close();
      Toast.success('Habit deleted.');
      render();
    }, { confirmText: 'Delete' });
  }

  return {
    render,
    setTab,
    toggleHabitToday,
    toggleHabitDate,
    moveHabit,
    openAddModal,
    openEditModal,
    archiveHabit,
    restoreHabit,
    deleteHabitPermanently
  };
})();
