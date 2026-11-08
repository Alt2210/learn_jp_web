import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { Database } from './database';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from './paths';
@Injectable()
export class FileService {
  readonly dir = path.join(projectRoot, '.local/uploads');
  readonly s3 = process.env.S3_BUCKET
    ? new S3Client({
        region: process.env.S3_REGION || 'us-east-1',
        endpoint: process.env.S3_ENDPOINT || undefined,
        forcePathStyle: !!process.env.S3_ENDPOINT,
        credentials: process.env.S3_ACCESS_KEY_ID
          ? {
              accessKeyId: process.env.S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
            }
          : undefined,
      })
    : null;
  constructor(@Inject(Database) readonly db: Database) {}
  async put(file: Express.Multer.File) {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimes: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain',
      '.csv': 'text/csv',
      '.log': 'text/plain',
    };
    if (!mimes[ext] || file.size < 1 || file.size > 10 * 1024 * 1024)
      throw new BadRequestException(
        'Tệp phải thuộc PNG/JPG/WEBP/PDF/TXT/CSV/LOG và tối đa 10 MiB.',
      );
    const b = file.buffer;
    if (
      (ext === '.png' && b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') ||
      (['.jpg', '.jpeg'].includes(ext) && b.subarray(0, 3).toString('hex') !== 'ffd8ff') ||
      (ext === '.pdf' && b.subarray(0, 5).toString() !== '%PDF-') ||
      (ext === '.webp' &&
        (b.subarray(0, 4).toString() !== 'RIFF' || b.subarray(8, 12).toString() !== 'WEBP')) ||
      (['.txt', '.csv', '.log'].includes(ext) && b.includes(0))
    )
      throw new BadRequestException('Nội dung tệp không khớp loại cho phép.');
    const key = randomUUID() + ext;
    const meta = {
      id: randomUUID(),
      key,
      name: path.basename(file.originalname).slice(0, 150),
      mime: mimes[ext],
      size: file.size,
    };
    if (this.s3)
      await this.s3.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: key,
          Body: b,
          ContentType: meta.mime,
        }),
      );
    else {
      await mkdir(this.dir, { recursive: true });
      await writeFile(path.join(this.dir, key), b);
    }
    return meta;
  }
  async remove(key: string) {
    if (this.s3)
      await this.s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
    else await unlink(path.join(this.dir, key)).catch(() => {});
  }
  async get(key: string) {
    if (!/^[\w-]+\.[a-z]+$/.test(key)) throw new NotFoundException();
    if (this.s3) {
      const r = await this.s3.send(
        new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
      );
      return Buffer.from(await r.Body!.transformToByteArray());
    }
    return readFile(path.join(this.dir, key));
  }
}
