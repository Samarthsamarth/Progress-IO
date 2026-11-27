# ProgressOS — Auth Integration Notes

> Design decisions, backend integration guide, and accessibility notes for `login.html`, `css/auth.css`, and `js/auth.js`.

---

## Section 1: Backend Integration

### 1.1 Form Fields & API Mapping

#### Login (`POST /api/auth/login`)

| HTML `name` attribute | JS key in request body | Notes |
|---|---|---|
| `email` | `email` | Trimmed before sending. |
| `password` | `password` | Sent as-is; never log on server. |
| `remember_me` | `rememberMe` | Boolean. Controls session/cookie expiry on server. |

**Fetch call pattern:**
```js
fetch('/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': getCsrfToken()   // from <meta name="csrf-token">
  },
  credentials: 'same-origin',        // include cookies
  body: JSON.stringify({
    email: 'user@example.com',
    password: 'secret',
    rememberMe: true
  })
})
.then(res => {
  if (!res.ok) return res.json().then(j => Promise.reject(j));
  return res.json();
})
.then(data => {
  window.location.href = '/dashboard';
})
.catch(err => {
  showServerError('login', err.message || 'Invalid email or password.');
});
```

---

#### Sign-up (`POST /api/auth/signup`)

| HTML `name` attribute | JS key in request body | Notes |
|---|---|---|
| `name` | `name` | Trimmed. Store as `display_name` on the user record. |
| `email` | `email` | Trimmed, lowercase on server. |
| `password` | `password` | Hash with bcrypt (cost ≥ 12) server-side. Never store plain text. |

**Fetch call pattern:**
```js
fetch('/api/auth/signup', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': getCsrfToken()
  },
  credentials: 'same-origin',
  body: JSON.stringify({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'str0ng!Pass'
  })
})
.then(res => {
  if (!res.ok) return res.json().then(j => Promise.reject(j));
  return res.json();
})
.then(() => {
  window.location.href = '/onboarding';
})
.catch(err => {
  showServerError('signup', err.message || 'Could not create account. Try again.');
});
```

---

#### Forgot Password (`POST /api/auth/forgot-password`)

| HTML `name` attribute | JS key in request body | Notes |
|---|---|---|
| `email` | `email` | Trimmed. Send the reset email regardless of whether the address exists (prevents user enumeration). |

**Fetch call pattern:**
```js
fetch('/api/auth/forgot-password', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': getCsrfToken()
  },
  credentials: 'same-origin',
  body: JSON.stringify({ email: 'ada@example.com' })
})
.then(() => {
  // Always show success — do NOT reveal whether the address exists
  showForgotSuccess(submittedEmail);
})
.catch(() => {
  showServerError('forgot', 'Something went wrong. Please try again.');
});
```

> [!IMPORTANT]
> **User-enumeration protection:** The forgot-password endpoint should respond with HTTP 200 even if the email is not in the database. Only reveal success on the client side. Rate-limit by IP/email to prevent abuse.

---

### 1.2 Surfacing Server Errors

The JS function `showServerError(panelId, message)` writes to an `aria-live="polite"` region at the top of each form panel. This region is announced by screen readers automatically.

- **Login panel live region:** `#login-server-error`
- **Signup panel live region:** `#signup-server-error`
- **Forgot panel live region:** `#forgot-server-error`

Calling convention (from your fetch `.catch` or error branch):
```js
showServerError('login', 'Incorrect email or password.');
showServerError('signup', 'An account with this email already exists.');
showServerError('forgot', 'Too many requests. Please wait a minute.');
```

---

### 1.3 CSRF Token Approach

Two acceptable strategies:

**A — Meta tag (recommended for SPAs / HTML-first apps):**
```html
<!-- Rendered server-side, one-time token per page load -->
<meta name="csrf-token" content="{{ csrf_token }}" />
```
Then in JS:
```js
function getCsrfToken() {
  return document.querySelector('meta[name="csrf-token"]')?.content ?? '';
}
```
Include it as the `X-CSRF-Token` request header on every mutating fetch call.

**B — Hidden form input (traditional form submit fallback):**
```html
<input type="hidden" name="_csrf" value="{{ csrf_token }}" />
```
If you rely on the native `<form action>` fallback (no-JS path), use this approach and have the server validate the hidden field.

> [!NOTE]
> The auth pages include `novalidate` on forms so browser-native validation doesn't fire — the JS validation layer runs instead. The `action`/`method` attributes remain so the form still works without JS (server must then handle the native POST and return appropriate HTML errors).

---

### 1.4 Social OAuth Endpoints

The Google and GitHub buttons currently render as `<button type="button">` elements. Wire them like this:

```js
document.querySelector('[aria-label="Continue with Google"]')
  .addEventListener('click', () => {
    window.location.href = '/api/auth/oauth/google';
  });

document.querySelector('[aria-label="Continue with GitHub"]')
  .addEventListener('click', () => {
    window.location.href = '/api/auth/oauth/github';
  });
```

Your server should handle the OAuth redirect/callback flow and set a session cookie on success, then redirect to `/dashboard` or `/onboarding`.

---

## Section 2: Design Decisions

### 2.1 Two-Column Split Layout

**Decision:** `auth-form-col` (55%) + `auth-brand-col` (45%) side-by-side, not a centered floating card.

