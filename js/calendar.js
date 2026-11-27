// calendar.js – Calendar module for ProgressOS
// Displays month view, navigation, day cells with activity dots, clicking a day shows detail modal.

const Calendar = (() => {
  const render = (containerId = 'app') => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Calendar</h1>
        <div class="calendar-nav flex items-center justify-between">
          <button class="btn btn-ghost" id="prev-month"><i data-lucide='chevron-left'></i></button>
          <span id="month-label" class="text-lg font-semibold"></span>
          <button class="btn btn-ghost" id="next-month"><i data-lucide='chevron-right'></i></button>
        </div>
      </div>
      <div class="page-body" id="calendar-container"></div>`;
    loadMonth(new Date());
    bindNav();
  };

  const bindNav = () => {
    document.getElementById('prev-month').addEventListener('click', () => shiftMonth(-1));
    document.getElementById('next-month').addEventListener('click', () => shiftMonth(1));
  };

  let currentDate = new Date();
  const shiftMonth = (delta) => {
    currentDate.setMonth(currentDate.getMonth() + delta);
    loadMonth(currentDate);
  };

  const loadMonth = (date) => {
    const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
    const monthLabel = monthStart.toLocaleString('default', { month: 'long', year: 'numeric' });
    document.getElementById('month-label').textContent = monthLabel;
    const firstWeekday = monthStart.getDay(); // 0=Sun
    const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    // Build grid
    let html = `<div class="calendar-grid grid-7 gap-2">`;
    const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    weekdays.forEach(d => html += `<div class="calendar-day-header text-muted">${d}</div>`);
    // blanks before first day
    for (let i = 0; i < firstWeekday; i++) {
      html += `<div class="calendar-cell other-month"></div>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dayDate = new Date(date.getFullYear(), date.getMonth(), d);
      const dateStr = dayDate.toISOString().split('T')[0];
      const isToday = new Date().toDateString() === dayDate.toDateString();
      const dots = renderDots(dateStr);
      html += `<div class="calendar-cell ${isToday ? 'today' : ''}" data-date="${dateStr}">
        <div class="calendar-date">${d}</div>
        <div class="calendar-dots">${dots}</div>
      </div>`;
    }
    // fill remaining cells to complete week rows
    const totalCells = firstWeekday + daysInMonth;
    const remaining = (7 - (totalCells % 7)) % 7;
    for (let i = 0; i < remaining; i++) {
      html += `<div class="calendar-cell other-month"></div>`;
    }
    html += `</div>`;
    const container = document.getElementById('calendar-container');
    container.innerHTML = html;
    // attach click handlers for day detail
    container.querySelectorAll('.calendar-cell[data-date]').forEach(cell => {
      cell.addEventListener('click', () => showDayDetail(cell.dataset.date));
    });
    lucide.createIcons(); // refresh icons if any
  };

  const renderDots = (dateStr) => {
    // Gather activity counts from Store
    const tasks = Store.get('tasks') || [];
    const coding = Store.get('coding_problems') || [];
    const sessions = Store.get('sessions') || [];
    const notes = Store.get('notes') || [];
    const dots = [];
    // tasks due/completed
    const taskDue = tasks.some(t => t.dueDate && t.dueDate.startsWith(dateStr) && t.status !== 'completed');
    const taskDone = tasks.some(t => t.dueDate && t.dueDate.startsWith(dateStr) && t.status === 'completed');
    if (taskDue) dots.push('<span class="calendar-dot" style="background:#10b981;" title="Task due"></span>');
    if (taskDone) dots.push('<span class="calendar-dot" style="background:#34d399;" title="Task completed"></span>');
    // coding problems solved that day
    if (coding.some(p => p.dateSolved && p.dateSolved.startsWith(dateStr))) {
      dots.push('<span class="calendar-dot" style="background:#3b82f6;" title="Problem solved"></span>');
    }
    // focus sessions
    if (sessions.some(s => s.completedAt && s.completedAt.startsWith(dateStr))) {
      dots.push('<span class="calendar-dot" style="background:#8b5cf6;" title="Focus session"></span>');
    }
    // journal entries
    if (notes.some(n => n.isJournal && n.date && n.date.startsWith(dateStr))) {
      dots.push('<span class="calendar-dot" style="background:#f59e0b;" title="Journal entry"></span>');
    }
    return dots.join('');
  };

  const showDayDetail = (dateStr) => {
    const date = new Date(dateStr);
    const title = `Activity for ${date.toLocaleDateString()}`;
    const tasks = (Store.get('tasks') || []).filter(t => t.dueDate && t.dueDate.startsWith(dateStr));
    const problems = (Store.get('coding_problems') || []).filter(p => p.dateSolved && p.dateSolved.startsWith(dateStr));
    const sessions = (Store.get('sessions') || []).filter(s => s.completedAt && s.completedAt.startsWith(dateStr));
    const notes = (Store.get('notes') || []).filter(n => n.isJournal && n.date && n.date.startsWith(dateStr));
    let body = `<div class="day-detail">
      <h3>Tasks due (${tasks.length})</h3>
      <ul>${tasks.map(t => `<li>${escapeHtml(t.title)}</li>`).join('')}</ul>
      <h3>Problems solved (${problems.length})</h3>
      <ul>${problems.map(p => `<li>${escapeHtml(p.title)}</li>`).join('')}</ul>
      <h3>Focus sessions (${sessions.length})</h3>
      <ul>${sessions.map(s => `<li>${s.type} – ${s.actualMinutes} min</li>`).join('')}</ul>
      <h3>Journal entries (${notes.length})</h3>
      <ul>${notes.map(n => `<li>${escapeHtml(n.title)}</li>`).join('')}</ul>
    </div>`;
    Modal.open(title, body, { size: 'lg' });
  };

  // helper escape
  const escapeHtml = (str) => String(str).replace(/[&<"'>]/g, (s) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[s]);

  // public API
  return { render };
})();

window.Calendar = Calendar;
