import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError, User } from '../domain/types';
import { UserRepository } from '../repositories';

export const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';

export function publicUser(u: User) {
  const { password_hash, ...rest } = u;
  return rest;
}

export class AuthService {
  constructor(private users: UserRepository) {}

  register(input: { name?: string; email?: string; password?: string; phone?: string; address?: string }) {
    const name = input.name?.trim(); const email = input.email?.trim().toLowerCase(); const password = input.password ?? '';
    if (!name || !email || !/^\S+@\S+\.\S+$/.test(email)) throw new AppError(400, 'Вкажіть ім\'я та коректний e-mail');
    if (password.length < 6) throw new AppError(400, 'Пароль має містити щонайменше 6 символів');
    if (this.users.findByEmail(email)) throw new AppError(409, 'Користувач з таким e-mail вже існує');
    const id = this.users.create({ name, email, password_hash: bcrypt.hashSync(password, 10), phone: input.phone, address: input.address });
    return this.issue(this.users.findById(id)!);
  }

  login(email?: string, password?: string) {
    const u = email ? this.users.findByEmail(email.trim()) : undefined;
    if (!u || !bcrypt.compareSync(password ?? '', u.password_hash!)) throw new AppError(401, 'Невірний e-mail або пароль');
    return this.issue(u);
  }

  verify(token: string): User {
    try {
      const { sub } = jwt.verify(token, JWT_SECRET) as unknown as { sub: number };
      const u = this.users.findById(Number(sub));
      if (!u) throw new Error();
      return u;
    } catch { throw new AppError(401, 'Сесія недійсна, увійдіть знову'); }
  }

  private issue(u: User) {
    const token = jwt.sign({ sub: u.id, role: u.role }, JWT_SECRET, { expiresIn: '7d' });
    return { token, user: publicUser(u) };
  }
}
