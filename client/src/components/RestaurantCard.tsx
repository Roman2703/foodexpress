import { Link } from 'react-router-dom';
import { money } from '../api/client';

export interface Restaurant {
  id: number; name: string; description: string; cuisine: string; image: string; address: string;
  delivery_time_min: number; rating: number | null; reviews_count: number; avg_price: number | null; is_active: number;
}

const COVERS = ['#ffe8cc', '#d3f9d8', '#e5dbff', '#ffe3e3', '#d0ebff', '#fff3bf'];

export default function RestaurantCard({ r, favorite, onFavorite }: { r: Restaurant; favorite?: boolean; onFavorite?: () => void }) {
  return (
    <Link to={`/restaurants/${r.id}`} className="card rest-card">
      <div className="rest-cover" style={{ background: COVERS[r.id % COVERS.length] }}>
        {r.image}
        {onFavorite && (
          <button className="fav" title="Улюблений заклад" onClick={e => { e.preventDefault(); onFavorite(); }}>{favorite ? '❤️' : '🤍'}</button>
        )}
      </div>
      <div className="rest-body">
        <div className="row between"><h3 style={{ margin: 0 }}>{r.name}</h3><span className="tag">{r.cuisine}</span></div>
        <div className="muted small" style={{ marginTop: 6 }}>{r.description}</div>
        <div className="meta">
          <span><span className="star">★</span> {r.rating ?? '—'} ({r.reviews_count})</span>
          <span>⏱ {r.delivery_time_min} хв</span>
          {r.avg_price && <span>💸 сер. {money(r.avg_price)}</span>}
        </div>
      </div>
    </Link>
  );
}
