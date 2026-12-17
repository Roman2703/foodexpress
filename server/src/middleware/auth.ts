import { NextFunction, Request, Response } from 'express';
import { AppError, User } from '../domain/types';
import { AuthService } from '../services/AuthService';

declare global {
  namespace Express { interface Request { user?: User } }
}

export const authenticate = (auth: AuthService) => (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.query.token as string | undefined);
  if (!token) return next(new AppError(401, 'Потрібна авторизація'));
  req.user = auth.verify(token);
  next();
};

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role !== 'ADMIN') return next(new AppError(403, 'Доступ лише для адміністратора'));
  next();
};

export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
};
