# 🛵 FoodExpress — сервіс доставки їжі

Курсова робота з дисципліни «Документування програмного забезпечення та шаблони проєктування», **Проєкт 8 — Сервіс доставки їжі**.

Веб-додаток для замовлення та доставки їжі з ресторанів і кафе. Клієнт обирає страви з меню, оформлює замовлення (стандартна / експрес-доставка / самовивіз), оплачує онлайн або готівкою й відстежує кур'єра на карті. Адміністратор керує закладами, меню, замовленнями, картками лояльності та налаштуваннями.

## Можливості

| Розділ | Функції |
|---|---|
| Каталог | Заклади і меню, фільтри за кухнею, середнім чеком і часом доставки, пошук, сортування, рейтинги та відгуки |
| Замовлення та оплата | Кошик, три способи доставки, оплата онлайн (тестовий платіжний шлюз) або готівкою, списання бонусів |
| Кабінет | Історія замовлень, **повторне замовлення в 1 клік**, улюблені заклади, профіль, відгуки |
| Лояльність | Бонусні бали (% від суми), знижка для постійних клієнтів, **преміум-картка з безкоштовною доставкою** |
| Відстеження | Карта з маршрутом кур'єра, таймлайн статусів, сповіщення: прийняте → готується → доставляється → доставлено |
| Адмін-панель | Звіти, керування замовленнями, закладами та меню, клієнтами, картками, тарифами доставки, розсилка акцій |

## Технології

- **Backend:** Node.js 22.5+ (рекомендовано 24 LTS), TypeScript, Express 5, SQLite (вбудований модуль `node:sqlite`, без компіляції), JWT, bcryptjs
- **Frontend:** React 19, React Router 7, Vite, TypeScript, чистий CSS
- **Тести:** вбудований `node:test` (запуск через `tsx`)

## Шаблони проєктування (GoF)

| Патерн | Де | Навіщо |
|---|---|---|
| Singleton | `config/Database.ts`, `patterns/events/EventBus.ts` | Одне підключення до БД і одна шина подій |
| Factory Method | `DeliveryStrategyFactory`, `PaymentProcessorFactory` | Створення стратегії доставки чи оплати за типом |
| Strategy | `patterns/delivery`, `patterns/payment` | Різні правила вартості доставки та способи оплати |
| Decorator | `patterns/pricing/PriceCalculator.ts` | Комбінування правил лояльності: преміум, постійний клієнт, бонуси |
| State | `patterns/order/OrderState.ts` | Життєвий цикл замовлення та дозволені переходи |
| Builder | `patterns/order/OrderBuilder.ts` | Покрокове складання замовлення з валідацією |
| Prototype | `patterns/order/OrderPrototype.ts` | Повторне замовлення в 1 клік через клонування |
| Observer | `EventBus`, `services/observers.ts` | Сповіщення, нарахування бонусів, SSE-оновлення в браузері |
| Chain of Responsibility | `patterns/validation` | Ланцюжок перевірок замовлення |
| Adapter | `OnlinePaymentAdapter`, `LegacyGeoRouteAdapter` | Підключення сторонніх API (платежі, маршрути) |
| Facade | `services/CheckoutFacade.ts` | Один метод `placeOrder()` над усіма підсистемами |

Також застосовано шарову архітектуру (controllers → services → repositories), DI через Composition Root (`container.ts`), принципи SOLID і GRASP (Controller, Information Expert, Pure Fabrication, Low Coupling).

## Запуск

