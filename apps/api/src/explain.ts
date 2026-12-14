import {
  Inject,
  Injectable,
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { dayKey } from '@learnjp/shared';
import { Database } from './database';
import type { PlayQuestion } from './game';
import { AllKeysFailedError, geminiKeysFromEnv, rotatingGenerator, type KeyCall } from './ai-keys';

/** Turns a prompt into an explanation. Replaced in tests so no request leaves the machine. */
export type ExplainGenerator = (prompt: string) => Promise<string>;

const SYSTEM_PROMPT = `Bạn là giáo viên tiếng Nhật trình độ JLPT N5, dạy học sinh người Việt.
Người học vừa trả lời sai một câu. Hãy giải thích bằng tiếng Việt, thân thiện, ngắn gọn (tối đa khoảng 120 từ), gồm:
1. Vì sao đáp án người học chọn chưa đúng (nếu đáp án đó có nghĩa, nói nghĩa của nó).
2. Quy tắc hoặc mẹo ghi nhớ cho đáp án đúng.
3. Một câu ví dụ tiếng Nhật ngắn kèm cách đọc hiragana trong ngoặc và nghĩa tiếng Việt.
Chỉ dùng văn bản thuần, không dùng Markdown, không chào hỏi.`;

/** Activities whose wrong answers are free text or strokes, where a written explanation adds little. */
const UNSUPPORTED_TYPES = new Set(['drawing']);

function describeAnswer(q: PlayQuestion, value: unknown): string {
  if (value === null || value === undefined || value === -1) return '(bỏ qua, không trả lời)';
  if (typeof value === 'number') return q.public.options?.[value] ?? String(value);
  return String(value).slice(0, 300);
}

export function buildExplainPrompt(q: PlayQuestion, userAnswer: unknown): string {
  const lines = [
    `Câu hỏi: ${q.public.text}`,
    q.public.form ? `Yêu cầu chia: ${q.public.baseForm} → ${q.public.form}` : '',
    q.public.options?.length ? `Các lựa chọn: ${q.public.options.join(' | ')}` : '',
    `Đáp án đúng: ${describeAnswer(q, q.answer)}`,
    `Người học trả lời: ${describeAnswer(q, userAnswer)}`,
    q.explanation ? `Lời giải ngắn có sẵn: ${q.explanation}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

function geminiCall(apiKey: string, model: string): KeyCall {
  // The SDK ships as an ES module; the API compiles to CommonJS, so load it with import().
  const client = import('@google/genai').then(({ GoogleGenAI }) => new GoogleGenAI({ apiKey }));
  return async (prompt, signal) => {
    const ai = await client;
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        // Room for any built-in reasoning plus a ~120-word answer. Thinking settings are left to
        // the model's default because newer Gemini models reject some thinkingConfig values.
        maxOutputTokens: 2048,
        abortSignal: signal,
        // Fail fast so rotatingGenerator can move to the next key instead of the SDK backing off.
        httpOptions: { retryOptions: { attempts: 1 } },
      },
    });
    return response.text ?? '';
  };
}

@Injectable()
export class ExplainService {
  generate: ExplainGenerator | null;
  readonly dailyLimit = Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 30);
  constructor(@Inject(Database) private readonly db: Database) {
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
    const keys = geminiKeysFromEnv();
    this.generate = keys.length
      ? rotatingGenerator(
          keys.map((key) => geminiCall(key, model)),
          {
            timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS) || undefined,
            log: (message) => console.warn('explain', message),
          },
        )
      : null;
  }

  async explain(userId: string, sessionId: string, index: number): Promise<{ text: string }> {
    if (!/^[0-9a-f]{24}$/.test(sessionId)) throw new NotFoundException();
    const game = await this.db.games.findOne({ _id: sessionId, userId }).lean();
    if (!game) throw new NotFoundException('Không có phiên.');
    if (game.activity === 'exam' && game.status !== 'completed')
      throw new ConflictException('Hãy nộp bài thi trước khi xem giải thích.');
    const q: PlayQuestion | undefined = game.questions[index];
    const record = game.answers.find((a: any) => a.index === index);
    const skipped = game.activity === 'exam' && !record;
    if (!q || (!record && !skipped)) throw new BadRequestException('Câu này chưa được trả lời.');
    if (record?.correct) throw new BadRequestException('Câu này đã trả lời đúng.');
    if (UNSUPPORTED_TYPES.has(q.public.type))
      throw new BadRequestException('Dạng câu này chưa hỗ trợ giải thích bằng AI.');

    const prompt = buildExplainPrompt(q, record?.answer);
    const key = createHash('sha256')
      .update(JSON.stringify([q.sourceId, q.raw?.version ?? 0, prompt]))
      .digest('hex');
    const cached = await this.db.explanations.findById(key).lean();
    if (cached) return { text: cached.text };

    if (!this.generate)
      throw new ServiceUnavailableException('Tính năng giải thích bằng AI chưa được bật.');
    const usageId = userId + ':' + dayKey(new Date());
    const usage = await this.db.aiUsage.findOneAndUpdate(
      { _id: usageId },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + 2 * 86400e3) } },
      { upsert: true, new: true },
    );
    if (usage.count > this.dailyLimit)
      throw new HttpException(
        'Bạn đã dùng hết lượt giải thích AI hôm nay. Hãy quay lại ngày mai.',
        429,
      );

    let text: string;
    try {
      text = await this.generate(prompt);
    } catch (e: any) {
      await this.db.aiUsage.updateOne({ _id: usageId }, { $inc: { count: -1 } });
      if (e instanceof AllKeysFailedError && e.quota)
        throw new ServiceUnavailableException('AI đang hết hạn mức. Hãy thử lại sau ít phút.');
      console.error('explain', e?.name, e?.message);
      throw new ServiceUnavailableException('Chưa lấy được giải thích. Hãy thử lại.');
    }
    if (!text) {
      await this.db.aiUsage.updateOne({ _id: usageId }, { $inc: { count: -1 } });
      throw new ServiceUnavailableException('Chưa lấy được giải thích. Hãy thử lại.');
    }
    await this.db.explanations.updateOne(
      { _id: key },
      { $setOnInsert: { text, sourceId: q.sourceId } },
      { upsert: true },
    );
    return { text };
  }
}
