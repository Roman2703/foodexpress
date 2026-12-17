CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER','ADMIN')),
  phone         TEXT,
  address       TEXT,
  lat           REAL,
  lng           REAL,
  loyalty_card  TEXT NOT NULL DEFAULT 'STANDARD' CHECK (loyalty_card IN ('STANDARD','PREMIUM')),
  bonus_points  INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS restaurants (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  name              TEXT NOT NULL,
  description       TEXT,
  cuisine           TEXT NOT NULL,
  image             TEXT,
  address           TEXT NOT NULL,
  lat               REAL NOT NULL,
  lng               REAL NOT NULL,
  delivery_time_min INTEGER NOT NULL DEFAULT 40,
  is_active         INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS dishes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  category      TEXT,
  price         REAL NOT NULL CHECK (price >= 0),
  image         TEXT,
  is_available  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL REFERENCES users(id),
  restaurant_id    INTEGER NOT NULL REFERENCES restaurants(id),
  status           TEXT NOT NULL,
  delivery_type    TEXT NOT NULL CHECK (delivery_type IN ('STANDARD','EXPRESS','PICKUP')),
  payment_method   TEXT NOT NULL CHECK (payment_method IN ('ONLINE','CASH')),
  payment_status   TEXT NOT NULL DEFAULT 'PENDING',
  payment_tx       TEXT,
  subtotal         REAL NOT NULL,
  delivery_fee     REAL NOT NULL,
  discount         REAL NOT NULL DEFAULT 0,
  bonus_used       INTEGER NOT NULL DEFAULT 0,
  bonus_earned     INTEGER NOT NULL DEFAULT 0,
  total            REAL NOT NULL,
  address          TEXT,
  lat              REAL,
  lng              REAL,
  comment          TEXT,
  eta_minutes      INTEGER,
  courier_started_at TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id  INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  dish_id   INTEGER NOT NULL REFERENCES dishes(id),
  name      TEXT NOT NULL,
  price     REAL NOT NULL,
  quantity  INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     TEXT NOT NULL,
  changed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  order_id      INTEGER REFERENCES orders(id),
  rating        INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, order_id)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, restaurant_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  title      TEXT NOT NULL,
  message    TEXT NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
