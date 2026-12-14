import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Database } from './database';
import {
  Question,
  PublicQuestion,
  School,
  ACTIVITIES,
  dictationCorrect,
  recordAnswerAt,
  buildMockExam,
  answerForQuestion,
  VERB_BANK,
  KANJI_MASKS,
  finishReward,
  grant,
  dayKey,
} from '@learnjp/shared';
import { randomInt } from 'node:crypto';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import path from 'node:path';
import { projectRoot } from './paths';
export interface PlayQuestion {
  public: PublicQuestion;
  answer: string | number;
  explanation: string;
  sourceId: string;
  kind: string;
  raw?: Question;
}
const shuffle = <T>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
function choose(q: Question, activity: string, bank: Question[]): PlayQuestion {
  let text = q.sentenceWithBlank || q.text,
    options = q.options,
    answer: string | number = q.correctOptionIndex ?? 0,
    type = 'choice',
    audioText: string | undefined,
    words: string[] | undefined,
    form: string | undefined;
  if (q.type === 'listening') {
    audioText = q.expectedText;
    if (activity === 'dialogue' || activity === 'exam') {
      options = shuffle([
        ...new Set([
          q.expectedText!,
          ...bank.filter((x) => x.type === 'listening').map((x) => x.expectedText!),
        ]),
      ]).slice(0, 4);
      if (!options.includes(q.expectedText!)) options[0] = q.expectedText!;
      answer = options.indexOf(q.expectedText!);
    } else {
      type = 'text';
      answer = q.expectedText!;
    }
  }
  if (q.type === 'grammarArrange') {
    type = 'arrange';
    words = shuffle(q.jumbledWords!);
    answer = q.correctOrder!.join(' ');
  }
  if (q.type === 'verbConjugation') {
    form = shuffle(Object.keys(q.forms!))[0];
    options = shuffle([
      q.forms![form],
      ...Object.entries(q.forms!)
        .filter(([k, v]) => k !== form && v !== q.forms![form!])
        .map(([, v]) => v)
        .slice(0, 3),
    ]);
    answer = options.indexOf(q.forms![form]);
    text = q.text + ' · ' + q.baseForm + ' → ' + form;
  }
  if (q.type === 'kanjiWriting') {
    if (activity === 'locker' || activity === 'exam') {
      options = shuffle(bank.filter((x) => x.type === 'kanjiWriting').map((x) => x.kanji!)).slice(
        0,
        6,
      );
      if (!options.includes(q.kanji!)) options[0] = q.kanji!;
      answer = options.indexOf(q.kanji!);
      text = q.text.replace(q.kanji!, '…');
    } else {
      type = 'drawing';
      answer = q.kanji!;
    }
  }
  return {
    public: {
      id: q.id,
      type,
      skillCategory: q.skillCategory,
      text,
      options,
      words,
      kanji: type === 'drawing' ? q.kanji : undefined,
      audioText,
      audioUrl: q.audioUrl,
      form,
      baseForm: q.baseForm,
      meaning: q.text,
    },
    answer,
    explanation: answerForQuestion(q).explanation,
    sourceId: q.id,
    kind: q.type,
    raw: q,
  };
}
export function gradeDrawing(answer: unknown, kanji: string) {
  if (!Array.isArray(answer) || answer.length > 64) return false;
  const strokes = answer as number[][][];
  if (strokes.flat().length < 12 || strokes.flat().length > 5000) return false;
  GlobalFonts.registerFromPath(
    path.join(projectRoot, 'apps/web/public/assets/fonts/NotoSansJP-Regular.ttf'),
    'LearnJP',
  );
  const edge = 96;
  const make = (ref: boolean) => {
    const cv = createCanvas(edge, edge),
      c = cv.getContext('2d');
    c.fillStyle = 'white';
    c.fillRect(0, 0, edge, edge);
    c.fillStyle = 'black';
    if (ref) {
      c.font = '72px LearnJP';
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      const metrics = c.measureText(kanji);
      c.fillText(
        kanji,
        48,
        48 + (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2,
      );
    } else {
      c.strokeStyle = 'black';
      c.lineWidth = 3;
      c.lineCap = 'round';
      for (const stroke of strokes) {
        for (let i = 0; i < stroke.length; i++) {
          const pt = stroke[i];
          if (
            !Array.isArray(pt) ||
            pt.length !== 2 ||
            pt.some((n) => !Number.isFinite(n) || n < 0 || n > 1)
          )
            return null;
          if (i) {
            c.beginPath();
            c.moveTo(stroke[i - 1][0] * 96, stroke[i - 1][1] * 96);
            c.lineTo(pt[0] * 96, pt[1] * 96);
            c.stroke();
          }
        }
      }
    }
    const data = c.getImageData(0, 0, edge, edge).data;
    return Array.from({ length: edge * edge }, (_, i) => data[i * 4] < 100);
  };
  const user = make(false),
    ref = (KANJI_MASKS as Record<string, number[]>)[kanji]?.map(Boolean) || make(true);
  if (!user || !ref) return false;
  const count = (a: boolean[]) => a.filter(Boolean).length;
  const coverage = (a: boolean[], b: boolean[]) => {
    let n = 0;
    for (let y = 0; y < 96; y++)
      for (let x = 0; x < 96; x++) {
        if (!a[y * 96 + x]) continue;
        let found = false;
        for (let dy = -2; dy <= 2 && !found; dy++)
          for (let dx = -2; dx <= 2; dx++)
            if (
              x + dx >= 0 &&
              x + dx < 96 &&
              y + dy >= 0 &&
              y + dy < 96 &&
              b[(y + dy) * 96 + x + dx]
            ) {
              found = true;
              break;
            }
        if (found) n++;
      }
    return n / Math.max(1, count(a));
  };
  return count(user) > 8 && coverage(user, ref) >= 0.55 && coverage(ref, user) >= 0.55;
}
@Injectable()
export class GameService {
  constructor(@Inject(Database) readonly db: Database) {}
  private bank?: { expires: number; loading: Promise<Question[]> };

  invalidateBank() {
    this.bank = undefined;
  }

  private async activeQuestions() {
    if (this.bank && Date.now() < this.bank.expires) return this.bank.loading;
    const loading: Promise<Question[]> = this.db.questions
      .find({ active: true })
      .select('data -_id')
      .lean()
      .exec()
      .then((rows: { data: Question }[]) => rows.map((row) => row.data));
    this.bank = { expires: Date.now() + 60000, loading };
    try {
      return await loading;
    } catch (error) {
      if (this.bank?.loading === loading) this.invalidateBank();
      throw error;
    }
  }
  async catalog() {
    return (await this.db.catalogs.findById('n5').lean())?.units || [];
  }
  async create(
    userId: string,
    activity: string,
    level: number,
    lessonId?: string,
    practice = false,
  ) {
    if (!ACTIVITIES.some((a) => a.id === activity) && !['lesson', 'dictation'].includes(activity))
      throw new BadRequestException('Hoạt động không hợp lệ.');
    const all: Question[] = activity === 'lesson' ? [] : await this.activeQuestions();
    const filtered = all.filter((q) => q.difficultyLevel <= level);
    const bank = activity === 'exam' || !filtered.length ? all : filtered;
    let questions: PlayQuestion[] = [];
    if (activity === 'lesson') {
      const units = await this.catalog();
      const lesson = units.flatMap((u: any) => u.lessons).find((l: any) => l.id === lessonId);
      if (!lesson) throw new NotFoundException('Không có bài học.');
      const lessons = units.flatMap((u: any) => u.lessons),
        position = lessons.findIndex((l: any) => l.id === lessonId),
        school = await this.db.school(userId);
      if (position > 0 && !school.lessons.includes(lessons[position - 1].id))
        throw new BadRequestException('Hãy hoàn thành bài học phía trước.');
      questions = lesson.questions.map((q: any, i: number) => ({
        public: {
          id: lesson.id + '.' + i,
          type: 'choice',
          skillCategory: 'general',
          text: q.prompt,
          options: q.options,
          audioText: q.audioText,
        },
        answer: q.correctIndex,
        explanation: q.explanation,
        sourceId: lesson.id + '.' + i,
        kind: 'lesson',
        raw: {
          id: lesson.id + '.' + i,
          type: 'multipleChoice',
          skillCategory: lesson.id.includes('kanji')
            ? 'kanji'
            : /grammar|daily_actions/.test(lesson.id)
              ? 'bunpou'
              : lesson.id.includes('listening')
                ? 'choukai'
                : lesson.id.includes('reading')
                  ? 'dokkai'
                  : 'goi',
          difficultyLevel: 1,
          version: 1,
          text: q.prompt,
          options: q.options,
          correctOptionIndex: q.correctIndex,
        },
      }));
    } else if (activity === 'reading') {
      const passage = shuffle(all.filter((q) => q.type === 'readingPassage'))[0];
      questions = passage.questions!.map((q, i) => {
        const play = choose({ ...q, id: passage.id + '.' + i }, activity, bank);
        play.public.content = passage.content;
        play.public.passageTitle = passage.text;
        return play;
      });
    } else if (activity === 'exam') {
      questions = buildMockExam(all).map((x, i) => ({
        public: {
          id: 'exam.' + i,
          type: 'choice',
          skillCategory: x.skill,
          text: x.prompt,
          options: x.options,
          audioText: x.skill === 'choukai' ? x.question.expectedText : undefined,
        },
        answer: x.correctIndex,
        explanation: x.question.explanation || '',
        sourceId: x.question.id,
        kind: x.question.type,
        raw: x.question,
      }));
    } else {
      const typeMap: Record<string, string[]> = {
        runner: ['multipleChoice', 'fillInBlank', 'listening', 'grammarArrange'],
        catch: ['multipleChoice'],
        arrange: ['grammarArrange'],
        verb: ['verbConjugation'],
        locker: ['kanjiWriting'],
        drawing: ['kanjiWriting'],
        listening: ['listening'],
        dialogue: ['multipleChoice'],
        dictation: ['listening'],
        quiz: ['multipleChoice', 'fillInBlank'],
        review: ['multipleChoice', 'fillInBlank', 'grammarArrange', 'listening'],
      };
      let pool = bank.filter((q) => typeMap[activity]?.includes(q.type));
      if (['runner', 'catch'].includes(activity))
        pool = pool.filter((q) => q.skillCategory === 'goi');
      if (activity === 'arrange') pool = pool.filter((q) => q.skillCategory === 'bunpou');
      if (activity !== 'review' && ['dialogue', 'listening'].includes(activity)) {
        const skill = activity === 'listening' ? 'choukai' : 'dokkai';
        pool = bank.filter((q) => q.type === 'multipleChoice' && q.skillCategory === skill);
        if (!pool.length) pool = all.filter((q) => q.type === 'multipleChoice');
      } else if (['verb', 'locker'].includes(activity))
        pool = all.filter((q) => typeMap[activity].includes(q.type));
      if (activity === 'verb') {
        const builtIn = (v: (typeof VERB_BANK)[number], i: number): Question => ({
          id: 'verb.' + i,
          type: 'verbConjugation',
          text: v.meaning,
          stem: v.stem,
          baseForm: v.base,
          forms: v.forms,
          skillCategory: 'bunpou',
          difficultyLevel: 1,
          version: 1,
        });
        pool =
          pool.length >= 4
            ? pool.map((q) => {
                const i = VERB_BANK.findIndex((v) => v.meaning === q.text);
                return i >= 0 ? builtIn(VERB_BANK[i], i) : q;
              })
            : VERB_BANK.map(builtIn);
      }

      if (!pool.length && activity !== 'review')
        throw new BadRequestException(
          activity === 'review'
            ? 'Chưa có câu cần ôn. Hãy học hoặc thử thách trước nhé.'
            : 'Chưa có câu hỏi phù hợp.',
        );
      if (activity === 'review') {
        const school = await this.db.school(userId),
          now = new Date().toISOString();
        const cards = Object.values(school.review)
          .filter(
            (c: any) =>
              (c.lapses > 0 || c.due <= now) &&
              c.play &&
              ['multipleChoice', 'fillInBlank', 'listening', 'grammarArrange', 'lesson'].includes(
                c.play.kind,
              ),
          )
          .sort((a: any, b: any) => (b.lapses || 0) - (a.lapses || 0))
          .slice(0, 8) as any[];
        if (!cards.length)
          throw new BadRequestException('Chưa có câu cần ôn. Hãy học hoặc thử thách trước nhé.');
        questions = Array.from({ length: 8 }, (_, i) => {
          const play = cards[i % cards.length].play;
          return play.raw ? choose(play.raw, 'review', all) : play;
        });
      } else if (['runner', 'arrange'].includes(activity)) {
        const seen = new Set<string>();
        questions = Array.from({ length: 8 }, () => {
          let candidates = pool.filter((q) => !seen.has(q.text));
          if (!candidates.length) {
            seen.clear();
            candidates = pool;
          }
          const q = candidates[randomInt(candidates.length)];
          seen.add(q.text);
          return choose(q, activity, all);
        });
      } else
        questions = Array.from({ length: 8 }, () =>
          choose(pool[randomInt(pool.length)], activity, all),
        );
      if (activity === 'locker' && pool.length < 6) {
        const chars = [
            '水',
            '火',
            '木',
            '日',
            '月',
            '山',
            '川',
            '田',
            '土',
            '金',
            '人',
            '口',
            '目',
            '耳',
            '手',
          ],
          meanings = [
            'Nước',
            'Lửa',
            'Cây',
            'Mặt trời',
            'Mặt trăng',
            'Núi',
            'Sông',
            'Ruộng',
            'Đất',
            'Vàng',
            'Người',
            'Miệng',
            'Mắt',
            'Tai',
            'Tay',
          ];
        questions = Array.from({ length: 8 }, () => {
          const selected = shuffle(chars).slice(0, 6),
            target = randomInt(6);
          return {
            public: {
              id: 'locker.' + chars.indexOf(selected[target]),
              type: 'choice',
              skillCategory: 'kanji',
              text: 'Tìm Kanji mang nghĩa: ' + meanings[chars.indexOf(selected[target])],
              options: selected,
            },
            answer: target,
            explanation: selected[target],
            sourceId: 'locker.' + chars.indexOf(selected[target]),
            kind: 'multipleChoice',
          };
        });
      }
    }
    const game = await this.db.games.create({
      userId,
      activity,
      level,
      lessonId,
      practice: activity === 'exam' || activity === 'lesson' ? false : practice,
      questions,
      answers: [],
      hp: 100,
      status: 'active',
      expiresAt: new Date(Date.now() + (activity === 'exam' ? 25 : 60) * 60e3),
    });
    return this.publicSession(game.toObject());
  }
  publicSession(game: any) {
    return {
      id: String(game._id),
      activity: game.activity,
      level: game.level,
      practice: game.practice,
      lessonId: game.lessonId,
      expiresAt: game.expiresAt,
      status: game.status,
      hp: game.hp,
      total: game.questions.length,
      index: game.answers.length,
      engineAnswer: ['catch'].includes(game.activity)
        ? game.questions[game.answers.length]?.answer
        : undefined,
      questions:
        game.activity === 'exam' ? game.questions.map((q: PlayQuestion) => q.public) : undefined,
      question: game.activity === 'exam' ? undefined : game.questions[game.answers.length]?.public,
      answers: game.answers.map((a: any) => ({
        index: a.index,
        answer: a.answer,
        correct: game.activity === 'exam' && game.status === 'active' ? undefined : a.correct,
      })),
      result: game.result,
    };
  }
  async get(userId: string, id: string) {
    if (!/^[0-9a-f]{24}$/.test(id)) throw new NotFoundException();
    const game = await this.db.games.findOne({ _id: id, userId }).lean();
    if (!game) throw new NotFoundException('Không có phiên.');
    return this.publicSession(game);
  }
  async answer(userId: string, id: string, index: number, answer: unknown) {
    const game = await this.db.games.findOne({ _id: id, userId }).lean();
    if (!game) throw new NotFoundException();
    if (game.status !== 'active' || new Date(game.expiresAt).getTime() < Date.now())
      throw new ConflictException('Phiên đã kết thúc hoặc hết giờ.');
    if (game.hp <= 0 && !game.practice && game.activity !== 'reading')
      throw new ConflictException('Phiên đã hết HP. Hãy xem kết quả.');
    if (index !== game.answers.length && game.activity !== 'exam')
      throw new ConflictException('Câu đã trả lời hoặc chưa đến lượt.');
    if (index < 0 || index >= game.questions.length) throw new BadRequestException();
    if (game.activity !== 'exam' && game.answers.some((a: any) => a.index === index))
      return this.get(userId, id);
    const q: PlayQuestion = game.questions[index];
    const correct =
      q.public.type === 'drawing'
        ? gradeDrawing(answer, String(q.answer))
        : typeof q.answer === 'number'
          ? answer === q.answer
          : typeof answer === 'string' &&
            (game.activity === 'dictation'
              ? dictationCorrect(answer, String(q.answer))
              : q.public.type === 'arrange'
                ? answer === q.answer
                : answer.trim().toLowerCase() === String(q.answer).toLowerCase());
    const answers = [
        ...game.answers.filter((a: any) => a.index !== index),
        { index, answer, correct },
      ],
      hp =
        game.practice ||
        game.activity === 'exam' ||
        game.activity === 'lesson' ||
        game.activity === 'review'
          ? 100
          : Math.max(
              0,
              game.hp -
                (correct || (game.activity === 'runner' && answers.length === game.questions.length)
                  ? 0
                  : game.activity === 'reading'
                    ? 15
                    : 20),
            );
    let snapshot: School | undefined;
    if (game.activity === 'exam') {
      const r = await this.db.games.updateOne(
        { _id: id, userId, status: 'active', answers: game.answers },
        { $set: { answers, hp } },
      );
      if (!r.modifiedCount) throw new ConflictException('Câu đang được cập nhật.');
    } else {
      const changed = await this.db.mutate(
        userId,
        'answer-' + id + '-' + index,
        { index, answer },
        undefined,
        async (s, tx) => {
          const r = await this.db.games.updateOne(
            { _id: id, userId, status: 'active', answers: game.answers },
            { $set: { answers, hp } },
            { session: tx },
          );
          if (!r.modifiedCount) throw new ConflictException('Câu đang được cập nhật.');
          this.record(s, q, correct, true, game.activity !== 'review');
        },
      );
      snapshot = changed.school;
    }
    return {
      ...this.publicSession({ ...game, answers, hp }),
      school: snapshot,
      feedback:
        game.activity === 'exam'
          ? undefined
          : { correct, answer: q.answer, explanation: q.explanation },
    };
  }
  record(s: School, q: PlayQuestion, correct: boolean, stats = true, quests = true) {
    const now = new Date(),
      day = dayKey(now);
    s.daily[day] ??= { correct: 0, sessions: 0 };
    if (correct && quests) s.daily[day].correct++;
    s.study ??= { todayKey: day, todayCount: 0, activityDays: [] };
    if (s.study.todayKey !== day) {
      s.study.todayKey = day;
      s.study.todayCount = 0;
    }
    s.study.todayCount++;
    if (!s.study.activityDays.includes(day)) s.study.activityDays.push(day);
    const raw = q.raw || {
      id: q.sourceId,
      type: 'multipleChoice',
      skillCategory: q.public.skillCategory,
      difficultyLevel: 1,
      version: 1,
      text: q.public.text,
      options: q.public.options,
      correctOptionIndex: q.answer as number,
    };
    const json: any = {
      text: raw.text,
      type: [
        'multipleChoice',
        'listening',
        'grammarArrange',
        'fillInBlank',
        'kanjiWriting',
        'verbConjugation',
        'readingPassage',
      ].indexOf(raw.type),
      skillCategory: ['goi', 'bunpou', 'kanji', 'choukai', 'dokkai', 'general'].indexOf(
        raw.skillCategory,
      ),
      difficultyLevel: raw.difficultyLevel ?? 1,
      explanation: raw.explanation ?? null,
    };
    const fields: Record<string, string[]> = {
      multipleChoice: ['options', 'correctOptionIndex'],
      listening: ['audioUrl', 'expectedText'],
      grammarArrange: ['jumbledWords', 'correctOrder'],
      fillInBlank: ['sentenceWithBlank', 'options', 'correctOptionIndex'],
      kanjiWriting: ['kanji'],
      verbConjugation: ['stem', 'baseForm', 'forms'],
    };
    for (const key of fields[raw.type] || [])
      json[key] = (raw as any)[key] ?? (key === 'audioUrl' ? '' : null);
    const cardId = Buffer.from(JSON.stringify(json), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    const card = recordAnswerAt(s.review[cardId], correct, now) as any;
    card.question = { ...q.public, text: raw.text };
    card.answer = answerForQuestion(raw).correct;
    card.explanation = answerForQuestion(raw).explanation;
    card.play = q;
    s.review[cardId] = card;
    if (!stats) return;
    const totals = ((s as any).answerStats ??= {});
    const skill = q.raw?.skillCategory || q.public.skillCategory;
    totals[skill] ??= { correct: 0, total: 0 };
    totals[skill].total++;
    if (correct) totals[skill].correct++;
    const recent = ((s as any).recentAnswers ??= []);
    recent.unshift({ text: q.public.text, skill, correct, time: now.toISOString() });
    (s as any).recentAnswers = recent.slice(0, 50);
  }
  async finish(userId: string, id: string, operationId: string) {
    return this.db.mutate(userId, operationId, { finish: id }, undefined, async (s, tx) => {
      const game = await this.db.games.findOne({ _id: id, userId }).session(tx).lean();
      if (!game) throw new NotFoundException();
      if (game.status === 'completed') return game.result;
      const answered = game.answers.length,
        correct = game.answers.filter((a: any) => a.correct).length,
        total = game.questions.length,
        completed = answered === total;
      let result: any = {
        answered,
        correct,
        total,
        activity: game.activity,
        level: game.level,
        stars: 0,
        reward: { gold: 0, wood: 0, knowledge: 0, xp: 0 },
        completed,
      };
      if (game.activity === 'lesson') {
        if (!completed || correct / total < 0.75)
          throw new BadRequestException('Hãy hoàn thành tất cả câu luyện trước.');
        if (!s.lessons.includes(game.lessonId)) {
          s.lessons.push(game.lessonId);
          result.reward = { gold: 50, wood: 20, knowledge: 10, xp: 40 };
          grant(s, result.reward);
        }
      } else if (game.activity === 'exam') {
        for (let i = 0; i < total; i++)
          this.record(
            s,
            game.questions[i],
            game.answers.some((a: any) => a.index === i && a.correct),
            false,
            false,
          );
        result = {
          ...result,
          completed: true,
          percent: Math.round((correct / total) * 100),
          review: game.questions.map((q: PlayQuestion, i: number) => ({
            ...q.public,
            correctIndex: q.answer,
            explanation: q.explanation,
            correct: game.answers.some((a: any) => a.index === i && a.correct),
          })),
          skills: Object.fromEntries(
            ['goi', 'bunpou', 'kanji', 'choukai', 'dokkai'].map((skill) => [
              skill,
              {
                total: 5,
                correct: game.answers.filter(
                  (a: any) => a.correct && game.questions[a.index].public.skillCategory === skill,
                ).length,
              },
            ]),
          ),
        };
      } else if (!game.practice)
        result = {
          ...result,
          ...finishReward(s, game.activity, game.level, correct, total, completed),
        };
      const day = dayKey();
      if (
        game.activity !== 'lesson' &&
        game.activity !== 'exam' &&
        game.activity !== 'review' &&
        completed &&
        correct / total >= 0.75
      ) {
        s.daily[day] ??= { correct: 0, sessions: 0 };
        s.daily[day].sessions++;
      }
      s.history.unshift({
        sessionId: id,
        activity: game.activity,
        level: game.level,
        answered,
        correct,
        stars: result.stars,
        time: new Date().toISOString(),
        reward: result.reward,
      });
      s.history = s.history.slice(0, 100);
      if (!s.claimed.includes('session:' + id)) s.claimed.push('session:' + id);
      await this.db.games.updateOne(
        { _id: id, userId, status: 'active' },
        { $set: { status: 'completed', result } },
        { session: tx },
      );
      return result;
    });
  }
}
