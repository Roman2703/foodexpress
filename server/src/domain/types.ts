export type Role = 'CUSTOMER' | 'ADMIN';
export type LoyaltyCardType = 'STANDARD' | 'PREMIUM';
export type DeliveryType = 'STANDARD' | 'EXPRESS' | 'PICKUP';
export type PaymentMethodType = 'ONLINE' | 'CASH';
export type OrderStatus = 'ACCEPTED' | 'PREPARING' | 'DELIVERING' | 'READY_FOR_PICKUP' | 'DELIVERED' | 'CANCELLED';

export interface User {
  id: number;
  name: string;
  email: string;
  password_hash?: string;
  role: Role;
  phone: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  loyalty_card: LoyaltyCardType;
  bonus_points: number;
  created_at: string;
}

export interface Restaurant {
  id: number;
  name: string;
  description: string | null;
  cuisine: string;
  image: string | null;
  address: string;
  lat: number;
  lng: number;
  delivery_time_min: number;
  is_active: number;
  rating?: number | null;
  reviews_count?: number;
  avg_price?: number | null;
}

export interface Dish {
  id: number;
  restaurant_id: number;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  image: string | null;
  is_available: number;
}

export interface OrderItem {
  id?: number;
  order_id?: number;
  dish_id: number;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: number;
  user_id: number;
  restaurant_id: number;
  status: OrderStatus;
  delivery_type: DeliveryType;
  payment_method: PaymentMethodType;
  payment_status: string;
  payment_tx: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  bonus_used: number;
  bonus_earned: number;
  total: number;
  address: string | null;
  lat: number | null;
  lng: number | null;
  comment: string | null;
  eta_minutes: number | null;
  courier_started_at: string | null;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  restaurant_name?: string;
}

export interface GeoPoint { lat: number; lng: number }

export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
