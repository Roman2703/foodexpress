import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import RestaurantCard, { Restaurant } from '../components/RestaurantCard';

interface Loyalty { card: string; bonusPoints: number; deliveredOrders: number; isRegular: boolean; ordersToRegular: number; regularDiscountPercent: number; bonusPercent: number }

export default function Profile() {
  const { user, refresh } = useAuth();
  const [form, setForm] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', address: user?.address ?? '' });
  const [loyalty, setLoyalty] = useState<Loyalty | null>(null);
  const [favs, setFavs] = useState<Restaurant[]>([]);
  const [msg, setMsg] = useState('');

  const loadFavs = async () => {
    const ids = await api<number[]>('/me/favorites');
    const all = await api<Restaurant[]>('/restaurants');
    setFavs(all.filter(r => ids.includes(r.id)));
  };
  useEffect(() => { api<Loyalty>('/me/loyalty').then(setLoyalty); loadFavs(); }, []);

  const save = async () => {
    try { await api('/me', { method: 'PUT', body: form }); await refresh(); setMsg('Профіль збережено'); }
    catch (e: any) { setMsg(e.message); }
  };
  if (!user) return null;
  const regularTarget = loyalty ? loyalty.deliveredOrders + loyalty.ordersToRegular : 5;

  return (
    <div className="container page">
      <h1>Особистий кабінет</h1>
      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="card stack">
          <h2>Профіль</h2>
          <div><label>Ім'я</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div><label>E-mail</label><input value={user.email} disabled /></div>
          <div><label>Телефон</label><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label>Адреса доставки за замовчуванням</label><input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
          {msg && <div className="success">{msg}</div>}
          <button className="btn" onClick={save}>Зберегти</button>
        </div>

        <div className="stack">
          <div className={`loyalty-card ${user.loyalty_card}`}>
            <div className="row between"><b>FoodExpress</b><span>{user.loyalty_card === 'PREMIUM' ? '👑 PREMIUM' : 'STANDARD'}</span></div>
            <div>
              <div style={{ fontSize: 13, opacity: .8 }}>Бонусний рахунок</div>
              <div style={{ fontSize: 34, fontWeight: 800 }}>{user.bonus_points} балів</div>
            </div>
            <div className="small" style={{ opacity: .85 }}>{user.loyalty_card === 'PREMIUM' ? 'Безкоштовна доставка на всі замовлення' : 'Преміум-картка дає безкоштовну доставку'}</div>
          </div>
          {loyalty && (
            <div className="card">
              <h3>Програма лояльності</h3>
              <p className="small muted">Нараховуємо {loyalty.bonusPercent}% від суми кожного доставленого замовлення. 1 бал = 1 ₴.</p>
              <div className="row between small"><span>Статус постійного клієнта (знижка {loyalty.regularDiscountPercent}%)</span>
                <b>{loyalty.isRegular ? '✓ Активний' : `ще ${loyalty.ordersToRegular} замовл.`}</b></div>
              <div className="progress" style={{ marginTop: 8 }}><div style={{ width: `${Math.min(100, loyalty.deliveredOrders / regularTarget * 100)}%` }} /></div>
              <div className="small muted" style={{ marginTop: 6 }}>Доставлено замовлень: {loyalty.deliveredOrders}</div>
            </div>
          )}
        </div>
      </div>

      <h2 style={{ marginTop: 32 }}>❤️ Улюблені заклади</h2>
      {favs.length === 0 ? <p className="muted">Позначайте заклади сердечком на головній сторінці</p> : (
        <div className="grid grid-3">{favs.map(r => <RestaurantCard key={r.id} r={r} favorite onFavorite={async () => { await api(`/me/favorites/${r.id}`, { method: 'POST' }); loadFavs(); }} />)}</div>
      )}
    </div>
  );
}
