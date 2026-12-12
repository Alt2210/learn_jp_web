import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  Inject,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import type { Response } from 'express';
import { Database } from '../database';
import { SessionGuard, UserRequest } from '../auth';
import { FileService } from '../files';
import { idSchema } from './validation';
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
