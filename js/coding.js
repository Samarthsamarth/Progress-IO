/**
 * ProgressOS — Coding & DSA Tracker Module
 * Tracks coding problems, difficulty breakdown, topics, weekly goals, and revisit queue.
 */
const Coding = (() => {
  const TOPICS = [
    'Arrays', 'Strings', 'Hash Map', 'Two Pointers', 'Binary Search',
    'Linked List', 'Stack', 'Queue', 'Tree', 'Graph', 'DP',
    'Backtracking', 'Sliding Window', 'Greedy', 'Sorting'
  ];

  const PLATFORMS = ['LeetCode', 'HackerRank', 'Codeforces', 'GeeksforGeeks', 'Other'];

  let currentTab = 'all'; // 'all' | 'revisit' | 'topics' | 'notes'
  let searchQuery = '';
  let filterDifficulty = '';
  let filterTopic = '';
  let filterPlatform = '';
  let sortBy = 'date-desc'; // 'date-desc' | 'date-asc' | 'title' | 'difficulty' | 'platform'

  /* ── Stats & Calculations ────────────────────────── */

  function getStats() {
    const problems = Store.get('coding_problems') ?? [];
    const today = Store.todayStr();
    const total = problems.length;

    // Today
    const todayCount = problems.filter(p => (p.dateSolved ?? '').split('T')[0] === today).length;

    // This week (Monday-based)
    const now = new Date();
    const day = now.getDay();
    const diffToMon = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.getFullYear(), now.getMonth(), diffToMon);
    monday.setHours(0, 0, 0, 0);
    const mondayStr = monday.toISOString().split('T')[0];

    const weekCount = problems.filter(p => {
      const d = (p.dateSolved ?? '').split('T')[0];
      return d && d >= mondayStr && d <= today;
    }).length;

    // This month
    const thisMonthPrefix = now.toISOString().slice(0, 7);
    const monthCount = problems.filter(p => (p.dateSolved ?? '').startsWith(thisMonthPrefix)).length;

    // Streak calculation (consecutive days with at least 1 problem solved)
    const solvedDates = new Set(
      problems.map(p => (p.dateSolved ?? '').split('T')[0]).filter(Boolean)
    );
    let streak = 0;
    let cursor = new Date(today);
    if (!solvedDates.has(today)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (true) {
      const dStr = cursor.toISOString().split('T')[0];
      if (solvedDates.has(dStr)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    // Difficulty breakdown
    const easyCount = problems.filter(p => (p.difficulty ?? '').toLowerCase() === 'easy').length;
    const mediumCount = problems.filter(p => (p.difficulty ?? '').toLowerCase() === 'medium').length;
    const hardCount = problems.filter(p => (p.difficulty ?? '').toLowerCase() === 'hard').length;

    // Weekly goal
    const weeklyGoal = Store.getSetting('weeklyGoalProblems', 10);
    const weeklyPct = Math.min(100, Math.round((weekCount / Math.max(1, weeklyGoal)) * 100));

    // Revisit count
    const revisitCount = problems.filter(p => p.revisit).length;

    return {
      total,
      todayCount,
      weekCount,
      monthCount,
      streak,
      easyCount,
      mediumCount,
      hardCount,
      weeklyGoal,
      weeklyPct,
      revisitCount
    };
  }

  /* ── Filtered & Sorted Problems ──────────────────── */

  function getFilteredProblems() {
    let problems = Store.get('coding_problems') ?? [];

    // Tab filter
    if (currentTab === 'revisit') {
      problems = problems.filter(p => p.revisit);
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      problems = problems.filter(p =>
        (p.title ?? '').toLowerCase().includes(q) ||
        (p.notes ?? '').toLowerCase().includes(q) ||
        (p.topic ?? '').toLowerCase().includes(q) ||
        (p.platform ?? '').toLowerCase().includes(q)
      );
    }

    // Dropdown filters
    if (filterDifficulty) {
      problems = problems.filter(p => (p.difficulty ?? '').toLowerCase() === filterDifficulty.toLowerCase());
    }
    if (filterTopic) {
      problems = problems.filter(p => p.topic === filterTopic);
    }
    if (filterPlatform) {
      problems = problems.filter(p => p.platform === filterPlatform);
    }

    // Sort
    const diffWeights = { easy: 1, medium: 2, hard: 3 };
    problems.sort((a, b) => {
      switch (sortBy) {
        case 'date-desc':
          return (b.dateSolved ?? '').localeCompare(a.dateSolved ?? '');
        case 'date-asc':
          return (a.dateSolved ?? '').localeCompare(b.dateSolved ?? '');
        case 'title':
          return (a.title ?? '').localeCompare(b.title ?? '');
        case 'difficulty': {
          const wA = diffWeights[(a.difficulty ?? '').toLowerCase()] ?? 0;
          const wB = diffWeights[(b.difficulty ?? '').toLowerCase()] ?? 0;
          return wA - wB;
        }
        case 'platform':
          return (a.platform ?? '').localeCompare(b.platform ?? '');
        default:
          return 0;
      }
    });

    return problems;
  }

  /* ── Main Render ─────────────────────────────────── */

  function render() {
    const app = document.getElementById('app');
    if (!app) return;

    const stats = getStats();
    const problems = Store.get('coding_problems') ?? [];

    app.innerHTML = `
      <div class="page-enter">
        <!-- Header -->
        <div class="page-header">
          <div class="flex items-center justify-between flex-wrap gap-16">
            <div>
              <h1 class="page-title">Coding & DSA Tracker</h1>
              <p class="page-subtitle">Sharpen your algorithmic problem solving and track consistency</p>
            </div>
            <div class="flex items-center gap-12">
              <button class="btn btn-ghost" onclick="Coding.openGoalModal()" title="Set weekly target">
                <i data-lucide="target"></i> Goal: ${stats.weekCount}/${stats.weeklyGoal}
              </button>
              <button class="btn btn-primary" onclick="Coding.openAddModal()">
                <i data-lucide="plus"></i> Add Problem
              </button>
            </div>
          </div>
        </div>

        <div class="page-body">
          <!-- 1. Stats Row (5 Cards) -->
          <div class="coding-stats-grid">
            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(16,185,129,0.15);color:var(--accent-green)">
                <i data-lucide="check-circle-2"></i>
              </div>
              <div>
                <div class="stat-value">${stats.total}</div>
                <div class="stat-label">Total Solved</div>
              </div>
            </div>

            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(59,130,246,0.15);color:var(--accent-blue)">
                <i data-lucide="calendar"></i>
              </div>
              <div>
                <div class="stat-value text-blue">${stats.todayCount}</div>
                <div class="stat-label">Solved Today</div>
              </div>
            </div>

            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(139,92,246,0.15);color:var(--accent-violet)">
                <i data-lucide="zap"></i>
              </div>
              <div>
                <div class="stat-value text-violet">${stats.weekCount}</div>
                <div class="stat-label">This Week</div>
              </div>
            </div>

            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(6,182,212,0.15);color:#06b6d4">
                <i data-lucide="trending-up"></i>
              </div>
              <div>
                <div class="stat-value" style="color:#06b6d4">${stats.monthCount}</div>
                <div class="stat-label">This Month</div>
              </div>
            </div>

            <div class="card stat-card">
              <div class="stat-icon" style="background:rgba(245,158,11,0.15);color:var(--accent-orange)">
                <i data-lucide="flame"></i>
              </div>
              <div>
                <div class="stat-value text-orange">${stats.streak}d</div>
                <div class="stat-label">Coding Streak</div>
              </div>
            </div>
          </div>

          <!-- 2. Weekly Goal & Difficulty Breakdown Row -->
          <div class="grid-2 mb-24">
            <!-- Weekly Goal Card -->
            <div class="card">
              <div class="flex items-center justify-between mb-12">
                <div class="flex items-center gap-8">
                  <i data-lucide="target" style="color:var(--accent-green);width:18px;height:18px"></i>
                  <span class="font-semibold text-sm">Weekly Goal Progress</span>
                </div>
                <span class="text-xs font-semibold text-green">${stats.weekCount} / ${stats.weeklyGoal} (${stats.weeklyPct}%)</span>
              </div>
              ${renderProgressBar(stats.weeklyPct, 'fill-green')}
              <div class="flex items-center justify-between mt-8 text-xs text-muted">
                <span>${stats.weeklyGoal - stats.weekCount > 0 ? `${stats.weeklyGoal - stats.weekCount} more to hit goal` : 'Goal achieved this week!'}</span>
                <button class="btn btn-ghost btn-sm" style="padding:2px 8px;font-size:11px" onclick="Coding.openGoalModal()">Edit Target</button>
              </div>
            </div>

            <!-- Difficulty Breakdown Card -->
            <div class="card">
              <div class="flex items-center justify-between mb-12">
                <span class="font-semibold text-sm">Difficulty Breakdown</span>
                <span class="text-xs text-secondary">${stats.total} total</span>
              </div>
              <div class="grid-3 gap-8 text-center">
                <div class="diff-stat-item">
                  <div class="text-xs font-semibold text-green">Easy</div>
                  <div class="font-bold text-sm mt-4">${stats.easyCount}</div>
                  <div class="text-xs text-muted">${stats.total > 0 ? Math.round((stats.easyCount / stats.total) * 100) : 0}%</div>
                  <div class="mt-4">${renderProgressBar(stats.total > 0 ? (stats.easyCount / stats.total) * 100 : 0, 'fill-green')}</div>
                </div>
                <div class="diff-stat-item">
                  <div class="text-xs font-semibold text-orange">Medium</div>
                  <div class="font-bold text-sm mt-4">${stats.mediumCount}</div>
                  <div class="text-xs text-muted">${stats.total > 0 ? Math.round((stats.mediumCount / stats.total) * 100) : 0}%</div>
                  <div class="mt-4">${renderProgressBar(stats.total > 0 ? (stats.mediumCount / stats.total) * 100 : 0, 'fill-orange')}</div>
                </div>
                <div class="diff-stat-item">
                  <div class="text-xs font-semibold text-red">Hard</div>
                  <div class="font-bold text-sm mt-4">${stats.hardCount}</div>
                  <div class="text-xs text-muted">${stats.total > 0 ? Math.round((stats.hardCount / stats.total) * 100) : 0}%</div>
                  <div class="mt-4">${renderProgressBar(stats.total > 0 ? (stats.hardCount / stats.total) * 100 : 0, 'fill-red')}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- 3. Navigation Tabs -->
          <div class="flex items-center justify-between flex-wrap gap-12 mb-16">
            <div class="tabs">
              <button class="tab-btn ${currentTab === 'all' ? 'active' : ''}" onclick="Coding.setTab('all')">
                All Problems (${stats.total})
              </button>
              <button class="tab-btn ${currentTab === 'revisit' ? 'active' : ''}" onclick="Coding.setTab('revisit')">
                <span style="display:inline-flex;align-items:center;gap:6px">
                  <i data-lucide="bookmark" style="width:14px;height:14px;color:var(--accent-orange)"></i>
                  Revisit Queue (${stats.revisitCount})
                </span>
              </button>
              <button class="tab-btn ${currentTab === 'topics' ? 'active' : ''}" onclick="Coding.setTab('topics')">
                Topics Progress (15)
              </button>
              <button class="tab-btn ${currentTab === 'notes' ? 'active' : ''}" onclick="Coding.setTab('notes')">
                Session Notes
              </button>
            </div>
          </div>

          <!-- Main Dynamic View Area -->
          <div id="coding-view-container">
            ${renderTabContent()}
          </div>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons({ elements: [app] });
  }

  function renderTabContent() {
    if (currentTab === 'topics') {
      return renderTopicsView();
    }
    if (currentTab === 'notes') {
      return renderNotesView();
    }
    return renderProblemsTableView();
  }

  /* ── View 1: Topics Breakdown ────────────────────── */

  function renderTopicsView() {
    const problems = Store.get('coding_problems') ?? [];
    const counts = {};
    TOPICS.forEach(t => { counts[t] = 0; });
    problems.forEach(p => {
      if (counts[p.topic] !== undefined) counts[p.topic]++;
      else if (p.topic) counts[p.topic] = (counts[p.topic] ?? 0) + 1;
    });

    const maxCount = Math.max(1, ...Object.values(counts));

    return `
      <div class="card mb-24">
        <div class="section-header">
          <div>
            <h2 class="section-title">Topic Coverage</h2>
            <p class="text-xs text-secondary">Breakdown of problems solved across key data structures and algorithmic paradigms</p>
          </div>
          <span class="text-xs text-muted">Max topic count: ${maxCount}</span>
        </div>
        <div class="topics-container">
          ${TOPICS.map(topic => {
            const count = counts[topic] || 0;
            const pct = Math.min(100, Math.round((count / maxCount) * 100));
            return `
              <div class="topic-bar">
                <span class="topic-name" title="${escapeHtml(topic)}">${escapeHtml(topic)}</span>
                <div class="topic-progress">
                  ${renderProgressBar(pct, 'fill-blue')}
                </div>
                <span class="topic-count">${count}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  /* ── View 2: Free-form Session Notes ─────────────── */

  function renderNotesView() {
    const notes = Store.getSetting('codingSessionNotes', '');
    return `
      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">DSA Session Notes & Quick Cheatsheet</h2>
            <p class="text-xs text-secondary">Store patterns, time complexity notes, interview cheat codes, or daily takeaways</p>
          </div>
          <button class="btn btn-primary btn-sm" onclick="Coding.saveNotes()">
            <i data-lucide="save"></i> Save Notes
          </button>
        </div>
        <div class="form-group mt-12">
          <textarea id="coding-notes-textarea" class="form-textarea" style="min-height:360px;font-family:monospace;font-size:13px;line-height:1.6" placeholder="Example:\n- Two Pointers: useful for sorted arrays, palindromes, sliding window\n- Binary Search template: l = 0, r = n - 1; while (l <= r) ...\n- Quick note: revisit LeetCode 42 (Trapping Rain Water)">${escapeHtml(notes)}</textarea>
        </div>
      </div>
    `;
  }

  /* ── View 3: Problem Table with Filters & Search ─── */

  function renderProblemsTableView() {
    const problems = getFilteredProblems();

    return `
      <!-- Filters and Search Toolbar -->
      <div class="card card-sm mb-16">
        <div class="flex items-center justify-between flex-wrap gap-12">
          <div class="flex items-center flex-wrap gap-12" style="flex:1">
            <input
              type="text"
              class="form-input"
              style="max-width:240px;padding:8px 12px;font-size:13px"
              placeholder="Search problem, notes..."
              value="${escapeHtml(searchQuery)}"
              oninput="Coding.setSearch(this.value)"
            />

            <select class="form-select" style="max-width:140px;padding:8px 12px;font-size:13px" onchange="Coding.setDifficulty(this.value)">
              <option value="">All Difficulties</option>
              <option value="easy" ${filterDifficulty === 'easy' ? 'selected' : ''}>Easy</option>
              <option value="medium" ${filterDifficulty === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="hard" ${filterDifficulty === 'hard' ? 'selected' : ''}>Hard</option>
            </select>

            <select class="form-select" style="max-width:160px;padding:8px 12px;font-size:13px" onchange="Coding.setTopic(this.value)">
              <option value="">All Topics</option>
              ${TOPICS.map(t => `<option value="${escapeHtml(t)}" ${filterTopic === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>

            <select class="form-select" style="max-width:140px;padding:8px 12px;font-size:13px" onchange="Coding.setPlatform(this.value)">
              <option value="">All Platforms</option>
              ${PLATFORMS.map(p => `<option value="${escapeHtml(p)}" ${filterPlatform === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
            </select>
          </div>

          <div class="flex items-center gap-8">
            <select class="form-select" style="max-width:170px;padding:8px 12px;font-size:13px" onchange="Coding.setSort(this.value)">
              <option value="date-desc" ${sortBy === 'date-desc' ? 'selected' : ''}>Sort: Solved (Newest)</option>
              <option value="date-asc" ${sortBy === 'date-asc' ? 'selected' : ''}>Sort: Solved (Oldest)</option>
              <option value="difficulty" ${sortBy === 'difficulty' ? 'selected' : ''}>Sort: Difficulty</option>
              <option value="title" ${sortBy === 'title' ? 'selected' : ''}>Sort: Title (A-Z)</option>
              <option value="platform" ${sortBy === 'platform' ? 'selected' : ''}>Sort: Platform</option>
            </select>

            ${(searchQuery || filterDifficulty || filterTopic || filterPlatform) ? `
              <button class="btn btn-ghost btn-sm" onclick="Coding.clearFilters()" title="Reset all filters">
                <i data-lucide="rotate-ccw"></i>
              </button>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- Problem List Table -->
      ${problems.length === 0 ? renderEmptyState() : `
        <div class="problem-table-wrap">
          <table class="problem-table">
            <thead>
              <tr>
                <th style="width:40px;text-align:center" title="Revisit Bookmark">★</th>
                <th>Title & Solution</th>
                <th>Platform</th>
                <th>Topic</th>
                <th>Difficulty</th>
                <th>Date Solved</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${problems.map(p => renderProblemRow(p)).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;
  }

  function renderProblemRow(p) {
    const diff = (p.difficulty ?? 'Easy').toLowerCase();
    const diffClass = difficultyClass(diff);

    return `
      <tr>
        <td style="text-align:center">
          <button
            class="revisit-btn ${p.revisit ? 'active' : ''}"
            onclick="Coding.toggleRevisit('${p.id}')"
            title="${p.revisit ? 'Marked for revisit (click to unmark)' : 'Mark for revisit'}"
          >
            <i data-lucide="bookmark" style="${p.revisit ? 'fill:var(--accent-orange);color:var(--accent-orange)' : ''}"></i>
          </button>
        </td>
        <td>
          <div class="font-medium text-sm">
            ${p.solutionLink ? `
              <a href="${escapeHtml(p.solutionLink)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none" class="flex items-center gap-6">
                <span>${escapeHtml(p.title)}</span>
                <i data-lucide="external-link" style="width:12px;height:12px;color:var(--text-muted)"></i>
              </a>
            ` : escapeHtml(p.title)}
          </div>
          ${p.notes ? `<div class="text-xs text-muted truncate mt-4" style="max-width:320px">${escapeHtml(p.notes)}</div>` : ''}
        </td>
        <td>
          <span class="chip" style="background:var(--bg-elevated);color:var(--text-secondary);font-size:11px">
            ${escapeHtml(p.platform ?? 'Other')}
          </span>
        </td>
        <td>
          <span class="tag" style="font-size:11px">
            ${escapeHtml(p.topic ?? 'General')}
          </span>
        </td>
        <td>
          <span class="chip ${diffClass}">${escapeHtml(p.difficulty ?? 'Easy')}</span>
        </td>
        <td>
          <span class="text-xs text-muted">${p.dateSolved ? formatDateShort(p.dateSolved) : '—'}</span>
        </td>
        <td style="text-align:right">
          <div class="flex items-center justify-end gap-6">
            <button class="btn-icon btn-sm" onclick="Coding.openEditModal('${p.id}')" title="Edit problem">
              <i data-lucide="pencil"></i>
            </button>
            <button class="btn-icon btn-sm" onclick="Coding.deleteProblem('${p.id}')" style="color:var(--accent-red)" title="Delete problem">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  function renderEmptyState() {
    if (currentTab === 'revisit') {
      return `
        <div class="empty-state card">
          <i data-lucide="bookmark-check" class="empty-icon" style="color:var(--accent-orange)"></i>
          <div class="empty-title">Revisit Queue is Empty</div>
          <div class="empty-desc">Mark difficult questions with the bookmark icon to review them before coding interviews.</div>
          <button class="btn btn-ghost mt-12" onclick="Coding.setTab('all')">View All Problems</button>
        </div>
      `;
    }

    return `
      <div class="empty-state card">
        <i data-lucide="code-2" class="empty-icon"></i>
        <div class="empty-title">No Problems Found</div>
        <div class="empty-desc">Log your completed LeetCode or DSA problems to track topics, maintain your streak, and reach your weekly goal.</div>
        <button class="btn btn-primary mt-12" onclick="Coding.openAddModal()">
          <i data-lucide="plus"></i> Add First Problem
        </button>
      </div>
    `;
  }

  /* ── Tab & Filter Handlers ───────────────────────── */

  function setTab(tab) {
    currentTab = tab;
    render();
  }

  function setSearch(q) {
    searchQuery = q;
    refreshView();
  }

  function setDifficulty(d) {
    filterDifficulty = d;
    refreshView();
  }

  function setTopic(t) {
    filterTopic = t;
    refreshView();
  }

  function setPlatform(p) {
    filterPlatform = p;
    refreshView();
  }

  function setSort(s) {
    sortBy = s;
    refreshView();
  }

  function clearFilters() {
    searchQuery = '';
    filterDifficulty = '';
    filterTopic = '';
    filterPlatform = '';
    refreshView();
  }

  function refreshView() {
    const container = document.getElementById('coding-view-container');
    if (!container) return;
    container.innerHTML = renderTabContent();
    if (window.lucide) lucide.createIcons({ elements: [container] });
  }

  /* ── Toggle Revisit ──────────────────────────────── */

  function toggleRevisit(id) {
    const p = Store.getById('coding_problems', id);
    if (!p) return;
    const next = !p.revisit;
    Store.update('coding_problems', id, { revisit: next });
    Toast.info(next ? 'Problem added to Revisit Queue' : 'Problem removed from Revisit Queue');
    EventBus.emit('data:changed', {});
    render();
  }

  /* ── Save Notes ──────────────────────────────────── */

  function saveNotes() {
    const el = document.getElementById('coding-notes-textarea');
    if (!el) return;
    Store.setSetting('codingSessionNotes', el.value);
    Toast.success('Session notes saved!');
  }

  /* ── Modals: Add / Edit Problem ──────────────────── */

  function problemFormHTML(problem = null) {
    const p = problem ?? {};
    const defaultDate = p.dateSolved ? p.dateSolved.split('T')[0] : Store.todayStr();

    return `
      <div class="form-group">
        <label class="form-label">Problem Title *</label>
        <input class="form-input" id="cp-title" value="${escapeHtml(p.title ?? '')}" placeholder="e.g. 1. Two Sum, 206. Reverse Linked List" maxlength="200" required />
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Platform</label>
          <select class="form-select" id="cp-platform">
            ${PLATFORMS.map(plat => `<option value="${escapeHtml(plat)}" ${(p.platform ?? 'LeetCode') === plat ? 'selected' : ''}>${escapeHtml(plat)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Difficulty</label>
          <select class="form-select" id="cp-difficulty">
            <option value="Easy" ${(p.difficulty ?? 'Easy') === 'Easy' ? 'selected' : ''}>Easy</option>
            <option value="Medium" ${(p.difficulty ?? '') === 'Medium' ? 'selected' : ''}>Medium</option>
            <option value="Hard" ${(p.difficulty ?? '') === 'Hard' ? 'selected' : ''}>Hard</option>
          </select>
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Topic</label>
          <select class="form-select" id="cp-topic">
            ${TOPICS.map(top => `<option value="${escapeHtml(top)}" ${(p.topic ?? 'Arrays') === top ? 'selected' : ''}>${escapeHtml(top)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Date Solved</label>
          <input type="date" class="form-input" id="cp-date" value="${defaultDate}" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Solution Link / URL (Optional)</label>
        <input type="url" class="form-input" id="cp-link" value="${escapeHtml(p.solutionLink ?? '')}" placeholder="https://leetcode.com/problems/..." />
      </div>

      <div class="form-group">
        <label class="form-label">Notes & Insights</label>
        <textarea class="form-textarea" id="cp-notes" placeholder="Approach used, time complexity (O(N)), tricky edge cases...">${escapeHtml(p.notes ?? '')}</textarea>
      </div>

      <div class="form-group" style="margin-bottom:0">
        <label class="flex items-center gap-8" style="cursor:pointer">
          <input type="checkbox" id="cp-revisit" ${p.revisit ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--accent-orange)" />
          <span class="text-sm font-medium">Mark for Revisit (Add to interview review queue)</span>
        </label>
      </div>
    `;
  }

  function openAddModal() {
    Modal.open('Add Solved Problem', problemFormHTML(), {
      confirmText: 'Save Problem',
      onConfirm: () => {
        const title = document.getElementById('cp-title')?.value.trim();
        if (!title) {
          Toast.error('Please enter a problem title.');
          return;
        }

        const platform = document.getElementById('cp-platform')?.value || 'LeetCode';
        const difficulty = document.getElementById('cp-difficulty')?.value || 'Easy';
        const topic = document.getElementById('cp-topic')?.value || 'Arrays';
        const dateSolved = document.getElementById('cp-date')?.value || Store.todayStr();
        const solutionLink = document.getElementById('cp-link')?.value.trim() || '';
        const notes = document.getElementById('cp-notes')?.value.trim() || '';
        const revisit = document.getElementById('cp-revisit')?.checked || false;

        const newProblem = Store.add('coding_problems', {
          title,
          platform,
          difficulty,
          topic,
          dateSolved,
          solutionLink,
          notes,
          revisit
        });

        // Increment activity and emit events
        Store.incrementActivity(dateSolved, 'problemsSolved', 1);
        EventBus.emit('coding:solved', { problem: newProblem });
        EventBus.emit('data:changed', {});

        Modal.close();
        Toast.success(`Problem "${title}" recorded!`);
        render();
      }
    });
  }

  function openEditModal(id) {
    const problem = Store.getById('coding_problems', id);
    if (!problem) return;

    Modal.open('Edit Problem', problemFormHTML(problem), {
      confirmText: 'Update Problem',
      onConfirm: () => {
        const title = document.getElementById('cp-title')?.value.trim();
        if (!title) {
          Toast.error('Please enter a problem title.');
          return;
        }

        const platform = document.getElementById('cp-platform')?.value || 'LeetCode';
        const difficulty = document.getElementById('cp-difficulty')?.value || 'Easy';
        const topic = document.getElementById('cp-topic')?.value || 'Arrays';
        const dateSolved = document.getElementById('cp-date')?.value || Store.todayStr();
        const solutionLink = document.getElementById('cp-link')?.value.trim() || '';
        const notes = document.getElementById('cp-notes')?.value.trim() || '';
        const revisit = document.getElementById('cp-revisit')?.checked || false;

        Store.update('coding_problems', id, {
          title,
          platform,
          difficulty,
          topic,
          dateSolved,
          solutionLink,
          notes,
          revisit
        });

        EventBus.emit('data:changed', {});
        Modal.close();
        Toast.success('Problem updated.');
        render();
      }
    });
  }

  function deleteProblem(id) {
    const problem = Store.getById('coding_problems', id);
    if (!problem) return;

    Modal.confirm('Delete Problem', `Are you sure you want to delete "${escapeHtml(problem.title)}"?`, () => {
      Store.remove('coding_problems', id);
      if (problem.dateSolved) {
        Store.incrementActivity(problem.dateSolved.split('T')[0], 'problemsSolved', -1);
      }
      EventBus.emit('data:changed', {});
      Modal.close();
      Toast.success('Problem removed.');
      render();
    }, { confirmText: 'Delete' });
  }

  function openGoalModal() {
    const currentGoal = Store.getSetting('weeklyGoalProblems', 10);
    const body = `
      <div class="form-group">
        <label class="form-label">Weekly Problem Goal</label>
        <input type="number" class="form-input" id="weekly-goal-input" min="1" max="100" value="${currentGoal}" />
        <p class="text-xs text-muted mt-4">Target number of problems you want to solve each week (Monday to Sunday).</p>
      </div>
    `;

    Modal.open('Set Weekly Coding Goal', body, {
      confirmText: 'Save Goal',
      onConfirm: () => {
        const val = parseInt(document.getElementById('weekly-goal-input')?.value, 10);
        if (isNaN(val) || val <= 0) {
          Toast.error('Please enter a positive number.');
          return;
        }
        Store.setSetting('weeklyGoalProblems', val);
        Modal.close();
        Toast.success(`Weekly goal updated to ${val} problems!`);
        render();
      }
    });
  }

  return {
    render,
    setTab,
    setSearch,
    setDifficulty,
    setTopic,
    setPlatform,
    setSort,
    clearFilters,
    toggleRevisit,
    saveNotes,
    openAddModal,
    openEditModal,
    deleteProblem,
    openGoalModal
  };
})();
