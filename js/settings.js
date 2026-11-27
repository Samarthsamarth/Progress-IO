// settings.js – Settings & Preferences module for ProgressOS
// Handles profile name, theme toggle, timer durations, weekly coding goal, data export/import, storage usage, and app info.

const Settings = (() => {
  // Use Store's unified settings API so values persist correctly and are
  // readable by Timer, Coding, and Dashboard via Store.getSetting().
  const load = () => Store.get('settings') || {};
  const save = (obj) => Store.set('settings', obj);

  // ----- UI Rendering -----
  const render = (containerId = 'app') => {
    const container = document.getElementById(containerId);
    if (!container) return;
    const settings = load();
    const name = settings.userName || '';
    const focusDur = settings.focusDuration || 25;
    const shortDur = settings.shortBreak || 5;
    const longDur = settings.longBreak || 15;
    const weeklyGoal = settings.weeklyGoalProblems || 10;
    const storageUsage = (Store.getStorageUsage && Store.getStorageUsage()) || 0;
    const usageKB = (storageUsage / 1024).toFixed(2);

    container.innerHTML = `
      <div class="page-header"><h1 class="page-title">Settings</h1></div>
      <div class="page-body">
        <section class="section-header">
          <h2 class="section-title">Profile</h2>
        </section>
        <div class="form-group">
          <label class="form-label" for="profile-name">User Name</label>
          <input class="form-input" id="profile-name" value="${escapeHtml(name)}" placeholder="Enter your name" />
        </div>
        <section class="section-header mt-8"><h2 class="section-title">Theme</h2></section>
        <div class="flex items-center gap-4">
          <button class="btn btn-ghost" id="theme-toggle-btn">Toggle Dark/Light</button>
          <span id="current-theme">${document.documentElement.getAttribute('data-theme') || 'dark'}</span>
        </div>
        <section class="section-header mt-8"><h2 class="section-title">Timer Settings</h2></section>
        <div class="form-group">
          <label class="form-label" for="focus-duration">Focus Duration (minutes)</label>
          <input type="number" class="form-input" id="focus-duration" min="5" max="60" value="${focusDur}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="short-break">Short Break (minutes)</label>
          <input type="number" class="form-input" id="short-break" min="1" max="15" value="${shortDur}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="long-break">Long Break (minutes)</label>
          <input type="number" class="form-input" id="long-break" min="5" max="30" value="${longDur}" />
        </div>
        <section class="section-header mt-8"><h2 class="section-title">Weekly Coding Goal</h2></section>
        <div class="form-group">
          <label class="form-label" for="weekly-goal">Target problems per week</label>
          <input type="number" class="form-input" id="weekly-goal" min="1" value="${weeklyGoal}" />
        </div>
        <section class="section-header mt-8"><h2 class="section-title">Data Management</h2></section>
        <div class="flex gap-4">
          <button class="btn btn-primary" id="export-json">Export JSON</button>
          <button class="btn btn-primary" id="export-csv">Export CSV (tasks)</button>
          <button class="btn btn-primary" id="import-data">Import / Restore</button>
          <button class="btn btn-danger" id="clear-data">Clear All Data</button>
        </div>
        <div class="mt-4 text-sm text-muted">Storage used: ${usageKB} KB</div>
        <section class="section-header mt-8"><h2 class="section-title">App Info</h2></section>
        <div class="mt-2">
          <p>ProgressOS – Personal Productivity Dashboard</p>
          <p>Version: 1.0.0</p>
          <p>Tagline: Show up. Stay consistent. Level up.</p>
        </div>
        <section class="section-header mt-8"><h2 class="section-title">Shortcuts</h2></section>
        <button class="btn btn-ghost" id="goto-habits">Go to Habits</button>
      </div>`;
    bindUI();
  };

  // ----- UI Event Handlers -----
  const bindUI = () => {
    const nameInput = document.getElementById('profile-name');
    nameInput.addEventListener('blur', () => {
      Store.setSetting('userName', nameInput.value.trim());
      EventBus.emit('settings:changed', {});
      Toast.info('Profile name saved');
    });

    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      document.getElementById('current-theme').textContent = next;
      const settings = load();
      settings.theme = next;
      save(settings);
      EventBus.emit('settings:changed', {});
    });

    const bindNumber = (id, field) => {
      const el = document.getElementById(id);
      el.addEventListener('change', () => {
        const val = Number(el.value);
        if (isNaN(val) || val <= 0) return;
        Store.setSetting(field, val); // single write via Store — consistent with getSetting()
        EventBus.emit('settings:changed', {});
        Toast.info(`${field} updated`);
      });
    };
    bindNumber('focus-duration', 'focusDuration');
    bindNumber('short-break', 'shortBreak');
    bindNumber('long-break', 'longBreak');
    bindNumber('weekly-goal', 'weeklyGoalProblems');

    document.getElementById('export-json').addEventListener('click', () => {
      const json = Store.exportAll();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `progressos-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      Toast.success('Data exported as JSON');
    });

    document.getElementById('export-csv').addEventListener('click', () => {
      const tasks = Store.get('tasks') || [];
      const headers = ['id','title','description','category','priority','dueDate','status','createdAt','updatedAt'];
      const rows = tasks.map(t => headers.map(h => `"${(t[h]||'').toString().replace(/"/g,'""')}"`).join(','));
      const csv = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tasks-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      Toast.success('Tasks exported as CSV');
    });

    document.getElementById('import-data').addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const text = await file.text();
        try {
          const count = Store.importAll(text);
          Toast.success(`Imported ${count} records`);
          EventBus.emit('data:imported', {});
        } catch (err) {
          Toast.error('Import failed: ' + err.message);
        }
      };
      input.click();
    });

    document.getElementById('clear-data').addEventListener('click', () => {
      Modal.confirm('Clear All Data', 'This will remove ALL stored data and cannot be undone. Continue?', () => {
        Store.clearAll();
        location.reload();
      }, { confirmText: 'Delete Everything' });
    });

    document.getElementById('goto-habits').addEventListener('click', () => {
      Router.navigate('#habits');
    });
  };

  // Helper to escape HTML in UI strings
  const escapeHtml = (str) => String(str).replace(/[&<"'>]/g, (s) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[s]);

  // Listen for external changes that may affect storage usage display
  EventBus.on('data:changed', () => {
    const usage = (Store.getStorageUsage && Store.getStorageUsage()) || 0;
    const kb = (usage / 1024).toFixed(2);
    const el = document.querySelector('#settings-storage-usage');
    if (el) el.textContent = `${kb} KB`;
  });

  return { render };
})();

window.Settings = Settings;
