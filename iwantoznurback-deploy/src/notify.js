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
    input.disabled = send.disabled = state === 'sending';

    const showButton = state === 'idle' || state === 'leave';
    const showForm = state === 'open' || state === 'sending';
    open.hidden = !showButton;
    form.hidden = !showForm;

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
    if (state === 'open') input.focus({ preventScroll: true });
  });

  // A complaint about the address goes away as soon as it is being corrected.
  input.addEventListener('input', () => {
    if (problem) {
      problem = '';
      render();
    }
  });

  // Escape, or leaving the field empty, folds it away again.
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      state = 'idle';
      problem = '';
      render();
      open.focus({ preventScroll: true });
    }
  });
  form.addEventListener('focusout', () => {
    setTimeout(() => {
      if (state === 'open' && !input.value && !form.contains(document.activeElement)) {
        state = 'idle';
        problem = '';
        render();
      }
    }, 120);
  });

  render();
  return { render };
}
