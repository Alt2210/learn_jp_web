import type { Question } from './models';
export { default as VERB_BANK } from './data/verbs.json';
export { default as KANJI_MASKS } from './data/kanji-masks.json';
export const OPENING_STORIES = [
  'Ba lá thư xin nhập học đang chờ. Hãy chuẩn bị một buổi học tiếng Nhật để mở cửa trường.',
  'Aki hơi rụt rè. Một phòng học được sửa sang và bồn hoa trước cửa sẽ giúp em thấy an tâm.',
  'Ren muốn giúp lớp trực nhật nhưng lời nhắn bị xáo trộn. Cùng em xếp lại câu nhé.',
  'Hana thích sách. Mở khu thư viện, xây thư viện và đặt một chiếc ghế trong khuôn viên.',
  'Góc đọc đã sẵn sàng. Hoàn thành thử thách đọc hiểu để chào đón thành viên cuối cùng của lớp.',
];
export function profileRecommendation(level: string) {
  return level === 'new'
    ? 'Làm quen bảng chữ cái rồi bắt đầu bài N5 đầu tiên.'
    : level === 'kana'
      ? 'Bắt đầu lộ trình N5 để xây nền từ vựng và ngữ pháp.'
      : 'Ôn nền tảng N5 và luyện câu sai; lộ trình hiện tại của trường là N5.';
}
export function answerForQuestion(q: Question): { correct: string; explanation: string } {
  let correct = '',
    fallback = '';
  switch (q.type) {
    case 'multipleChoice':
      correct = q.options![q.correctOptionIndex!];
      fallback = `Đáp án đúng là “${correct}”. Đọc lại câu hỏi và chú ý từ khóa tiếng Nhật.`;
      break;
    case 'fillInBlank':
      correct = q.options![q.correctOptionIndex!];
      fallback = `Điền “${correct}” vào chỗ trống để hoàn thành cấu trúc câu.`;
      break;
    case 'grammarArrange':
      correct = q.correctOrder!.join(' ');
      fallback = `Trong tiếng Nhật, động từ thường đứng cuối câu. Thứ tự đúng là: ${correct}.`;
      break;
    case 'listening':
      correct = q.expectedText!;
      fallback = 'Nghe từng âm tiết và chú ý trường âm, âm ngắt trước khi nhập lại.';
      break;
    case 'kanjiWriting':
      correct = q.kanji!;
      fallback = `Đáp án là chữ ${correct}. Hãy quan sát cấu tạo và thứ tự nét.`;
      break;
    case 'verbConjugation':
      correct = q.baseForm + ' → ' + Object.values(q.forms!).join(' · ');
      fallback = `Ôn lại các dạng chia của động từ ${q.baseForm}.`;
      break;
    case 'readingPassage':
      correct = q.content!;
      fallback = 'Đọc lại đoạn văn và tìm câu chứa thông tin làm căn cứ cho đáp án.';
      break;
  }
  return { correct, explanation: q.explanation?.trim() || fallback };
}
export function learningSummary(stats: Record<string, { correct: number; total: number }>) {
  const names: Record<string, string> = {
      choukai: 'Nghe hiểu',
      goi: 'Từ vựng',
      dokkai: 'Đọc hiểu',
      bunpou: 'Ngữ pháp',
      kanji: 'Kanji',
    },
    practiced = Object.keys(names)
      .map((k) => ({ name: names[k], ...(stats[k] || { correct: 0, total: 0 }) }))
      .filter((s) => s.total > 0)
      .sort((a, b) => b.correct / b.total - a.correct / a.total);
  if (!practiced.length)
    return 'Chưa có câu trả lời để đánh giá. Hãy thử một minigame hoặc bài học đầu tiên nhé!';
  const best = practiced[0],
    result = `${best.name}: đúng ${best.correct}/${best.total} câu (${Math.round((best.correct * 100) / best.total)}%).`;
  if (practiced.length === 1)
    return (
      result +
      '\n\nCác kỹ năng chưa luyện chưa được đánh giá. Thử thêm một hoạt động để khám phá thế mạnh của bạn nhé.'
    );
  const worst = practiced.at(-1)!;
  if (worst.correct / worst.total < 0.5 && worst !== best)
    return `Nhóm có tỷ lệ đúng cao nhất hiện tại là ${result}\n\nBạn có thể ôn thêm ${worst.name}: đúng ${worst.correct}/${worst.total} câu. Các kỹ năng chưa luyện chưa được đánh giá.`;
  return (
    result +
    '\n\nTiếp tục luyện các kỹ năng đã học và thử thêm nhóm mới. Tỷ lệ này phản ánh những câu bạn đã làm, chưa phải kết luận về toàn bộ năng lực.'
  );
}
export function learningStreak(days: string[], now = new Date()) {
  const dates = new Set(days),
    date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const key = () =>
    new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      date,
    );
  if (!dates.has(key())) date.setDate(date.getDate() - 1);
  let streak = 0;
  while (dates.has(key())) {
    streak++;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}
