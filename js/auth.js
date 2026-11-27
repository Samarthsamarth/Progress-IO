/**
 * auth.js — ProgressOS Authentication Logic
 * Vanilla JS, no frameworks. Load at end of <body>.
 *
 * Features:
 *   - Three-state auth panel (login / signup / forgot)
 *   - URL hash routing
 *   - Show/hide password toggle with Lucide icons
 *   - Inline validation on blur
 *   - Password strength bar
 *   - Form submission with loading state
 *   - Forgot password success state
 *   - Theme toggle (dark / light) with localStorage persistence
 *   - Accessible error handling (aria-live, aria-invalid, aria-describedby)
 */

(function () {
  'use strict';

  /* ─────────────────────────────────────────
     1. STATE MANAGEMENT
  ───────────────────────────────────────── */

  /**
   * Valid auth states that map to data-panel attributes and URL hashes.
   * @type {string[]}
   */
  const VALID_STATES = ['login', 'signup', 'forgot'];

  /**
   * Switch the visible auth panel.
   * - Sets data-auth-state on <body>
   * - Toggles .is-active on panels (triggers stagger animations)
   * - Updates the URL hash
   * @param {string} state - 'login' | 'signup' | 'forgot'
   */
  function showPanel(state) {
    if (!VALID_STATES.includes(state)) state = 'login';

    // Update body attribute (CSS shows/hides panels based on this)
    document.body.dataset.authState = state;

    // Update URL hash without triggering a page scroll
    history.replaceState(null, '', '#' + state);

    // Manage .is-active for animations
    document.querySelectorAll('.auth-panel').forEach(function (panel) {
      if (panel.dataset.panel === state) {
        // Remove then re-add to retrigger animations
        panel.classList.remove('is-active');
        // rAF ensures the browser registers the removal before re-adding
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            panel.classList.add('is-active');
          });
        });
      } else {
        panel.classList.remove('is-active');
      }
    });

    // Clear any server error messages when switching panels
    document.querySelectorAll('.auth-server-error').forEach(function (el) {
      el.classList.remove('visible');
      el.textContent = '';
    });
  }

  /**
   * Read the URL hash on load and set the initial panel.
   * Falls back to 'login' if hash is missing or unrecognised.
   */
  function initStateFromHash() {
    var hash = window.location.hash.replace('#', '').toLowerCase();
    showPanel(VALID_STATES.includes(hash) ? hash : 'login');
  }

  // Also handle browser back/forward navigation
  window.addEventListener('hashchange', function () {
    var hash = window.location.hash.replace('#', '').toLowerCase();
    showPanel(VALID_STATES.includes(hash) ? hash : 'login');
  });

  /* ─────────────────────────────────────────
     2. SHOW / HIDE PASSWORD TOGGLE
  ───────────────────────────────────────── */

  /**
   * Wire up all password toggle buttons.
   * Swaps input type between 'password' and 'text'.
   * Re-initialises Lucide icons after the icon element changes.
   */
  function initPasswordToggles() {
    document.querySelectorAll('.auth-pw-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wrap = btn.closest('.auth-input-wrap');
        if (!wrap) return;
        var input = wrap.querySelector('.auth-input');
        if (!input) return;

        var isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';

        // Swap icon: eye → eye-off, eye-off → eye
        btn.innerHTML = isHidden
          ? '<i data-lucide="eye-off" width="16" height="16"></i>'
          : '<i data-lucide="eye" width="16" height="16"></i>';

        btn.setAttribute(
          'aria-label',
          isHidden ? 'Hide password' : 'Show password'
        );

        // Re-initialise Lucide so the new icon renders
        if (window.lucide) {
          window.lucide.createIcons();
        }
      });
    });
  }

  /* ─────────────────────────────────────────
     3. INLINE VALIDATION
  ───────────────────────────────────────── */

  /**
   * Validate an email address string.
   * @param {string} value
   * @returns {{ valid: boolean, message: string }}
   */
  function validateEmail(value) {
    var trimmed = (value || '').trim();
    if (!trimmed) {
      return { valid: false, message: "Email is required." };
    }
    // RFC-ish basic check
    var re = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!re.test(trimmed)) {
      return { valid: false, message: "That email doesn't look right." };
    }
    return { valid: true, message: '' };
  }

  /**
   * Validate a password string.
   * Hard block: < 8 chars.
   * Soft hint (non-blocking): no number or symbol.
   * @param {string} value
   * @returns {{ valid: boolean, message: string }}
   */
  function validatePassword(value) {
    if (!value || value.length < 8) {
      return { valid: false, message: "Password must be at least 8 characters." };
    }
    // Non-blocking hint — still returns valid: true
    if (!/[\d\W_]/.test(value)) {
      return { valid: true, message: "Include a number or symbol for a stronger password." };
    }
    return { valid: true, message: '' };
  }

  /**
   * Validate a full name string.
   * @param {string} value
   * @returns {{ valid: boolean, message: string }}
   */
  function validateName(value) {
    var trimmed = (value || '').trim();
    if (!trimmed) {
      return { valid: false, message: "What should we call you?" };
    }
    return { valid: true, message: '' };
  }

  /**
   * Mark an input as having an error.
   * @param {HTMLElement} inputEl
   * @param {string} message
   */
  function setError(inputEl, message) {
    inputEl.setAttribute('aria-invalid', 'true');
    inputEl.classList.add('has-error');
    inputEl.classList.remove('is-valid');

    var errorEl = getErrorEl(inputEl);
    if (errorEl) {
      // Lucide circle-alert inline SVG (12px)
      errorEl.innerHTML =
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="10"/>' +
        '<line x1="12" y1="8" x2="12" y2="12"/>' +
        '<line x1="12" y1="16" x2="12.01" y2="16"/>' +
        '</svg>' +
        '<span>' + escapeHtml(message) + '</span>';
    }
  }

  /**
   * Clear error state from an input.
   * @param {HTMLElement} inputEl
   */
  function clearError(inputEl) {
    inputEl.removeAttribute('aria-invalid');
    inputEl.classList.remove('has-error');
    var errorEl = getErrorEl(inputEl);
    if (errorEl) errorEl.innerHTML = '';
  }

  /**
   * Mark an input as valid.
   * @param {HTMLElement} inputEl
   */
  function setValid(inputEl) {
    clearError(inputEl);
    inputEl.classList.add('is-valid');
  }

  /**
   * Find the associated error element for an input via aria-describedby.
   * @param {HTMLElement} inputEl
   * @returns {HTMLElement|null}
   */
  function getErrorEl(inputEl) {
    var describedBy = inputEl.getAttribute('aria-describedby');
    if (!describedBy) return null;
    return document.getElementById(describedBy) || null;
  }

  /**
   * Wire up blur validation on a single input.
   * @param {HTMLInputElement} input
   * @param {Function} validatorFn
   */
  function attachBlurValidation(input, validatorFn) {
    input.addEventListener('blur', function () {
      var result = validatorFn(input.value);
      if (!result.valid) {
        setError(input, result.message);
      } else {
        setValid(input);
        // Show hint (non-blocking) in error area if present
        if (result.message) {
          var errorEl = getErrorEl(input);
          if (errorEl) {
            errorEl.innerHTML = '<span style="color: var(--text-muted);">' + escapeHtml(result.message) + '</span>';
          }
        }
      }
    });

    // Clear error on focus so the user can try again without being nagged
    input.addEventListener('focus', function () {
      if (input.classList.contains('has-error')) {
        clearError(input);
      }
    });
  }

  /**
   * Run validation on an input imperatively (for form submit checks).
   * @param {HTMLInputElement} input
   * @param {Function} validatorFn
   * @returns {boolean} true if valid
   */
  function runValidation(input, validatorFn) {
    var result = validatorFn(input.value);
    if (!result.valid) {
      setError(input, result.message);
      return false;
    }
    setValid(input);
    return true;
  }

  /**
   * Wire up all form field validators.
   */
  function initValidation() {
    // Login
    var loginEmail = document.getElementById('login-email');
    var loginPassword = document.getElementById('login-password');
    if (loginEmail) attachBlurValidation(loginEmail, validateEmail);
    if (loginPassword) attachBlurValidation(loginPassword, validatePassword);

    // Signup
    var signupName = document.getElementById('signup-name');
    var signupEmail = document.getElementById('signup-email');
    var signupPassword = document.getElementById('signup-password');
    if (signupName) attachBlurValidation(signupName, validateName);
    if (signupEmail) attachBlurValidation(signupEmail, validateEmail);
    if (signupPassword) attachBlurValidation(signupPassword, validatePassword);

    // Forgot
    var forgotEmail = document.getElementById('forgot-email');
    if (forgotEmail) attachBlurValidation(forgotEmail, validateEmail);
  }

  /* ─────────────────────────────────────────
     4. PASSWORD STRENGTH BAR
  ───────────────────────────────────────── */

  /**
   * Score a password from 0–4.
   * 0 = empty, 1 = < 8 chars, 2 = >= 8, 3 = >= 8 + number/symbol,
   * 4 = >= 12 + upper + lower + number + symbol
   * @param {string} password
   * @returns {number} 0–4
   */
  function getStrength(password) {
    if (!password) return 0;
    if (password.length < 8) return 1;
    var hasNumber = /\d/.test(password);
    var hasSymbol = /[\W_]/.test(password);
    var hasUpper = /[A-Z]/.test(password);
    var hasLower = /[a-z]/.test(password);
    if (password.length >= 12 && hasUpper && hasLower && hasNumber && hasSymbol) return 4;
    if (hasNumber || hasSymbol) return 3;
    return 2;
  }

  /**
   * Update the 4-segment strength bar and hint text.
   * @param {number} score 0–4
   * @param {HTMLElement} barEl .auth-strength-bar container
   * @param {HTMLElement} hintEl .auth-strength-hint element
   */
  function updateStrengthBar(score, barEl, hintEl) {
    var segments = barEl.querySelectorAll('.auth-strength-seg');
    var hints = ['', 'Too short', 'Weak', 'Getting there', 'Strong', 'Very strong'];
    var classes = ['', 'weak', 'weak', 'fair', 'strong', 'strong'];

    segments.forEach(function (seg, i) {
      seg.classList.remove('weak', 'fair', 'strong');
      if (score > 0 && i < score) {
        seg.classList.add(classes[score]);
      }
    });

    if (hintEl) {
      hintEl.textContent = hints[score] || '';
      // Colour hint based on strength
      hintEl.style.color = score <= 1
        ? 'var(--accent-red)'
        : score === 2
          ? 'var(--accent-orange)'
          : score === 3
            ? 'var(--accent-orange)'
            : 'var(--accent-green)';
      if (!score) hintEl.style.color = '';
    }
  }

  /**
   * Wire up the password strength bar for the signup form.
   */
  function initStrengthBar() {
    var input = document.getElementById('signup-password');
    var bar = document.getElementById('signup-strength-bar');
    var hint = document.getElementById('signup-strength-hint');
    if (!input || !bar) return;

    input.addEventListener('input', function () {
      updateStrengthBar(getStrength(input.value), bar, hint);
    });
  }

  /* ─────────────────────────────────────────
     5. FORM SUBMISSION
  ───────────────────────────────────────── */

  /**
   * Set a submit button to loading state.
   * @param {HTMLButtonElement} btn
   * @param {string} loadingText - text shown while loading
   */
  function setButtonLoading(btn, loadingText) {
    btn.setAttribute('aria-busy', 'true');
    btn.disabled = true;
    btn.classList.add('loading');
    btn.dataset.originalText = btn.textContent.trim();
    btn.innerHTML =
      '<span class="auth-spinner" aria-hidden="true"></span>' +
      '<span>' + escapeHtml(loadingText) + '</span>';
  }

  /**
   * Reset a submit button from loading state.
   * @param {HTMLButtonElement} btn
   */
  function resetButtonLoading(btn) {
    btn.removeAttribute('aria-busy');
    btn.disabled = false;
    btn.classList.remove('loading');
    btn.textContent = btn.dataset.originalText || 'Submit';
  }

  /**
   * Display a server-level error in the aria-live region of a panel.
   * @param {string} panelId - 'login' | 'signup' | 'forgot'
   * @param {string} message
   */
  function showServerError(panelId, message) {
    var errorEl = document.getElementById(panelId + '-server-error');
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }

  /**
   * Handle login form submission.
   * TODO: replace setTimeout with a real fetch call.
   */
  function handleLoginSubmit(e) {
    e.preventDefault();

    var emailInput = document.getElementById('login-email');
    var passwordInput = document.getElementById('login-password');
    var btn = document.getElementById('login-submit');

    var emailOk = runValidation(emailInput, validateEmail);
    var passOk = runValidation(passwordInput, validatePassword);

    if (!emailOk || !passOk) {
      // Focus the first errored field
      var firstError = document.querySelector('#login-form .auth-input.has-error');
      if (firstError) firstError.focus();
      return;
    }

    var data = {
      email: emailInput.value.trim(),
      password: passwordInput.value,
      rememberMe: document.getElementById('login-remember') &&
                  document.getElementById('login-remember').checked
    };

    setButtonLoading(btn, 'Signing in…');

    // TODO: replace with fetch('/api/auth/login', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': getCsrfToken() },
    //   body: JSON.stringify(data)
    // })
    // .then(res => res.json())
    // .then(json => {
    //   if (json.error) { showServerError('login', json.error); resetButtonLoading(btn); return; }
    //   window.location.href = '/dashboard';
    // })
    // .catch(() => { showServerError('login', 'Something went wrong. Please try again.'); resetButtonLoading(btn); });

    setTimeout(function () {
      // Mark session as authenticated and go to the app
      localStorage.setItem('progressos-authed', '1');
      window.location.href = 'index.html';
    }, 800);
  }

  /**
   * Handle signup form submission.
   * TODO: replace setTimeout with a real fetch call.
   */
  function handleSignupSubmit(e) {
    e.preventDefault();

    var nameInput = document.getElementById('signup-name');
    var emailInput = document.getElementById('signup-email');
    var passwordInput = document.getElementById('signup-password');
    var btn = document.getElementById('signup-submit');

    var nameOk = runValidation(nameInput, validateName);
    var emailOk = runValidation(emailInput, validateEmail);
    var passOk = runValidation(passwordInput, validatePassword);

    if (!nameOk || !emailOk || !passOk) {
      var firstError = document.querySelector('#signup-form .auth-input.has-error');
      if (firstError) firstError.focus();
      return;
    }

    var data = {
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      password: passwordInput.value
    };

    setButtonLoading(btn, 'Creating account…');

    // TODO: replace with fetch('/api/auth/signup', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': getCsrfToken() },
    //   body: JSON.stringify(data)
    // })
    // .then(res => res.json())
    // .then(json => {
    //   if (json.error) { showServerError('signup', json.error); resetButtonLoading(btn); return; }
    //   window.location.href = '/onboarding';
    // })
    // .catch(() => { showServerError('signup', 'Something went wrong. Please try again.'); resetButtonLoading(btn); });

    setTimeout(function () {
      // Mark session as authenticated and go to the app
      localStorage.setItem('progressos-authed', '1');
      window.location.href = 'index.html';
    }, 800);
  }

  /**
   * Handle forgot-password form submission.
   * On success, hides the form and shows the success state.
   */
  function handleForgotSubmit(e) {
    e.preventDefault();

    var emailInput = document.getElementById('forgot-email');
    var btn = document.getElementById('forgot-submit');

    var emailOk = runValidation(emailInput, validateEmail);
    if (!emailOk) {
      emailInput.focus();
      return;
    }

    var submittedEmail = emailInput.value.trim();
    setButtonLoading(btn, 'Sending…');

    // TODO: replace with fetch('/api/auth/forgot-password', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': getCsrfToken() },
    //   body: JSON.stringify({ email: submittedEmail })
    // })
    // .then(() => showForgotSuccess(submittedEmail))
    // .catch(() => { showServerError('forgot', 'Something went wrong. Please try again.'); resetButtonLoading(btn); });

    setTimeout(function () {
      resetButtonLoading(btn);
      showForgotSuccess(submittedEmail);
    }, 1500);
  }

  /**
   * Show the forgot-password success state.
   * Replaces the form with a success message.
   * @param {string} email - the submitted email address
   */
  function showForgotSuccess(email) {
    var form = document.getElementById('forgot-form');
    var success = document.getElementById('forgot-success');
    var emailSpan = document.getElementById('forgot-success-email');

    if (form) form.style.display = 'none';
    if (emailSpan) emailSpan.textContent = email;
    if (success) {
      success.classList.add('visible');
      success.focus(); // Move focus into the live region
    }
  }

  /**
   * Wire up all form submit handlers.
   */
  function initForms() {
    var loginForm = document.getElementById('login-form');
    var signupForm = document.getElementById('signup-form');
    var forgotForm = document.getElementById('forgot-form');

    if (loginForm) loginForm.addEventListener('submit', handleLoginSubmit);
    if (signupForm) signupForm.addEventListener('submit', handleSignupSubmit);
    if (forgotForm) forgotForm.addEventListener('submit', handleForgotSubmit);
  }

  /* ─────────────────────────────────────────
     6. THEME TOGGLE
  ───────────────────────────────────────── */

  var THEME_KEY = 'progressos-theme';

  /**
   * Apply the given theme to <html> and persist to localStorage.
   * @param {'light'|'dark'} theme
   */
  function applyTheme(theme) {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      // localStorage may be unavailable (private browsing edge cases)
    }
    updateThemeIcon(theme);
  }

  /**
   * Update the sun/moon icon inside the theme toggle button.
   * @param {'light'|'dark'} theme
   */
  function updateThemeIcon(theme) {
    var btn = document.getElementById('auth-theme-toggle');
    if (!btn) return;
    btn.innerHTML = theme === 'light'
      ? '<i data-lucide="moon" width="16" height="16"></i>'
      : '<i data-lucide="sun" width="16" height="16"></i>';
    btn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
    if (window.lucide) window.lucide.createIcons();
  }

  /**
   * Wire up the theme toggle button and load saved preference.
   */
  function initTheme() {
    var saved;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}

    // Respect OS preference if no saved setting
    if (!saved) {
      saved = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    applyTheme(saved);

    var btn = document.getElementById('auth-theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyTheme(current === 'light' ? 'dark' : 'light');
    });
  }

  /* ─────────────────────────────────────────
     7. PANEL NAVIGATION LINKS
  ───────────────────────────────────────── */

  /**
   * Wire up all data-auth-goto="<state>" elements (links & buttons).
   */
  function initNavLinks() {
    document.querySelectorAll('[data-auth-goto]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        showPanel(el.dataset.authGoto);
      });

      // Keyboard: also trigger on Enter/Space for non-button elements
      if (el.tagName !== 'BUTTON' && el.tagName !== 'A') {
        el.setAttribute('tabindex', '0');
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            showPanel(el.dataset.authGoto);
          }
        });
      }
    });

    // "Back to sign in" button in forgot success state
    var backFromSuccess = document.getElementById('forgot-success-back');
    if (backFromSuccess) {
      backFromSuccess.addEventListener('click', function () {
        // Reset forgot panel state
        var form = document.getElementById('forgot-form');
        var success = document.getElementById('forgot-success');
        var emailInput = document.getElementById('forgot-email');
        if (form) form.style.display = '';
        if (success) success.classList.remove('visible');
        if (emailInput) emailInput.value = '';
        showPanel('login');
      });
    }
  }

  /* ─────────────────────────────────────────
     UTILITY
  ───────────────────────────────────────── */

  /**
   * Basic HTML escaping to prevent XSS in dynamically inserted text.
   * @param {string} str
   * @returns {string}
   */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Placeholder: retrieve a CSRF token from a meta tag or hidden input.
   * Implement when backend is ready.
   * @returns {string}
   */
  function getCsrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') : '';
  }

  /* ─────────────────────────────────────────
     8. BOOTSTRAP
  ───────────────────────────────────────── */

  document.addEventListener('DOMContentLoaded', function () {
    // Lucide icons must be initialised first (password toggles depend on it)
    if (window.lucide) {
      window.lucide.createIcons();
    }

    initTheme();
    initStateFromHash();
    initNavLinks();
    initPasswordToggles();
    initValidation();
    initStrengthBar();
    initForms();
  });

})();
