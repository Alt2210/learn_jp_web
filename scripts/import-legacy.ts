import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { z } from 'zod';
import { convertSchool, convertQuestion, legacyReview } from './migration/convert';
async function main() {
  const file = process.argv.find((a) => a.endsWith('.json'));
  if (!file)
    throw Error(
      'Cách dùng: npm run import:legacy -- export.json [--apply]. Mặc định chỉ kiểm tra.',
    );
  const input = await readFile(path.resolve(file), 'utf8'),
    fingerprint = createHash('sha256').update(input).digest('hex');
  const data = z
    .object({
      format: z.literal('learnjp-firestore-v1'),
      users: z.array(
        z.object({
          uid: z.string().min(1),
          email: z.email(),
          profile: z.unknown(),
          progressV1: z.record(z.string(), z.unknown()),
          stats: z.unknown().optional(),
        }),
      ),
      questions: z.array(z.object({ id: z.string(), data: z.any() })).default([]),
    })
    .parse(JSON.parse(input));
  await mongoose.connect(
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/learnjp?replicaSet=rs0',
  );
  const report: any = {
    fingerprint,
    apply: process.argv.includes('--apply'),
    users: [],
    questions: data.questions.length,
    errors: [],
  };
  try {
    const users = mongoose.connection.collection('users'),
      schools = mongoose.connection.collection('schools'),
      legacy = mongoose.connection.collection('legacyarchives');
    for (const record of data.users) {
      try {
        const existing = await users.findOne({ email: record.email.toLowerCase() });
        if (existing && existing.legacyUid !== record.uid)
          throw Error(
            'Email đã có tài khoản web, cần liên kết định danh có kiểm chứng trước khi nhập.',
          );
        const userId = existing
          ? String(existing._id)
          : new mongoose.Types.ObjectId().toHexString();
        const old = await schools.findOne({ ownerId: userId });
        if (old) {
          report.users.push({ uid: record.uid, status: 'skipped-existing', userId });
          continue;
        }
        const state = convertSchool(record, userId, randomUUID());
        const reviewCards = legacyReview(record);
        if (report.apply) {
          const tx = await mongoose.startSession();
          try {
            await tx.withTransaction(async () => {
              if (!existing)
                await users.insertOne(
                  {
                    _id: new mongoose.Types.ObjectId(userId),
                    email: record.email.toLowerCase(),
                    passwordHash: await argon2.hash(randomBytes(48).toString('hex')),
                    role: 'player',
                    legacyUid: record.uid,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                  },
                  { session: tx },
                );
              await schools.insertOne(
                {
                  ownerId: userId,
                  state,
                  version: 0,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                },
                { session: tx },
              );
              await legacy.updateOne(
                { uid: record.uid },
                {
                  $setOnInsert: {
                    uid: record.uid,
                    fingerprint,
                    source: record,
                    importedAt: new Date(),
                  },
                },
                { upsert: true, session: tx },
              );
            });
          } finally {
            await tx.endSession();
          }
        }
        report.users.push({
          uid: record.uid,
          userId,
          status: report.apply ? 'imported' : 'valid',
          lessons: state.lessons.length,
          placements: state.placements.length,
          reviewCards: reviewCards.length,
          gold: state.gold,
          wood: state.wood,
        });
      } catch (e: any) {
        report.errors.push({ uid: record.uid, message: e.message });
      }
    }
    for (const row of data.questions) {
      try {
        const question = convertQuestion(row.data, row.id);
        if (report.apply)
          await mongoose.connection.collection('questions').updateOne(
            { _id: row.id as any },
            {
              $setOnInsert: {
                data: question,
                active: true,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            },
            { upsert: true },
          );
      } catch (e: any) {
        report.errors.push({ question: row.id, message: e.message });
      }
    }
    await mkdir('.local/migration', { recursive: true });
    const reportFile = path.resolve('.local/migration/report-' + Date.now() + '.json');
    await writeFile(reportFile, JSON.stringify(report, null, 2));
    console.log(
      'Báo cáo: ' +
        reportFile +
        '\nTài khoản kiểm tra: ' +
        report.users.length +
        '; lỗi: ' +
        report.errors.length +
        '\nTài khoản nhập mới dùng Quên mật khẩu để thiết lập mật khẩu web. Các slot gốc được lưu trong legacyarchives để đối soát.',
    );
    if (report.errors.length) process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
