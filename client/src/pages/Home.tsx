import { useEffect, useState } from 'react';
import { api } from '../api/client';
import RestaurantCard, { Restaurant } from '../components/RestaurantCard';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { user } = useAuth();
  const [list, setList] = useState<Restaurant[]>([]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [favs, setFavs] = useState<number[]>([]);
  const [f, setF] = useState({ q: '', cuisine: '', maxPrice: '', maxTime: '', sort: 'rating' });
  const [onlyFav, setOnlyFav] = useState(false);

  useEffect(() => { api<string[]>('/cuisines').then(setCuisines); }, []);
  useEffect(() => { if (user) api<number[]>('/me/favorites').then(setFavs); else setFavs([]); }, [user]);
  useEffect(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
    const t = setTimeout(() => api<Restaurant[]>(`/restaurants?${qs}`).then(setList), 200);
    return () => clearTimeout(t);
  }, [f]);

  const toggleFav = async (id: number) => {
    const r = await api<{ favorite: boolean }>(`/me/favorites/${id}`, { method: 'POST' });
    setFavs(fs => (r.favorite ? [...fs, id] : fs.filter(x => x !== id)));
  };
  const shown = onlyFav ? list.filter(r => favs.includes(r.id)) : list;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="container page">
      <div className="hero">
        <div>
          <h1>Смачна їжа з улюблених закладів Львова</h1>
          <p>Стандартна, експрес-доставка або самовивіз. Бонуси за кожне замовлення.</p>
        </div>
        <div className="emoji">🛵</div>
      </div>

      <div className="filters">
        <input placeholder="🔍 Пошук закладу або страви" value={f.q} onChange={set('q')} />
        <select value={f.cuisine} onChange={set('cuisine')}>
          <option value="">Усі кухні</option>
          {cuisines.map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={f.maxPrice} onChange={set('maxPrice')}>
          <option value="">Будь-яка ціна</option>
          <option value="150">Середній чек до 150 ₴</option>
          <option value="200">до 200 ₴</option>
          <option value="250">до 250 ₴</option>
        </select>
        <select value={f.maxTime} onChange={set('maxTime')}>
          <option value="">Будь-який час</option>
          <option value="30">до 30 хв</option>
          <option value="40">до 40 хв</option>
          <option value="50">до 50 хв</option>
        </select>
        <select value={f.sort} onChange={set('sort')}>
          <option value="rating">За рейтингом</option>
          <option value="time">Найшвидші</option>
          <option value="price">Найдешевші</option>
        </select>
      </div>
      <div className="chips">
        <button className={`chip ${!f.cuisine && !onlyFav ? 'active' : ''}`} onClick={() => { setF({ ...f, cuisine: '' }); setOnlyFav(false); }}>Усі</button>
        {cuisines.map(c => <button key={c} className={`chip ${f.cuisine === c ? 'active' : ''}`} onClick={() => { setF({ ...f, cuisine: c }); setOnlyFav(false); }}>{c}</button>)}
        {user && <button className={`chip ${onlyFav ? 'active' : ''}`} onClick={() => setOnlyFav(!onlyFav)}>❤️ Улюблені</button>}
      </div>

      {shown.length === 0 ? (
        <div className="empty"><div className="big">🍽️</div>Нічого не знайдено — спробуйте змінити фільтри</div>
      ) : (
        <div className="grid grid-3">
          {shown.map(r => <RestaurantCard key={r.id} r={r} favorite={favs.includes(r.id)} onFavorite={user ? () => toggleFav(r.id) : undefined} />)}
        </div>
      )}
    </div>
  );
}
