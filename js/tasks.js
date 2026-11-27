/**
 * ProgressOS — Task Manager
 * Full CRUD with views: Today / Upcoming / Overdue / Completed / All
 */
const Tasks = (() => {
  let currentView = 'today';
  let searchQuery = '';
  let filterCategory = '';
  let filterPriority = '';
  let sortBy = 'priority';

  /* ── Task views ──────────────────────────────────── */
  function getTasksForView(view) {
    const today = Store.todayStr();
    let tasks = Store.get('tasks') ?? [];

    // Apply search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      tasks = tasks.filter(t =>
        t.title.toLowerCase().includes(q) ||
        (t.description ?? '').toLowerCase().includes(q) ||
        (t.category ?? '').toLowerCase().includes(q) ||
        (t.tags ?? []).some(tag => tag.toLowerCase().includes(q))
      );
    }

    // Apply filters
    if (filterCategory) tasks = tasks.filter(t => t.category === filterCategory);
    if (filterPriority) tasks = tasks.filter(t => t.priority === filterPriority);

    // View filtering
    switch (view) {
      case 'today':
        tasks = tasks.filter(t => {
          const due = t.dueDate?.split('T')[0];
          const created = t.createdAt?.split('T')[0];
          return due === today || created === today;
        }).filter(t => t.status !== 'completed');
        break;
      case 'upcoming':
        tasks = tasks.filter(t => {
          const due = t.dueDate?.split('T')[0];
          return due && due > today && t.status !== 'completed';
        });
        break;
      case 'overdue':
        tasks = tasks.filter(t => {
          const due = t.dueDate?.split('T')[0];
          return due && due < today && t.status !== 'completed';
        });
        break;
      case 'completed':
        tasks = tasks.filter(t => t.status === 'completed');
        break;
      case 'all':
      default:
        // no extra filter
        break;
    }

    // Sort
    switch (sortBy) {
      case 'priority': tasks.sort((a, b) => priorityOrder(a.priority) - priorityOrder(b.priority)); break;
      case 'due':      tasks.sort((a, b) => (a.dueDate ?? 'zzz').localeCompare(b.dueDate ?? 'zzz')); break;
      case 'created':  tasks.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')); break;
      case 'title':    tasks.sort((a, b) => a.title.localeCompare(b.title)); break;
    }

    return tasks;
  }

  function getCategories() {
    const tasks = Store.get('tasks') ?? [];
    const cats = [...new Set(tasks.map(t => t.category).filter(Boolean))];
    return cats;
  }

  /* ── Main render ─────────────────────────────────── */
  function render() {
    const app = document.getElementById('app');
    const tasks = Store.get('tasks') ?? [];
    const today = Store.todayStr();

    const todayCount    = tasks.filter(t => { const d=t.dueDate?.split('T')[0]; const c=t.createdAt?.split('T')[0]; return (d===today||c===today) && t.status!=='completed'; }).length;
    const upcomingCount = tasks.filter(t => { const d=t.dueDate?.split('T')[0]; return d&&d>today&&t.status!=='completed'; }).length;
    const overdueCount  = tasks.filter(t => { const d=t.dueDate?.split('T')[0]; return d&&d<today&&t.status!=='completed'; }).length;
    const completedCount= tasks.filter(t => t.status==='completed').length;
    const allCount      = tasks.length;

    const categories = getCategories();

    app.innerHTML = `
      <div class="page-enter">
        <div class="page-header">
          <div class="flex items-center justify-between">
            <div>
              <h1 class="page-title">My Tasks</h1>
              <p class="page-subtitle">Manage your work and track daily progress</p>
            </div>
            <button class="btn btn-primary" onclick="Tasks.openAddModal()">
              <i data-lucide="plus"></i> New Task
            </button>
          </div>
        </div>

        <!-- View tabs -->
        <div class="task-view-tabs">
          <div class="tabs">
            ${[
              ['today', `Today (${todayCount})`],
              ['upcoming', `Upcoming (${upcomingCount})`],
              ['overdue', `Overdue${overdueCount > 0 ? ` (${overdueCount})` : ''}`],
              ['completed', `Completed (${completedCount})`],
              ['all', `All (${allCount})`]
            ].map(([v, label]) => `
              <button class="tab-btn ${currentView === v ? 'active' : ''}" onclick="Tasks.setView('${v}')" style="${v==='overdue'&&overdueCount>0?'color:var(--accent-red)':''}">${label}</button>
            `).join('')}
          </div>
        </div>

        <!-- Filters -->
        <div class="task-filters">
          <input class="form-input" style="max-width:220px;padding:8px 14px;font-size:13px" placeholder="Search tasks..." value="${escapeHtml(searchQuery)}"
            oninput="Tasks.setSearch(this.value)" id="task-search" />
          <select class="form-select" style="max-width:160px;padding:8px 14px;font-size:13px" onchange="Tasks.setCategory(this.value)">
            <option value="">All categories</option>
            ${categories.map(c => `<option value="${escapeHtml(c)}" ${filterCategory===c?'selected':''}>${escapeHtml(c)}</option>`).join('')}
          </select>
          <select class="form-select" style="max-width:140px;padding:8px 14px;font-size:13px" onchange="Tasks.setPriority(this.value)">
            <option value="">All priorities</option>
            <option value="urgent" ${filterPriority==='urgent'?'selected':''}>Urgent</option>
            <option value="high" ${filterPriority==='high'?'selected':''}>High</option>
            <option value="medium" ${filterPriority==='medium'?'selected':''}>Medium</option>
            <option value="low" ${filterPriority==='low'?'selected':''}>Low</option>
          </select>
          <select class="form-select" style="max-width:160px;padding:8px 14px;font-size:13px" onchange="Tasks.setSort(this.value)">
            <option value="priority" ${sortBy==='priority'?'selected':''}>Sort: Priority</option>
            <option value="due" ${sortBy==='due'?'selected':''}>Sort: Due Date</option>
            <option value="created" ${sortBy==='created'?'selected':''}>Sort: Created</option>
            <option value="title" ${sortBy==='title'?'selected':''}>Sort: Title</option>
          </select>
        </div>

        <!-- Progress bar for today -->
        ${currentView === 'today' ? renderTodayProgress() : ''}

        <!-- Task list -->
        <div class="page-body" style="padding-top:8px">
          <div id="task-list-container">
            ${renderTaskList()}
          </div>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons({ elements: [app] });
  }

  function renderTodayProgress() {
    const tasks = Store.get('tasks') ?? [];
    const today = Store.todayStr();
    const todayTasks = tasks.filter(t => {
      const d = t.dueDate?.split('T')[0];
      const c = t.createdAt?.split('T')[0];
      return d === today || c === today;
    });
    const done = todayTasks.filter(t => t.status === 'completed').length;
    const total = todayTasks.length;
    const pct = total > 0 ? Math.round(done / total * 100) : 0;

    return `
      <div style="padding: 0 32px 16px">
        <div class="card-sm card flex items-center gap-16">
          <div style="flex:1">
            <div class="flex items-center justify-between mb-8">
              <span class="text-sm font-medium">Today's Progress</span>
              <span class="text-sm font-bold text-green">${done}/${total} tasks · ${pct}%</span>
            </div>
            ${renderProgressBar(pct)}
          </div>
        </div>
      </div>
    `;
  }

  function renderTaskList() {
    const tasks = getTasksForView(currentView);

    if (tasks.length === 0) {
      const messages = {
        today: { icon: 'sun', title: 'No tasks for today', desc: 'Click "New Task" to add something to work on today.' },
        upcoming: { icon: 'calendar', title: 'No upcoming tasks', desc: 'Tasks with future due dates will appear here.' },
        overdue: { icon: 'check-circle', title: 'No overdue tasks', desc: 'Great job keeping up with your tasks!' },
        completed: { icon: 'award', title: 'No completed tasks', desc: 'Complete tasks to see them here.' },
        all: { icon: 'clipboard', title: 'No tasks yet', desc: 'Add your first task to get started.' },
      };
      const m = messages[currentView] ?? messages.all;
      return `<div class="empty-state">
        <i data-lucide="${m.icon}" class="empty-icon"></i>
        <div class="empty-title">${m.title}</div>
        <div class="empty-desc">${m.desc}</div>
        <button class="btn btn-primary mt-16" onclick="Tasks.openAddModal()"><i data-lucide="plus"></i> New Task</button>
      </div>`;
    }

    return `<div class="task-list">
      ${tasks.map(t => renderTaskItem(t)).join('')}
    </div>`;
  }

  function renderTaskItem(t) {
    const isCompleted = t.status === 'completed';
    const isOverdue = t.dueDate && t.dueDate.split('T')[0] < Store.todayStr() && !isCompleted;
    const daysUntilDue = t.dueDate ? daysUntil(t.dueDate.split('T')[0]) : null;

    let dueLabel = '';
    if (t.dueDate) {
      const d = t.dueDate.split('T')[0];
      if (d === Store.todayStr()) dueLabel = `<span class="text-xs text-green">Due today</span>`;
      else if (isOverdue) dueLabel = `<span class="text-xs text-red">Overdue by ${Math.abs(daysUntilDue)} day${Math.abs(daysUntilDue) !== 1 ? 's' : ''}</span>`;
      else dueLabel = `<span class="text-xs text-muted">Due ${formatDateShort(t.dueDate)}</span>`;
    }

    return `
      <div class="task-item card-sm ${isCompleted ? 'task-done' : ''} ${isOverdue ? 'task-overdue-item' : ''}" id="task-${t.id}">
        <label class="task-checkbox">
          <input type="checkbox" ${isCompleted ? 'checked' : ''} onchange="Tasks.toggleTask('${t.id}', this.checked)">
          <span class="checkbox-visual">
            <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
              <path d="M1 5L4.5 8.5L11 1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
        </label>
        <div style="flex:1;min-width:0">
          <div class="task-title ${isCompleted ? 'task-completed' : ''}">${escapeHtml(t.title)}</div>
          ${t.description ? `<div class="text-xs text-muted mt-4 truncate">${escapeHtml(t.description)}</div>` : ''}
          <div class="task-meta">
            ${t.priority ? `<span class="priority-pill ${priorityClass(t.priority)}">${t.priority}</span>` : ''}
            ${t.category ? `<span class="chip" style="background:rgba(139,92,246,0.12);color:var(--accent-violet)">${escapeHtml(t.category)}</span>` : ''}
            ${dueLabel}
            ${t.estimatedMinutes ? `<span class="text-xs text-muted">~${t.estimatedMinutes}min</span>` : ''}
            ${isCompleted && t.completedAt ? `<span class="text-xs text-muted">Completed ${relativeTime(t.completedAt)}</span>` : ''}
            ${(t.tags ?? []).map(tag => `<span class="tag">#${escapeHtml(tag)}</span>`).join('')}
          </div>
        </div>
        <div class="task-actions">
          <button class="btn-icon btn-sm" title="Edit" onclick="Tasks.openEditModal('${t.id}')"><i data-lucide="pencil"></i></button>
          <button class="btn-icon btn-sm" title="Duplicate" onclick="Tasks.duplicate('${t.id}')"><i data-lucide="copy"></i></button>
          <button class="btn-icon btn-sm" title="Delete" onclick="Tasks.deleteTask('${t.id}')" style="color:var(--accent-red)"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    `;
  }

  /* ── View controls ───────────────────────────────── */
  function setView(view) {
    currentView = view;
    refreshList();
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
      const v = btn.getAttribute('onclick')?.match(/setView\('(\w+)'\)/)?.[1];
      btn.classList.toggle('active', v === view);
    });
  }

  function setSearch(q) { searchQuery = q; refreshList(); }
  function setCategory(c) { filterCategory = c; refreshList(); }
  function setPriority(p) { filterPriority = p; refreshList(); }
  function setSort(s) { sortBy = s; refreshList(); }

  function refreshList() {
    const container = document.getElementById('task-list-container');
    if (!container) return;
    container.innerHTML = renderTaskList();
    if (window.lucide) lucide.createIcons({ elements: [container] });
  }

  /* ── Task form modal ─────────────────────────────── */
  function taskFormHTML(task = null) {
    const t = task ?? {};
    const categories = getCategories();

    return `
      <div class="form-group">
        <label class="form-label">Title *</label>
        <input class="form-input" id="tf-title" value="${escapeHtml(t.title ?? '')}" placeholder="Task title" maxlength="200" required />
      </div>
      <div class="form-group">
        <label class="form-label">Description</label>
        <textarea class="form-textarea" id="tf-desc" placeholder="Optional details...">${escapeHtml(t.description ?? '')}</textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Category</label>
          <input class="form-input" id="tf-category" list="category-list" value="${escapeHtml(t.category ?? '')}" placeholder="e.g. Work, Study..." />
          <datalist id="category-list">
            ${categories.map(c => `<option value="${escapeHtml(c)}">`).join('')}
            <option value="Study"><option value="Work"><option value="Personal"><option value="Health"><option value="Coding">
          </datalist>
        </div>
        <div class="form-group">
          <label class="form-label">Priority</label>
          <select class="form-select" id="tf-priority">
            <option value="low" ${(t.priority??'')===''?'':''}>${'Low'}</option>
            <option value="medium" ${(t.priority??'medium')==='medium'?'selected':''}>Medium</option>
            <option value="high" ${t.priority==='high'?'selected':''}>High</option>
            <option value="urgent" ${t.priority==='urgent'?'selected':''}>Urgent</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Due Date</label>
          <input type="date" class="form-input" id="tf-due" value="${t.dueDate?.split('T')[0] ?? ''}" />
        </div>
        <div class="form-group">
          <label class="form-label">Estimated Time (min)</label>
          <input type="number" class="form-input" id="tf-est" value="${t.estimatedMinutes ?? ''}" placeholder="e.g. 30" min="1" max="480" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Status</label>
        <select class="form-select" id="tf-status">
          <option value="not_started" ${(t.status??'not_started')==='not_started'?'selected':''}>Not Started</option>
          <option value="in_progress" ${t.status==='in_progress'?'selected':''}>In Progress</option>
          <option value="completed" ${t.status==='completed'?'selected':''}>Completed</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Tags (comma-separated)</label>
        <input class="form-input" id="tf-tags" value="${(t.tags ?? []).join(', ')}" placeholder="e.g. urgent, review, meeting" />
      </div>
      <div class="form-group">
        <label class="form-label">Notes</label>
        <textarea class="form-textarea" id="tf-notes" placeholder="Additional notes...">${escapeHtml(t.notes ?? '')}</textarea>
      </div>
    `;
  }

  function getFormData() {
    return {
      title: document.getElementById('tf-title')?.value.trim(),
      description: document.getElementById('tf-desc')?.value.trim(),
      category: document.getElementById('tf-category')?.value.trim() || 'General',
      priority: document.getElementById('tf-priority')?.value || 'medium',
      dueDate: document.getElementById('tf-due')?.value || null,
      estimatedMinutes: parseInt(document.getElementById('tf-est')?.value) || null,
      status: document.getElementById('tf-status')?.value || 'not_started',
      tags: document.getElementById('tf-tags')?.value.split(',').map(t => t.trim()).filter(Boolean),
      notes: document.getElementById('tf-notes')?.value.trim()
    };
  }

  function openAddModal() {
    Modal.open('New Task', taskFormHTML(), {
      confirmText: 'Add Task',
      onConfirm: () => {
        const data = getFormData();
        if (!data.title) { Toast.error('Task title is required.'); return; }
        Store.add('tasks', data);
        Modal.close();
        Toast.success('Task added!');
        EventBus.emit('data:changed', {});
        render();
      }
    });
  }

  function openEditModal(id) {
    const task = Store.getById('tasks', id);
    if (!task) return;
    Modal.open('Edit Task', taskFormHTML(task), {
      confirmText: 'Save Changes',
      onConfirm: () => {
        const data = getFormData();
        if (!data.title) { Toast.error('Task title is required.'); return; }
        const wasCompleted = task.status === 'completed';
        const nowCompleted = data.status === 'completed';
        if (!wasCompleted && nowCompleted) {
          data.completedAt = new Date().toISOString();
          EventBus.emit('task:completed', { task: { ...task, ...data } });
        } else if (wasCompleted && !nowCompleted) {
          data.completedAt = null;
          EventBus.emit('task:uncompleted', { task });
        }
        Store.update('tasks', id, data);
        Modal.close();
        Toast.success('Task updated!');
        EventBus.emit('data:changed', {});
        render();
      }
    });
    // Pre-select correct priority
    setTimeout(() => {
      const sel = document.getElementById('tf-priority');
      if (sel && task.priority) sel.value = task.priority;
    }, 80);
  }

  /* ── CRUD actions ────────────────────────────────── */
  function toggleTask(id, checked) {
    const task = Store.getById('tasks', id);
    if (!task) return;
    const wasCompleted = task.status === 'completed';
    const now = new Date().toISOString();

    Store.update('tasks', id, {
      status: checked ? 'completed' : 'not_started',
      completedAt: checked ? now : null
    });

    if (checked && !wasCompleted) {
      EventBus.emit('task:completed', { task: Store.getById('tasks', id) });
      Toast.success('Task completed! 🎉');
      Achievements.check();
    } else if (!checked && wasCompleted) {
      EventBus.emit('task:uncompleted', { task });
    }

    // Animate the task item
    const item = document.getElementById(`task-${id}`);
    if (item) {
      const title = item.querySelector('.task-title');
      if (title) title.classList.toggle('task-completed', checked);
      item.classList.toggle('task-done', checked);
    }

    setTimeout(refreshList, 400);
    EventBus.emit('data:changed', {});
  }

  function duplicate(id) {
    const task = Store.getById('tasks', id);
    if (!task) return;
    const { id: _id, createdAt: _c, completedAt: _co, ...rest } = task;
    Store.add('tasks', { ...rest, title: rest.title + ' (copy)', status: 'not_started' });
    Toast.success('Task duplicated!');
    render();
  }

  function deleteTask(id) {
    const task = Store.getById('tasks', id);
    if (!task) return;
    Modal.confirm('Delete Task', `Delete "${escapeHtml(task.title)}"? This cannot be undone.`, () => {
      if (task.status === 'completed') {
        EventBus.emit('task:uncompleted', { task });
      }
      Store.remove('tasks', id);
      Modal.close();
      Toast.success('Task deleted.');
      EventBus.emit('data:changed', {});
      render();
    }, { confirmText: 'Delete' });
  }

  return { render, setView, setSearch, setCategory, setPriority, setSort, openAddModal, openEditModal, toggleTask, duplicate, deleteTask };
})();
