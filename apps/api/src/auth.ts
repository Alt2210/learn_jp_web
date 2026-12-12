import {
  Injectable,
  Inject,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { randomBytes, createHash } from 'node:crypto';
import argon2 from 'argon2';
import { Database } from './database';
import type { Request, Response } from 'express';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { projectRoot } from './paths';
import { webOrigins } from './config/web-origins';
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
export interface UserRequest extends Request {
  user: { id: string; email: string; role: string };
  authSession: any;
}
@Injectable()
export class AuthService {
  constructor(@Inject(Database) readonly db: Database) {}
  async issue(user: any, res: Response) {
    const token = randomBytes(32).toString('hex'),
      csrf = randomBytes(24).toString('hex');
    await this.db.sessions.create({
      tokenHash: hashToken(token),
      userId: String(user._id),
      csrf,
      expiresAt: new Date(Date.now() + 24 * 3600e3),
    });
    res.cookie('learnjp_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 3600e3,
      path: '/api',
    });
    return { user: { id: String(user._id), email: user.email, role: user.role }, csrf };
  }
  async authenticate(req: UserRequest) {
    const token = req.cookies?.learnjp_session;
    if (typeof token !== 'string') throw new UnauthorizedException('Vui lòng đăng nhập.');
    const s = await this.db.sessions
      .findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } })
      .lean();
    if (!s) throw new UnauthorizedException('Phiên đã hết hạn.');
    const user = await this.db.users.findById(s.userId).lean();
    if (!user) throw new UnauthorizedException();
    req.user = { id: String(user._id), email: user.email, role: user.role };
    req.authSession = s;
    return true;
  }
  async passwordHash(password: string) {
    return argon2.hash(password, { type: argon2.argon2id });
  }
  async sendReset(email: string) {
    const user = await this.db.users.findOne({ email }).lean();
    if (!user) return;
    const token = randomBytes(32).toString('hex');
    const origin = webOrigins()[0];
    if (!origin) throw new BadRequestException('Chưa cấu hình địa chỉ web để khôi phục mật khẩu.');
    const url = new URL('/?reset=' + token, origin).href;
    await this.db.resets.create({
      userId: String(user._id),
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 30 * 60e3),
    });
    if (process.env.SMTP_HOST) {
      await nodemailer
        .createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: process.env.SMTP_USER
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
            : undefined,
        })
        .sendMail({
          from: process.env.MAIL_FROM,
          to: email,
          subject: 'Đặt lại mật khẩu Learn JP',
          text: 'Liên kết có hiệu lực 30 phút: ' + url,
        });
    } else if (process.env.NODE_ENV !== 'production') {
      const dir = path.join(projectRoot, '.local/mail');
      await mkdir(dir, { recursive: true });
      await writeFile(
        path.join(dir, Date.now() + '.json'),
        JSON.stringify({ to: email, url }, null, 2),
      );
    } else throw new BadRequestException('Dịch vụ email chưa được cấu hình.');
  }
}
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(AuthService) readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<UserRequest>();
    await this.auth.authenticate(req);
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.get('x-csrf-token') !== req.authSession.csrf
    )
      throw new ForbiddenException('Phiên bảo mật không hợp lệ. Hãy tải lại trang.');
    return true;
  }
}
export function requireAdmin(req: UserRequest) {
  if (req.user.role !== 'admin')
    throw new ForbiddenException('Chỉ quản trị viên được sử dụng chức năng này.');
}
