// Offline restricted-room prototype. Trusted local caller ONLY; no HTTP or session adapter.
// Principal arguments must originate from verified authentication in future integration.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
const principal = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
const id = (v) => typeof v === 'string' && /^[a-f0-9-]{36}$/.test(v);
const clean = (v, max) =>
  typeof v === 'string' &&
  v.trim().length > 0 &&
  [...v].length <= max &&
  !/[\p{Cc}\p{Cf}]/u.test(v.replace(/\n/g, ' '));
export function openChatGroups(path, { clock = Date.now } = {}) {
  const db = new DatabaseSync(path);
  try {
    const engine = createChatGroupStore(db, { clock });
    return Object.freeze({ ...engine, close: () => db.close() });
  } catch (error) {
    db.close();
    throw error;
  }
}
// Trusted composition only: caller owns transaction when inTransaction is true.
export function createChatGroupStore(db, { clock = Date.now, inTransaction = false } = {}) {
  function requireActive() {
    if (db.prepare("SELECT 1 FROM main.sqlite_schema WHERE name='group_recovery_gate'").get())
      throw Error('group recovery quarantined');
    if (
      !inTransaction &&
      db
        .prepare(
          "SELECT 1 FROM main.sqlite_schema WHERE name IN ('group_journal_config','group_journal_events')",
        )
        .get()
    )
      throw Error('journal-aware session required');
  }
  requireActive();
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS chat_clock(singleton INTEGER PRIMARY KEY CHECK(singleton=1),t INTEGER NOT NULL);
 INSERT OR IGNORE INTO chat_clock VALUES(1,0);
 CREATE TABLE IF NOT EXISTS chat_rooms(id TEXT PRIMARY KEY,title TEXT NOT NULL,owner TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS chat_members(room TEXT NOT NULL REFERENCES chat_rooms(id),principal TEXT NOT NULL,epoch TEXT NOT NULL,after_seq INTEGER NOT NULL,PRIMARY KEY(room,principal));
 CREATE TABLE IF NOT EXISTS chat_invites(id TEXT PRIMARY KEY,room TEXT NOT NULL REFERENCES chat_rooms(id),recipient TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS chat_invite_recipient ON chat_invites(room,recipient);
 CREATE TABLE IF NOT EXISTS chat_messages(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,room TEXT NOT NULL REFERENCES chat_rooms(id),author TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS chat_transfer(room TEXT PRIMARY KEY REFERENCES chat_rooms(id),offer TEXT UNIQUE NOT NULL,issuer TEXT NOT NULL,recipient TEXT NOT NULL,epoch TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS chat_redactions(message TEXT PRIMARY KEY REFERENCES chat_messages(id),kind TEXT NOT NULL CHECK(kind IN ('withdrawn','moderated')),actor TEXT NOT NULL,created INTEGER NOT NULL,reason TEXT);
 CREATE TABLE IF NOT EXISTS chat_closed(room TEXT PRIMARY KEY REFERENCES chat_rooms(id),closed INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS chat_expired(message TEXT PRIMARY KEY REFERENCES chat_messages(id));
 CREATE TABLE IF NOT EXISTS chat_appeals(message TEXT PRIMARY KEY REFERENCES chat_messages(id),author TEXT NOT NULL,statement TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS chat_appeal_decisions(message TEXT PRIMARY KEY REFERENCES chat_appeals(message),reviewer TEXT NOT NULL,outcome TEXT NOT NULL CHECK(outcome IN ('upheld','reconsider')),created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS chat_send_slots(principal TEXT NOT NULL,slot TEXT NOT NULL,ticket TEXT UNIQUE NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(principal,slot));
 CREATE TABLE IF NOT EXISTS chat_cancelled_sends(ticket TEXT PRIMARY KEY,principal TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS chat_cancelled_age ON chat_cancelled_sends(created);
 CREATE TABLE IF NOT EXISTS chat_receipts(ticket TEXT PRIMARY KEY,message TEXT UNIQUE NOT NULL REFERENCES chat_messages(id));
 CREATE INDEX IF NOT EXISTS chat_room_seq ON chat_messages(room,seq);
 CREATE INDEX IF NOT EXISTS chat_author_time ON chat_messages(author,created);
 `);
  const run = (q, ...a) => db.prepare(q).run(...a),
    get = (q, ...a) => db.prepare(q).get(...a),
    all = (q, ...a) => db.prepare(q).all(...a);
  let nested = false;
  const tx = (f) => {
    if (nested) return f();
    if (inTransaction) {
      requireActive();
      return f();
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      requireActive();
      nested = true;
      const r = f();
      db.exec('COMMIT');
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    } finally {
      nested = false;
    }
  };
  const deny = () => ({ ok: false, code: 'unavailable' });
  const now = () => {
    const t = clock();
    if (!Number.isSafeInteger(t) || t < get('SELECT t FROM chat_clock WHERE singleton=1').t)
      throw Error('invalid clock');
    run('UPDATE chat_clock SET t=? WHERE singleton=1', t);
    return t;
  };
  const member = (r, p) =>
    id(r) && principal(p)
      ? get(
          'SELECT epoch,after_seq FROM chat_members WHERE room=? AND principal=? AND room NOT IN (SELECT room FROM chat_closed)',
          r,
          p,
        )
      : null;
  const owner = (r, p) =>
    member(r, p) && get('SELECT owner FROM chat_rooms WHERE id=?', r)?.owner === p;
  const latest = (r) =>
    get('SELECT coalesce(max(seq),0) AS n FROM chat_messages WHERE room=?', r).n;
  function create(p, title) {
    if (!principal(p) || !clean(title, 120)) return deny();
    return tx(() => {
      if (
        get('SELECT count(*) AS n FROM chat_rooms WHERE owner=?', p).n >= 10 ||
        get('SELECT count(*) AS n FROM chat_rooms').n >= 100
      )
        return deny();
      const r = randomUUID();
      run('INSERT INTO chat_rooms VALUES(?,?,?)', r, title.trim(), p);
      run('INSERT INTO chat_members VALUES(?,?,?,?)', r, p, randomUUID(), 0);
      return { ok: true, room: r };
    });
  }
  function invite(p, r, to) {
    if (!principal(to) || to === p) return deny();
    return tx(() => {
      if (!owner(r, p) || member(r, to)) return deny();
      const t = now();
      run('DELETE FROM chat_invites WHERE expires<=?', t);
      if (get('SELECT count(*) AS n FROM chat_invites WHERE room=?', r).n >= 50) return deny();
      const old = get('SELECT id FROM chat_invites WHERE room=? AND recipient=?', r, to);
      if (old) return { ok: true, invitation: old.id };
      const i = randomUUID();
      run('INSERT INTO chat_invites VALUES(?,?,?,?)', i, r, to, t + 86400000);
      return { ok: true, invitation: i };
    });
  }
  function invitations(p) {
    if (!principal(p)) return [];
    return tx(() => {
      const t = now();
      return all(
        'SELECT i.id,i.room,r.title,i.expires FROM chat_invites i JOIN chat_rooms r ON r.id=i.room WHERE i.recipient=? AND i.expires>? ORDER BY i.expires,i.id LIMIT 100',
        p,
        t,
      );
    });
  }
  function accept(p, i) {
    if (!principal(p) || !id(i)) return deny();
    return tx(() => {
      const t = now(),
        v = get('SELECT room FROM chat_invites WHERE id=? AND recipient=? AND expires>?', i, p, t);
      if (
        !v ||
        member(v.room, p) ||
        get('SELECT count(*) AS n FROM chat_members WHERE room=?', v.room).n >= 50
      )
        return deny();
      run('INSERT INTO chat_members VALUES(?,?,?,?)', v.room, p, randomUUID(), latest(v.room));
      run('DELETE FROM chat_invites WHERE id=?', i);
      return { ok: true, room: v.room };
    });
  }
  function decline(p, i) {
    if (!principal(p) || !id(i)) return deny();
    return tx(() =>
      run('DELETE FROM chat_invites WHERE id=? AND recipient=?', i, p).changes === 1
        ? { ok: true }
        : deny(),
    );
  }
  function remove(p, r, target) {
    if (!principal(target)) return deny();
    return tx(() => {
      if (!owner(r, p) || target === p) return deny();
      const a = run('DELETE FROM chat_members WHERE room=? AND principal=?', r, target).changes,
        b = run('DELETE FROM chat_invites WHERE room=? AND recipient=?', r, target).changes;
      return a || b ? { ok: true } : deny();
    });
  }
  function leave(p, r) {
    return tx(() => {
      if (!member(r, p) || owner(r, p)) return deny();
      run('DELETE FROM chat_members WHERE room=? AND principal=?', r, p);
      run('DELETE FROM chat_invites WHERE room=? AND recipient=?', r, p);
      return { ok: true };
    });
  }
  // Ownership is offered, never imposed. Acceptance rechecks membership generation.
  function offerTransfer(p, r, to) {
    return tx(() => {
      const m = member(r, to);
      if (!owner(r, p) || !m || p === to) return deny();
      const t = now(),
        offer = randomUUID();
      run(
        'INSERT INTO chat_transfer VALUES(?,?,?,?,?,?) ON CONFLICT(room) DO UPDATE SET offer=excluded.offer,issuer=excluded.issuer,recipient=excluded.recipient,epoch=excluded.epoch,expires=excluded.expires',
        r,
        offer,
        p,
        to,
        m.epoch,
        t + 86400000,
      );
      return { ok: true, offer };
    });
  }
  function transferOffers(p) {
    if (!principal(p)) return [];
    return tx(() => {
      const t = now();
      return all(
        'SELECT x.offer,x.room,r.title,x.issuer,x.expires FROM chat_transfer x JOIN chat_rooms r ON r.id=x.room JOIN chat_members m ON m.room=x.room AND m.principal=x.recipient AND m.epoch=x.epoch WHERE x.recipient=? AND x.expires>? AND r.owner=x.issuer ORDER BY x.expires,x.offer LIMIT 100',
        p,
        t,
      );
    });
  }
  function acceptTransfer(p, offer) {
    if (!principal(p) || !id(offer)) return deny();
    return tx(() => {
      const t = now(),
        x = get(
          'SELECT * FROM chat_transfer WHERE offer=? AND recipient=? AND expires>?',
          offer,
          p,
          t,
        );
      if (
        !x ||
        !owner(x.room, x.issuer) ||
        member(x.room, p)?.epoch !== x.epoch ||
        get('SELECT count(*) AS n FROM chat_rooms WHERE owner=?', p).n >= 10
      )
        return deny();
      run('UPDATE chat_rooms SET owner=? WHERE id=?', p, x.room);
      run('DELETE FROM chat_transfer WHERE room=?', x.room);
      run('DELETE FROM chat_invites WHERE room=?', x.room);
      return { ok: true, room: x.room };
    });
  }
  function cancelTransfer(p, r) {
    return tx(() =>
      owner(r, p) && run('DELETE FROM chat_transfer WHERE room=?', r).changes === 1
        ? { ok: true }
        : deny(),
    );
  }
  function declineTransfer(p, offer) {
    if (!principal(p) || !id(offer)) return deny();
    return tx(() =>
      run('DELETE FROM chat_transfer WHERE offer=? AND recipient=?', offer, p).changes === 1
        ? { ok: true }
        : deny(),
    );
  }
  // Keep a content-free tombstone for pagination and quotas. This is logical deletion, not secure erasure.
  function withdraw(p, r, message) {
    if (!principal(p) || !id(r) || !id(message)) return deny();
    return tx(() => {
      const row = get(
        'SELECT id FROM chat_messages WHERE room=? AND id=? AND author=?',
        r,
        message,
        p,
      );
      if (!row) return deny();
      const prior = get('SELECT kind FROM chat_redactions WHERE message=?', message);
      if (prior?.kind === 'withdrawn') return { ok: true };
      const t = now();
      run(
        "INSERT INTO chat_redactions VALUES(?,'withdrawn',?,?,NULL) ON CONFLICT(message) DO UPDATE SET kind='withdrawn',actor=excluded.actor,created=excluded.created,reason=NULL",
        message,
        p,
        t,
      );
      run("UPDATE chat_messages SET body='' WHERE id=?", message);
      return { ok: true };
    });
  }
  function moderate(p, r, message, reason) {
    if (!id(message) || !clean(reason, 500)) return deny();
    return tx(() => {
      if (!owner(r, p)) return deny();
      const m = member(r, p),
        row = get(
          'SELECT id FROM chat_messages WHERE room=? AND id=? AND seq>?',
          r,
          message,
          m.after_seq,
        );
      if (
        !row ||
        get('SELECT message FROM chat_expired WHERE message=?', message) ||
        get('SELECT kind FROM chat_redactions WHERE message=?', message)
      )
        return deny();
      const t = now();
      run("INSERT INTO chat_redactions VALUES(?,'moderated',?,?,?)", message, p, t, reason.trim());
      run("UPDATE chat_messages SET body='' WHERE id=?", message);
      return { ok: true };
    });
  }
  // Explicit closure: owner may leave without imposing responsibility on another member.
  function closeRoom(p, r, confirm) {
    if (confirm !== true) return deny();
    return tx(() => {
      if (!owner(r, p)) return deny();
      const t = now();
      run('INSERT INTO chat_closed VALUES(?,?)', r, t);
      run('DELETE FROM chat_invites WHERE room=?', r);
      run('DELETE FROM chat_transfer WHERE room=?', r);
      run('DELETE FROM chat_members WHERE room=?', r);
      return { ok: true };
    });
  }
  // Appeal is a private author statement, not automatic restoration of removed text.
  function appeal(p, r, message, statement) {
    if (!principal(p) || !id(r) || !id(message) || !clean(statement, 1000)) return deny();
    return tx(() => {
      const row = get(
        "SELECT m.id FROM chat_messages m JOIN chat_redactions x ON x.message=m.id WHERE m.room=? AND m.id=? AND m.author=? AND x.kind='moderated'",
        r,
        message,
        p,
      );
      if (!row || get('SELECT room FROM chat_closed WHERE room=?', r)) return deny();
      const t = now();
      return run(
        'INSERT OR IGNORE INTO chat_appeals VALUES(?,?,?,?)',
        message,
        p,
        statement.trim(),
        t,
      ).changes === 1
        ? { ok: true }
        : deny();
    });
  }
  function ownAppeals(p) {
    if (!principal(p)) return [];
    return tx(() =>
      all(
        'SELECT a.message,a.created,d.outcome,d.created AS decided FROM chat_appeals a LEFT JOIN chat_appeal_decisions d ON a.message=d.message WHERE a.author=? ORDER BY a.created,a.message LIMIT 100',
        p,
      ),
    );
  }
  // Trusted operator assigns a reviewer outside this store; no restoration of deleted content.
  function decideAppeal(reviewer, message, outcome) {
    if (!principal(reviewer) || !id(message) || !['upheld', 'reconsider'].includes(outcome))
      return deny();
    return tx(() => {
      const a = get(
        'SELECT a.author,x.actor,x.kind FROM chat_appeals a JOIN chat_redactions x ON x.message=a.message WHERE a.message=?',
        message,
      );
      if (!a || a.kind !== 'moderated' || reviewer === a.author || reviewer === a.actor)
        return deny();
      const t = now();
      return run(
        'INSERT OR IGNORE INTO chat_appeal_decisions VALUES(?,?,?,?)',
        message,
        reviewer,
        outcome,
        t,
      ).changes === 1
        ? { ok: true }
        : deny();
    });
  }
  // Operator-only retention pass; retain IDs and quota accounting, clear expired text.
  function expireContent() {
    return tx(() => {
      const t = now(),
        cutoff = t - 30 * 86400000;
      run('DELETE FROM chat_cancelled_sends WHERE created<=?', cutoff);
      run('DELETE FROM chat_send_slots WHERE expires<=?', t);
      const rows = all(
        "SELECT id FROM chat_messages WHERE created<=? AND body<>'' LIMIT 1000",
        cutoff,
      );
      for (const x of rows) {
        run('INSERT OR IGNORE INTO chat_expired VALUES(?)', x.id);
        run("UPDATE chat_messages SET body='' WHERE id=?", x.id);
      }
      run("UPDATE chat_appeals SET statement='' WHERE created<=? AND statement<>''", cutoff);
      run('UPDATE chat_redactions SET reason=NULL WHERE created<=? AND reason IS NOT NULL', cutoff);
      return { cleared: rows.length };
    });
  }
  function activity(p) {
    if (!principal(p)) return deny();
    return tx(() => {
      const t = now();
      const invitations = all(
        'SELECT id FROM chat_invites WHERE recipient=? AND expires>? ORDER BY id LIMIT 101',
        p,
        t,
      ).map((x) => x.id);
      if (invitations.length > 100) return deny();
      const rooms = all(
        `SELECT m.room,m.epoch,coalesce(max(x.seq),0) AS watermark FROM chat_members m LEFT JOIN chat_messages x ON x.room=m.room AND x.seq>m.after_seq AND x.author<>m.principal AND x.body<>'' AND NOT EXISTS(SELECT 1 FROM chat_redactions r WHERE r.message=x.id) AND NOT EXISTS(SELECT 1 FROM chat_expired e WHERE e.message=x.id) WHERE m.principal=? AND m.room NOT IN (SELECT room FROM chat_closed) GROUP BY m.room,m.epoch ORDER BY m.room LIMIT 101`,
        p,
      );
      if (rooms.length > 100) return deny();
      return { ok: true, invitations, rooms };
    });
  }
  function rooms(p) {
    if (!principal(p)) return [];
    return tx(() =>
      all(
        'SELECT r.id,r.title,r.owner=m.principal AS isOwner FROM chat_rooms r JOIN chat_members m ON m.room=r.id WHERE m.principal=? ORDER BY r.id LIMIT 100',
        p,
      ),
    );
  }
  function post(p, r, body, consent) {
    return tx(() => insertPost(p, r, body, consent));
  }
  function insertPost(p, r, body, consent) {
    if (consent !== true || !clean(body, 4000)) return deny();
    if (!member(r, p)) return deny();
    const t = now();
    if (
      get('SELECT count(*) AS n FROM chat_messages WHERE author=? AND created>?', p, t - 86400000)
        .n >= 100 ||
      get('SELECT count(*) AS n FROM chat_messages WHERE room=?', r).n >= 10000
    )
      return deny();
    const m = randomUUID();
    run(
      'INSERT INTO chat_messages(id,room,author,body,created) VALUES(?,?,?,?,?)',
      m,
      r,
      p,
      body.trim(),
      t,
    );
    return { ok: true, id: m };
  }
  // Session-scoped admission, principal-scoped recovery. A refresh never replaces
  // a live reference, including one with a delayed signed request in flight.
  const localScope = { slot: 'local', expires: Number.MAX_SAFE_INTEGER };
  function current(p, { slot, expires } = localScope) {
    const t = now();
    run('DELETE FROM chat_send_slots WHERE expires<=?', t);
    if (expires <= t) throw Error('expired enrollment');
    const old = get('SELECT ticket FROM chat_send_slots WHERE principal=? AND slot=?', p, slot);
    if (old) return old.ticket;
    const ticket = randomUUID();
    run('INSERT INTO chat_send_slots VALUES(?,?,?,?)', p, slot, ticket, expires);
    return ticket;
  }
  function postOnce(p, r, body, consent, ticket, scope = localScope) {
    if (!principal(p) || !id(ticket)) return deny();
    return tx(() => {
      // Do not report a recoverable mismatch when access has been lost.
      if (!member(r, p)) return deny();
      if (
        !get(
          'SELECT 1 FROM chat_send_slots WHERE principal=? AND slot=? AND ticket=? AND expires>?',
          p,
          scope.slot,
          ticket,
          now(),
        )
      )
        return { ok: false, code: 'ticket-mismatch' };
      const result = insertPost(p, r, body, consent);
      if (!result.ok) return result;
      run('INSERT INTO chat_receipts VALUES(?,?)', ticket, result.id);
      run('DELETE FROM chat_send_slots WHERE principal=? AND ticket=?', p, ticket);
      return { ...result, ticket: current(p, scope) };
    });
  }
  // A missing receipt alone cannot establish non-delivery. No rotation on lookup.
  function checkPost(p, ticket) {
    if (!principal(p) || !id(ticket)) return deny();
    return tx(() => {
      if (
        get(
          'SELECT 1 FROM chat_receipts x JOIN chat_messages m ON m.id=x.message WHERE x.ticket=? AND m.author=?',
          ticket,
          p,
        )
      )
        return { ok: true, state: 'accepted' };
      if (get('SELECT 1 FROM chat_cancelled_sends WHERE principal=? AND ticket=?', p, ticket))
        return { ok: true, state: 'cancelled' };
      if (
        get(
          'SELECT 1 FROM chat_send_slots WHERE principal=? AND ticket=? AND expires>?',
          p,
          ticket,
          now(),
        )
      )
        return { ok: true, state: 'pending' };
      return { ok: true, state: 'unknown' };
    });
  }
  // Explicit cancellation and admission serialize on the same SQLite transaction.
  function resolvePost(p, ticket) {
    if (!principal(p) || !id(ticket)) return deny();
    return tx(() => {
      const state = checkPost(p, ticket);
      if (state.state !== 'pending') return state;
      const t = now();
      run('DELETE FROM chat_cancelled_sends WHERE created<=?', t - 30 * 86400000);
      if (get('SELECT count(*) n FROM chat_cancelled_sends WHERE principal=?', p).n >= 1000)
        return deny();
      run('DELETE FROM chat_send_slots WHERE principal=? AND ticket=?', p, ticket);
      run('INSERT INTO chat_cancelled_sends VALUES(?,?,?)', ticket, p, t);
      return { ok: true, state: 'cancelled' };
    });
  }
  // One signed fetch. No message text or signing material is kept in receipts.
  function overview(p, scope = localScope) {
    if (!principal(p)) return deny();
    return tx(() => {
      const recent = all(
        'SELECT m.created,x.ticket FROM chat_receipts x JOIN chat_messages m ON m.id=x.message WHERE m.author=? ORDER BY m.seq DESC LIMIT 5',
        p,
      );
      return {
        ok: true,
        groups: rooms(p),
        invitations: invitations(p),
        offers: transferOffers(p),
        appeals: ownAppeals(p),
        last: recent[0] ?? null,
        recent,
        ticket: current(p, scope),
      };
    });
  }
  // Operator-only, never part of the participant operation allowlist.
  function pendingAppeals(reviewer) {
    if (!principal(reviewer)) return [];
    return tx(() =>
      all(
        `SELECT a.message,a.created,a.statement,x.reason FROM chat_appeals a
    JOIN chat_redactions x ON a.message=x.message LEFT JOIN chat_appeal_decisions d ON d.message=a.message
    WHERE d.message IS NULL AND x.kind='moderated' AND a.author<>? AND x.actor<>?
    AND a.statement<>'' ORDER BY a.created,a.message LIMIT 100`,
        reviewer,
        reviewer,
      ),
    );
  }
  function read(p, r, cursor = null, limit = 50) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return deny();
    return tx(() => {
      const m = member(r, p);
      if (!m) return deny();
      let after = m.after_seq;
      if (cursor !== null) {
        if (
          typeof cursor !== 'object' ||
          cursor.room !== r ||
          cursor.epoch !== m.epoch ||
          !id(cursor.last)
        )
          return deny();
        const row = get(
          'SELECT seq FROM chat_messages WHERE room=? AND id=? AND seq>?',
          r,
          cursor.last,
          m.after_seq,
        );
        if (!row) return deny();
        after = row.seq;
      }
      const rows = all(
        "SELECT m.seq,m.id,m.author,m.body,m.created,coalesce(x.kind,CASE WHEN e.message IS NOT NULL THEN 'expired' END) AS redaction FROM chat_messages m LEFT JOIN chat_redactions x ON x.message=m.id LEFT JOIN chat_expired e ON e.message=m.id WHERE m.room=? AND m.seq>? ORDER BY m.seq LIMIT ?",
        r,
        after,
        limit + 1,
      );
      const more = rows.length > limit,
        items = rows.slice(0, limit).map(({ seq, redaction, ...v }) => {
          if (!redaction) return { ...v, mine: v.author === p };
          const hidden = { id: v.id, created: v.created, state: redaction };
          if (redaction === 'moderated' && v.author === p) {
            hidden.canAppeal = !get('SELECT message FROM chat_appeals WHERE message=?', v.id);
          }
          return hidden;
        });
      return {
        ok: true,
        isOwner: !!owner(r, p),
        items,
        next: more ? { room: r, epoch: m.epoch, last: items.at(-1).id } : null,
      };
    });
  }
  return Object.freeze({
    overview,
    postOnce,
    resolvePost,
    checkPost,
    pendingAppeals,
    create,
    invite,
    invitations,
    accept,
    decline,
    remove,
    leave,
    rooms,
    activity,
    post,
    read,
    offerTransfer,
    transferOffers,
    acceptTransfer,
    cancelTransfer,
    declineTransfer,
    withdraw,
    moderate,
    closeRoom,
    appeal,
    ownAppeals,
    decideAppeal,
    expireContent,
  });
}
