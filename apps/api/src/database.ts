import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Schema, ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import { School } from '@learnjp/shared';
const mixed = Schema.Types.Mixed;
@Injectable()
export class Database {
  readonly users;
  readonly schools;
  readonly sessions;
  readonly operations;
  readonly games;
  readonly questions;
  readonly catalogs;
  readonly tickets;
  readonly resets;
  readonly audits;
  readonly rankedPlayers;
  readonly rankedMatches;
  readonly explanations;
  readonly aiUsage;
  constructor(@InjectConnection() readonly connection: Connection) {
    const model = (
      name: string,
      definition: Record<string, unknown>,
      indexes: [Record<string, 1 | -1>, Record<string, unknown>][] = [],
    ): any => {
      const schema = new Schema(definition as any, {
        timestamps: true,
        versionKey: false,
        minimize: false,
      });
      for (const [fields, options] of indexes) schema.index(fields, options);
      return connection.model(name, schema);
    };
    this.users = model('User', {
      email: { type: String, required: true, unique: true },
      passwordHash: { type: String, required: true },
      role: { type: String, enum: ['player', 'admin'], default: 'player' },
      legacyUid: String,
    });
    this.schools = model('School', {
      ownerId: { type: String, required: true, unique: true },
      state: { type: mixed, required: true },
      version: { type: Number, required: true },
      visitsEnabled: { type: Boolean, default: true },
    });
    this.sessions = model(
      'AuthSession',
      { tokenHash: { type: String, unique: true }, userId: String, csrf: String, expiresAt: Date },
      [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
    );
    this.operations = model(
      'Operation',
      { userId: String, operationId: String, payloadHash: String, result: mixed },
      [[{ userId: 1, operationId: 1 }, { unique: true }]],
    );
    this.games = model(
      'GameSession',
      {
        userId: String,
        activity: String,
        level: Number,
        practice: Boolean,
        questions: [mixed],
        answers: [mixed],
        hp: Number,
        status: String,
        result: mixed,
        lessonId: String,
        expiresAt: Date,
      },
      [[{ userId: 1, createdAt: -1 }, {}]],
    );
    this.questions = model('Question', { _id: String, data: mixed, active: Boolean });
    this.catalogs = model('Catalog', { _id: String, units: [mixed], version: Number });
    this.tickets = model(
      'Ticket',
      {
        ownerId: String,
        operationId: String,
        payloadHash: String,
        title: String,
        issueType: String,
        otherIssueType: String,
        body: String,
        attachments: [mixed],
        response: String,
        responseVersion: Number,
        readVersion: Number,
        status: String,
      },
      [
        [{ ownerId: 1, createdAt: -1 }, {}],
        [
          { ownerId: 1, operationId: 1 },
          { unique: true, partialFilterExpression: { operationId: { $type: 'string' } } },
        ],
      ],
    );
    this.resets = model(
      'PasswordReset',
      { tokenHash: { type: String, unique: true }, userId: String, expiresAt: Date },
      [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
    );
    this.audits = model('AuditEvent', { actorId: String, action: String, targetId: String });
    this.rankedPlayers = model(
      'RankedPlayer',
      {
        _id: String,
        elo: Number,
        queuedAt: Number,
        heartbeatAt: Number,
        activeMatch: String,
        lastMatch: String,
        rewardDay: String,
        rewardWins: Number,
      },
      [[{ activeMatch: 1, heartbeatAt: 1, queuedAt: 1 }, {}]],
    );
    this.rankedMatches = model(
      'RankedMatch',
      {
        _id: String,
        level: String,
        phased: Boolean,
        sectionBreakMs: Number,
        questionKey: String,
        startsAt: Number,
        endsAt: Number,
        questions: [mixed],
        players: [mixed],
        result: mixed,
      },
      [[{ 'players.userId': 1, endsAt: -1 }, {}]],
    );
    // AI explanations are shared by every learner who picks the same wrong answer.
    this.explanations = model('AiExplanation', { _id: String, text: String, sourceId: String });
    this.aiUsage = model('AiUsage', { _id: String, count: Number, expiresAt: Date }, [
      [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
    ]);
  }
  async init() {
    await Promise.all(
      [
        this.users,
        this.schools,
        this.sessions,
        this.operations,
        this.games,
        this.questions,
        this.catalogs,
        this.tickets,
        this.resets,
        this.audits,
        this.rankedPlayers,
        this.rankedMatches,
        this.explanations,
        this.aiUsage,
      ].map((m) => m.init()),
    );
  }
  async school(userId: string): Promise<School> {
    const doc = await this.schools.findOne({ ownerId: userId }).lean();
    if (!doc) throw new NotFoundException('Không tìm thấy trường.');
    return doc.state;
  }
  async mutate(
    userId: string,
    operationId: string,
    payload: unknown,
    expectedVersion: number | undefined,
    change: (s: School, tx: ClientSession) => Promise<unknown> | unknown,
  ) {
    if (!/^[\w-]{8,100}$/.test(operationId))
      throw new BadRequestException('Mã thao tác không hợp lệ.');
    const payloadHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    const run = () =>
      this.connection.transaction(async (tx) => {
        const old = await this.operations.findOne({ userId, operationId }).session(tx).lean();
        if (old) {
          if (old.payloadHash !== payloadHash)
            throw new ConflictException('Mã thao tác đã dùng cho dữ liệu khác.');
          return old.result;
        }
        const doc = await this.schools.findOne({ ownerId: userId }).session(tx).lean();
        if (!doc) throw new NotFoundException('Không có trường.');
        if (expectedVersion !== undefined && doc.version !== expectedVersion)
          throw new ConflictException('Trường đã thay đổi ở nơi khác. Hãy tải lại rồi thử lại.');
        const state: School = structuredClone(doc.state);
        const extra = await change(state, tx);
        state.version = doc.version + 1;
        const update = await this.schools.updateOne(
          { _id: doc._id, version: doc.version },
          { $set: { state, version: state.version } },
          { session: tx },
        );
        if (!update.modifiedCount)
          throw new ConflictException('Dữ liệu đang thay đổi, hãy thử lại.');
        const result = { school: state, extra };
        await this.operations.create([{ userId, operationId, payloadHash, result }], {
          session: tx,
        });
        return result;
      });
    try {
      return await run();
    } catch (e: any) {
      if (e?.code === 11000) {
        const old = await this.operations.findOne({ userId, operationId }).lean();
        if (old && old.payloadHash === payloadHash) return old.result;
        throw new ConflictException('Thao tác đang được xử lý.');
      }
      throw e;
    }
  }
}
