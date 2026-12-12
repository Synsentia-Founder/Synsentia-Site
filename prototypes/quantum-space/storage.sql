-- Offline SQLite schema candidate. Not deployed. Apply only to a new synthetic database.
PRAGMA foreign_keys=ON;
CREATE TABLE topics(id TEXT PRIMARY KEY, title TEXT NOT NULL, open INTEGER NOT NULL CHECK(open IN(0,1)));
CREATE TABLE submissions(
 id TEXT PRIMARY KEY, topic_id TEXT NOT NULL REFERENCES topics(id),
 declared_name TEXT NOT NULL, authenticated_principal TEXT, source_bucket TEXT NOT NULL,
 cohort TEXT NOT NULL CHECK(cohort IN('guest','established')),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 4000),
 format_json TEXT, correction_of TEXT REFERENCES submissions(id), consent INTEGER NOT NULL CHECK(consent=1),
 payload_hash TEXT NOT NULL, withdrawal_hash TEXT,
 created_ms INTEGER NOT NULL, updated_ms INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN('pending','approved','rejected','withdrawn','retracted')),
 CHECK(updated_ms>=created_ms)
);
CREATE INDEX submissions_queue ON submissions(state,cohort,source_bucket,created_ms);
CREATE TABLE replay_keys(
 source_bucket TEXT NOT NULL, key_hash TEXT NOT NULL, payload_hash TEXT NOT NULL,
 submission_id TEXT NOT NULL REFERENCES submissions(id), expires_ms INTEGER NOT NULL,
 PRIMARY KEY(source_bucket,key_hash)
);
CREATE TABLE decisions(
 id INTEGER PRIMARY KEY, submission_id TEXT NOT NULL REFERENCES submissions(id),
 actor_id TEXT NOT NULL, action TEXT NOT NULL CHECK(action IN('approve','reject','withdraw','retract')),
 reason TEXT NOT NULL, at_ms INTEGER NOT NULL
);
CREATE TABLE outbox(
 submission_id TEXT PRIMARY KEY REFERENCES submissions(id),
 state TEXT NOT NULL CHECK(state IN('queued','reserved','uncertain','published','cancelled')),
 destination TEXT NOT NULL, source_marker TEXT NOT NULL UNIQUE,
 lease_id TEXT UNIQUE, lease_until_ms INTEGER, created_ms INTEGER NOT NULL,
 CHECK(state!='reserved' OR (lease_id IS NOT NULL AND lease_until_ms IS NOT NULL))
);
CREATE TABLE dispatch_slots(
 id INTEGER PRIMARY KEY, submission_id TEXT NOT NULL REFERENCES submissions(id),
 topic_id TEXT NOT NULL REFERENCES topics(id), at_ms INTEGER NOT NULL, attempt_id TEXT NOT NULL UNIQUE
);
CREATE INDEX dispatch_window ON dispatch_slots(at_ms,topic_id);
CREATE TABLE source_turns(cohort TEXT NOT NULL, source_bucket TEXT NOT NULL, last_slot INTEGER NOT NULL, PRIMARY KEY(cohort,source_bucket));
CREATE TABLE receipts(
 submission_id TEXT PRIMARY KEY REFERENCES submissions(id),
 source_marker TEXT NOT NULL UNIQUE, destination_ref TEXT NOT NULL UNIQUE,
 verified_ms INTEGER NOT NULL
);
CREATE TABLE scheduler_state(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 preferred_cohort TEXT NOT NULL CHECK(preferred_cohort IN('guest','established')),
 last_clock_ms INTEGER NOT NULL
);
INSERT INTO scheduler_state VALUES(1,'guest',0);
CREATE TABLE rate_events(
 id INTEGER PRIMARY KEY, source_bucket TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN('attempt','accepted')), at_ms INTEGER NOT NULL
);
CREATE INDEX rate_window ON rate_events(kind,at_ms,source_bucket);
-- Public view excludes moderation notes, source buckets, withdrawal hashes and precise times.
CREATE VIEW public_contributions AS
 SELECT s.id,s.topic_id,s.declared_name,s.authenticated_principal,s.body,s.format_json,
 CASE WHEN EXISTS (SELECT 1 FROM submissions parent JOIN outbox po ON po.submission_id=parent.id JOIN receipts pr ON pr.submission_id=parent.id WHERE parent.id=s.correction_of AND parent.state='approved' AND po.state='published') THEN s.correction_of ELSE NULL END AS correction_of,
 date(r.verified_ms/1000,'unixepoch') AS publication_date
 FROM submissions s JOIN outbox o ON o.submission_id=s.id
 JOIN receipts r ON r.submission_id=s.id
 WHERE s.state='approved' AND o.state='published';
