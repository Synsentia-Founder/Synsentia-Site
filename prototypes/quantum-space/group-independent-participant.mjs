// Independent synthetic participant; no persistent credentials or automatic retries.
import { openBrowserEnrollment } from './group-browser-enrollment.mjs';
import { createMetadataNoticePoller } from './group-metadata-notices.mjs';
export async function openIndependentParticipant({
  transport,
  crypto = globalThis.crypto,
  secureContext = globalThis.isSecureContext,
  clock = Date.now,
} = {}) {
  if (typeof transport?.challenge !== 'function' || typeof transport?.execute !== 'function')
    throw Error('explicit transport required');
  const enrollment = await openBrowserEnrollment({ crypto, secureContext, clock });
  let generation = 0,
    closed = false,
    busy = false,
    room = null,
    groups = [],
    invitations = [],
    items = [],
    next = null,
    issue = null,
    delivery = null,
    expires = null,
    uncertainPost = false;
  let recent = [],
    stale = false,
    checked = null,
    sending = null,
    ticket = null,
    offers = [],
    appeals = [],
    last = null,
    resolution = null,
    visibleUntil = 0;
  const validTicket = (t) => typeof t === 'string' && /^[a-f0-9-]{36}$/.test(t);
  function clearRoom() {
    room = null;
    visibleUntil = 0;
    items = [];
    next = null;
  }
  function clear() {
    clearRoom();
    groups = [];
    invitations = [];
    offers = [];
    appeals = [];
    last = null;
    recent = [];
    checked = null;
    stale = false;
    ticket = null;
  }
  function close() {
    closed = true;
    generation++;
    poller.disable();
    clear();
    delivery = null;
    uncertainPost = false;
    resolution = null;
    enrollment.close();
  }
  function expire() {
    if (!closed && expires !== null && clock() >= expires) {
      close();
      issue = 'expired';
    }
    return closed;
  }
  function obscure() {
    if (sending) uncertainPost = sending;
    generation++;
    clear();
    resolution = null;
    delivery = null;
  }
  const snapshot = () => {
    expire();
    if (visibleUntil && clock() >= visibleUntil) {
      items = [];
      next = null;
      visibleUntil = 0;
    }
    return structuredClone({
      offers,
      appeals,
      last,
      resolution,
      visibleUntil,
      recent,
      receiptCode: uncertainPost || ticket,
      stale,
      checked,
      state: enrollment.state(),
      room,
      groups,
      invitations,
      items,
      next: next !== null,
      issue,
      delivery,
      expires,
      uncertainPost: !!uncertainPost,
    });
  };
  async function signed(op, args) {
    const g = generation;
    if (expire()) throw Error('closed');
    let result;
    try {
      result = await enrollment.act(transport, op, args);
    } catch (error) {
      if (error?.code === 'transient') throw error;
      throw Error('operation unavailable');
    }
    if (expire() || g !== generation) throw Error('stale operation');
    if (result?.ok === false)
      throw Object.assign(Error('operation unavailable'), {
        denied: true,
        code:
          result.code === 'principal-attempt-budget'
            ? 'rate-limited'
            : op === 'postOnce' && result.code === 'ticket-mismatch'
              ? 'ticket-mismatch'
              : 'unavailable',
      });
    return result;
  }
  const poller = createMetadataNoticePoller(signed);
  function fail(e) {
    issue = ['rate-limited', 'ticket-mismatch', 'transient', 'reconcile-required'].includes(e?.code)
      ? e.code
      : 'unavailable';
    if (issue === 'reconcile-required') return;
    if (['rate-limited', 'ticket-mismatch', 'transient'].includes(issue)) {
      stale = true;
      if (issue === 'ticket-mismatch') {
        // An authenticated mismatch is not a membership check for future actions.
        // Preserve the room only for draft recovery until overview revalidates it.
        ticket = null;
        offers = [];
        invitations = [];
        appeals = [];
        groups = groups.filter((group) => group.id === room);
        for (const group of groups) group.isOwner = null;
      }
      if (issue === 'transient') {
        clear();
        stale = true;
      }
      items = [];
      next = null;
    } else {
      clear();
      poller.disable();
    }
  }
  async function mutate(op, args, after) {
    const g = generation;
    delivery = null;
    try {
      const r = await signed(op, args);
      if (r?.ok !== true) throw Error('uncertain result');
      if (op === 'postOnce') {
        if (!validTicket(r.ticket) || r.ticket === args[3]) throw Error('missing receipt');
        ticket = r.ticket;
        last = { ticket: args[3] };
        recent = [last, ...recent].slice(0, 5);
      }
      delivery = 'committed';
    } catch (e) {
      if (!closed && g === generation) {
        delivery = e?.denied ? 'rejected' : 'unknown';
        if (op === 'postOnce' && delivery === 'unknown') uncertainPost = args[3];
      }
      throw e;
    }
    try {
      await after?.();
    } catch (e) {
      if (!closed && g === generation) {
        fail(e);
        // A confirmed governance action may have changed who can act.
        // Don't leave a consumed invitation, ownership offer or owner button active.
        if (op !== 'postOnce' && e?.code === 'rate-limited') {
          offers = [];
          invitations = [];
          appeals = [];
          for (const group of groups) group.isOwner = null;
          if (op === 'closeRoom' || op === 'leave') clearRoom();
        }
      }
    }
  }
  async function exclusive(fn) {
    if (expire() || busy || enrollment.state() !== 'enrolled') return false;
    busy = true;
    const g = generation;
    issue = null;
    delivery = null;
    resolution = null;
    checked = null;
    try {
      await fn();
      return !closed && g === generation;
    } catch (e) {
      if (!closed && g === generation) fail(e);
      return false;
    } finally {
      busy = false;
    }
  }
  async function refresh() {
    const r = await signed('overview', []);
    if (
      !r?.ok ||
      ![r.groups, r.invitations, r.offers, r.appeals].every(Array.isArray) ||
      !validTicket(r.ticket)
    )
      throw Error('invalid response');
    stale = false;
    groups = r.groups;
    invitations = r.invitations;
    offers = r.offers;
    appeals = r.appeals;
    ticket = r.ticket;
    last = r.last;
    recent = r.recent ?? [];
    if (room && !groups.some((x) => x.id === room)) clearRoom();
    else {
      items = [];
      next = null;
    }
  }
  async function read(append = false) {
    if (!room) throw Error('no room');
    const r = await signed('read', [room, append ? next : null, 50]);
    if (!Array.isArray(r.items)) throw Error('invalid response'); // Replace each page so an earlier withdrawn body cannot survive pagination.
    items = r.items;
    visibleUntil = clock() + 60000;
    const selected = groups.find((x) => x.id === room);
    if (selected) selected.isOwner = r.isOwner === true;
    next = r.next ?? null;
  }
  async function reconcile(key, cancel) {
    if (!validTicket(key)) throw Error('invalid reference');
    const r = await signed(cancel ? 'resolvePost' : 'checkPost', [key]);
    if (!r?.ok || !['accepted', 'pending', 'cancelled', 'unknown'].includes(r.state)) throw Error();
    resolution = r.state;
    checked = key;
    if (r.state === 'accepted' || r.state === 'cancelled') {
      if (uncertainPost === key) uncertainPost = false;
      if (ticket === key) ticket = null;
    }
  }
  return Object.freeze({
    snapshot,
    publicMaterial: () => enrollment.publicMaterial(),
    acceptReceipt: (text) => {
      enrollment.acceptReceipt(text);
      expires = JSON.parse(text).expires;
    },
    refresh: () => exclusive(refresh),
    create: (title) => exclusive(() => mutate('create', [title], refresh)),
    invite: (recipient) =>
      exclusive(async () => {
        if (!room) throw Error();
        await mutate('invite', [room, recipient]);
      }),
    accept: (id) => exclusive(() => mutate('accept', [id], refresh)),
    decline: (id) => exclusive(() => mutate('decline', [id], refresh)),
    select: (id) =>
      exclusive(async () => {
        if (!groups.some((x) => x.id === id)) throw Error();
        clearRoom();
        room = id;
        await read();
      }),
    read: () => exclusive(() => read()),
    more: () =>
      exclusive(async () => {
        if (!next) throw Error();
        await read(true);
      }),
    post: (body, consent) =>
      exclusive(async () => {
        if (uncertainPost) {
          issue = 'reconcile-required';
          throw Object.assign(Error('uncertain earlier post'), { code: 'reconcile-required' });
        }
        if (!room || consent !== true) throw Error();
        if (!ticket && stale)
          throw Object.assign(Error('refresh before sending'), { code: 'ticket-mismatch' });
        if (!ticket) throw Error();
        sending = ticket;
        try {
          await mutate('postOnce', [room, body, true, ticket], () => {
            sending = null;
            return read();
          });
        } finally {
          sending = null;
        }
      }),
    cancelPending: () => {
      const key = checked;
      return resolution === 'pending' ? exclusive(() => reconcile(key, true)) : Promise.resolve(false);
    },
    resolve: (code) => exclusive(() => reconcile(uncertainPost || code, false)),
    offerTransfer: (to) => exclusive(() => mutate('offerTransfer', [room, to], refresh)),
    cancelTransfer: () => exclusive(() => mutate('cancelTransfer', [room], refresh)),
    acceptTransfer: (key) => exclusive(() => mutate('acceptTransfer', [key], refresh)),
    declineTransfer: (key) => exclusive(() => mutate('declineTransfer', [key], refresh)),
    closeRoom: (confirm) =>
      exclusive(async () => {
        if (confirm !== true || !room) throw Error();
        await mutate('closeRoom', [room, true], refresh);
      }),
    appeal: (key, statement) => exclusive(() => mutate('appeal', [room, key, statement], refresh)),
    obscure,
    withdraw: (id) =>
      exclusive(async () => {
        if (!room) throw Error();
        await mutate('withdraw', [room, id], () => read());
      }),
    moderate: (id, reason) =>
      exclusive(async () => {
        if (!room) throw Error();
        await mutate('moderate', [room, id, reason], () => read());
      }),
    leave: () =>
      exclusive(async () => {
        if (!room) throw Error();
        await mutate('leave', [room], async () => {
          clearRoom();
          await refresh();
        });
      }),
    enableNotices: (consent) => !expire() && enrollment.state() === 'enrolled' && poller.enable(consent),
    disableNotices: () => poller.disable(),
    async activity() {
      resolution = null;
      if (expire() || busy) return { ok: false, code: 'unavailable' };
      busy = true;
      const g = generation;
      issue = null;
      delivery = null;
      try {
        const r = await poller.poll();
        if (expire() || g !== generation) return { ok: false, code: 'unavailable' };
        if (!r.ok) fail({ code: r.code });
        else {
          items = [];
          next = null;
        }
        return r;
      } catch (e) {
        if (!closed && g === generation) fail(e);
        return { ok: false, code: 'unavailable' };
      } finally {
        busy = false;
      }
    },
    close,
  });
}
