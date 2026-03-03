// ---------------------------------------------------------------------------
// Message Store – switchable between in-memory and SQLite
// Set env  STORE=sqlite  to use SQLite (file: ./chat.db)
// Default: in-memory
// ---------------------------------------------------------------------------

const MAX_MESSAGES = 200;

// ── In-Memory Store ────────────────────────────────────────────────────────
class MemoryStore {
  constructor() {
    /** @type {Map<string, Array>} */
    this.rooms = new Map();
  }

  addMessage(roomId, msg) {
    if (!this.rooms.has(roomId)) this.rooms.set(roomId, []);
    const list = this.rooms.get(roomId);
    list.push(msg);
    if (list.length > MAX_MESSAGES) list.shift();
  }

  getMessages(roomId) {
    return this.rooms.get(roomId) ?? [];
  }
}

// ── SQLite Store ───────────────────────────────────────────────────────────
class SqliteStore {
  constructor() {
    // dynamic import handled in init()
    this.db = null;
  }

  async init() {
    const Database = (await import("better-sqlite3")).default;
    this.db = new Database(process.env.SQLITE_PATH || "./chat.db");
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        room_id   TEXT    NOT NULL,
        type      TEXT    NOT NULL DEFAULT 'message',
        user_id   TEXT,
        user_name TEXT,
        text      TEXT,
        ts        TEXT    NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_room ON messages(room_id, id);
    `);
    this._insert = this.db.prepare(
      `INSERT INTO messages (room_id, type, user_id, user_name, text, ts) VALUES (?, ?, ?, ?, ?, ?)`
    );
    this._select = this.db.prepare(
      `SELECT * FROM (
         SELECT type, user_id AS "userId", user_name AS "userName", text, ts
         FROM messages WHERE room_id = ? ORDER BY id DESC LIMIT ?
       ) sub ORDER BY rowid`
    );
  }

  addMessage(roomId, msg) {
    this._insert.run(roomId, msg.type, msg.userId ?? null, msg.userName ?? null, msg.text ?? null, msg.ts);
  }

  getMessages(roomId) {
    return this._select.all(roomId, MAX_MESSAGES);
  }
}

// ── Factory ────────────────────────────────────────────────────────────────
export async function createStore() {
  if (process.env.STORE === "sqlite") {
    const store = new SqliteStore();
    await store.init();
    console.log("[store] Using SQLite");
    return store;
  }
  console.log("[store] Using in-memory");
  return new MemoryStore();
}
