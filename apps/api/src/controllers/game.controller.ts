import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  Inject,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import { rateReview, dayKey, ACTION_SCHEMA, applyAction, Unit } from '@learnjp/shared';
import { Database } from '../database';
import { SessionGuard, UserRequest } from '../auth';
import { GameService } from '../game';
import { ExplainService } from '../explain';
import { idSchema } from './validation';
const op = z.object({ operationId: z.string().regex(/^[\w-]{8,100}$/) });
@Controller('api')
@UseGuards(SessionGuard)
export class GameController {
  constructor(
    @Inject(Database) readonly db: Database,
    @Inject(GameService) readonly game: GameService,
    @Inject(ExplainService) readonly explainer: ExplainService,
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
  @Post('sessions/:id/explain') explain(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const { index } = z.object({ index: z.number().int().min(0).max(100) }).parse(body);
    return this.explainer.explain(req.user.id, idSchema.parse(id), index);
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
