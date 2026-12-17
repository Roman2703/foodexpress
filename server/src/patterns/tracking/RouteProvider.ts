import { GeoPoint } from '../../domain/types';

/** Цільовий інтерфейс, з яким працює TrackingService. */
export interface RouteProvider {
  buildRoute(from: GeoPoint, to: GeoPoint): GeoPoint[];
}

/**
 * Імітація зовнішнього гео-сервісу з несумісним API:
 * приймає рядки "lng,lat", повертає масив [lng, lat] (як GeoJSON).
 */
export class LegacyGeoRoutingService {
  route(start: string, end: string, steps: number): number[][] {
    const [x1, y1] = start.split(',').map(Number);
    const [x2, y2] = end.split(',').map(Number);
    const pts: number[][] = [];
    // маршрут «кварталами»: спершу по горизонталі, потім по вертикалі з невеликими зламами
    const mid = [x1 + (x2 - x1) * 0.55, y1 + (y2 - y1) * 0.3];
    const legs = [[x1, y1], [mid[0], y1], [mid[0], mid[1]], [x2, mid[1]], [x2, y2]];
    for (let l = 0; l < legs.length - 1; l++) {
      const per = Math.max(1, Math.round(steps / (legs.length - 1)));
      for (let i = 0; i < per; i++) {
        const t = i / per;
        pts.push([legs[l][0] + (legs[l + 1][0] - legs[l][0]) * t, legs[l][1] + (legs[l + 1][1] - legs[l][1]) * t]);
      }
    }
    pts.push([x2, y2]);
    return pts;
  }
}

/**
 * GoF: Adapter. Перетворює інтерфейс LegacyGeoRoutingService
 * на наш RouteProvider (GeoPoint {lat,lng}).
 */
export class LegacyGeoRouteAdapter implements RouteProvider {
  constructor(private service: LegacyGeoRoutingService, private steps = 40) {}
  buildRoute(from: GeoPoint, to: GeoPoint): GeoPoint[] {
    const raw = this.service.route(`${from.lng},${from.lat}`, `${to.lng},${to.lat}`, this.steps);
    return raw.map(([lng, lat]) => ({ lat, lng }));
  }
}
