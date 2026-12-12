import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Types } from 'mongoose';
import { z } from 'zod';
import {
  schoolLevel,
  type School,
  type SchoolVisit,
  type SchoolVisitPage,
  type SchoolVisitSettings,
  type SchoolVisitSummary,
} from '@learnjp/shared';
import { SessionGuard, type UserRequest } from '../auth';
import { Database } from '../database';
import { idSchema } from './validation';

const pageSize = 20;
const openForVisits = { $ne: false };
const settingsSchema = z.object({ enabled: z.boolean() });
const searchSchema = z.object({
  q: z.string().trim().max(40).default(''),
  cursor: idSchema.optional(),
});

type DirectoryEntry = { _id: Types.ObjectId; state: Pick<School, 'profile' | 'xp'> };

function summarize({ _id, state }: DirectoryEntry): SchoolVisitSummary {
  return { id: String(_id), name: state.profile.schoolName, level: schoolLevel(state) };
}

@Controller('api/school-visits')
@UseGuards(SessionGuard)
export class SchoolVisitsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get('settings')
  @Header('Cache-Control', 'private, no-store')
  async settings(@Req() req: UserRequest): Promise<SchoolVisitSettings> {
    const school = await this.db.schools
      .findOne({ ownerId: req.user.id })
      .select('visitsEnabled')
      .lean();
    if (!school) throw new NotFoundException('Không tìm thấy trường.');
    return { enabled: school.visitsEnabled !== false };
  }

  @Put('settings')
  @Header('Cache-Control', 'private, no-store')
  async updateSettings(
    @Req() req: UserRequest,
    @Body() body: unknown,
  ): Promise<SchoolVisitSettings> {
    const settings = settingsSchema.parse(body);
    const updated = await this.db.schools.updateOne(
      { ownerId: req.user.id },
      { $set: { visitsEnabled: settings.enabled } },
    );
    if (!updated.matchedCount) throw new NotFoundException('Không tìm thấy trường.');
    return settings;
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() req: UserRequest, @Query() query: unknown): Promise<SchoolVisitPage> {
    const { q, cursor } = searchSchema.parse(query);
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const results: DirectoryEntry[] = await this.db.schools
      .find({
        visitsEnabled: openForVisits,
        ownerId: { $ne: req.user.id },
        ...(q ? { 'state.profile.schoolName': { $regex: escaped, $options: 'i' } } : {}),
        ...(cursor ? { _id: { $lt: cursor } } : {}),
      })
      .select('state.profile.schoolName state.xp')
      .sort({ _id: -1 })
      .limit(pageSize + 1)
      .lean();
    const schools = results.slice(0, pageSize).map(summarize);
    return {
      schools,
      nextCursor: results.length > pageSize ? schools[pageSize - 1].id : null,
    };
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async visit(@Req() req: UserRequest, @Param('id') id: string): Promise<SchoolVisit> {
    const school = await this.db.schools
      .findOne({
        _id: idSchema.parse(id),
        visitsEnabled: openForVisits,
        ownerId: { $ne: req.user.id },
      })
      .select(
        'state.profile.schoolName state.xp state.plots state.placements state.facilities state.residents',
      )
      .lean();
    if (!school) throw new NotFoundException('Trường này hiện không mở cửa đón khách.');
    const { plots, placements, residents, facilities }: School = school.state;
    return {
      ...summarize(school),
      campus: {
        plots,
        placements: placements.map(({ id, kind, x, y, rotated }) => ({ id, kind, x, y, rotated })),
        residents,
        facilities: Object.fromEntries(
          Object.entries(facilities).map(([kind, { level }]) => [kind, { level }]),
        ),
      },
    };
  }
}
