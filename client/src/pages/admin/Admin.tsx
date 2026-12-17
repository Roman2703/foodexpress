import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { api, DELIVERY_LABELS, fmtDate, money, STATUS_LABELS } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Restaurant } from '../../components/RestaurantCard';

export default function Admin() {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN') return <Navigate to="/login?next=/admin" />;
  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <div className="small" style={{ padding: '0 14px 12px', color: '#888', textTransform: 'uppercase', letterSpacing: '.06em' }}>Адміністрування</div>
        <NavLink to="/admin" end>📊 Звіти</NavLink>
        <NavLink to="/admin/orders">📦 Замовлення</NavLink>
        <NavLink to="/admin/restaurants">🍽️ Заклади і меню</NavLink>
        <NavLink to="/admin/users">👥 Клієнти</NavLink>
        <NavLink to="/admin/settings">⚙️ Налаштування</NavLink>
      </aside>
      <main className="admin-main">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="restaurants" element={<AdminRestaurants />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="settings" element={<AdminSettings />} />
        </Routes>
      </main>
    </div>
  );
}

function Dashboard() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api('/admin/reports').then(setD); }, []);
  if (!d) return null;
  const maxOrders = Math.max(1, ...d.topRestaurants.map((r: any) => r.orders));
  return (
    <div className="stack">
      <h1>Звіти</h1>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="card stat"><div className="muted small">Замовлень</div><div className="v">{d.summary.orders}</div></div>
        <div className="card stat"><div className="muted small">Виручка (доставлені)</div><div className="v">{money(d.summary.revenue)}</div></div>
        <div className="card stat"><div className="muted small">Середній чек</div><div className="v">{money(d.summary.avg_check)}</div></div>
        <div className="card stat"><div className="muted small">Клієнтів</div><div className="v">{d.summary.customers}</div></div>
      </div>
      <div className="grid grid-2">
        <div className="card">
          <h2>Популярні заклади</h2>
          {d.topRestaurants.map((r: any) => (
            <div className="bar-row" key={r.name}><span>{r.name}</span><div className="bar" style={{ width: `${(r.orders / maxOrders) * 100}%` }} /><span className="small muted">{r.orders} · {money(r.revenue)}</span></div>
          ))}
        </div>
        <div className="card">
          <h2>Статуси та доставка</h2>
          {d.byStatus.map((s: any) => <div className="summary-line" key={s.status}><span className={`status ${s.status}`}>{STATUS_LABELS[s.status]}</span><b>{s.count}</b></div>)}
          <hr style={{ border: 0, borderTop: '1px solid var(--line)' }} />
          {d.byDeliveryType.map((s: any) => <div className="summary-line" key={s.delivery_type}><span>{DELIVERY_LABELS[s.delivery_type]}</span><b>{s.count}</b></div>)}
        </div>
      </div>
    </div>
  );
}

