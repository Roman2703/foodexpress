import BetterSqlite3 from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

/**
 * GoF: Singleton.
 * Єдине підключення до SQLite на весь процес. Конструктор приватний,
 * доступ лише через Database.getInstance().
 */
export class Database {
  private static instance: Database | null = null;
  public readonly connection: BetterSqlite3.Database;

  private constructor(filePath: string) {
    if (filePath !== ':memory:') fs.mkdirSync(path.dirname(filePath), { recursive: true });
    this.connection = new BetterSqlite3(filePath);
    this.connection.pragma('journal_mode = WAL');
    this.connection.pragma('foreign_keys = ON');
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
