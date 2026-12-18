/* The owner's page for the arrival email. Talks to /api/admin; the password lives only in this tab's memory. */
const $ = (id) => document.getElementById(id);
let token = '';

const say = (text, bad = false) => {
  $('message').textContent = text;
  $('message').classList.toggle('bad', bad);
};

async function api(method, body) {
  const response = await fetch('/api/admin', {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    data = { ok: false, error: `The server answered ${response.status}.` };
  }
  if (response.status === 401) throw new Error('That password was not accepted.');
  return data;
}

// A date for <input type="datetime-local">, in this computer's own time zone.
const toLocalInput = (iso) => {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function show(data) {
  $('confirmed').textContent = data.confirmed;
  $('pending').textContent = data.pending;
  $('notified').textContent = data.notified;
  $('sendAt').value = toLocalInput(data.sendAt);
  $('mode').value = data.mode;
  const parts = [];
  if (!data.emailConfigured) parts.push('Email is not set up yet: add RESEND_API_KEY and EMAIL_FROM in Cloudflare.');
  parts.push(data.arrivalSentAt ? `The arrival email went out on ${new Date(data.arrivalSentAt).toLocaleString()}.` : 'The arrival email has not been sent.');
  $('status').textContent = parts.join(' ');
}

$('gateForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  token = $('token').value;
  try {
    const data = await api('GET');
    if (!data.ok) throw new Error(data.error || 'Could not open.');
    $('gate').hidden = true;
    $('panel').hidden = false;
    show(data);
    say('');
  } catch (error) {
    say(error.message, true);
  }
});

$('settingsForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await api('POST', { action: 'settings', sendAt: new Date($('sendAt').value).toISOString(), mode: $('mode').value });
    if (!data.ok) throw new Error(data.error);
    show(data);
    say('Saved.');
  } catch (error) {
    say(error.message, true);
  }
});

$('testForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const data = await api('POST', { action: 'test', to: $('testTo').value, lang: $('testLang').value });
    if (!data.ok) throw new Error(data.error);
    say(`Test sent to ${$('testTo').value}.`);
  } catch (error) {
    say(error.message, true);
  }
});

$('sure').addEventListener('change', () => ($('sendNow').disabled = !$('sure').checked));
$('sendNow').addEventListener('click', async () => {
  $('sendNow').disabled = true;
  try {
    const data = await api('POST', { action: 'send' });
    show(data);
    const failures = data.failed?.length ? ` ${data.failed.length} could not be sent (${data.failed[0]}); press Send now again to retry those.` : '';
    say(`Sent to ${data.sent}. ${data.remaining} still waiting.${failures}`, Boolean(data.failed?.length));
  } catch (error) {
    say(error.message, true);
  }
  $('sure').checked = false;
});

async function loadList() {
  const data = await api('POST', { action: 'list' });
  const body = $('list').querySelector('tbody');
  body.replaceChildren();
  for (const person of data.subscribers || []) {
    const row = document.createElement('tr');
    for (const value of [person.email, person.lang, person.notified_at ? 'notified' : person.status]) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.appendChild(cell);
    }
    const cell = document.createElement('td');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'quiet';
    remove.textContent = 'Remove';
    remove.addEventListener('click', async () => {
      show(await api('POST', { action: 'remove', email: person.email }));
      loadList();
    });
    cell.appendChild(remove);
    row.appendChild(cell);
    body.appendChild(row);
  }
  $('list').hidden = false;
}
$('showList').addEventListener('click', () => loadList().catch((error) => say(error.message, true)));
