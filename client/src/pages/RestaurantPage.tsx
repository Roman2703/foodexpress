import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmtDate, money } from '../api/client';
import { useCart } from '../context/CartContext';
import { Restaurant } from '../components/RestaurantCard';

interface Dish { id: number; name: string; description: string; category: string; price: number; image: string }
interface Review { id: number; user_name: string; rating: number; comment: string | null; created_at: string }
type Full = Restaurant & { dishes: Dish[]; reviews: Review[] };

export default function RestaurantPage() {
  const { id } = useParams();
  const [r, setR] = useState<Full | null>(null);
  const [err, setErr] = useState('');
  const cart = useCart();

  useEffect(() => { api<Full>(`/restaurants/${id}`).then(setR).catch(e => setErr(e.message)); }, [id]);
  if (err) return <div className="container page"><div className="error">{err}</div></div>;
  if (!r) return <div className="container page muted">Завантаження…</div>;

  const categories = [...new Set(r.dishes.map(d => d.category))];
  const inCart = (dishId: number) => (cart.restaurantId === r.id ? cart.items.find(i => i.dishId === dishId)?.quantity ?? 0 : 0);

  return (
    <div className="container page">
      <Link to="/" className="muted small">← Усі заклади</Link>
      <div className="row" style={{ margin: '12px 0 24px', gap: 18 }}>
        <div className="dish-img" style={{ width: 84, height: 84, fontSize: 48 }}>{r.image}</div>
        <div>
          <h1>{r.name}</h1>
          <div className="muted">{r.description}</div>
          <div className="meta">
            <span className="tag">{r.cuisine}</span>
            <span><span className="star">★</span> {r.rating ?? '—'} · {r.reviews_count} відгуків</span>
            <span>⏱ ~{r.delivery_time_min} хв</span>
            <span>📍 {r.address}</span>
          </div>
        </div>
      </div>

      <div className="menu-layout">
        <div className="stack">
          {categories.map(cat => (
            <div className="card" key={cat}>
              <h2>{cat}</h2>
              {r.dishes.filter(d => d.category === cat).map(d => (
                <div className="dish" key={d.id}>
                  <div className="dish-img">{d.image}</div>
                  <div className="dish-info"><b>{d.name}</b><div className="small muted">{d.description}</div></div>
                  <div className="dish-price">{money(d.price)}</div>
                  {inCart(d.id) ? (
                    <div className="qty">
                      <button onClick={() => cart.setQty(d.id, inCart(d.id) - 1)}>−</button>
                      <span>{inCart(d.id)}</span>
                      <button onClick={() => cart.setQty(d.id, inCart(d.id) + 1)}>+</button>
                    </div>
                  ) : (
                    <button className="btn small" onClick={() => cart.add(r, d)}>Додати</button>
                  )}
                </div>
              ))}
            </div>
          ))}

          <div className="card">
            <h2>Відгуки клієнтів</h2>
            {r.reviews.length === 0 && <p className="muted">Ще немає відгуків</p>}
            {r.reviews.map(v => (
              <div key={v.id} className="notif">
                <div className="row between"><b>{v.user_name}</b><span className="star">{'★'.repeat(v.rating)}<span style={{ color: '#ddd' }}>{'★'.repeat(5 - v.rating)}</span></span></div>
                {v.comment && <div>{v.comment}</div>}
                <div className="small muted">{fmtDate(v.created_at)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card sticky">
          <h2>🛒 Ваше замовлення</h2>
          {cart.restaurantId !== r.id || cart.items.length === 0 ? (
            <p className="muted small">Додайте страви з меню</p>
          ) : (
            <>
              {cart.items.map(i => (
                <div key={i.dishId} className="summary-line"><span>{i.name} × {i.quantity}</span><span>{money(i.price * i.quantity)}</span></div>
              ))}
              <div className="summary-total"><span>Разом</span><span>{money(cart.subtotal)}</span></div>
              <Link to="/cart" className="btn block" style={{ marginTop: 14 }}>Оформити замовлення</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
