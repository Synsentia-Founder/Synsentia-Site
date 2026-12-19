// Local, connection-scoped observation. Only the fact of a group write is kept.
// Session accounting has its own event. Clock ticks alone are not group changes.
export function watchGroupWrites(db, journal) {
  db.exec('CREATE TEMP TABLE group_write_seen (id INTEGER PRIMARY KEY)');
  const tables = db
    .prepare(
      "SELECT name FROM main.sqlite_schema WHERE type='table' AND name GLOB 'chat_*' AND name <> 'chat_clock'",
    )
    .all();
  for (const { name } of tables) {
    if (!/^chat_[a-z_]+$/.test(name)) throw Error('unexpected group table');
    for (const action of ['INSERT', 'UPDATE', 'DELETE']) {
      db.exec(`CREATE TEMP TRIGGER watch_${name}_${action} AFTER ${action} ON main."${name}"
        BEGIN INSERT INTO group_write_seen SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM group_write_seen); END`);
    }
  }
  const changed = db.prepare('SELECT 1 FROM group_write_seen');
  return (kind, apply, at) => {
    // The surrounding registry or operator transaction owns commit and rollback.
    db.exec('SAVEPOINT group_action');
    const result = apply();
    if (result?.ok === false) {
      // A denied operation may have attempted incidental cleanup. Preserve the
      // outer attempt charge, but leave no partially applied group changes.
      db.exec('ROLLBACK TO group_action');
    } else if (changed.get()) {
      if (!kind) throw Error('unclassified group write');
      journal.capture(kind, at ?? db.prepare('SELECT t FROM chat_clock WHERE singleton=1').get().t);
      db.exec('DELETE FROM group_write_seen');
    }
    db.exec('RELEASE group_action');
    return result;
  };
}