function AdminOrders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const load = () => api(`/admin/orders${status ? `?status=${status}` : ''}`).then(setOrders);
  useEffect(() => { load(); }, [status]);
  const act = async (id: number, action: 'advance' | 'cancel') => {
    try { setErr(''); await api(`/admin/orders/${id}/${action}`, { method: 'POST' }); load(); } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="stack">
      <div className="row between"><h1>Замовлення</h1>
        <select value={status} onChange={e => setStatus(e.target.value)} style={{ width: 220 }}>
          <option value="">Усі статуси</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {err && <div className="error">{err}</div>}
      <div className="card" style={{ padding: 0 }}>
        <table>
          <thead><tr><th>#</th><th>Клієнт</th><th>Заклад</th><th>Склад</th><th>Доставка</th><th>Сума</th><th>Статус</th><th>Дії</th></tr></thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.id}>
                <td><b>{o.id}</b><div className="small muted">{fmtDate(o.created_at)}</div></td>
                <td>{o.user_name}</td><td>{o.restaurant_name}</td>
                <td className="small">{o.items.map((i: any) => `${i.name}×${i.quantity}`).join(', ')}</td>
                <td>{DELIVERY_LABELS[o.delivery_type]}</td><td><b>{money(o.total)}</b></td>
                <td><span className={`status ${o.status}`}>{STATUS_LABELS[o.status]}</span></td>
                <td>
                  {!['DELIVERED', 'CANCELLED'].includes(o.status) && <div className="row" style={{ gap: 6 }}>
                    <button className="btn small" onClick={() => act(o.id, 'advance')}>Далі →</button>
                    {['ACCEPTED', 'PREPARING'].includes(o.status) && <button className="btn danger small" onClick={() => act(o.id, 'cancel')}>✕</button>}
                  </div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const emptyRest = { name: '', cuisine: '', description: '', address: '', image: '🍽️', delivery_time_min: 40, lat: 49.8397, lng: 24.0297 };
const emptyDish = { name: '', category: '', description: '', price: '', image: '🍽️' };

function AdminRestaurants() {
  const [list, setList] = useState<Restaurant[]>([]);
  const [sel, setSel] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<any[]>([]);
  const [rf, setRf] = useState<any>(emptyRest);
  const [df, setDf] = useState<any>(emptyDish);
  const [err, setErr] = useState('');
  const load = () => api<Restaurant[]>('/admin/restaurants').then(setList);
  const loadDishes = (r: Restaurant) => api(`/admin/restaurants/${r.id}/dishes`).then(setDishes);
  useEffect(() => { load(); }, []);
  const wrap = (fn: () => Promise<unknown>) => async () => { try { setErr(''); await fn(); } catch (e: any) { setErr(e.message); } };

  const addRest = wrap(async () => { await api('/admin/restaurants', { body: rf }); setRf(emptyRest); load(); });
  const toggleRest = (r: Restaurant) => wrap(async () => { await api(`/admin/restaurants/${r.id}`, { method: 'PUT', body: { is_active: r.is_active ? 0 : 1 } }); load(); })();
  const addDish = wrap(async () => { await api(`/admin/restaurants/${sel!.id}/dishes`, { body: df }); setDf(emptyDish); loadDishes(sel!); });
  const toggleDish = (d: any) => wrap(async () => { await api(`/admin/dishes/${d.id}`, { method: 'PUT', body: { is_available: d.is_available ? 0 : 1 } }); loadDishes(sel!); })();

  return (
    <div className="stack">
      <h1>Заклади і меню</h1>
      {err && <div className="error">{err}</div>}
      <div className="card">
        <h3>Новий заклад</h3>
        <div className="grid" style={{ gridTemplateColumns: '2fr 1fr 2fr 80px 100px auto', alignItems: 'end' }}>
          <div><label>Назва</label><input value={rf.name} onChange={e => setRf({ ...rf, name: e.target.value })} /></div>
          <div><label>Кухня</label><input value={rf.cuisine} onChange={e => setRf({ ...rf, cuisine: e.target.value })} /></div>
          <div><label>Адреса</label><input value={rf.address} onChange={e => setRf({ ...rf, address: e.target.value })} /></div>
          <div><label>Іконка</label><input value={rf.image} onChange={e => setRf({ ...rf, image: e.target.value })} /></div>
          <div><label>Час, хв</label><input type="number" value={rf.delivery_time_min} onChange={e => setRf({ ...rf, delivery_time_min: e.target.value })} /></div>
          <button className="btn" onClick={addRest}>Додати</button>
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1.4fr', alignItems: 'start' }}>
        <div className="card" style={{ padding: 0 }}>
          <table><tbody>
            {list.map(r => (
              <tr key={r.id} style={{ background: sel?.id === r.id ? 'var(--accent-soft)' : undefined, opacity: r.is_active ? 1 : .5 }}>
                <td style={{ fontSize: 24 }}>{r.image}</td>
                <td><b>{r.name}</b><div className="small muted">{r.cuisine} · ★ {r.rating ?? '—'}</div></td>
                <td><div className="row" style={{ gap: 6 }}>
                  <button className="btn secondary small" onClick={() => { setSel(r); loadDishes(r); }}>Меню</button>
                  <button className="btn ghost small" onClick={() => toggleRest(r)}>{r.is_active ? 'Вимкнути' : 'Увімкнути'}</button>
                </div></td>
              </tr>
            ))}
          </tbody></table>
        </div>
        <div className="card">
          {!sel ? <p className="muted">Оберіть заклад, щоб редагувати меню</p> : (
            <>
              <h2>Меню: {sel.name}</h2>
              {dishes.map(d => (
                <div className="dish" key={d.id} style={{ opacity: d.is_available ? 1 : .45 }}>
                  <div className="dish-img" style={{ width: 44, height: 44, fontSize: 24 }}>{d.image}</div>
                  <div className="dish-info"><b>{d.name}</b><div className="small muted">{d.category}</div></div>
                  <div className="dish-price">{money(d.price)}</div>
                  <button className="btn ghost small" onClick={() => toggleDish(d)}>{d.is_available ? 'Приховати' : 'Показати'}</button>
                </div>
              ))}
              <div className="grid" style={{ gridTemplateColumns: '2fr 1.2fr 90px 70px auto', alignItems: 'end', marginTop: 14 }}>
                <div><label>Страва</label><input value={df.name} onChange={e => setDf({ ...df, name: e.target.value })} /></div>
                <div><label>Категорія</label><input value={df.category} onChange={e => setDf({ ...df, category: e.target.value })} /></div>
                <div><label>Ціна</label><input type="number" value={df.price} onChange={e => setDf({ ...df, price: e.target.value })} /></div>
                <div><label>Іконка</label><input value={df.image} onChange={e => setDf({ ...df, image: e.target.value })} /></div>
                <button className="btn" onClick={addDish}>+</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const load = () => api('/admin/users').then(setUsers);
  useEffect(() => { load(); }, []);
  const setCard = async (id: number, card: string) => { await api(`/admin/users/${id}/card`, { method: 'PUT', body: { card } }); load(); };
  return (
    <div className="stack">
      <h1>Клієнти та картки лояльності</h1>
      <div className="card" style={{ padding: 0 }}>
        <table>
          <thead><tr><th>#</th><th>Ім'я</th><th>E-mail</th><th>Роль</th><th>Доставлено</th><th>Бонуси</th><th>Картка</th></tr></thead>
          <tbody>{users.map(u => (
            <tr key={u.id}>
              <td>{u.id}</td><td><b>{u.name}</b><div className="small muted">{u.phone}</div></td><td>{u.email}</td>
              <td>{u.role === 'ADMIN' ? 'Адмін' : 'Клієнт'}</td><td>{u.delivered_orders}</td><td>{u.bonus_points}</td>
              <td>{u.role === 'CUSTOMER' && (
                <select value={u.loyalty_card} onChange={e => setCard(u.id, e.target.value)} style={{ width: 150 }}>
                  <option value="STANDARD">Стандартна</option><option value="PREMIUM">👑 Преміум</option>
                </select>)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

const SETTINGS_LABELS: Record<string, string> = {
  standardFee: 'Вартість стандартної доставки, ₴', expressFee: 'Вартість експрес-доставки, ₴',
  freeDeliveryThreshold: 'Безкоштовна стандартна доставка від, ₴', minOrderAmount: 'Мінімальна сума замовлення, ₴',
  bonusPercent: 'Нарахування бонусів, % від суми', regularCustomerOrders: 'Постійний клієнт після N доставлених замовлень',
  regularDiscountPercent: 'Знижка постійного клієнта, %', maxBonusShare: 'Макс. частка оплати бонусами (0–1)',
};

function AdminSettings() {
  const [s, setS] = useState<Record<string, number> | null>(null);
  const [promo, setPromo] = useState({ title: '', message: '' });
  const [msg, setMsg] = useState('');
  useEffect(() => { api('/admin/settings').then(setS); }, []);
  const save = async () => { setS(await api('/admin/settings', { method: 'PUT', body: s })); setMsg('Налаштування збережено'); };
  const sendPromo = async () => { await api('/admin/promotions', { body: promo }); setPromo({ title: '', message: '' }); setMsg('Акцію розіслано всім клієнтам'); };
  if (!s) return null;
  return (
    <div className="stack">
      <h1>Налаштування</h1>
      {msg && <div className="success">{msg}</div>}
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="card stack">
          <h2>Доставка та лояльність</h2>
          {Object.keys(SETTINGS_LABELS).map(k => (
            <div key={k}><label>{SETTINGS_LABELS[k]}</label><input type="number" step="any" value={s[k]} onChange={e => setS({ ...s, [k]: Number(e.target.value) })} /></div>
          ))}
          <button className="btn" onClick={save}>Зберегти</button>
        </div>
        <div className="card stack">
          <h2>📣 Розсилка акції</h2>
          <p className="small muted">Повідомлення отримають усі клієнти (Observer → NotificationObserver).</p>
          <div><label>Заголовок</label><input value={promo.title} onChange={e => setPromo({ ...promo, title: e.target.value })} placeholder="−20% на піцу у вихідні" /></div>
          <div><label>Текст</label><textarea rows={3} value={promo.message} onChange={e => setPromo({ ...promo, message: e.target.value })} /></div>
          <button className="btn" disabled={!promo.title || !promo.message} onClick={sendPromo}>Надіслати</button>
        </div>
      </div>
    </div>
  );
}
