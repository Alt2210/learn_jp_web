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
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { rankedLeaderboardPageSize } from '@learnjp/shared';
import { SessionGuard, type UserRequest } from '../auth';
import { RankedService } from '../ranked/ranked.service';

const responseSchema = z.object({
  index: z.number().int().nonnegative(),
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
  constructor(@Inject(RankedService) private readonly ranked: RankedService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  status(@Req() req: UserRequest) {
    return this.ranked.status(req.user.id);
  }

  @Get('leaderboard')
  @Header('Cache-Control', 'private, no-store')
  leaderboard(@Req() req: UserRequest, @Query() query: unknown) {
    return this.ranked.leaderboard(req.user.id, leaderboardQuery.parse(query).page);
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
    const { index, answer } = responseSchema.parse(body);
    return this.ranked.answer(req.user.id, z.uuid().parse(id), index, answer);
  }
}
