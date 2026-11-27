// notes.js – Notes & Journal module for ProgressOS
// Uses Store (localStorage) and EventBus for state management
// Provides two‑panel layout: list sidebar + editor panel, search, filters, auto‑save, and daily reflection template.

const Notes = (() => {
  const STORAGE_KEY = 'notes';
  const AUTO_SAVE_DELAY = 2000; // ms

  // ----- Helper utilities -----
  const loadNotes = () => Store.get(STORAGE_KEY) || [];
  const saveNotes = (list) => Store.set(STORAGE_KEY, list);

  const escapeHtml = (str) => String(str).replace(/[&<"'>]/g, (s) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[s]);

  const render = (containerId = 'app') => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Notes & Journal</h1>
        <div>
          <button class="btn btn-primary" id="new-note-btn">New Note</button>
          <button class="btn btn-primary" id="new-journal-btn">New Journal Entry</button>
        </div>
      </div>
      <div class="notes-layout page-body">
        <aside class="notes-sidebar" id="notes-sidebar"></aside>
        <section class="note-editor" id="note-editor"></section>
      </div>`;
    bindUI();
    renderSidebar();
  };

  // ----- Sidebar -----
  const renderSidebar = () => {
    const sidebar = document.getElementById('notes-sidebar');
    const notes = loadNotes();
    const searchValue = sidebar.dataset.search || '';
    const filter = sidebar.dataset.filter || 'all';
    const filtered = notes.filter(n => {
      const matchesSearch = n.title.toLowerCase().includes(searchValue.toLowerCase()) || n.content.toLowerCase().includes(searchValue.toLowerCase());
      if (filter === 'journal') return n.isJournal && matchesSearch;
      if (filter === 'quick') return !n.isJournal && matchesSearch;
      return matchesSearch; // all
    });
    const listHtml = filtered.map(n => `
      <div class="note-item ${n.id === sidebar.dataset.active ? 'active' : ''}" data-id="${n.id}">
        <div class="note-preview-title">${escapeHtml(n.title || 'Untitled')}</div>
        <div class="note-preview-body">${escapeHtml(n.content.substring(0, 80))}</div>
        <div class="text-xs text-muted mt-1">${new Date(n.date || n.createdAt).toLocaleDateString()}</div>
      </div>`).join('');
    const emptyState = `<div class="empty-state"><p class="empty-title">No notes found.</p></div>`;
    sidebar.innerHTML = `
      <div class="form-group">
        <input class="form-input" id="notes-search" placeholder="Search notes..." value="${escapeHtml(searchValue)}" />
      </div>
      <div class="form-group">
        <select class="form-select" id="notes-filter">
          <option value="all" ${filter==='all'?'selected':''}>All</option>
          <option value="journal" ${filter==='journal'?'selected':''}>Journal</option>
          <option value="quick" ${filter==='quick'?'selected':''}>Quick Notes</option>
        </select>
      </div>
      ${filtered.length ? `<div class="note-list">${listHtml}</div>` : emptyState}`;
    // attach events
    document.getElementById('notes-search').addEventListener('input', (e) => {
      sidebar.dataset.search = e.target.value;
      renderSidebar();
    });
    document.getElementById('notes-filter').addEventListener('change', (e) => {
      sidebar.dataset.filter = e.target.value;
      renderSidebar();
    });
    document.querySelectorAll('.note-item').forEach(item => {
      item.addEventListener('click', () => {
        sidebar.dataset.active = item.dataset.id;
        renderSidebar();
        openEditor(item.dataset.id);
      });
    });
  };

  // ----- Editor -----
  let autosaveTimer = null;
  const openEditor = (noteId) => {
    const editor = document.getElementById('note-editor');
    const notes = loadNotes();
    const note = notes.find(n => n.id === noteId) || {};
    editor.innerHTML = `
      <div class="form-group">
        <input class="form-input" id="note-title" placeholder="Title" value="${escapeHtml(note.title || '')}" />
      </div>
      <div class="form-group">
        <textarea class="form-textarea" id="note-content" rows="12" placeholder="Write your note here...">${escapeHtml(note.content || '')}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label" for="note-category">Category</label>
        <input class="form-input" id="note-category" value="${escapeHtml(note.category || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label" for="note-tags">Tags (comma separated)</label>
        <input class="form-input" id="note-tags" value="${escapeHtml(note.tags ? note.tags.join(', ') : '')}" />
      </div>
      <div class="form-group">
        <label class="form-label" for="note-journal-toggle">
          <input type="checkbox" id="note-journal-toggle" ${note.isJournal ? 'checked' : ''} /> Journal Entry
        </label>
      </div>
      <div class="form-group flex gap-4">
        <button class="btn btn-danger" id="delete-note-btn">Delete</button>
        <button class="btn btn-primary" id="save-note-btn">Save</button>
      </div>`;
    // event handlers
    const titleEl = document.getElementById('note-title');
    const contentEl = document.getElementById('note-content');
    const scheduleSave = () => {
      clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(() => saveCurrent(), AUTO_SAVE_DELAY);
    };
    titleEl.addEventListener('input', scheduleSave);
    contentEl.addEventListener('input', scheduleSave);
    document.getElementById('note-category').addEventListener('input', scheduleSave);
    document.getElementById('note-tags').addEventListener('input', scheduleSave);
    document.getElementById('note-journal-toggle').addEventListener('change', scheduleSave);

    const saveCurrent = () => {
      const updated = {
        id: note.id || Store.generateId(),
        title: titleEl.value.trim(),
        content: contentEl.value,
        category: document.getElementById('note-category').value.trim() || 'General',
        tags: document.getElementById('note-tags').value.split(',').map(t=>t.trim()).filter(t=>t),
        date: note.date || new Date().toISOString(),
        isJournal: document.getElementById('note-journal-toggle').checked,
        createdAt: note.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      let list = loadNotes();
      const idx = list.findIndex(n => n.id === updated.id);
      if (idx >= 0) list[idx] = updated; else list.push(updated);
      saveNotes(list);
      EventBus.emit('notes:changed', {});
      renderSidebar();
    };

    document.getElementById('save-note-btn').addEventListener('click', (e) => {
      e.preventDefault();
      saveCurrent();
      Toast.success('Note saved');
    });
    document.getElementById('delete-note-btn').addEventListener('click', (e) => {
      e.preventDefault();
      if (!confirm('Delete this note?')) return;
      let list = loadNotes().filter(n => n.id !== note.id);
      saveNotes(list);
      EventBus.emit('notes:changed', {});
      editor.innerHTML = '';
      renderSidebar();
    });
  };

  const createNewNote = (isJournal = false) => {
    const now = new Date();
    const note = {
      id: Store.generateId(),
      title: isJournal ? `Journal – ${now.toLocaleDateString()}` : 'New Note',
      content: isJournal ? `## Daily Reflection — ${now.toLocaleDateString()}\n\n**1. What did I accomplish today?**\n\n**2. What did I learn?**\n\n**3. What went wrong?**\n\n**4. What should I improve tomorrow?**\n\n**5. What is my most important task for tomorrow?**` : '',
      category: isJournal ? 'Journal' : 'General',
      tags: [],
      date: now.toISOString(),
      isJournal,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };
    const list = loadNotes();
    // prevent duplicate journal for today
    if (isJournal) {
      const existing = list.find(n => n.isJournal && new Date(n.date).toDateString() === now.toDateString());
      if (existing) {
        openEditor(existing.id);
        return;
      }
    }
    list.push(note);
    saveNotes(list);
    EventBus.emit('notes:changed', {});
    renderSidebar();
    openEditor(note.id);
  };

  const bindUI = () => {
    document.getElementById('new-note-btn').addEventListener('click', () => createNewNote(false));
    document.getElementById('new-journal-btn').addEventListener('click', () => createNewNote(true));
    // listen to external changes
    EventBus.on('notes:changed', renderSidebar);
  };

  // Initialize when the page is navigated to.
  return { render };
})();

// Export for global access
window.Notes = Notes;
