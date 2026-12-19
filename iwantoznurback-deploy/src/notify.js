/*
 * "Notify me upon arrival": one quiet line that opens into an email field in place.
 * It talks to the functions in /functions/api (see README, "Arrival email").
 *
 * States:  idle -> open -> sending -> sent
 *          plus the ones reached from an email link: confirmed, leave (asks first), removed, invalid.
 */

const $ = (id) => document.getElementById(id);

export function initNotify({ words, initial }) {
  const root = $('notify');
  const open = $('notifyOpen');
  const form = $('notifyForm');
  const input = $('notifyEmail');
  const send = $('notifySend');
  const note = $('notifyNote');
  const touchLayout = window.matchMedia('(pointer: coarse), (max-width: 680px)');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'notify-close';
  close.textContent = '×';
  form.append(close);
  input.enterKeyHint = 'send';

  // A phone's keyboard changes the visual viewport, not necessarily the layout viewport.
  // Keep the compact form inside the visible area without resizing the whole 3D scene.
  const visual = window.visualViewport;
  let viewportFrame = 0;
  function positionForm() {
    viewportFrame = 0;
    if (!touchLayout.matches || !['open', 'sending'].includes(state)) return;
    const height = visual?.height || window.innerHeight;
    const width = visual?.width || window.innerWidth;
    root.style.setProperty('--notify-view-height', `${height}px`);
    root.style.setProperty('--notify-view-width', `${width}px`);
    root.style.setProperty('--notify-view-bottom', `${(visual?.offsetTop || 0) + height}px`);
    root.style.setProperty('--notify-view-center', `${(visual?.offsetLeft || 0) + width / 2}px`);
  }
  function queuePosition() {
    if (!viewportFrame && touchLayout.matches && ['open', 'sending'].includes(state)) {
      viewportFrame = requestAnimationFrame(positionForm);
    }
  }
  visual?.addEventListener('resize', queuePosition, { passive: true });
  visual?.addEventListener('scroll', queuePosition, { passive: true });
  window.addEventListener('resize', queuePosition, { passive: true });
  touchLayout.addEventListener?.('change', queuePosition);

  let state = initial?.state || 'idle';
  let problem = ''; // key of the message shown under the field, if any
  let sentTo = '';
  const leaveToken = initial?.token || '';

  function render() {
    const w = words();
    root.dataset.state = state;
    open.textContent = state === 'leave' ? w.leaveYes : w.cta;
    $('notifyLabel').textContent = w.placeholder;
    input.placeholder = w.placeholder;
    send.textContent = state === 'sending' ? w.sending : w.send;
    send.disabled = close.disabled = state === 'sending';
    input.readOnly = state === 'sending';
    close.setAttribute('aria-label', ({ en: 'Close notification form', tr: 'Bildirim formunu kapat', es: 'Cerrar el formulario' })[document.documentElement.lang] || 'Close notification form');

    const showButton = state === 'idle' || state === 'leave';
    const showForm = state === 'open' || state === 'sending';
    open.hidden = !showButton;
    form.hidden = !showForm;
    document.body.classList.toggle('notify-editing', showForm);
    if (showForm) positionForm();

    const messages = {
      idle: '',
      open: w.promise,
      sending: w.promise,
      sent: w.sent(sentTo),
      confirmed: w.confirmed,
      leave: w.leaveAsk,
      removed: w.removed,
      invalid: w.invalidLink,
    };
    note.textContent = problem ? w[problem] : messages[state];
    note.classList.toggle('is-problem', Boolean(problem));
    root.hidden = false;
  }

  async function post(path, body) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'omit',
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      /* not JSON: treated as a failure below */
    }
    return { ok: response.ok && data?.ok === true, error: data?.error };
  }

  open.addEventListener('click', async () => {
    problem = '';
    root.classList.add('has-interacted');
    if (state === 'leave') {
      // Asked for from an unsubscribe link: this press is the confirmation.
      open.disabled = true;
      try {
        const result = await post('/api/unsubscribe', { token: leaveToken });
        state = result.ok ? 'removed' : 'leave';
        if (!result.ok) problem = 'failed';
      } catch {
        problem = 'failed';
      }
      open.disabled = false;
      return render();
    }
    state = 'open';
    render();
    // Focus synchronously, while the trusted tap still allows the iOS keyboard to open.
    input.focus({ preventScroll: true });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state === 'sending') return;
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      problem = 'invalid';
      return render();
    }
    problem = '';
    state = 'sending';
    // Dismiss the keyboard only after a valid submission. Do not disable the focused
    // field mid-keystroke or try to open the keyboard from an asynchronous response.
    input.blur();
    render();
    try {
      const result = await post('/api/subscribe', {
        email,
        lang: document.documentElement.lang,
        website: form.elements.website.value,
      });
      if (result.ok) {
        sentTo = email;
        state = 'sent';
      } else {
        state = 'open';
        problem = result.error === 'email' ? 'invalid' : result.error === 'slow' ? 'slow' : 'failed';
      }
    } catch {
      state = 'open';
      problem = 'failed';
    }
    render();
    if (state === 'open' && !touchLayout.matches) input.focus({ preventScroll: true });
  });

  // A complaint about the address goes away as soon as it is being corrected.
  input.addEventListener('input', () => {
    if (problem) {
      problem = '';
      render();
    }
  });

  // A transient keyboard/autofill blur must never close the form. Closing is explicit.
  function closeForm() {
    if (state !== 'open') return;
    input.blur();
    state = 'idle';
    problem = '';
    render();
    if (!touchLayout.matches) open.focus({ preventScroll: true });
  }
  close.addEventListener('click', closeForm);
  form.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeForm();
    }
  });

  render();
  return { render };
}