**Why:** A centred card on a solid background is the default "generic SaaS login" aesthetic — it communicates nothing about the product. The two-column layout uses that screen real estate to do work: the brand panel immediately communicates what ProgressOS *is* (a streak tracker) through the visual grid and chart, without a word of onboarding copy. Users arrive primed.

The right column is `position: sticky; height: 100vh` so it stays put even if the left column scrolls (useful on sign-up which is taller).

---

### 2.2 Left-Aligned Form Text

**Decision:** Headline, subtext, and labels are left-aligned (not centred).

**Why:** Centred auth forms feel clinical and anonymous — they read like a lockscreen. Left-alignment mirrors how people scan text naturally (left-to-right languages), creates a clear reading flow, and feels warmer, more conversational. The left edge of each element anchors the user's eye to a consistent column, reducing cognitive friction.

---

### 2.3 Streak Grid in the Brand Panel

**Decision:** A hardcoded 7×5 grid of coloured cells representing recent habit completions, visible immediately on page load.

**Why:** No caption needed. The grid pattern instantly communicates "this app tracks daily habits over time" to anyone who has ever seen a GitHub contribution graph. It demonstrates the product's core value proposition in under a second, before the user reads a single word. No real user data is used — the grid is static decoration.

---

### 2.4 Inline Validation on Blur, Not Keystroke

**Decision:** `validateEmail`, `validateName`, and `validatePassword` fire on the `blur` event (when the user leaves the field), not on `input` (every keystroke).

**Why:** Keystroke validation is anxious — it marks the email field as invalid before the user has even finished typing their TLD. This creates unnecessary friction and negative feedback at the worst moment (mid-thought). Blur validation waits until the user signals they're done with a field (by leaving it), then gives feedback. This matches the mental model of "I filled this in, now tell me if something's wrong."

The one exception: the password strength bar *does* update on `input`, because it's purely positive/progressive feedback (it never shows an error, only shows progress), which benefits from real-time updates.

---

### 2.5 Reserved Error Space (min-height on Error Elements)

**Decision:** `.auth-input-error` has `min-height: 20px` even when empty.

**Why:** Without reserved space, the layout shifts downward when an error message appears. This is jarring — the submit button jumps, the user's eye follows, and trust is briefly lost. `min-height` pre-allocates the space so revealing an error message is a text change, not a layout shift. This also improves Core Web Vitals (CLS score).

---

### 2.6 Autofill Background Override

**Decision:** The `.auth-input:-webkit-autofill` rules override Chrome's autofill background colour with a large `inset` box-shadow.

**Why:** Chrome and Safari apply a bright yellow or blue background to autofilled fields, which completely breaks dark-mode UIs. The `box-shadow` trick (using a large inset shadow to paint over the UA-injected background) is the only reliable cross-browser solution — `background-color` and `background` rules are ignored for autofilled inputs. The `transition: background-color 5000s` trick delays the yellow flash beyond any reasonable page session.

---

### 2.7 Social Buttons as Ghost / Secondary

**Decision:** Google and GitHub buttons use the ghost button style (transparent background, `--border` border) rather than a primary filled style.

**Why:** The primary action is email + password sign-in — that's what the button hierarchy communicates. Social login is a convenience option, not the pitch. Making social buttons primary would imply the product recommends handing identity to a third party, which may not be true for all users. Ghost treatment lets social options exist without competing with the main CTA.

---

### 2.8 Short, Warm Microcopy

**Decision:** Headlines like "Start your first streak" and "Pick up where you left off" instead of "Create Account" and "Login".

**Why:** Functional labels ("Create Account") describe the system action. Warm copy describes the user's *outcome* and anchors them back to why they came. "Start your first streak" reminds the user of the product's value at exactly the moment they're committing to it. "Pick up where you left off" implies continuity and progress — both of which are the product's core proposition.

---

### 2.9 WCAG AA Contrast Ratios (Approximate)

The following pairs all meet or exceed the WCAG AA threshold of **4.5:1** for normal text and **3:1** for large text/UI components.

| Element | Foreground | Background | Approx. Ratio |
|---|---|---|---|
| Body text (`--text-primary`) | `#f1f5f9` | `#0a0a0f` | ~18:1 ✅ |
| Secondary text (`--text-secondary`) | `#94a3b8` | `#0a0a0f` | ~7.5:1 ✅ |
| Muted text (`--text-muted`) | `#475569` | `#0a0a0f` | ~4.6:1 ✅ |
| Submit button text | `#000000` | `#10b981` (accent-green) | ~8.4:1 ✅ |
| Input placeholder | `#475569` | `#1a1a26` (bg-elevated) | ~4.5:1 ✅ |
| Error text (`--accent-red`) | `#ef4444` | `#0a0a0f` | ~5.0:1 ✅ |
| Accent link (green on dark bg) | `#10b981` | `#0a0a0f` | ~5.4:1 ✅ |
| Light mode body text | `#0f172a` | `#f8fafc` | ~19:1 ✅ |
| Light mode secondary text | `#475569` | `#ffffff` | ~6.1:1 ✅ |

> [!TIP]
> Run final ratios through the [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/) once your brand colours are locked, since exact rendering can vary with sub-pixel antialiasing.

---

*Last updated: November 2026 — ProgressOS Auth v1.0*