export function buildMockExam(bank: Question[]) {
  const groups: Record<
    string,
    { question: Question; prompt: string; options: string[]; correctIndex: number; skill: string }[]
  > = Object.fromEntries(['goi', 'bunpou', 'kanji', 'choukai', 'dokkai'].map((k) => [k, []]));
  const add = (
    question: Question,
    skill: string,
    options: string[],
    correctIndex: number,
    prompt = question.text,
  ) => {
    if (correctIndex < 0 || correctIndex >= options.length || !options[correctIndex]) return;
    const choices = [
      ...new Set([
        options[correctIndex],
        ...options.filter((o) => o !== options[correctIndex] && o !== ''),
      ]),
    ];
    if (choices.length < 4) return;
    groups[skill].push({ question, skill, prompt, options: choices.slice(0, 4), correctIndex: 0 });
  };
  for (const q of bank) {
    switch (q.type) {
      case 'multipleChoice':
        if (['goi', 'dokkai'].includes(q.skillCategory))
          add(q, q.skillCategory, q.options!, q.correctOptionIndex!);
        break;
      case 'listening':
        add(
          q,
          'choukai',
          [
            q.expectedText!,
            ...bank.filter((x) => x.type === 'listening').map((x) => x.expectedText!),
          ],
          0,
        );
        break;
      case 'fillInBlank':
        add(q, 'bunpou', q.options!, q.correctOptionIndex!, q.sentenceWithBlank);
        break;
      case 'grammarArrange':
        add(
          q,
          'bunpou',
          [
            q.correctOrder!.join(' '),
            ...bank
              .filter((x) => x !== q && x.type === 'grammarArrange')
              .map((x) => x.correctOrder!.join(' ')),
          ],
          0,
        );
        break;
      case 'kanjiWriting':
        add(
          q,
          'kanji',
          [q.kanji!, ...bank.filter((x) => x.type === 'kanjiWriting').map((x) => x.kanji!)],
          0,
        );
        break;
      case 'verbConjugation':
        for (const [form, correct] of Object.entries(q.forms!)) {
          const wrongs = Object.entries(q.forms!)
            .filter(([key, value]) => key !== form && value !== correct)
            .map(([, v]) => v);
          if (wrongs.length >= 3)
            add(
              q,
              'bunpou',
              [correct, ...wrongs],
              0,
              'Chọn dạng ' + form + ' của ' + q.baseForm + '.',
            );
        }
        break;
      case 'readingPassage':
        for (const sub of q.questions!) add(sub, 'dokkai', sub.options!, sub.correctOptionIndex!);
        break;
    }
  }
  if (Object.values(groups).some((g) => g.length < 5))
    throw Error('Cần ít nhất 5 câu hợp lệ cho mỗi kỹ năng để tạo đề thi thử.');
  return Object.values(groups).flatMap((g) => g.slice(0, 5));
}
