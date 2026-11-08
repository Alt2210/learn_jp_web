import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  Inject,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import argon2 from 'argon2';
import { randomUUID, createHash } from 'node:crypto';
import type { Response } from 'express';
import {
  registerSchema,
  rateReview,
  dayKey,
  initialSchool,
  ACTION_SCHEMA,
  applyAction,
  Profile,
  School,
  Unit,
  Question,
} from '@learnjp/shared';
import { Database } from './database';
import { AuthService, SessionGuard, UserRequest, hashToken, requireAdmin } from './auth';
import { GameService } from './game';
import { FileService } from './files';
const credentials = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.toLowerCase()),
  password: z.string().min(1).max(128),
});
const idSchema = z.string().regex(/^[0-9a-f]{24}$/);
const op = z.object({ operationId: z.string().regex(/^[\w-]{8,100}$/) });
const password = z.string().min(6).max(128);
@Controller('api/health')
export class HealthController {
  constructor(@Inject(Database) readonly db: Database) {}
  @Get() async health() {
    await this.db.connection.db!.admin().ping();
    return { status: 'ok', database: 'mongodb' };
  }
}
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
@Controller('api')
@UseGuards(SessionGuard)
export class GameController {
  constructor(
    @Inject(Database) readonly db: Database,
    @Inject(GameService) readonly game: GameService,
  ) {}
  @Get('school') school(@Req() req: UserRequest) {
    return this.db.school(req.user.id);
  }
  @Post('school/action') async action(@Req() req: UserRequest, @Body() body: unknown) {
    const b = op
      .extend({ version: z.number().int().nonnegative(), action: ACTION_SCHEMA })
      .parse(body);
    return this.db.mutate(req.user.id, b.operationId, b.action, b.version, (s) => {
      try {
        applyAction(s, b.action);
      } catch (e: any) {
        throw new BadRequestException(e.message);
      }
    });
  }
  @Post('school/story') async story(@Req() req: UserRequest) {
    return this.db.mutate(req.user.id, 'story-introduced', { story: true }, undefined, (s) => {
      s.storyIntroduced = true;
    });
  }
  @Post('study/review') async review(@Req() req: UserRequest, @Body() body: unknown) {
    const b = op
      .extend({
        id: z.string().max(20000),
        rating: z.enum(['again', 'hard', 'good', 'easy', 'remove']),
      })
      .parse(body);
    return this.db.mutate(req.user.id, b.operationId, b, undefined, (s) => {
      const old = s.review[b.id];
      if (!old) throw new NotFoundException();
      if (b.rating === 'remove') {
        delete s.review[b.id];
        return;
      }
      s.review[b.id] = rateReview(old as any, b.rating, new Date());
      const day = dayKey();
      s.study ??= { todayKey: day, todayCount: 0, activityDays: [] };
      if (s.study.todayKey !== day) {
        s.study.todayKey = day;
        s.study.todayCount = 0;
      }
      s.study.todayCount++;
      if (!s.study.activityDays.includes(day)) s.study.activityDays.push(day);
    });
  }
  @Get('catalog') async catalog() {
    const units: Unit[] = await this.game.catalog();
    return units.map((u) => ({
      ...u,
      lessons: u.lessons.map((l) => ({
        ...l,
        questions: l.questions.map(({ correctIndex, explanation, ...q }) => q),
      })),
    }));
  }
  @Post('sessions') create(@Req() req: UserRequest, @Body() body: unknown) {
    const b = z
      .object({
        activity: z.string().max(30),
        level: z.number().int().min(1).max(3).default(1),
        lessonId: z.string().optional(),
        practice: z.boolean().default(false),
      })
      .parse(body);
    return this.game.create(req.user.id, b.activity, b.level, b.lessonId, b.practice);
  }
  @Get('sessions/:id') session(@Req() req: UserRequest, @Param('id') id: string) {
    return this.game.get(req.user.id, idSchema.parse(id));
  }
  @Post('sessions/:id/answer') answer(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const b = z
      .object({
        index: z.number().int().min(0).max(100),
        answer: z.union([
          z.null(),
          z.string().max(1000),
          z.number().int().min(-1).max(50),
          z
            .array(z.array(z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)])).max(5000))
            .max(64),
        ]),
      })
      .parse(body);
    return this.game.answer(req.user.id, idSchema.parse(id), b.index, b.answer);
  }
  @Post('sessions/:id/finish') finish(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.game.finish(req.user.id, idSchema.parse(id), op.parse(body).operationId);
  }
  @Get('reports') async report(
    @Req() req: UserRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const range = z
      .object({ from: z.iso.datetime().optional(), to: z.iso.datetime().optional() })
      .parse({ from, to });
    const filter: any = { userId: req.user.id, status: 'completed' };
    if (range.from || range.to)
      filter.createdAt = {
        ...(range.from ? { $gte: new Date(range.from) } : {}),
        ...(range.to ? { $lte: new Date(range.to) } : {}),
      };
    const games = await this.db.games.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    const school = await this.db.school(req.user.id);
    const legacy = school.history
      .filter(
        (h) =>
          h.sessionId.startsWith('legacy:') &&
          (!range.from || h.time >= range.from) &&
          (!range.to || h.time <= range.to),
      )
      .map((h) => ({ id: h.sessionId, ...h, total: h.answered }));
    const sessions = [
      ...games.map((g: any) => ({
        id: String(g._id),
        activity: g.activity,
        level: g.level,
        time: g.createdAt,
        ...g.result,
      })),
      ...legacy,
    ].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    return {
      sessions,
      correct: sessions.reduce((a, g) => a + g.correct, 0),
      answered: sessions.reduce((a, g) => a + g.answered, 0),
    };
  }
}
@Controller('api/support')
@UseGuards(SessionGuard)
export class SupportController {
  constructor(
    @Inject(Database) readonly db: Database,
    @Inject(FileService) readonly files: FileService,
  ) {}
  @Get() list(@Req() req: UserRequest) {
    return this.db.tickets
      .find({ ownerId: req.user.id })
      .select('-attachments.key')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
  }
  @Post()
  @UseInterceptors(
    FilesInterceptor('files', 5, { limits: { fileSize: 10 * 1024 * 1024, files: 5, fields: 6 } }),
  )
  async create(
    @Req() req: UserRequest,
    @Body() body: unknown,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const b = z
      .object({
        operationId: z.string().uuid(),
        title: z.string().trim().min(1).max(150),
        issueType: z
          .enum([
            'Lỗi kỹ thuật',
            'Tài khoản / đăng nhập',
            'Nội dung học tập',
            'Lối chơi / màn chơi',
            'Góp ý cải thiện',
            'Khác',
          ])
          .optional(),
        otherIssueType: z.string().trim().max(100).optional(),
        body: z.string().trim().min(1).max(2000),
      })
      .parse(body);
    const payloadHash = createHash('sha256')
      .update(
        JSON.stringify({
          title: b.title,
          issueType: b.issueType,
          otherIssueType: b.otherIssueType,
          body: b.body,
          files: (files || []).map((f) => ({
            name: f.originalname,
            sha256: createHash('sha256').update(f.buffer).digest('hex'),
          })),
        }),
      )
      .digest('hex');
    const previous = await this.db.tickets
      .findOne({ ownerId: req.user.id, operationId: b.operationId })
      .lean();
    if (previous) {
      if (previous.payloadHash !== payloadHash)
        throw new BadRequestException('Mã gửi đã dùng cho nội dung khác.');
      return { id: String(previous._id) };
    }
    const attachments: any[] = [];
    try {
      for (const f of files || []) attachments.push(await this.files.put(f));
      const ticket = await this.db.tickets.create({
        ownerId: req.user.id,
        ...b,
        payloadHash,
        attachments,
        response: '',
        responseVersion: 0,
        readVersion: 0,
        status: 'submitted',
      });
      return { id: String(ticket._id) };
    } catch (e) {
      await Promise.all(attachments.map((a) => this.files.remove(a.key)));
      throw e;
    }
  }
  @Post(':id/read') async read(@Req() req: UserRequest, @Param('id') id: string) {
    const t = await this.db.tickets.findOne({ _id: idSchema.parse(id), ownerId: req.user.id });
    if (!t) throw new NotFoundException();
    await this.db.tickets.updateOne(
      { _id: t._id, ownerId: req.user.id, responseVersion: t.responseVersion },
      { $set: { readVersion: t.responseVersion } },
    );
    return { ok: true };
  }
  @Get(':id/files/:fileId') async file(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @Res() res: Response,
  ) {
    const t = await this.db.tickets
      .findOne({
        _id: idSchema.parse(id),
        ...(req.user.role === 'admin' ? {} : { ownerId: req.user.id }),
      })
      .lean();
    const file = t?.attachments.find((f: any) => f.id === fileId);
    if (!file) throw new NotFoundException();
    const bytes = await this.files.get(file.key);
    res.setHeader('Content-Type', file.mime);
    res.setHeader(
      'Content-Disposition',
      "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(bytes);
  }
}
const questionSchema = z
  .object({
    id: z.string().regex(/^[\w.-]{1,100}$/),
    type: z.enum([
      'multipleChoice',
      'listening',
      'grammarArrange',
      'fillInBlank',
      'kanjiWriting',
      'verbConjugation',
      'readingPassage',
    ]),
    text: z.string().min(1).max(5000),
    skillCategory: z.enum(['goi', 'bunpou', 'kanji', 'choukai', 'dokkai', 'general']),
    difficultyLevel: z.number().int().min(1).max(5),
    version: z.number().int().positive(),
    explanation: z.string().max(5000).optional(),
    options: z.array(z.string().min(1).max(1000)).min(2).max(12).optional(),
    correctOptionIndex: z.number().int().min(0).optional(),
    expectedText: z.string().max(1000).optional(),
    audioUrl: z.string().max(2000).optional(),
    jumbledWords: z.array(z.string()).optional(),
    correctOrder: z.array(z.string()).optional(),
    sentenceWithBlank: z.string().optional(),
    kanji: z.string().max(4).optional(),
    stem: z.string().optional(),
    baseForm: z.string().optional(),
    forms: z.record(z.string(), z.string()).optional(),
    content: z.string().optional(),
    questions: z.array(z.any()).optional(),
  })
  .superRefine((q, ctx) => {
    const fail = (m: string) => ctx.addIssue({ code: 'custom', message: m });
    if (
      ['multipleChoice', 'fillInBlank'].includes(q.type) &&
      (!q.options || q.correctOptionIndex === undefined || q.correctOptionIndex >= q.options.length)
    )
      fail('Câu lựa chọn cần đáp án hợp lệ.');
    if (q.type === 'listening' && !q.expectedText) fail('Câu nghe cần đáp án.');
    if (q.type === 'kanjiWriting' && !q.kanji) fail('Cần ký tự Kanji.');
    if (q.type === 'grammarArrange' && (!q.correctOrder?.length || !q.jumbledWords?.length))
      fail('Cần từ và thứ tự đáp án.');
    if (q.type === 'verbConjugation' && (!q.forms || !Object.keys(q.forms).length))
      fail('Cần dạng chia động từ.');
    if (
      q.type === 'readingPassage' &&
      (!q.content ||
        !q.questions?.length ||
        q.questions.some(
          (x: any) =>
            !x.options ||
            !Number.isInteger(x.correctOptionIndex) ||
            x.correctOptionIndex < 0 ||
            x.correctOptionIndex >= x.options.length,
        ))
    )
      fail('Đoạn đọc cần câu con hợp lệ.');
  });
@Controller('api/admin')
@UseGuards(SessionGuard)
export class AdminController {
  constructor(
    @Inject(Database) readonly db: Database,
    @Inject(GameService) readonly game: GameService,
  ) {}
  async audit(req: UserRequest, action: string, targetId: string) {
    await this.db.audits.create({ actorId: req.user.id, action, targetId });
  }
  @Get('stats') async stats(@Req() req: UserRequest) {
    requireAdmin(req);
    return {
      users: await this.db.users.countDocuments(),
      schools: await this.db.schools.countDocuments(),
      sessions: await this.db.games.countDocuments({ status: 'completed' }),
      questions: await this.db.questions.countDocuments({ active: true }),
      pendingTickets: await this.db.tickets.countDocuments({ status: 'submitted' }),
    };
  }
  @Get('questions') async questions(@Req() req: UserRequest) {
    requireAdmin(req);
    return this.db.questions.find().limit(1000).lean();
  }
  @Put('questions/:id') async putQuestion(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    requireAdmin(req);
    const b = questionSchema.parse(body);
    if (b.id !== id) throw new BadRequestException('ID không khớp.');
    const old = await this.db.questions.findById(id).lean();
    if (old && old.data.version !== b.version)
      throw new BadRequestException('Nội dung đã thay đổi, hãy tải lại.');
    const next = { ...b, version: old ? b.version + 1 : 1 };
    if (old) {
      const updated = await this.db.questions.updateOne(
        { _id: id, 'data.version': b.version },
        { $set: { data: next, active: true } },
      );
      if (!updated.modifiedCount)
        throw new BadRequestException('Câu hỏi đã thay đổi, hãy tải lại.');
    } else await this.db.questions.create({ _id: id, data: next, active: true });
    await this.audit(req, 'question.save', id);
    return next;
  }
  @Delete('questions/:id') async removeQuestion(@Req() req: UserRequest, @Param('id') id: string) {
    requireAdmin(req);
    await this.db.questions.updateOne({ _id: id }, { $set: { active: false } });
    await this.audit(req, 'question.deactivate', id);
    return { ok: true };
  }
  @Get('catalog') async catalog(@Req() req: UserRequest) {
    requireAdmin(req);
    return this.db.catalogs.findById('n5').lean();
  }
  @Put('catalog') async putCatalog(@Req() req: UserRequest, @Body() body: unknown) {
    requireAdmin(req);
    const practice = z
      .object({
        prompt: z.string().min(1),
        options: z.array(z.string()).min(2),
        correctIndex: z.number().int().min(0),
        explanation: z.string(),
        audioText: z.string().nullable().optional(),
      })
      .refine((q) => q.correctIndex < q.options.length);
    const b = z
      .object({
        version: z.number().int(),
        units: z.array(
          z.object({
            title: z.string().min(1),
            lessons: z.array(
              z.object({
                id: z.string().min(1),
                title: z.string().min(1),
                goal: z.string(),
                note: z.string(),
                passage: z.string().nullable().optional(),
                isListening: z.boolean().optional(),
                examples: z.array(
                  z.object({
                    japanese: z.string(),
                    reading: z.string(),
                    meaning: z.string(),
                    characters: z
                      .array(z.object({ glyph: z.string(), reading: z.string() }))
                      .optional(),
                  }),
                ),
                questions: z.array(practice).min(1),
              }),
            ),
          }),
        ),
      })
      .parse(body);
    const ids = b.units.flatMap((u) => u.lessons.map((l) => l.id));
    if (new Set(ids).size !== ids.length) throw new BadRequestException('ID bài bị trùng.');
    const result = await this.db.catalogs.updateOne(
      { _id: 'n5', version: b.version },
      { $set: { units: b.units }, $inc: { version: 1 } },
    );
    if (!result.modifiedCount) throw new BadRequestException('Catalog đã thay đổi, hãy tải lại.');
    await this.audit(req, 'catalog.save', 'n5');
    return { ok: true };
  }
  @Get('tickets') async tickets(@Req() req: UserRequest) {
    requireAdmin(req);
    return this.db.tickets
      .find()
      .select('-attachments.key')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
  }
  @Put('tickets/:id') async reply(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    requireAdmin(req);
    const b = z
      .object({
        response: z.string().trim().min(1).max(10000),
        version: z.number().int().nonnegative(),
      })
      .parse(body);
    const result = await this.db.tickets.updateOne(
      { _id: idSchema.parse(id), responseVersion: b.version },
      { $set: { response: b.response, status: 'answered' }, $inc: { responseVersion: 1 } },
    );
    if (!result.modifiedCount) throw new BadRequestException('Ticket đã thay đổi. Hãy tải lại.');
    await this.audit(req, 'ticket.reply', id);
    return { ok: true };
  }
}
