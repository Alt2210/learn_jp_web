import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { rankedLeaderboardPageSize } from '@learnjp/shared';
import { SessionGuard, type UserRequest } from '../auth';
import { RankedService } from '../ranked/ranked.service';
import { ExplainService } from '../explain';

const responseSchema = z.object({
  index: z.number().int().nonnegative(),
  questionToken: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
  answer: z
    .union([
      z.string().min(1).max(100),
      z.number().int().min(0).max(20),
      z.array(z.number().int().min(0).max(20)).min(2).max(20),
    ])
    .nullable(),
});
const leaderboardQuery = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(Math.floor(Number.MAX_SAFE_INTEGER / rankedLeaderboardPageSize))
    .default(1),
});

@Controller('api/ranked')
@UseGuards(SessionGuard)
export class RankedController {
  constructor(
    @Inject(RankedService) private readonly ranked: RankedService,
    @Inject(ExplainService) private readonly explainer: ExplainService,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  status(@Req() req: UserRequest) {
    return this.ranked.status(req.user.id);
  }

  @Sse('events')
  events(@Req() req: UserRequest) {
    return this.ranked.events(req.user.id);
  }

  @Get('leaderboard')
  @Header('Cache-Control', 'private, no-store')
  leaderboard(@Req() req: UserRequest, @Query() query: unknown) {
    return this.ranked.leaderboard(req.user.id, leaderboardQuery.parse(query).page);
  }

  @Get('history')
  @Header('Cache-Control', 'private, no-store')
  history(@Req() req: UserRequest) {
    return this.ranked.history(req.user.id);
  }

  @Get('progress')
  @Header('Cache-Control', 'private, no-store')
  progress(@Req() req: UserRequest) {
    return this.ranked.progress(req.user.id);
  }

  @Post('queue')
  @Header('Cache-Control', 'private, no-store')
  join(@Req() req: UserRequest) {
    return this.ranked.join(req.user.id);
  }

  @Post('queue/heartbeat')
  @Header('Cache-Control', 'private, no-store')
  heartbeat(@Req() req: UserRequest) {
    return this.ranked.join(req.user.id, true);
  }

  @Delete('queue')
  @Header('Cache-Control', 'private, no-store')
  leave(@Req() req: UserRequest) {
    return this.ranked.leaveQueue(req.user.id);
  }

  @Post('matches/:id/answers')
  @Header('Cache-Control', 'private, no-store')
  answer(@Req() req: UserRequest, @Param('id') id: string, @Body() body: unknown) {
    const { index, answer, questionToken } = responseSchema.parse(body);
    return this.ranked.answer(req.user.id, z.uuid().parse(id), index, answer, questionToken);
  }

  @Post('matches/:id/explain')
  async explain(@Req() req: UserRequest, @Param('id') id: string, @Body() body: unknown) {
    const { index } = z.object({ index: z.number().int().nonnegative() }).parse(body);
    const items = await this.ranked.review(req.user.id, z.uuid().parse(id));
    return this.explainer.explainRanked(req.user.id, items[index]);
  }

  @Get('matches/:id/review')
  @Header('Cache-Control', 'private, no-store')
  review(@Req() req: UserRequest, @Param('id') id: string) {
    return this.ranked.review(req.user.id, z.uuid().parse(id));
  }
}
