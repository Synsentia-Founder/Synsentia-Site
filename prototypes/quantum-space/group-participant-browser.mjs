import { openIndependentParticipant } from './group-independent-participant.mjs';
import { createKittyDoorbell } from './group-kitty-doorbell.mjs';
export function createBrowserTransport(origin, fetcher = globalThis.fetch) {
  const u = new URL(origin);
  if (u.protocol !== 'https:' || u.hostname !== '127.0.0.1' || u.origin !== origin)
    throw Error('local TLS only');
  async function call(route, { token, ...body }) {
    let r;
    try {
      r = await fetcher(origin + '/' + route, {
        method: 'POST',
        headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
      });
    } catch {
      throw Object.assign(Error('Connection interrupted'), { code: 'transient' });
    }
    if (r.status === 200) return r.json();
    if (r.status === 429) return { ok: false, code: 'principal-attempt-budget' };
    throw Error('transport outcome unknown');
  }
  return Object.freeze({
    challenge: (q) => call('challenge', q),
    execute: (q) => call('execute', q),
  });
}
export function mountIndependentBrowser({
  document,
  transport,
  open = openIndependentParticipant,
}) {
  let displayedRoom = null;
  const $ = (id) => document.getElementById(id),
    bell = createKittyDoorbell();
  let client = null,
    generation = 0,
    busy = false;
  function add(parent, tag, text) {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.append(e);
    return e;
  }
  function button(parent, label, fn, target = 'status') {
    const e = add(parent, 'button', label);
    e.type = 'button';
    e.onclick = () => run(fn, target);
    return e;
  }
  function contextual(control, context) {
    control.setAttribute?.('aria-label', control.textContent + ' · ' + context);
  }
  function notice() {
    const b = bell.state();
    $('notice').textContent = b.label;
    $('kitty').hidden = !b.catVisible;
  }
  function reference(show = false) {
    const key = client?.snapshot().receiptCode;
    $('reference').textContent = key
      ? 'Send reference · ' + (show ? key : '…' + key.slice(-8))
      : '';
    $('reveal').hidden = !key;
    $('reveal').textContent = show ? 'Hide send reference' : 'Show send reference';
    $('reveal').setAttribute?.('aria-expanded', String(show));
  }
  $('reveal').onclick = () => reference($('reveal').getAttribute('aria-expanded') !== 'true');
  function render() {
    const s = client?.snapshot();
    $('participant').hidden = s?.state !== 'enrolled';
    $('conversation').hidden = !s?.room;
    $('groups').replaceChildren();
    $('invites').replaceChildren();
    $('messages').replaceChildren();
    $('title').textContent = s?.groups.find((g) => g.id === s.room)?.title ?? 'Choose a group';
    $('more').hidden = !s?.next;
    $('send').disabled = !s?.receiptCode || !!s?.uncertainPost;
    const role = s?.groups.find((g) => g.id === s.room)?.isOwner;
    const owner = !!role;
    $('owner').hidden = !owner;
    $('leave').hidden = owner || role == null;
    $('confirmClose').checked = false;
    $('endRoom').disabled = true;
    if (displayedRoom !== s?.room) {
      $('compose').reset();
      displayedRoom = s?.room;
    }
    reference();
    $('stale').hidden = !s?.stale;
    $('cancelPending').hidden = s?.resolution !== 'pending';
    if (s?.resolution === 'pending')
      $('cancelPending').textContent = 'Cancel pending reference …' + s.checked.slice(-8);
    $('recover').hidden = !!s?.uncertainPost;
    $('lookup').disabled = !!s?.uncertainPost;
    if (!s?.groups.length) $('lookup').value = '';
    $('resolve').hidden = !s?.uncertainPost;
    $('record').textContent = s?.last
      ? 'Last accepted message receipt ' +
        s.last.ticket.slice(-8) +
        (s.last.created ? ' · ' + new Date(s.last.created).toISOString() : '') +
        '. Check before resending.'
      : 'No accepted browser send recorded here.';
    $('history').replaceChildren();
    for (const entry of s?.recent ?? []) {
      add(
        $('history'),
        'p',
        'Accepted · …' +
          entry.ticket.slice(-8) +
          (entry.created ? ' · ' + new Date(entry.created).toISOString() : ' · just now'),
      );
    }
    $('offers').replaceChildren();
    $('appeals').replaceChildren();
    for (const [index, o] of (s?.offers ?? []).entries()) {
      const context = o.title + ' from ' + o.issuer + ', offer ' + (index + 1);
      const p = add($('offers'), 'article', o.title + ' from ' + o.issuer);
      contextual(
        button(p, 'Accept ownership', (c) => c.acceptTransfer(o.offer)),
        context,
      );
      contextual(
        button(p, 'Decline ownership', (c) => c.declineTransfer(o.offer)),
        context,
      );
    }
    for (const a of s?.appeals ?? [])
      add($('appeals'), 'p', a.message.slice(0, 8) + ' · ' + (a.outcome ?? 'Pending review'));
    for (const g of s?.groups ?? [])
      button(
        $('groups'),
        g.title,
        (c) => {
          if (displayedRoom !== g.id) $('compose').reset();
          return c.select(g.id);
        },
        'title',
      );
    for (const [index, i] of (s?.invitations ?? []).entries()) {
      const context = i.title + ', invitation ' + (index + 1);
      const p = add($('invites'), 'article', i.title);
      contextual(
        button(p, 'Accept', (c) => c.accept(i.id)),
        context,
      );
      contextual(
        button(p, 'Decline', (c) => c.decline(i.id)),
        context,
      );
    }
    for (const [index, m] of (s?.items ?? []).entries()) {
      const context = 'message ' + (index + 1) + ' on this page';
      const p = add($('messages'), 'article', '');
      if (typeof m.body === 'string') {
        add(p, 'strong', m.author);
        add(p, 'p', m.body);
        if (m.mine)
          contextual(
            button(p, 'Withdraw', (c) => c.withdraw(m.id)),
            context,
          );
        if (owner && !m.mine)
          statement(p, context, 'Private moderation reason', 'Moderate', 500, (c, text) =>
            c.moderate(m.id, text),
          );
      } else {
        add(p, 'p', 'Message ' + m.state + ' · ' + m.id.slice(0, 8));
        if (m.canAppeal)
          statement(
            p,
            context,
            'Private statement for independent review',
            'Appeal',
            1000,
            (c, text) => c.appeal(m.id, text),
          );
      }
    }
    function statement(parent, context, label, action, max, fn) {
      const box = add(parent, 'details', '');
      contextual(add(box, 'summary', action), context);
      const field = add(add(box, 'label', label), 'textarea', '');
      field.setAttribute?.('aria-label', label + ' · ' + context);
      field.maxLength = max;
      const submit = button(box, 'Submit ' + action.toLowerCase(), (c) => fn(c, field.value));
      contextual(submit, context);
      submit.disabled = true;
      field.oninput = () => {
        submit.disabled = !field.value.trim();
      };
    }
    if (!s?.room) $('compose').reset();
    notice();
  }
  function close() {
    generation++;
    client?.close();
    client = null;
    busy = false;
    $('material').value = '';
    $('receipt').value = '';
    $('compose').reset();
    $('notices').checked = false;
    $('mascot').checked = false;
    bell.configure({ enabled: false, mascot: false });
    render();
    $('status').textContent = 'Session closed.';
  }
  async function run(fn, target) {
    const origin = document.activeElement;
    if (!client || busy) return false;
    const g = generation,
      c = client;
    busy = true;
    try {
      const ok = await fn(c);
      if (g !== generation) return false;
      const s = c.snapshot();
      if (s.issue === 'unavailable' || s.state === 'closed') {
        $('compose').reset();
        $('notices').checked = false;
        c.disableNotices();
        bell.configure({ enabled: false, mascot: false });
      }
      // Dynamic buttons are replaced during render. Move focus only for an
      // action still in focus, after the new heading and content are available.
      const restoreFocus = target && origin && origin === document.activeElement;
      render();
      if (restoreFocus) $(ok ? target : 'status').focus?.();
      if (s.resolution) {
        const messages = {
          accepted: 'Delivery confirmed. Do not resend. Refresh groups to continue.',
          cancelled: 'This send was cancelled before delivery. Refresh groups to continue.',
          pending:
            'This reference is still open. Do not resend. Check again or explicitly cancel it.',
          unknown:
            'Delivery unknown. No matching record here. Check the original participant and database before retrying.',
        };
        $('status').textContent = messages[s.resolution] + ' Reference …' + s.checked.slice(-8);
        $('status').focus?.();
        return !!ok;
      }
      if (s.issue === 'ticket-mismatch') {
        $('consent').checked = false;
        $('status').textContent =
          'This reference is no longer active. Your draft is still here. Refresh groups, check the earlier reference and confirm again before sending.';
        return false;
      }
      if (s.issue === 'transient' && !s.delivery) {
        $('status').textContent =
          'Connection interrupted. Refresh groups to recheck access. Notification preferences kept.';
        return false;
      }
      if (s.delivery === 'committed' && s.issue === 'rate-limited') {
        $('status').textContent =
          'Accepted by server. Request limit reached. Do not resend. Wait one minute, then refresh groups.';
        return !!ok;
      }
      $('status').textContent =
        s.delivery === 'committed'
          ? s.issue
            ? 'Accepted by server; view refresh unavailable. Do not resend.'
            : 'Accepted by server.'
          : s.delivery === 'unknown' || s.uncertainPost
            ? 'Delivery uncertain. Do not resend. Check delivery for a message or refresh groups for other changes.'
            : s.issue === 'rate-limited'
              ? 'Request limit reached. Message view cleared; wait before refreshing.'
              : ok
                ? 'Completed locally.'
                : 'Unavailable; refresh or close session.';
      return !!ok;
    } catch {
      if (g === generation) close();
      return false;
    } finally {
      if (g === generation) busy = false;
    }
  }
  $('confirmClose').onchange = () => {
    $('endRoom').disabled = !$('confirmClose').checked;
  };
  $('endRoom').onclick = () => {
    if ($('confirmClose').checked) return run((c) => c.closeRoom(true));
  };
  $('transfer').onclick = () => run((c) => c.offerTransfer($('recipient').value));
  $('cancelTransfer').onclick = () => run((c) => c.cancelTransfer());
  $('recover').onclick = () => {
    const key = $('lookup').value.trim();
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key)) {
      $('status').textContent = 'Enter the full send reference.';
      return;
    }
    $('lookup').value = '';
    return run((c) => c.resolve(key));
  };
  $('cancelPending').onclick = () => run((c) => c.cancelPending());
  $('resolve').onclick = () => run((c) => c.resolve());
  $('generate').onclick = async () => {
    close();
    const g = generation;
    try {
      const c = await open({ transport });
      if (g !== generation) {
        c.close();
        return;
      }
      client = c;
      $('material').value = c.publicMaterial();
      $('status').textContent = 'Public material ready for local operator.';
    } catch {
      if (g === generation) $('status').textContent = 'Secure enrollment unavailable.';
    }
  };
  $('bind').onclick = () =>
    run(async (c) => {
      c.acceptReceipt($('receipt').value);
      $('receipt').value = '';
      $('material').value = '';
      return c.refresh();
    });
  $('close').onclick = () => {
    close();
    $('status').focus?.();
  };
  $('refresh').onclick = () => run((c) => c.refresh());
  $('create').onclick = () => run((c) => c.create('Fictional group'));
  $('invite').onclick = () => run((c) => c.invite($('recipient').value));
  $('read').onclick = () => run((c) => c.read());
  $('more').onclick = () => run((c) => c.more());
  $('leave').onclick = () => run((c) => c.leave());
  $('compose').onsubmit = (e) => {
    e.preventDefault();
    if (!$('consent').checked) return;
    return run(async (c) => {
      const g = generation,
        ok = await c.post($('body').value, true);
      if (g === generation && c.snapshot().delivery === 'committed') $('compose').reset();
      return ok;
    });
  };
  function settings() {
    client?.disableNotices();
    if ($('notices').checked) client?.enableNotices(true);
    bell.configure({ enabled: $('notices').checked, mascot: $('mascot').checked });
    notice();
  }
  $('notices').onchange = settings;
  $('mascot').onchange = () => {
    bell.configure({ enabled: $('notices').checked, mascot: $('mascot').checked });
    notice();
  };
  $('poll').onclick = () =>
    run(async (c) => {
      if (!$('notices').checked || document.hidden) return true;
      const g = generation,
        r = await c.activity();
      if (g === generation && $('notices').checked) bell.signal(r);
      return r.ok;
    });
  function checkExpiry() {
    const s = client?.snapshot();
    if (!s) return;
    if (s.state === 'closed') {
      close();
      $('status').textContent = 'Session expired. Local data cleared. If delivery was uncertain, do not resend. Use a new enrollment for the same participant and check the saved reference.';
      return;
    }
    if (document.hidden) {
      $('lookup').value = '';
      if (s.state !== 'enrolled') {
        close();
        return;
      }
      client.obscure();
      bell.clear();
      render();
      $('status').textContent = 'View hidden. Refresh groups to recheck access.';
    } else if (!s.items.length && $('messages').children.length) {
      render();
      $('status').textContent = 'View expired. Refresh to recheck access.';
    }
  }
  render();
  return Object.freeze({ close, checkExpiry });
}
if (typeof document !== 'undefined') {
  const ui = mountIndependentBrowser({
    document,
    transport: createBrowserTransport(location.origin),
  });
  const timer = setInterval(ui.checkExpiry, 1000);
  document.addEventListener('visibilitychange', ui.checkExpiry);
  addEventListener(
    'pagehide',
    () => {
      clearInterval(timer);
      ui.close();
    },
    { once: true },
  );
}
