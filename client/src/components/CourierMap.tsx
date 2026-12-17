interface P { lat: number; lng: number }
interface Props {
  restaurant: P & { name: string };
  destination: (P & { address: string | null }) | null;
  route: P[];
  courier: P | null;
}

/**
 * Схематична карта міста (SVG) з маршрутом кур'єра.
 * Координати перетворюються в пікселі через лінійну проекцію з відступами.
 * Не потребує сторонніх тайлів, тож працює офлайн.
 */
export default function CourierMap({ restaurant, destination, route, courier }: Props) {
  const W = 640, H = 360, pad = 50;
  const pts: P[] = [restaurant, ...(destination ? [destination] : []), ...route];
  const lats = pts.map(p => p.lat), lngs = pts.map(p => p.lng);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLng, maxLng] = [Math.min(...lngs), Math.max(...lngs)];
  const sx = (W - pad * 2) / Math.max(maxLng - minLng, 0.002);
  const sy = (H - pad * 2) / Math.max(maxLat - minLat, 0.002);
  const s = Math.min(sx, sy);
  const ox = (W - (maxLng - minLng) * s) / 2, oy = (H - (maxLat - minLat) * s) / 2;
  const x = (p: P) => ox + (p.lng - minLng) * s;
  const y = (p: P) => H - (oy + (p.lat - minLat) * s);

  const path = route.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const passedIdx = courier ? route.findIndex(p => p.lat === courier.lat && p.lng === courier.lng) : -1;
  const passed = passedIdx > 0 ? route.slice(0, passedIdx + 1).map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(' ') : '';

  return (
    <svg className="map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Карта маршруту кур'єра">
      {/* квартали */}
      {Array.from({ length: 9 }).map((_, i) => <line key={'v' + i} x1={i * 80 + 10} y1={0} x2={i * 80 - 20} y2={H} stroke="#fff" strokeWidth={10} />)}
      {Array.from({ length: 6 }).map((_, i) => <line key={'h' + i} x1={0} y1={i * 70 + 20} x2={W} y2={i * 70 + 35} stroke="#fff" strokeWidth={8} />)}
      <ellipse cx={W * 0.78} cy={H * 0.2} rx={70} ry={38} fill="#d3eac8" />
      <path d={`M0,${H - 40} C${W * 0.3},${H - 90} ${W * 0.6},${H - 10} ${W},${H - 60}`} stroke="#b9d7f0" strokeWidth={16} fill="none" />
      {path && <path d={path} stroke="#ffa94d" strokeWidth={5} fill="none" strokeDasharray="2 9" strokeLinecap="round" />}
      {passed && <path d={passed} stroke="#e8590c" strokeWidth={5} fill="none" strokeLinecap="round" />}
      <g transform={`translate(${x(restaurant)},${y(restaurant)})`}>
        <circle r={18} fill="#fff" stroke="#e8590c" strokeWidth={3} />
        <text textAnchor="middle" dy={6} fontSize={18}>🍽️</text>
        <text textAnchor="middle" y={34} fontSize={12} fontWeight={700} fill="#1f1a17">{restaurant.name}</text>
      </g>
      {destination && (
        <g transform={`translate(${x(destination)},${y(destination)})`}>
          <circle r={18} fill="#fff" stroke="#2f9e44" strokeWidth={3} />
          <text textAnchor="middle" dy={6} fontSize={18}>🏠</text>
          <text textAnchor="middle" y={34} fontSize={12} fontWeight={700} fill="#1f1a17">{destination.address}</text>
        </g>
      )}
      {courier && (
        <g transform={`translate(${x(courier)},${y(courier)})`}>
          <circle r={20} fill="#e8590c" opacity={0.18}><animate attributeName="r" values="16;26;16" dur="1.8s" repeatCount="indefinite" /></circle>
          <circle r={15} fill="#e8590c" />
          <text textAnchor="middle" dy={6} fontSize={16}>🛵</text>
        </g>
      )}
    </svg>
  );
}
