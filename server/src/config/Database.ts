import { DatabaseSync, StatementSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

type Param = null | number | bigint | string | Uint8Array;

/** Приводить значення до типів, які приймає SQLite (boolean → 0/1, undefined → null). */
function normalize(v: unknown): Param {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v as Param;
}

/**
 * Обгортка над підготовленим запитом вбудованого модуля node:sqlite.
 * Для іменованих параметрів (@name) передає лише ті ключі об'єкта, що є в SQL.
 */
export class Statement {
  private names: Set<string> | null;
  constructor(private stmt: StatementSync, sql: string) {
    const found = sql.match(/@\w+/g);
    this.names = found ? new Set(found.map(n => n.slice(1))) : null;
  }
  private args(params: unknown[]): Param[] | [Record<string, Param>] {
    if (params.length === 1 && params[0] && typeof params[0] === 'object' && !(params[0] instanceof Uint8Array)) {
      const obj = params[0] as Record<string, unknown>;
      const out: Record<string, Param> = {};
      for (const k of Object.keys(obj)) if (!this.names || this.names.has(k)) out[k] = normalize(obj[k]);
      return [out];
    }
    return params.map(normalize);
  }
  run(...params: unknown[]) {
    const r = this.stmt.run(...(this.args(params) as Param[]));
    return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
  }
  get(...params: unknown[]): unknown { return this.stmt.get(...(this.args(params) as Param[])); }
  all(...params: unknown[]): unknown[] { return this.stmt.all(...(this.args(params) as Param[])); }
}

/** З'єднання з БД: prepare / exec / transaction. */
export class SqliteConnection {
  private db: DatabaseSync;
  private depth = 0;
  constructor(filePath: string) { this.db = new DatabaseSync(filePath); }
  prepare(sql: string): Statement { return new Statement(this.db.prepare(sql), sql); }
  exec(sql: string): void { this.db.exec(sql); }
  /** Повертає функцію, що виконує fn в одній транзакції (з відкатом при помилці). */
  transaction<T>(fn: () => T): () => T {
    return () => {
      if (this.depth > 0) return fn(); // вкладений виклик — у межах зовнішньої транзакції
      this.db.exec('BEGIN');
      this.depth++;
      try { const r = fn(); this.db.exec('COMMIT'); return r; }
      catch (e) { this.db.exec('ROLLBACK'); throw e; }
      finally { this.depth--; }
    };
  }
  close(): void { this.db.close(); }
}

/**
 * GoF: Singleton.
 * Єдине підключення до SQLite на весь процес. Конструктор приватний,
 * доступ лише через Database.getInstance().
 * Використано вбудований модуль Node.js node:sqlite — не потребує компіляції.
 */
export class Database {
  private static instance: Database | null = null;
  public readonly connection: SqliteConnection;

  private constructor(filePath: string) {
    if (filePath !== ':memory:') fs.mkdirSync(path.dirname(filePath), { recursive: true });
    this.connection = new SqliteConnection(filePath);
    this.connection.exec('PRAGMA journal_mode = WAL');
    this.connection.exec('PRAGMA foreign_keys = ON');
    const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf-8');
    this.connection.exec(schema);
  }

  static getInstance(filePath = process.env.DB_PATH ?? path.join(__dirname, '..', '..', 'data', 'food.db')): Database {
    if (!Database.instance) Database.instance = new Database(filePath);
    return Database.instance;
  }

  /** Лише для тестів: скинути екземпляр. */
  static resetForTests(): void {
    Database.instance?.connection.close();
    Database.instance = null;
  }
}