### 1. Встановіть інструменти
- [Node.js](https://nodejs.org/) версії 22.5 або новішої (рекомендовано 24 LTS). Перевірка: `node -v`
- [Git](https://git-scm.com/) (для клонування)

### 2. Отримайте код
```bash
git clone https://github.com/Roman2703/foodexpress.git
cd foodexpress
```

### 3. Встановіть залежності
```bash
npm run install:all
```
(те саме, що `cd server && npm install`, а потім `cd client && npm install`)

### 4. Запустіть у режимі розробки (два термінали)
```bash
# термінал 1 — API на http://localhost:4000
cd server
npm run dev

# термінал 2 — веб-інтерфейс на http://localhost:5173
cd client
npm run dev
```
Відкрийте **http://localhost:5173**. Під час першого запуску база `server/data/food.db` створюється й заповнюється демонстраційними даними автоматично.

### Альтернатива: один процес (продакшн-збірка)
```bash
npm run build   # збирає клієнт у client/dist
npm start       # сервер віддає і API, і інтерфейс на http://localhost:4000
```

### Демо-акаунти
| Роль | E-mail | Пароль |
|---|---|---|
| Клієнт | demo@food.ua | demo123 |
| Клієнт з преміум-карткою | premium@food.ua | demo123 |
| Адміністратор | admin@food.ua | admin123 |

Тестова картка для онлайн-оплати: `4242 4242 4242 4242`. Картка, що закінчується на `0000`, імітує відмову банку.

### Корисні команди
```bash
cd server
npm test        # модульні тести патернів (11 тестів)
npm run seed    # очистити й наново заповнити базу даних
npm run build   # перевірка типів і компіляція TypeScript
```

Змінні середовища (необов'язково): `PORT` (за замовчуванням 4000), `DB_PATH`, `JWT_SECRET`.

### Як побачити рух кур'єра
1. Увійдіть як клієнт і оформіть замовлення.
2. В іншому браузері (або інкогніто) увійдіть як адміністратор → «Замовлення» → двічі натисніть «Далі →» (Готується → Доставляється).
3. На сторінці замовлення клієнта статус оновиться миттєво (SSE), а кур'єр за ~2 хвилини проїде маршрутом на карті.

## Структура проєкту
```
foodexpress/
├── server/
│   ├── src/
│   │   ├── config/Database.ts        # Singleton-підключення до SQLite (node:sqlite)
│   │   ├── db/schema.sql, seed.ts    # схема БД і демо-дані
│   │   ├── domain/types.ts           # доменні типи
│   │   ├── patterns/                 # GoF-патерни
│   │   │   ├── delivery/  payment/  pricing/  order/
│   │   │   ├── events/  validation/  tracking/
│   │   ├── repositories/             # доступ до даних (SQL)
│   │   ├── services/                 # бізнес-логіка, Facade, Observers
│   │   ├── controllers/routes.ts     # REST API
│   │   ├── middleware/auth.ts        # JWT, ролі, обробка помилок
│   │   ├── container.ts              # Composition Root (DI)
│   │   └── app.ts, server.ts
│   └── tests/patterns.test.ts
└── client/
    └── src/
        ├── api/client.ts             # HTTP-клієнт
        ├── context/                  # AuthContext, CartContext
        ├── components/               # Header, RestaurantCard, CourierMap
        └── pages/                    # сторінки клієнта і admin/
```

## REST API (основне)
| Метод | Шлях | Опис |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Реєстрація / вхід (JWT) |
| GET | `/api/restaurants?cuisine=&maxPrice=&maxTime=&q=&sort=` | Каталог із фільтрами |
| GET | `/api/restaurants/:id` | Заклад, меню, відгуки |
| POST | `/api/orders/quote` | Попередній розрахунок вартості |
| POST | `/api/orders` | Оформлення замовлення |
| GET | `/api/orders`, `/api/orders/:id` | Історія і деталі |
| POST | `/api/orders/:id/reorder` | Повторити в 1 клік |
| POST | `/api/orders/:id/cancel`, `/review` | Скасування, відгук |
| GET | `/api/orders/:id/tracking`, `/stream` | Маршрут кур'єра, SSE-статуси |
| GET/POST | `/api/me/*` | Профіль, лояльність, улюблені, сповіщення |
| * | `/api/admin/*` | Адмін-панель (лише роль ADMIN) |

> Під час запуску Node.js може вивести `ExperimentalWarning: SQLite is an experimental feature` — це лише попередження про вбудований модуль, на роботу воно не впливає.
