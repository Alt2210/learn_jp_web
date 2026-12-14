import {
  Controller,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  Inject,
  BadRequestException,
} from '@nestjs/common';
import { z } from 'zod';
import { Database } from '../database';
import { SessionGuard, UserRequest, requireAdmin } from '../auth';
import { GameService } from '../game';
import { idSchema } from './validation';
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
    this.game.invalidateBank();
    await this.audit(req, 'question.save', id);
    return next;
  }
  @Delete('questions/:id') async removeQuestion(@Req() req: UserRequest, @Param('id') id: string) {
    requireAdmin(req);
    await this.db.questions.updateOne({ _id: id }, { $set: { active: false } });
    this.game.invalidateBank();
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
