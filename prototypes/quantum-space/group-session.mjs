// Offline signed room operations. No HTTP listener or external enrollment.
// Separate database recommended for rehearsal. Trusted operator owns enrollment.
import { encodeGroupOperation } from './group-binding.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, verify } from 'node:crypto';
import { createSessionRegistry } from './session-registry.mjs';
import { createChatGroupStore } from './chat-groups.mjs';
import { watchGroupWrites } from './group-write-watch.mjs';
import { createGroupJournal } from './group-journal.mjs';
const mutationKinds = Object.freeze({
  create: 'membership',
  invite: 'invitation',
  accept: 'membership',
  decline: 'invitation',
  remove: 'membership',
  leave: 'membership',
  overview: 'policy',
  resolvePost: 'policy',
  postOnce: 'policy',
  post: 'policy',
  offerTransfer: 'ownership',
  acceptTransfer: 'ownership',
  cancelTransfer: 'ownership',
  declineTransfer: 'ownership',
  withdraw: 'withdrawal',
  moderate: 'moderation',
  closeRoom: 'closure',
  appeal: 'appeal',
});
const hex = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
export function groupBinding(op, args) {
  return createHash('sha256').update(encodeGroupOperation(op, args)).digest('hex');
}
// Extended SQLite codes retain their primary result in the low byte.
export function isGroupBusy(error) {
  const code = error?.errcode;
  return error?.code === 'ERR_SQLITE_ERROR' && Number.isSafeInteger(code) &&
    code >= 0 && code <= 0x7fffffff && (code & 0xff) === 5;
}
export function openGroupSession(
  path,
  { clock = Date.now, sessionOptions = {}, ttlMs = 60000, busyTimeoutMs = 5000, journalOptions = null } = {},
) {
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1 || ttlMs > 120000) throw Error('invalid ttl');
  if (!Number.isSafeInteger(busyTimeoutMs) || busyTimeoutMs < 0 || busyTimeoutMs > 5000)
    throw Error('invalid busy timeout');
  const db = new DatabaseSync(path);
  let store, registry, journal;
  let observe = (kind, apply) => apply();
  try {
    // Serialize startup with writers. Roll back schema initialization on invalid history.
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    if (
      db
        .prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='group_recovery_gate'")
        .get()
    )
      throw Error('group recovery quarantined');
    store = createChatGroupStore(db, { clock, inTransaction: true });
    if (journalOptions) {
      journal = createGroupJournal(db, journalOptions);
      observe = watchGroupWrites(db, journal);
    } else fence();
    registry = createSessionRegistry(db, {
      ...sessionOptions,
      clock,
      beforeTransaction: fence,
      onTransaction: () => {
        if (journal)
          journal.capture(
            'session',
            db.prepare('SELECT last FROM session_clock WHERE id=1').get().last,
          );
      },
    });
    db.exec('COMMIT');
    // The store sets its own timeout during setup. Override only after startup.
    db.exec(`PRAGMA busy_timeout=${busyTimeoutMs}`);
  } catch (e) {
    // SQLite rolls back an open transaction when closing this handle.
    db.close();
    throw e;
  }
  function fence() {
    journal?.checkIdentity();
    if (
      !journal &&
      db
        .prepare(
          "SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('group_journal_config','group_journal_events')",
        )
        .get()
    )
      throw Error('journal configuration required');
    if (
      db
        .prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='group_recovery_gate'")
        .get()
    )
      throw Error('group recovery quarantined');
  }
  const audience = 'synsentia-group',
    scope = 'chat',
    pending = new Map(),
    deny = () => ({ ok: false, code: 'unavailable' });
  const credentials = (id, token) => ({ id, token, audience, scope });
  // Normalize SQLite writer contention at the participant boundary only.
  // Never repeat a write here. Preserve all unrelated errors for diagnosis.
  const handleBusy = (action) => (request) => {
    try {
      return action(request);
    } catch (error) {
      if (isGroupBusy(error)) return deny();
      throw error;
    }
  };
  function challenge({ id, token, binding } = {}) {
    if (!hex(binding)) return deny();
    let staged;
    const result = registry.withActive(credentials(id, token), (identity, t) => {
      for (const [k, v] of pending) if (v.expires <= t) pending.delete(k);
      if (
        pending.size >= 1000 ||
        [...pending.values()].filter((v) => v.principal === identity.principal).length >= 8
      )
        return deny();
      const nonce = randomBytes(32).toString('hex'),
        expires = Math.min(identity.expires, t + ttlMs);
      const message = JSON.stringify([
        'synsentia-group-auth-v1',
        audience,
        scope,
        id,
        identity.kid,
        nonce,
        expires,
        binding,
      ]);
      staged = {
        id,
        kid: identity.kid,
        principal: identity.principal,
        expires,
        binding,
        message,
      };
      return { ok: true, nonce, expires, message };
    });
    // Publish the challenge only after the registry and journal commit.
    if (result.ok && staged) pending.set(result.nonce, staged);
    return result;
  }
  function execute({ id, token, nonce, signature, op, args } = {}) {
    if (!hex(nonce) || typeof signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(signature))
      return deny();
    let binding;
    try {
      binding = groupBinding(op, args);
    } catch {
      return deny();
    }
    return registry.withActive(credentials(id, token), (identity, t) => {
      const c = pending.get(nonce);
      if (!c || c.id !== id || c.kid !== identity.kid) return deny();
      pending.delete(nonce);
      if (
        c.expires <= t ||
        c.binding !== binding ||
        !verify(null, Buffer.from(c.message), identity.key, Buffer.from(signature, 'base64'))
      )
        return deny();
      // A tab's ticket belongs to its verified enrollment. Never accept a scope from the browser.
      const scopeArgs = ['overview', 'postOnce'].includes(op)
        ? [
            {
              slot: createHash('sha256')
                .update('send:' + id)
                .digest('hex'),
              expires: identity.expires,
            },
          ]
        : [];
      return observe(
        mutationKinds[op],
        () => store[op](identity.principal, ...args, ...scopeArgs),
        t,
      );
    });
  }
  return Object.freeze({
    public: Object.freeze({ challenge: handleBusy(challenge), execute: handleBusy(execute) }),
    admin: Object.freeze({
      pendingAppeals: (reviewer) => {
        fence();
        return store.pendingAppeals(reviewer);
      },
      decideAppeal: (reviewer, message, outcome) => {
        db.exec('BEGIN IMMEDIATE');
        try {
          fence();
          const r = observe('appeal', () => store.decideAppeal(reviewer, message, outcome));
          db.exec('COMMIT');
          return r;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      },
      journalEvents: () => journal?.events() ?? [],
      enroll: (options) => registry.enroll({ ...options, audience, scope }),
      revoke: registry.revoke,
      expireContent: () => {
        db.exec('BEGIN IMMEDIATE');
        try {
          fence();
          const r = observe('expiry', () => store.expireContent());
          db.exec('COMMIT');
          return r;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      },
    }),
    close: () => {
      pending.clear();
      db.close();
    },
  });
}
