// timer.js – Pomodoro Focus Timer module for ProgressOS
// Uses Store and EventBus, provides focus sessions, short/long breaks, UI with countdown ring and controls.

const Timer = (() => {
  const SETTINGS = {
    focusDuration: () => Store.getSetting('focusDuration', 25), // minutes
    shortBreak: () => Store.getSetting('shortBreak', 5),
    longBreak: () => Store.getSetting('longBreak', 15),
    longBreakInterval: () => Store.getSetting('longBreakInterval', 4) // after how many focus sessions
  };

  let state = {
    mode: 'focus', // 'focus' | 'short_break' | 'long_break'
    remainingSec: SETTINGS.focusDuration() * 60,
    timerId: null,
    running: false,
    completedFocusSessions: 0,
    selectedTaskId: null
  };

  const render = (containerId = 'app') => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Focus Timer</h1>
      </div>
      <div class="page-body">
        <div class="session-type-tabs tabs" id="timer-tabs">
          <button class="tab-btn active" data-mode="focus">Focus</button>
          <button class="tab-btn" data-mode="short_break">Short Break</button>
          <button class="tab-btn" data-mode="long_break">Long Break</button>
        </div>
        <div class="timer-display" id="timer-display">
          <div class="timer-clock" id="timer-clock">${formatTime(state.remainingSec)}</div>
          <div class="timer-mode-label" id="timer-mode-label">Focus Session</div>
        </div>
        <div class="timer-controls" id="timer-controls">
          <button class="btn btn-primary" id="start-btn">Start</button>
          <button class="btn btn-ghost" id="pause-btn" disabled>Pause</button>
          <button class="btn btn-ghost" id="reset-btn" disabled>Reset</button>
        </div>
        <div class="form-group mt-4">
          <label class="form-label" for="task-select">Associate Task (optional)</label>
          <select class="form-select" id="task-select"><option value="">-- None --</option></select>
        </div>
      </div>`;
    populateTaskSelect();
    bindUI();
    updateDisplay();
  };

  const populateTaskSelect = () => {
    const select = document.getElementById('task-select');
    const tasks = Store.get('tasks') || [];
    tasks.filter(t => t.status !== 'completed').forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.title;
      select.appendChild(opt);
    });
    select.addEventListener('change', (e) => {
      state.selectedTaskId = e.target.value || null;
    });
  };

  const bindUI = () => {
    document.getElementById('timer-tabs').addEventListener('click', (e) => {
      if (e.target.classList.contains('tab-btn')) {
        switchMode(e.target.dataset.mode);
      }
    });
    document.getElementById('start-btn').addEventListener('click', startTimer);
    document.getElementById('pause-btn').addEventListener('click', pauseTimer);
    document.getElementById('reset-btn').addEventListener('click', resetTimer);
  };

  const switchMode = (mode) => {
    if (state.running) resetTimer();
    state.mode = mode;
    const minutes = mode === 'focus' ? SETTINGS.focusDuration() : mode === 'short_break' ? SETTINGS.shortBreak() : SETTINGS.longBreak();
    state.remainingSec = minutes * 60;
    document.querySelectorAll('#timer-tabs .tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.mode === mode));
    updateDisplay();
  };

  const startTimer = () => {
    if (state.running) return;
    state.running = true;
    document.getElementById('start-btn').disabled = true;
    document.getElementById('pause-btn').disabled = false;
    document.getElementById('reset-btn').disabled = false;
    const tick = () => {
      if (!state.running) return;
      if (state.remainingSec <= 0) {
        completeSession();
        return;
      }
      state.remainingSec--;
      updateDisplay();
      state.timerId = setTimeout(tick, 1000);
    };
    tick();
  };

  const pauseTimer = () => {
    state.running = false;
    clearTimeout(state.timerId);
    document.getElementById('start-btn').disabled = false;
    document.getElementById('pause-btn').disabled = true;
  };

  const resetTimer = () => {
    pauseTimer();
    const minutes = state.mode === 'focus' ? SETTINGS.focusDuration() : state.mode === 'short_break' ? SETTINGS.shortBreak() : SETTINGS.longBreak();
    state.remainingSec = minutes * 60;
    document.getElementById('reset-btn').disabled = true;
    updateDisplay();
  };

  const completeSession = () => {
    pauseTimer();
    // visual flash
    const display = document.getElementById('timer-display');
    display.classList.add('flash');
    setTimeout(() => display.classList.remove('flash'), 500);
    const now = new Date().toISOString();
    if (state.mode === 'focus') {
      state.completedFocusSessions++;
      // Store session
      const session = {
        id: Store.generateId(),
        taskId: state.selectedTaskId,
        taskTitle: state.selectedTaskId ? (Store.getById('tasks', state.selectedTaskId) || {}).title : '',
        type: 'focus',
        plannedMinutes: SETTINGS.focusDuration(),
        actualMinutes: SETTINGS.focusDuration(), // assuming full session completed
        startedAt: now,
        completedAt: now,
        notes: ''
      };
      Store.add('sessions', session);
      Store.incrementActivity(Store.todayStr(), 'focusMinutes', SETTINGS.focusDuration());
      EventBus.emit('session:completed', { session });
      Toast.success('Focus session complete! 🎉');
      // auto switch to break according to interval
      if (state.completedFocusSessions % SETTINGS.longBreakInterval() === 0) {
        switchMode('long_break');
      } else {
        switchMode('short_break');
      }
      // reset task selector
      document.getElementById('task-select').value = '';
      state.selectedTaskId = null;
    } else {
      // break completed, return to focus mode
      switchMode('focus');
    }
  };

  const updateDisplay = () => {
    document.getElementById('timer-clock').textContent = formatTime(state.remainingSec);
    const modeLabel = {
      focus: 'Focus Session',
      short_break: 'Short Break',
      long_break: 'Long Break'
    }[state.mode];
    document.getElementById('timer-mode-label').textContent = modeLabel;
  };

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // External event listeners for data changes (e.g., settings changes)
  EventBus.on('settings:changed', () => {
    // reload durations from Store settings
    if (!state.running) {
      switchMode(state.mode);
    }
  });

  return { render };
})();

window.Timer = Timer;
