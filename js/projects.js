/**
 * ProgressOS — Projects Module
 * Full project tracking with milestones, tech stack chips, progress calculation,
 * filtering (All, Active, Completed, Archived), GitHub/Live links, and CRUD modal.
 */
const Projects = (() => {
  let currentTab = 'all'; // 'all' | 'active' | 'completed' | 'archived'
  let searchQuery = '';
  let editingProjectId = null;
  let modalMilestones = [];

  const CATEGORIES = ['College', 'Personal', 'Portfolio', 'Client', 'Open Source', 'Other'];

  const STATUSES = [
    { key: 'planned', label: 'Planned', badgeClass: 'status-planned' },
    { key: 'in_progress', label: 'In Progress', badgeClass: 'status-in-progress' },
    { key: 'on_hold', label: 'On Hold', badgeClass: 'status-on-hold' },
    { key: 'completed', label: 'Completed', badgeClass: 'status-completed' }
  ];

  function getStatusMeta(statusKey) {
    return STATUSES.find(s => s.key === statusKey) || { key: statusKey, label: statusKey, badgeClass: 'status-planned' };
  }

  /* ── Filter projects by tab ──────────────────────── */

  function getFilteredProjects() {
    const all = Store.get('projects') ?? [];

    let filtered = all.filter(p => {
      // Search filter
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const inName = (p.name || '').toLowerCase().includes(q);
        const inDesc = (p.description || '').toLowerCase().includes(q);
        const inTech = (p.techStack || []).some(t => t.toLowerCase().includes(q));
        const inCat = (p.category || '').toLowerCase().includes(q);
        if (!inName && !inDesc && !inTech && !inCat) return false;
      }

      // Tab filter
      switch (currentTab) {
        case 'active':
          return !p.archived && (p.status === 'in_progress' || p.status === 'planned' || p.status === 'on_hold');
        case 'completed':
          return !p.archived && p.status === 'completed';
        case 'archived':
          return Boolean(p.archived);
        case 'all':
        default:
          return !p.archived;
      }
    });

    // Sort: In-progress first, then planned, then on-hold, then completed
    const statusOrder = { in_progress: 0, planned: 1, on_hold: 2, completed: 3 };
    filtered.sort((a, b) => {
      const ordA = statusOrder[a.status] ?? 4;
      const ordB = statusOrder[b.status] ?? 4;
      if (ordA !== ordB) return ordA - ordB;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    return filtered;
  }

  function setTab(tab) {
    currentTab = tab;
    render();
  }

  function onSearchChange(val) {
    searchQuery = (val || '').trim();
    render();
  }

  /* ── Milestone toggling on Card ──────────────────── */

  function toggleMilestone(projectId, milestoneId) {
    const project = Store.getById('projects', projectId);
    if (!project) return;

    const milestones = (project.milestones || []).map(m => {
      if (m.id === milestoneId) {
        return { ...m, completed: !m.completed };
      }
      return m;
    });

    const total = milestones.length;
    const done = milestones.filter(m => m.completed).length;
    const progress = total > 0 ? Math.round((done / total) * 100) : project.progress;
    const status = (progress === 100 && total > 0) ? 'completed' : (project.status === 'completed' && progress < 100 ? 'in_progress' : project.status);

    Store.update('projects', projectId, { milestones, progress, status });
    EventBus.emit('data:changed');

    if (window.Achievements && typeof Achievements.check === 'function') {
      Achievements.check();
    }

    render();
  }

  /* ── Archive & Delete ────────────────────────────── */

  function archiveProject(id) {
    Store.update('projects', id, { archived: true });
    EventBus.emit('data:changed');
    Toast.info('Project moved to Archive.');
    render();
  }

  function restoreProject(id) {
    Store.update('projects', id, { archived: false });
    EventBus.emit('data:changed');
    Toast.success('Project restored to active list.');
    render();
  }

  function deleteProject(id) {
    Modal.confirm('Delete Project', 'Are you sure you want to delete this project permanently? This cannot be undone.', () => {
      Store.remove('projects', id);
      EventBus.emit('data:changed');
      Toast.info('Project deleted.');
      render();
    });
  }

  /* ── Modal Add / Edit ────────────────────────────── */

  function openAddModal() {
    editingProjectId = null;
    modalMilestones = [];
    showProjectModal('Add New Project');
  }

  function openEditModal(id) {
    const project = Store.getById('projects', id);
    if (!project) return;

    editingProjectId = id;
    modalMilestones = Array.isArray(project.milestones) ? JSON.parse(JSON.stringify(project.milestones)) : [];
    showProjectModal('Edit Project', project);
  }

  function showProjectModal(title, p = {}) {
    const techStr = (p.techStack || []).join(', ');

    const bodyHtml = `
      <form id="project-form" onsubmit="event.preventDefault(); Projects.saveProject();">
        <div class="form-group">
          <label class="form-label" for="proj-name">Project Name <span class="text-red">*</span></label>
          <input type="text" id="proj-name" class="form-input" placeholder="e.g. ProgressOS Web App" value="${escapeHtml(p.name || '')}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="proj-desc">Description</label>
          <textarea id="proj-desc" class="form-textarea" placeholder="Brief project summary, goals, and target audience..." style="min-height:70px">${escapeHtml(p.description || '')}</textarea>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="proj-category">Category</label>
            <select id="proj-category" class="form-select">
              ${CATEGORIES.map(c => `
                <option value="${c}" ${(p.category || 'Personal') === c ? 'selected' : ''}>${c}</option>
              `).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="proj-status">Status</label>
            <select id="proj-status" class="form-select">
              ${STATUSES.map(s => `
                <option value="${s.key}" ${(p.status || 'planned') === s.key ? 'selected' : ''}>${s.label}</option>
              `).join('')}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="proj-tech">Tech Stack (comma-separated)</label>
          <input type="text" id="proj-tech" class="form-input" placeholder="React, Node.js, Tailwind, SQLite" value="${escapeHtml(techStr)}" />
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="proj-start-date">Start Date</label>
            <input type="date" id="proj-start-date" class="form-input" value="${p.startDate ? p.startDate.split('T')[0] : Store.todayStr()}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="proj-target-date">Target Completion Date</label>
            <input type="date" id="proj-target-date" class="form-input" value="${p.targetDate ? p.targetDate.split('T')[0] : ''}" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="proj-progress">Manual Progress % (0 - 100)</label>
            <input type="number" id="proj-progress" class="form-input" min="0" max="100" value="${p.progress ?? 0}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="proj-github">GitHub Repository URL</label>
            <input type="url" id="proj-github" class="form-input" placeholder="https://github.com/..." value="${escapeHtml(p.githubUrl || '')}" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="proj-live">Live Demo / Deployment URL</label>
          <input type="url" id="proj-live" class="form-input" placeholder="https://myproject.vercel.app" value="${escapeHtml(p.liveUrl || '')}" />
        </div>

        <!-- Milestones Builder -->
        <div class="form-group" style="margin-top:16px">
          <div class="flex items-center justify-between mb-8">
            <label class="form-label" style="margin-bottom:0">Key Milestones</label>
            <span class="text-xs text-muted">Checked items automatically calculate progress</span>
          </div>

          <div id="modal-milestones-list" style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px">
            <!-- Inline rendered milestones -->
          </div>

          <div class="flex items-center gap-8">
            <input type="text" id="new-milestone-title" class="form-input" placeholder="Add a milestone (e.g. Setup authentication)..." onkeydown="if(event.key==='Enter'){event.preventDefault(); Projects.addModalMilestone();}" />
            <button type="button" class="btn btn-ghost" onclick="Projects.addModalMilestone()">
              <i data-lucide="plus"></i> Add
            </button>
          </div>
        </div>

        <div class="form-group" style="margin-top:16px">
          <label class="form-label" for="proj-notes">Project Notes & Architecture</label>
          <textarea id="proj-notes" class="form-textarea" placeholder="Internal notes, design decisions, roadmap details..." style="min-height:80px">${escapeHtml(p.notes || '')}</textarea>
        </div>
      </form>
    `;

    Modal.open(title, bodyHtml, {
      confirmText: editingProjectId ? 'Update Project' : 'Create Project',
      size: 'modal-lg',
      onConfirm: () => saveProject(),
      afterOpen: () => renderModalMilestones()
    });
  }

  function renderModalMilestones() {
    const listEl = document.getElementById('modal-milestones-list');
    if (!listEl) return;

    if (modalMilestones.length === 0) {
      listEl.innerHTML = `<span class="text-xs text-muted" style="padding:4px 0">No milestones added yet.</span>`;
      return;
    }

    listEl.innerHTML = modalMilestones.map((m, idx) => `
      <div class="flex items-center justify-between gap-8 card-sm" style="background:var(--bg-elevated);padding:6px 10px;border-radius:8px">
        <label class="flex items-center gap-8" style="cursor:pointer;flex:1;min-width:0">
          <input type="checkbox" ${m.completed ? 'checked' : ''} onchange="Projects.toggleModalMilestone(${idx})" style="cursor:pointer" />
          <span class="text-sm ${m.completed ? 'text-muted' : 'text-primary'}" style="${m.completed ? 'text-decoration:line-through' : ''}">
            ${escapeHtml(m.title)}
          </span>
        </label>
        <button type="button" class="btn-icon btn-sm" onclick="Projects.removeModalMilestone(${idx})" title="Remove milestone" style="color:var(--accent-red)">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `).join('');

    if (window.lucide) {
      lucide.createIcons({ elements: [listEl] });
    }
  }

  function addModalMilestone() {
    const input = document.getElementById('new-milestone-title');
    if (!input) return;
    const title = input.value.trim();
    if (!title) return;

    modalMilestones.push({
      id: Store.generateId(),
      title,
      completed: false
    });
    input.value = '';
    renderModalMilestones();
    input.focus();
  }

  function removeModalMilestone(index) {
    modalMilestones.splice(index, 1);
    renderModalMilestones();
  }

  function toggleModalMilestone(index) {
    if (modalMilestones[index]) {
      modalMilestones[index].completed = !modalMilestones[index].completed;
      renderModalMilestones();
    }
  }

  function saveProject() {
    const nameInput = document.getElementById('proj-name');
    if (!nameInput || !nameInput.value.trim()) {
      Toast.error('Please enter a project name.');
      return;
    }

    const name = nameInput.value.trim();
    const description = document.getElementById('proj-desc')?.value.trim() || '';
    const category = document.getElementById('proj-category')?.value || 'Personal';
    const status = document.getElementById('proj-status')?.value || 'planned';
    const rawTech = document.getElementById('proj-tech')?.value || '';
    const techStack = rawTech.split(',').map(t => t.trim()).filter(Boolean);
    const startDate = document.getElementById('proj-start-date')?.value || Store.todayStr();
    const targetDate = document.getElementById('proj-target-date')?.value || null;
    const githubUrl = document.getElementById('proj-github')?.value.trim() || '';
    const liveUrl = document.getElementById('proj-live')?.value.trim() || '';
    const notes = document.getElementById('proj-notes')?.value.trim() || '';

    // Calculate progress
    let progress = parseInt(document.getElementById('proj-progress')?.value, 10);
    if (isNaN(progress)) progress = 0;

    if (modalMilestones.length > 0) {
      const completedCount = modalMilestones.filter(m => m.completed).length;
      progress = Math.round((completedCount / modalMilestones.length) * 100);
    }
    progress = Math.min(100, Math.max(0, progress));

    const finalStatus = (progress === 100 && status !== 'completed') ? 'completed' : status;

    const projectData = {
      name,
      description,
      category,
      techStack,
      startDate,
      targetDate,
      status: finalStatus,
      milestones: modalMilestones,
      notes,
      githubUrl,
      liveUrl,
      progress
    };

    if (editingProjectId) {
      Store.update('projects', editingProjectId, projectData);
      Toast.success('Project updated successfully!');
    } else {
      Store.add('projects', {
        ...projectData,
        archived: false
      });
      Toast.success('Project created successfully! 🚀');
    }

    EventBus.emit('data:changed');

    if (window.Achievements && typeof Achievements.check === 'function') {
      Achievements.check();
    }

    Modal.close();
    render();
  }

  /* ── Render Individual Project Card ──────────────── */

  function renderProjectCard(p) {
    const statusMeta = getStatusMeta(p.status);
    const milestones = Array.isArray(p.milestones) ? p.milestones : [];
    const totalMilestones = milestones.length;
    const completedMilestones = milestones.filter(m => m.completed).length;

    // Target date formatting
    let targetDateHtml = '';
    if (p.targetDate) {
      const targetStr = p.targetDate.split('T')[0];
      const todayStr = Store.todayStr();
      const targetDateObj = new Date(targetStr + 'T00:00:00');
      const todayDateObj = new Date(todayStr + 'T00:00:00');
      const diffDays = Math.round((targetDateObj - todayDateObj) / 86400000);

      if (p.status === 'completed') {
        targetDateHtml = `<span class="text-xs text-green"><i data-lucide="check-check" style="width:12px;height:12px;display:inline-block;vertical-align:middle"></i> Completed</span>`;
      } else if (diffDays < 0) {
        targetDateHtml = `<span class="text-xs text-red font-semibold"><i data-lucide="alert-circle" style="width:12px;height:12px;display:inline-block;vertical-align:middle"></i> Overdue by ${Math.abs(diffDays)}d</span>`;
      } else if (diffDays === 0) {
        targetDateHtml = `<span class="text-xs text-orange font-semibold"><i data-lucide="clock" style="width:12px;height:12px;display:inline-block;vertical-align:middle"></i> Due today</span>`;
      } else {
        targetDateHtml = `<span class="text-xs text-secondary"><i data-lucide="calendar" style="width:12px;height:12px;display:inline-block;vertical-align:middle"></i> Due ${formatDateShort(p.targetDate)} (${diffDays}d left)</span>`;
      }
    }

    // Dynamic gradient banner based on category or status
    const gradients = {
      completed: 'linear-gradient(90deg, #10b981, #34d399)',
      in_progress: 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
      planned: 'linear-gradient(90deg, #64748b, #94a3b8)',
      on_hold: 'linear-gradient(90deg, #f59e0b, #fbbf24)'
    };
    const bannerGradient = gradients[p.status] || 'linear-gradient(90deg, var(--accent-green), var(--accent-violet))';

    return `
      <div class="card project-card flex flex-col justify-between" id="project-${p.id}">
        <div>
          <!-- Colored banner at top -->
          <div class="project-banner" style="background:${bannerGradient}"></div>

          <!-- Header info: Name & Status -->
          <div class="flex items-center justify-between gap-8 mb-8">
            <h3 class="font-bold text-primary truncate" style="font-size:16px" title="${escapeHtml(p.name)}">
              ${escapeHtml(p.name)}
            </h3>
            <span class="status-badge ${statusMeta.badgeClass}">
              ${statusMeta.label}
            </span>
          </div>

          <!-- Category Chip -->
          <div class="mb-8">
            <span class="chip" style="background:rgba(139,92,246,0.12);color:var(--accent-violet);font-size:11px">
              ${escapeHtml(p.category || 'Personal')}
            </span>
          </div>

          <!-- Description (2-line truncate) -->
          <p class="text-sm text-secondary mb-12" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:38px;line-height:1.4">
            ${escapeHtml(p.description || 'No description provided.')}
          </p>

          <!-- Tech stack chips -->
          ${(p.techStack && p.techStack.length > 0) ? `
            <div class="project-tech mb-16">
              ${p.techStack.map(t => `<span class="tech-tag">${escapeHtml(t)}</span>`).join('')}
            </div>
          ` : ''}

          <!-- Progress Bar & Target Date -->
          <div class="mb-16">
            <div class="flex items-center justify-between mb-4">
              <span class="text-xs font-medium text-secondary">Progress</span>
              <span class="text-xs font-bold ${p.progress === 100 ? 'text-green' : 'text-primary'}">${p.progress ?? 0}%</span>
            </div>
            ${renderProgressBar(p.progress ?? 0, p.progress === 100 ? '' : (p.status === 'in_progress' ? 'fill-blue' : 'fill-orange'))}
            <div class="mt-8 flex items-center justify-between">
              <div>${targetDateHtml}</div>
              ${totalMilestones > 0 ? `
                <span class="text-xs text-muted font-medium">${completedMilestones}/${totalMilestones} done</span>
              ` : ''}
            </div>
          </div>

          <!-- Milestone Checkboxes (always visible if <= 4, or scrollable) -->
          ${totalMilestones > 0 ? `
            <div style="background:var(--bg-elevated);border-radius:10px;padding:8px 12px;margin-bottom:16px">
              <div class="text-xs font-semibold text-secondary mb-6">Key Milestones:</div>
              <div style="display:flex;flex-direction:column;gap:6px;max-height:120px;overflow-y:auto">
                ${milestones.map(m => `
                  <label class="flex items-center gap-8" style="cursor:pointer;font-size:13px">
                    <input type="checkbox" ${m.completed ? 'checked' : ''} onchange="Projects.toggleMilestone('${p.id}', '${m.id}')" style="cursor:pointer" />
                    <span class="${m.completed ? 'text-muted' : 'text-primary'}" style="${m.completed ? 'text-decoration:line-through' : ''}">
                      ${escapeHtml(m.title)}
                    </span>
                  </label>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- Footer: Links and Action Buttons -->
        <div>
          <div class="divider" style="margin:12px 0"></div>
          <div class="flex items-center justify-between">
            <!-- External Links (GitHub & Live) -->
            <div class="project-links" style="margin-top:0">
              ${p.githubUrl ? `
                <a href="${escapeHtml(p.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn-icon btn-sm" title="View GitHub repository">
                  <i data-lucide="github"></i>
                </a>
              ` : ''}
              ${p.liveUrl ? `
                <a href="${escapeHtml(p.liveUrl)}" target="_blank" rel="noopener noreferrer" class="btn-icon btn-sm" title="Open live site">
                  <i data-lucide="external-link"></i>
                </a>
              ` : ''}
              ${!p.githubUrl && !p.liveUrl ? `<span class="text-xs text-muted">No links</span>` : ''}
            </div>

            <!-- Action Buttons: Edit, Archive/Restore, Delete -->
            <div class="flex items-center gap-4">
              <button class="btn-icon btn-sm" title="Edit project" onclick="Projects.openEditModal('${p.id}')">
                <i data-lucide="pencil"></i>
              </button>
              ${p.archived ? `
                <button class="btn-icon btn-sm" title="Restore project" onclick="Projects.restoreProject('${p.id}')" style="color:var(--accent-green)">
                  <i data-lucide="archive-restore"></i>
                </button>
              ` : `
                <button class="btn-icon btn-sm" title="Archive project" onclick="Projects.archiveProject('${p.id}')">
                  <i data-lucide="archive"></i>
                </button>
              `}
              <button class="btn-icon btn-sm" title="Delete project" onclick="Projects.deleteProject('${p.id}')" style="color:var(--accent-red)">
                <i data-lucide="trash-2"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* ── Main Render ────────────────────────────────── */

  function render() {
    const app = document.getElementById('app');
    if (!app) return;

    const allProjects = Store.get('projects') ?? [];
    const activeCount = allProjects.filter(p => !p.archived && (p.status === 'in_progress' || p.status === 'planned' || p.status === 'on_hold')).length;
    const completedCount = allProjects.filter(p => !p.archived && p.status === 'completed').length;
    const archivedCount = allProjects.filter(p => Boolean(p.archived)).length;
    const allCount = allProjects.filter(p => !p.archived).length;

    const projects = getFilteredProjects();

    const emptyMessages = {
      all: {
        icon: 'folder-plus',
        title: 'No projects created yet',
        desc: 'Organize your portfolio, client work, and personal software builds in one place.'
      },
      active: {
        icon: 'clock',
        title: 'No active projects',
        desc: 'All projects are completed or on hold. Start something new or move planned projects forward!'
      },
      completed: {
        icon: 'award',
        title: 'No completed projects yet',
        desc: 'Finish milestones and mark projects complete to showcase your finished work.'
      },
      archived: {
        icon: 'archive',
        title: 'No archived projects',
        desc: 'Inactive or legacy projects you archive will be preserved safely here.'
      }
    };
    const empty = emptyMessages[currentTab] || emptyMessages.all;

    app.innerHTML = `
      <div class="page-enter">
        <!-- Header -->
        <div class="page-header">
          <div class="flex items-center justify-between flex-wrap gap-12">
            <div>
              <h1 class="page-title">Project Tracker</h1>
              <p class="page-subtitle">Track development, stack, milestones, and deliver on target dates</p>
            </div>
            <button class="btn btn-primary" onclick="Projects.openAddModal()">
              <i data-lucide="plus"></i> New Project
            </button>
          </div>
        </div>

        <div class="page-body">
          <!-- Filters Row: Tabs + Search -->
          <div class="flex items-center justify-between flex-wrap gap-12 mb-24">
            <div class="tabs">
              <button class="tab-btn ${currentTab === 'all' ? 'active' : ''}" onclick="Projects.setTab('all')">
                All (${allCount})
              </button>
              <button class="tab-btn ${currentTab === 'active' ? 'active' : ''}" onclick="Projects.setTab('active')">
                Active (${activeCount})
              </button>
              <button class="tab-btn ${currentTab === 'completed' ? 'active' : ''}" onclick="Projects.setTab('completed')">
                Completed (${completedCount})
              </button>
              <button class="tab-btn ${currentTab === 'archived' ? 'active' : ''}" onclick="Projects.setTab('archived')">
                Archived (${archivedCount})
              </button>
            </div>

            <div style="min-width:240px;max-width:320px;flex:1">
              <input
                type="text"
                class="form-input"
                placeholder="Search projects or tech..."
                value="${escapeHtml(searchQuery)}"
                oninput="Projects.onSearchChange(this.value)"
              />
            </div>
          </div>

          <!-- Projects Grid or Empty State -->
          ${projects.length === 0 ? `
            <div class="card empty-state">
              <i data-lucide="${empty.icon}" class="empty-icon"></i>
              <div class="empty-title">${empty.title}</div>
              <div class="empty-desc">${empty.desc}</div>
              ${currentTab !== 'archived' ? `
                <button class="btn btn-primary mt-16" onclick="Projects.openAddModal()">
                  <i data-lucide="plus"></i> Create Project
                </button>
              ` : ''}
            </div>
          ` : `
            <div class="grid-3">
              ${projects.map(p => renderProjectCard(p)).join('')}
            </div>
          `}
        </div>
      </div>
    `;

    if (window.lucide) {
      lucide.createIcons({ elements: [app] });
    }
  }

  /* ── Public API ─────────────────────────────────── */
  return {
    render,
    setTab,
    onSearchChange,
    toggleMilestone,
    openAddModal,
    openEditModal,
    addModalMilestone,
    removeModalMilestone,
    toggleModalMilestone,
    saveProject,
    archiveProject,
    restoreProject,
    deleteProject
  };
})();
