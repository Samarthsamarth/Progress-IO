// goals.js – Goals module for ProgressOS
// Uses Store (localStorage) and EventBus for state management
// Provides CRUD, filtering, sorting, milestones, auto-complete, and UI rendering

const Goals = (() => {
  const STORAGE_KEY = 'goals';
  const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 };

  // ----- Helper functions -----
  const loadGoals = () => Store.get(STORAGE_KEY) || [];
  const saveGoals = (list) => Store.set(STORAGE_KEY, list);

  const getFiltered = (filter) => {
    const all = loadGoals();
    if (filter === 'active') return all.filter(g => g.status === 'active');
    if (filter === 'completed') return all.filter(g => g.status === 'completed');
    if (filter === 'on_hold') return all.filter(g => g.status === 'on_hold');
    return all; // 'all'
  };

  const sortGoals = (list, criterion) => {
    if (criterion === 'priority') {
      return list.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    }
    if (criterion === 'targetDate') {
      return list.sort((a, b) => new Date(a.targetDate) - new Date(b.targetDate));
    }
    if (criterion === 'progress') {
      const pct = g => (g.current / g.target) * 100;
      return list.sort((a, b) => pct(b) - pct(a));
    }
    return list;
  };

  const calculateProgress = (goal) => {
    if (goal.milestones && goal.milestones.length) {
      const done = goal.milestones.filter(m => m.completed).length;
      goal.current = done;
      goal.target = goal.milestones.length;
    }
    if (goal.current >= goal.target) {
      goal.status = 'completed';
    }
    return goal;
  };

  const renderGoalCard = (goal) => {
    const progressPct = Math.min(100, Math.round((goal.current / goal.target) * 100));
    const ring = renderProgressRing(progressPct, 40, 4);
    const daysLeft = Math.max(0, Math.ceil((new Date(goal.targetDate) - new Date()) / (1000 * 60 * 60 * 24)));
    const statusClass = `status-${goal.status}`;
    const priorityClass = priorityClass(goal.priority);
    const catChip = `<span class="chip">${escapeHtml(goal.category || 'General')}</span>`;
    const milestoneList = goal.milestones?.map(m => `
      <li class="milestone-item">
        <input type="checkbox" data-id="${m.id}" ${m.completed ? 'checked' : ''} class="milestone-toggle" />
        <span>${escapeHtml(m.title)}</span>
      </li>`).join('') || '';
    return `
      <div class="goal-card card" data-id="${goal.id}">
        <div class="goal-header flex justify-between items-center">
          <h3 class="text-lg font-semibold">${escapeHtml(goal.title)}</h3>
          <span class="${statusClass} status-badge">${goal.status.replace('_', ' ')}</span>
        </div>
        <p class="text-sm text-muted mt-2 truncate">${escapeHtml(goal.description)}</p>
        <div class="flex mt-2 gap-2 items-center">
          ${catChip}
          <span class="${priorityClass} priority-pill">${goal.priority}</span>
        </div>
        <div class="stat-card mt-4">
          <div class="stat-icon">${ring}</div>
          <div class="flex flex-col">
            <span class="stat-value">${progressPct}%</span>
            <span class="stat-label">Progress</span>
          </div>
        </div>
        <div class="progress-bar-wrap mt-2">
          <div class="progress-bar-fill" style="width:${progressPct}%;"></div>
        </div>
        <div class="mt-2 text-sm text-secondary">${daysLeft} days left</div>
        ${milestoneList ? `<ul class="milestone-list mt-3">${milestoneList}</ul>` : ''}
        <div class="flex justify-end gap-2 mt-3">
          <button class="btn btn-sm btn-ghost edit-goal" data-id="${goal.id}">Edit</button>
          <button class="btn btn-sm btn-danger delete-goal" data-id="${goal.id}">Delete</button>
        </div>
      </div>`;
  };

  const render = (containerId = 'app') => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Goals</h1>
        <button class="btn btn-primary" id="add-goal-btn">Add Goal</button>
      </div>
      <div class="tabs" id="goal-tabs">
        <button class="tab-btn active" data-filter="all">All</button>
        <button class="tab-btn" data-filter="active">Active</button>
        <button class="tab-btn" data-filter="completed">Completed</button>
        <button class="tab-btn" data-filter="on_hold">On Hold</button>
      </div>
      <div class="page-body" id="goals-list"></div>`;
    bindUI();
    loadAndRender();
  };

  const loadAndRender = () => {
    const activeTab = document.querySelector('#goal-tabs .tab-btn.active');
    const filter = activeTab ? activeTab.dataset.filter : 'all';
    const goals = sortGoals(getFiltered(filter), 'priority');
    const listEl = document.getElementById('goals-list');
    if (!goals.length) {
      listEl.innerHTML = `<div class="empty-state"><p class="empty-title">No goals yet.</p><button class="btn btn-primary" id="add-goal-btn2">Create your first goal</button></div>`;
      document.getElementById('add-goal-btn2').addEventListener('click', openAddModal);
      return;
    }
    listEl.innerHTML = `<div class="grid-3 gap-4">${goals.map(renderGoalCard).join('')}</div>`;
    bindCardEvents();
  };

  const openAddModal = (e) => {
    const modalBody = `
      <form id="goal-form">
        <div class="form-group">
          <label class="form-label" for="goal-title">Title</label>
          <input class="form-input" id="goal-title" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-desc">Description</label>
          <textarea class="form-textarea" id="goal-desc"></textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-category">Category</label>
          <input class="form-input" id="goal-category" />
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-priority">Priority</label>
          <select class="form-select" id="goal-priority">
            <option>urgent</option><option>high</option><option selected>medium</option><option>low</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-start">Start Date</label>
          <input type="date" class="form-input" id="goal-start" />
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-target">Target Date</label>
          <input type="date" class="form-input" id="goal-target" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-target-val">Target Value</label>
          <input type="number" class="form-input" id="goal-target-val" min="1" value="1" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-unit">Unit (e.g., problems, hours)</label>
          <input class="form-input" id="goal-unit" value="" />
        </div>
        <div class="form-group">
          <label class="form-label" for="goal-milestones">Milestones (one per line)</label>
          <textarea class="form-textarea" id="goal-milestones" placeholder="Milestone title"></textarea>
        </div>
        <div class="modal-footer">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-ghost" id="goal-cancel">Cancel</button>
        </div>
      </form>`;
    Modal.open('Add Goal', modalBody, {
      afterOpen: () => {
        document.getElementById('goal-cancel').addEventListener('click', Modal.close);
        document.getElementById('goal-form').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const newGoal = {
            id: Store.generateId(),
            title: document.getElementById('goal-title').value.trim(),
            description: document.getElementById('goal-desc').value.trim(),
            category: document.getElementById('goal-category').value.trim() || 'General',
            priority: document.getElementById('goal-priority').value,
            startDate: document.getElementById('goal-start').value,
            targetDate: document.getElementById('goal-target').value,
            target: Number(document.getElementById('goal-target-val').value),
            current: 0,
            unit: document.getElementById('goal-unit').value.trim(),
            status: 'active',
            milestones: [],
            createdAt: new Date().toISOString()
          };
          const rawMilestones = document.getElementById('goal-milestones').value.split('\n').filter(l => l.trim());
          newGoal.milestones = rawMilestones.map(t => ({ id: Store.generateId(), title: t.trim(), completed: false }));
          const list = loadGoals();
          list.push(newGoal);
          saveGoals(list);
          EventBus.emit('goals:changed', {});
          Modal.close();
          loadAndRender();
        });
      }
    });
  };

  const openEditModal = (goalId) => {
    const goal = loadGoals().find(g => g.id === goalId);
    if (!goal) return;
    const modalBody = `
      <form id="goal-edit-form">
        <div class="form-group">
          <label class="form-label" for="edit-goal-title">Title</label>
          <input class="form-input" id="edit-goal-title" value="${escapeHtml(goal.title)}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-desc">Description</label>
          <textarea class="form-textarea" id="edit-goal-desc">${escapeHtml(goal.description)}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-category">Category</label>
          <input class="form-input" id="edit-goal-category" value="${escapeHtml(goal.category)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-priority">Priority</label>
          <select class="form-select" id="edit-goal-priority">
            <option ${goal.priority==='urgent'?'selected':''}>urgent</option>
            <option ${goal.priority==='high'?'selected':''}>high</option>
            <option ${goal.priority==='medium'?'selected':''}>medium</option>
            <option ${goal.priority==='low'?'selected':''}>low</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-start">Start Date</label>
          <input type="date" class="form-input" id="edit-goal-start" value="${goal.startDate || ''}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-target">Target Date</label>
          <input type="date" class="form-input" id="edit-goal-target" value="${goal.targetDate}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-target-val">Target Value</label>
          <input type="number" class="form-input" id="edit-goal-target-val" min="1" value="${goal.target}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-unit">Unit</label>
          <input class="form-input" id="edit-goal-unit" value="${escapeHtml(goal.unit || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-milestones">Milestones (one per line, prefix with * to mark completed)</label>
          <textarea class="form-textarea" id="edit-goal-milestones">${goal.milestones.map(m => (m.completed ? '* ' : '') + m.title).join('\n')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="edit-goal-status">Status</label>
          <select class="form-select" id="edit-goal-status">
            <option ${goal.status==='active'?'selected':''}>active</option>
            <option ${goal.status==='completed'?'selected':''}>completed</option>
            <option ${goal.status==='on_hold'?'selected':''}>on_hold</option>
          </select>
        </div>
        <div class="modal-footer">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-ghost" id="goal-edit-cancel">Cancel</button>
        </div>
      </form>`;
    Modal.open('Edit Goal', modalBody, {
      afterOpen: () => {
        document.getElementById('goal-edit-cancel').addEventListener('click', Modal.close);
        document.getElementById('goal-edit-form').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const list = loadGoals();
          const idx = list.findIndex(g => g.id === goalId);
          if (idx === -1) return;
          const updated = list[idx];
          updated.title = document.getElementById('edit-goal-title').value.trim();
          updated.description = document.getElementById('edit-goal-desc').value.trim();
          updated.category = document.getElementById('edit-goal-category').value.trim() || 'General';
          updated.priority = document.getElementById('edit-goal-priority').value;
          updated.startDate = document.getElementById('edit-goal-start').value;
          updated.targetDate = document.getElementById('edit-goal-target').value;
          updated.target = Number(document.getElementById('edit-goal-target-val').value);
          updated.unit = document.getElementById('edit-goal-unit').value.trim();
          updated.status = document.getElementById('edit-goal-status').value;
          const rawM = document.getElementById('edit-goal-milestones').value.split('\n').filter(l=>l.trim());
          updated.milestones = rawM.map(l=>({
            id: Store.generateId(),
            title: l.replace(/^\*\s*/, '').trim(),
            completed: l.startsWith('*')
          }));
          // recalc progress if milestones present
          calculateProgress(updated);
          list[idx] = updated;
          saveGoals(list);
          EventBus.emit('goals:changed', {});
          Modal.close();
          loadAndRender();
        });
      }
    });
  };

  const bindUI = () => {
    document.getElementById('add-goal-btn').addEventListener('click', openAddModal);
    document.getElementById('goal-tabs').addEventListener('click', (e) => {
      if (e.target.classList.contains('tab-btn')) {
        document.querySelectorAll('#goal-tabs .tab-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        loadAndRender();
      }
    });
  };

  const bindCardEvents = () => {
    document.querySelectorAll('.edit-goal').forEach(btn => {
      btn.addEventListener('click', () => openEditModal(btn.dataset.id));
    });
    document.querySelectorAll('.delete-goal').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!confirm('Delete this goal?')) return;
        const id = btn.dataset.id;
        const list = loadGoals().filter(g => g.id !== id);
        saveGoals(list);
        EventBus.emit('goals:changed', {});
        loadAndRender();
      });
    });
    document.querySelectorAll('.milestone-toggle').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const goalId = cb.closest('.goal-card').dataset.id;
        const milestoneId = cb.dataset.id;
        const list = loadGoals();
        const goal = list.find(g => g.id === goalId);
        const milestone = goal.milestones.find(m => m.id === milestoneId);
        milestone.completed = e.target.checked;
        calculateProgress(goal);
        saveGoals(list);
        EventBus.emit('goals:changed', {});
        loadAndRender();
      });
    });
  };

  // Listen for external changes (e.g., other modules)
  EventBus.on('goals:changed', loadAndRender);

  // Expose public API (render only for now)
  return { render };
})();

// Export (optional, depending on bundling)
window.Goals = Goals;

// Helper for escaping HTML
function escapeHtml(str) {
  return String(str).replace(/[&<"'>]/g, (s) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[s]);
}

// Helper to render SVG progress ring (simple implementation)
function renderProgressRing(pct, size = 40, stroke = 4) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  const color = pct >= 100 ? '#10b981' : '#3b82f6';
  return `
    <svg width="${size}" height="${size}" class="progress-ring">
      <circle class="progress-ring-bg" stroke="var(--border)" stroke-width="${stroke}" fill="transparent" r="${radius}" cx="${size/2}" cy="${size/2}" />
      <circle class="progress-ring-fill" stroke="${color}" stroke-width="${stroke}" fill="transparent" r="${radius}" cx="${size/2}" cy="${size/2}" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" />
    </svg>`;
}

// Helper to map priority to CSS class (uses existing CSS)
function priorityClass(p) {
  const map = { urgent: 'priority-urgent', high: 'priority-high', medium: 'priority-medium', low: 'priority-low' };
  return map[p] || 'priority-low';
}
