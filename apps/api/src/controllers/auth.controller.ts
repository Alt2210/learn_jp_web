import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  Res,
  UseGuards,
  Inject,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { z } from 'zod';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { registerSchema, initialSchool } from '@learnjp/shared';
import { Database } from '../database';
import { AuthService, SessionGuard, UserRequest, hashToken } from '../auth';
const credentials = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.toLowerCase()),
  password: z.string().min(1).max(128),
});
const password = z.string().min(6).max(128);
@Controller('api/auth')
export class AuthController {
  constructor(
    @Inject(Database) readonly db: Database,
    @Inject(AuthService) readonly auth: AuthService,
  ) {}
  @Post('register') async register(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const data = registerSchema.parse(body);
    const passwordHash = await this.auth.passwordHash(data.password);
    let user: any;
    await this.db.connection.transaction(async (tx) => {
      const [u] = await this.db.users.create(
        [{ email: data.email, passwordHash, role: 'player' }],
        { session: tx },
      );
      user = u;
      const state = initialSchool(randomUUID(), String(u._id), {
        principalName: data.principalName,
        schoolName: data.schoolName,
        entryLevel: data.entryLevel,
        dailyGoal: data.dailyGoal,
      });
      await this.db.schools.create([{ ownerId: String(u._id), state, version: 0 }], {
        session: tx,
      });
    });
    return this.auth.issue(user, res);
  }
  @Post('login') async login(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const d = credentials.parse(body);
    const u = await this.db.users.findOne({ email: d.email });
    if (!u || !(await argon2.verify(u.passwordHash, d.password)))
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    return this.auth.issue(u, res);
  }
  @Get('me') @UseGuards(SessionGuard) me(@Req() req: UserRequest) {
    return { user: req.user, csrf: req.authSession.csrf };
  }
  @Post('logout') @UseGuards(SessionGuard) async logout(
    @Req() req: UserRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.db.sessions.deleteOne({ _id: req.authSession._id });
    res.clearCookie('learnjp_session', { path: '/api' });
    return { ok: true };
  }
  @Post('forgot') async forgot(@Body() body: unknown) {
    const { email } = z.object({ email: z.email().transform((v) => v.toLowerCase()) }).parse(body);
    await this.auth.sendReset(email);
    return { message: 'Nếu email tồn tại, hướng dẫn khôi phục sẽ được gửi.' };
  }
  @Post('reset') async reset(@Body() body: unknown) {
    const b = z.object({ token: z.string().length(64), password }).parse(body);
    const h = await this.auth.passwordHash(b.password);
    await this.db.connection.transaction(async (tx) => {
      const reset = await this.db.resets.findOneAndDelete(
        { tokenHash: hashToken(b.token), expiresAt: { $gt: new Date() } },
        { session: tx },
      );
      if (!reset) throw new BadRequestException('Liên kết không hợp lệ hoặc đã hết hạn.');
      await this.db.users.updateOne(
        { _id: reset.userId },
        { $set: { passwordHash: h } },
        { session: tx },
      );
      await this.db.sessions.deleteMany({ userId: reset.userId }, { session: tx });
    });
    return { ok: true };
  }
  @Post('password') @UseGuards(SessionGuard) async change(
    @Req() req: UserRequest,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const b = z.object({ current: z.string().max(128), password }).parse(body);
    const u = await this.db.users.findById(req.user.id);
    if (!(await argon2.verify(u.passwordHash, b.current)))
      throw new BadRequestException('Mật khẩu hiện tại không đúng.');
    const passwordHash = await this.auth.passwordHash(b.password);
    await this.db.connection.transaction(async (tx) => {
      await this.db.users.updateOne(
        { _id: req.user.id },
        { $set: { passwordHash } },
        { session: tx },
      );
      await this.db.sessions.deleteMany({ userId: req.user.id }, { session: tx });
    });
    res.clearCookie('learnjp_session', { path: '/api' });
    return { ok: true };
  }
}
