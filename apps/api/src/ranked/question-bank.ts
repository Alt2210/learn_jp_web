import { randomInt } from 'node:crypto';
import type { JlptLevel, RankedAnswer, RankedQuestion, RankedSkill } from '@learnjp/shared';
import { rapidTranslations } from './rapid-questions';
import { extraListening, extraReading } from './comprehension-bank';

export interface GradedRankedQuestion {
  question: RankedQuestion;
  answer: RankedAnswer;
  points?: number;
}

type Choice = [prompt: string, correct: string, wrong1: string, wrong2: string, wrong3: string];
type Passage = [text: string, ...Choice];
type Set = {
  kana: [word: string, reading: string][];
  meaning: Choice[];
  grammar: Choice[];
  arrange: string[][];
  reading: Passage[];
  listening: Passage[];
};

const bank: Record<JlptLevel, Set> = {
  N5: {
    kana: [
      ['学校', 'がっこう'],
      ['毎朝', 'まいあさ'],
      ['電車', 'でんしゃ'],
      ['友達', 'ともだち'],
      ['時間', 'じかん'],
      ['今日', 'きょう'],
    ],
    meaning: [
      ['入口', 'Lối vào', 'Lối ra', 'Cầu thang', 'Nhà ga'],
      ['休み', 'Ngày nghỉ', 'Công việc', 'Bữa sáng', 'Cuộc họp'],
      ['切手', 'Tem thư', 'Vé tàu', 'Bưu thiếp', 'Tiền xu'],
    ],
    grammar: [
      [
        'ここで写真を撮ってもいいです。',
        'Có thể chụp ảnh ở đây.',
        'Phải chụp ảnh ở đây.',
        'Cấm chụp ảnh ở đây.',
        'Đã chụp ảnh ở đây.',
      ],
      [
        'まだ朝ごはんを食べていません。',
        'Tôi vẫn chưa ăn sáng.',
        'Tôi đang ăn sáng.',
        'Tôi đã ăn sáng rồi.',
        'Tôi không thích ăn sáng.',
      ],
    ],
    arrange: [
      ['新しい', 'かばんを', '買い', 'ました。'],
      ['図書館', 'に', '行き', 'ます。'],
    ],
    reading: [
      [
        '来週の土曜日、学校で小さな本の会があります。朝の十時に始まります。入口で好きな本を一冊出してください。帰る時に、ほかの人の本を一冊持って帰ることができます。',
        '入る時に何をしますか。',
        '本を一冊出します。',
        '本を二冊買います。',
        '十時に家へ帰ります。',
        '駅で切符を買います。',
      ],
      [
        '昨日、リナさんは弟と公園へ行きました。朝は雨でしたが、午後は晴れました。二人は公園で一時間遊びました。それから、駅の近くの店でアイスを食べました。',
        '公園で遊んだ後、何をしましたか。',
        'アイスを食べました。',
        '学校へ行きました。',
        '雨の中を散歩しました。',
        '家で昼ごはんを作りました。',
      ],
    ],
    listening: [
      ['n5-a', '二人は何時に会いますか。', '午後二時', '午後一時', '午後二時半', '午後三時'],
      ['n5-b', '最初に何を持って行きますか。', 'ノート', '傘', '水', 'お金'],
    ],
  },
  N4: {
    kana: [
      ['連絡', 'れんらく'],
      ['予定', 'よてい'],
      ['経験', 'けいけん'],
      ['場所', 'ばしょ'],
      ['準備', 'じゅんび'],
      ['受付', 'うけつけ'],
    ],
    meaning: [
      ['間に合う', 'Kịp giờ', 'Bị hoãn', 'Đến nhầm nơi', 'Quay về'],
      ['用意', 'Sự chuẩn bị', 'Một lời nhắc', 'Sự cho phép', 'Việc đổi lịch'],
      ['留守', 'Vắng nhà', 'Đang ngủ', 'Đang đi học', 'Ở nhà một mình'],
    ],
    grammar: [
      [
        '雨が降りそうなので、傘を持っていきます。',
        'Có vẻ sắp mưa nên tôi mang theo ô.',
        'Vì trời đã tạnh nên tôi cất ô.',
        'Hễ trời mưa tôi đều mua ô.',
        'Tôi mang ô về vì trời đang nắng.',
      ],
      [
        '忘れないように、予定をメモしました。',
        'Tôi ghi lại lịch để khỏi quên.',
        'Tôi quên mất lịch dù đã ghi lại.',
        'Tôi đã nhớ nên không ghi.',
        'Tôi muốn quên lịch đã ghi.',
      ],
    ],
    arrange: [
      ['窓が', '開いた', 'まま', 'でした。'],
      ['日本へ', '行く', 'つもり', 'です。'],
    ],
    reading: [
      [
        '朝、市民プールに行く予定でしたが、機械の点検のため、今日は午後からしか利用できません。午前中の予約をした方は、受付で別の日に変更できます。午後の予約はそのまま使えます。',
        '午前中の予約をした人はどうできますか。',
        '受付で別の日に変えられます。',
        '同じ時間に入れます。',
        '午後の予約に自動で変わります。',
        '電話で新しい施設を予約します。',
      ],
      [
        '駅前の店では、空のびんを持ってくると、次に飲み物を買う時に使える券がもらえます。ただし、割れたびんや、ほかの店で買った飲み物のびんは受け取れません。',
        'どのびんなら持っていけますか。',
        'この店で買った飲み物の、割れていないびん。',
        'ほかの店で買った飲み物のびん。',
        'この店で買った飲み物の、割れたびん。',
        '飲み物が残っているびん。',
      ],
    ],
    listening: [
      [
        'n4-a',
        '集合場所はどこに変わりましたか。',
        '駅の東口',
        '駅の西口',
        '公園の入口',
        '市役所の前',
      ],
      [
        'n4-b',
        '変更したい時はどうしますか。',
        '金曜日までに電話する。',
        '土曜日にメールする。',
        '金曜日までに店へ行く。',
        '来週電話する。',
      ],
    ],
  },
  N3: {
    kana: [
      ['影響', 'えいきょう'],
      ['判断', 'はんだん'],
      ['対象', 'たいしょう'],
      ['習慣', 'しゅうかん'],
      ['改善', 'かいぜん'],
      ['提案', 'ていあん'],
    ],
    meaning: [
      [
        '手間',
        'Công sức và thời gian bỏ ra',
        'Kinh phí đi lại',
        'Tiết kiệm thời gian',
        'Trách nhiệm pháp lý',
      ],
      [
        '見送る（計画を）',
        'Tạm hoãn kế hoạch',
        'Thông qua kế hoạch',
        'Kiểm tra tiến độ',
        'Hủy kết quả kiểm tra',
      ],
      ['おおよそ', 'Đại khái, xấp xỉ', 'Chính xác', 'Hoàn toàn', 'Đột ngột'],
    ],
    grammar: [
      [
        '経験がないからといって、応募できないわけではない。',
        'Thiếu kinh nghiệm vẫn có thể ứng tuyển.',
        'Thiếu kinh nghiệm thì không thể ứng tuyển.',
        'Ai có kinh nghiệm cũng bắt buộc ứng tuyển.',
        'Chỉ người thiếu kinh nghiệm mới được ứng tuyển.',
      ],
      [
        '資料を確認した上で、返事をします。',
        'Tôi sẽ trả lời sau khi kiểm tra tài liệu.',
        'Tôi sẽ kiểm tra tài liệu sau khi trả lời.',
        'Tôi trả lời mà không cần kiểm tra.',
        'Tôi đã trả lời trước khi nhận tài liệu.',
      ],
    ],
    arrange: [
      ['この結果', 'を', 'もとに', '今後の方針を決めます。'],
      ['努力した', 'から', 'といって', '必ず成功するわけではない。'],
    ],
    reading: [
      [
        '市の施設は、空いている時間帯を予約すると安くなる。これまでは窓口でしか割引を受けられなかったが、今月からネット予約も対象になる。支払い済みの料金は変わらない。',
        '今月から何が変わりましたか。',
        'ネット予約でも条件を満たせば割引されます。',
        '窓口での割引がなくなります。',
        '支払い済みの予約はすべて安くなります。',
        '混雑する時間帯も同じ料金になります。',
      ],
      [
        '会社は、昼休みに机を離れるよう呼びかけている。散歩や雑談で仕事から気持ちを切り替えるのが目的だ。外に出る必要はなく、休憩室でもよい。',
        '会社が最も重視していることは何ですか。',
        '昼休みに仕事から気持ちを切り替えること。',
        '全員が昼休みに外出すること。',
        '散歩で通勤すること。',
        '机で同僚と仕事の話をすること。',
      ],
    ],
    listening: [
      [
        'n3-a',
        '発表者はまず何を確認しますか。',
        '会場の設備',
        '発表の順番',
        '資料の枚数',
        'お客さんの人数',
      ],
      ['n3-b', '新しい制度が始まるのはいつですか。', '来月', '今日', '来週', '再来月'],
    ],
  },
  N2: {
    kana: [
      ['著しい', 'いちじるしい'],
      ['妥当', 'だとう'],
      ['促す', 'うながす'],
      ['措置', 'そち'],
      ['基盤', 'きばん'],
      ['懸念', 'けねん'],
    ],
    meaning: [
      [
        '見込み',
        'Triển vọng hoặc khả năng dự kiến',
        'Bằng chứng đã xác thực',
        'Kết quả chính thức',
        'Quy tắc bắt buộc',
      ],
      [
        '打ち切る',
        'Dừng hẳn giữa chừng',
        'Rút ngắn phần mở đầu',
        'Hoãn sang sáng hôm sau',
        'Chia thành nhiều phần',
      ],
      ['踏まえる', 'Dựa trên và cân nhắc', 'Bỏ qua', 'Đổ lỗi cho', 'Trì hoãn'],
    ],
    grammar: [
      [
        '早めに対策を取らなければ、混乱を招きかねない。',
        'Nếu không xử lý sớm, có nguy cơ gây hỗn loạn.',
        'Xử lý sớm chắc chắn gây hỗn loạn.',
        'Dù xử lý muộn cũng không thể hỗn loạn.',
        'Hỗn loạn đã chấm dứt nhờ xử lý sớm.',
      ],
      [
        '個人の好みにかかわらず、同じ基準で評価する。',
        'Dùng cùng tiêu chí bất kể sở thích cá nhân.',
        'Đánh giá riêng theo sở thích cá nhân.',
        'Chỉ đánh giá khi sở thích giống nhau.',
        'Thay tiêu chí cho từng người.',
      ],
    ],
    arrange: [
      ['これ以上', '放置すれば', '混乱を招き', 'かねません。'],
      ['この調査結果', 'を', '踏まえた上で', '運用方針を改めます。'],
    ],
    reading: [
      [
        '学校は使わなくなった端末を寄付する。再利用はできるが、個人情報が残るおそれがある。寄付前に専門業者がデータを消去し、証明書を残すことにした。',
        'この方針の主な目的は何か。',
        '機器を再利用しつつ個人情報を守る。',
        '寄付をやめて端末を新しくする。',
        '情報を寄付先にそのまま引き継ぐ。',
        '学校に機器を返してもらう。',
      ],
      [
        '政策を回答数だけで決めると、回答する機会を持ちにくい人の事情を見落としかねない。回答数は有用だが、そこに表れない意見も別の方法で集めるべきだ。',
        '筆者が勧めていることは何か。',
        '回答数を参考にしつつ、届きにくい声も探す。',
        '回答数が多い案を自動で採用する。',
        '回答をすべて捨てて政策を決める。',
        '募集期間を短くして回答数を減らす。',
      ],
    ],
    listening: [
      [
        'n2-a',
        '何を優先して対策しますか。',
        '初めて来る人への案内',
        '設備の買い替え',
        '入場料の見直し',
        '開館時間の延長',
      ],
      [
        'n2-b',
        '説明会で最初に示すものは何ですか。',
        '実際の操作例',
        '予算案',
        '担当者の一覧',
        '昨年の記録',
      ],
    ],
  },
  N1: {
    kana: [
      ['脆弱', 'ぜいじゃく'],
      ['乖離', 'かいり'],
      ['示唆', 'しさ'],
      ['拙速', 'せっそく'],
      ['漸進', 'ぜんしん'],
      ['是正', 'ぜせい'],
    ],
    meaning: [
      [
        '形骸化',
        'Chỉ còn hình thức, mất tác dụng thực chất',
        'Thay đổi theo từng giai đoạn',
        'Trở lại mục tiêu ban đầu',
        'Được củng cố bằng bằng chứng',
      ],
      [
        '俯瞰する',
        'Nhìn bao quát toàn cảnh',
        'Chỉ xét một trường hợp riêng',
        'Suy đoán động cơ',
        'Xóa bỏ chi tiết thừa',
      ],
      ['一蹴する', 'Bác bỏ ngay', 'Tạm chấp nhận', 'Xem xét lại kỹ lưỡng', 'Tán thành công khai'],
    ],
    grammar: [
      [
        '当事者の協力なくして、実態の把握はあり得ない。',
        'Thiếu hợp tác của người trong cuộc thì không thể nắm thực trạng.',
        'Chỉ cần hợp tác là mọi vấn đề đã được giải quyết.',
        'Có thể nắm thực trạng trước khi gặp người trong cuộc.',
        'Cần tránh sự hợp tác để đánh giá chính xác hơn.',
      ],
      [
        '一度の成功をもって、制度が定着したとは言えない。',
        'Một lần thành công chưa đủ để kết luận cơ chế đã đi vào nề nếp.',
        'Một lần thành công chứng minh cơ chế đã ổn định.',
        'Chỉ khi cơ chế ổn định mới có thể thành công.',
        'Thành công đầu tiên khiến cơ chế mất tác dụng.',
      ],
    ],
    arrange: [
      ['一度の', '成功', 'をもって', '制度が定着したとは言えない。'],
      ['当事者', 'の協力', 'なくして', '実態の把握はあり得ない。'],
    ],
    reading: [
      [
        '指標を明確にすれば評価は透明になる。だが指標自体が目標になると、数字を良くする工夫だけが進み、本来の価値が損なわれる。問うべきは、指標の精度に加え、それが何を代表するかである。',
        '筆者の主張に最も近いものはどれか。',
        '数値を改善する行為と本来の価値の向上を区別すべきだ。',
        '透明性のために指標を絶えず増やすべきだ。',
        '数値化そのものを取りやめるべきだ。',
        '指標が厳密なら本来の価値は必ず守られる。',
      ],
      [
        '条件が人によって違えば、一律の扱いが等しい機会を生むとは限らない。例外の存在だけでは公平性を判断できない。その例外がどんな障壁を取り除くのかを説明できることが重要だ。',
        '筆者が例外について重視するのは何か。',
        '例外で取り除く障壁を説明できること。',
        '例外を全員に同じ回数だけ認めること。',
        '例外を利用した人の結果をそろえること。',
        '条件の違いを考慮せず一律に運用すること。',
      ],
    ],
    listening: [
      [
        'n1-a',
        '話し手は何を問題視していますか。',
        '指標の達成が本来の目的に取って代わること。',
        '数値が毎月公開されること。',
        '窓口が複数設けられていること。',
        '利用者が手続きを覚えること。',
      ],
      [
        'n1-b',
        '話し手がまず避けるべきだと考えるのは何ですか。',
        '数字に現れない事情を無視して結論を出すこと。',
        '異なる地区の実績を比較すること。',
        '利用者から聞き取りを行うこと。',
        '集計の方法を文書で公開すること。',
      ],
    ],
  },
};

function shuffle<T>(items: readonly T[]): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function choice(
  [prompt, correct, ...wrong]: Choice,
  context:
    | { kind: 'meaning' }
    | { kind: 'reading'; passage: string }
    | { kind: 'listening'; audioUrl: string },
): GradedRankedQuestion {
  const options = shuffle([correct, ...wrong]);
  return {
    question: { ...context, prompt, options },
    answer: options.indexOf(correct),
    points: context.kind === 'reading' ? 50 : context.kind === 'listening' ? 20 : 10,
  };
}

function arrange(tokens: string[]): GradedRankedQuestion {
  const order = shuffle(tokens.map((_, index) => index));
  if (order.every((index, position) => index === position))
    [order[0], order[1]] = [order[1], order[0]];
  return {
    question: {
      kind: 'arrange',
      prompt: 'Sắp xếp các cụm từ thành câu.',
      tokens: order.map((index) => tokens[index]),
    },
    answer: tokens.map((_, index) => order.indexOf(index)),
    points: 10,
  };
}

const eloBands: Record<JlptLevel, [number, number]> = {
  N5: [1000, 1200],
  N4: [1200, 1350],
  N3: [1350, 1500],
  N2: [1500, 1700],
  N1: [1700, 1900],
};

function weightedPair<T>(original: T[], extra: T[], progress: number): T[] {
  const items = [
    ...extra.slice(0, 2),
    original[0],
    ...extra.slice(2, 4),
    original[1],
    ...extra.slice(4),
  ];
  const pool = items.map((item, index) => ({
    item,
    weight: Math.max(1, 16 - Math.round(Math.abs(index / (items.length - 1) - progress) * 17)),
  }));
  return Array.from({ length: 2 }, () => {
    let draw = randomInt(pool.reduce((sum, { weight }) => sum + weight, 0));
    const index = pool.findIndex(({ weight }) => (draw -= weight) < 0);
    return pool.splice(index, 1)[0].item;
  });
}

export function rankedSkillForQuestion(
  level: JlptLevel,
  question: RankedQuestion,
): RankedSkill | null {
  switch (question.kind) {
    case 'reading-kana':
      return 'kanji';
    case 'arrange':
      return 'grammar';
    case 'reading':
    case 'listening':
      return question.kind;
    case 'meaning': {
      // Saved decks use the same question kind for choosing a word or sentence meaning.
      const hasPrompt = ([prompt]: [string, ...string[]]) => prompt === question.prompt;
      if (bank[level].grammar.some(hasPrompt)) return 'grammar';
      if (bank[level].meaning.some(hasPrompt)) return 'vocabulary';
      if (rapidTranslations[level].some((group) => group.some(hasPrompt)))
        return question.prompt.endsWith('。') ? 'grammar' : 'vocabulary';
      return null;
    }
  }
}

export function rankedQuestions(
  level: JlptLevel,
  elo = eloBands[level][0],
): GradedRankedQuestion[] {
  const set = bank[level];
  const [low, high] = eloBands[level];
  const progress = Math.min(1, Math.max(0, (elo - low) / (high - low)));
  const rapid = rapidTranslations[level].flatMap((group) =>
    group.map(([prompt, correct], index) => {
      const [first, second, third] = shuffle(
        group.filter((_, other) => index !== other).map(([, meaning]) => meaning),
      );
      return choice([prompt, correct, first, second, third], { kind: 'meaning' });
    }),
  );
  const vocabulary = shuffle(set.meaning).map((item) => choice(item, { kind: 'meaning' }));
  const grammar = shuffle(set.grammar).map((item) => choice(item, { kind: 'meaning' }));
  const speed = shuffle([...rapid, ...vocabulary.slice(1), ...grammar.slice(1)]);
  const kana = shuffle(set.kana).map(([prompt, answer]): GradedRankedQuestion => ({
    question: { kind: 'reading-kana', prompt },
    answer,
    points: 10,
  }));
  const reading = weightedPair(set.reading, extraReading[level], progress).map(
    ([passage, ...item]) => choice(item, { kind: 'reading', passage }),
  );
  const listening = weightedPair(set.listening, extraListening[level], progress).map(
    ([clip, ...item]) =>
      choice(item, { kind: 'listening', audioUrl: '/assets/audio/ranked/' + clip + '-short.wav' }),
  );
  const sentences = shuffle(set.arrange).map(arrange);
  // Start the sprint with vocabulary, kanji and grammar before the larger mixed pool.
  const inserts: [number, GradedRankedQuestion][] = [
    [0, vocabulary[0]],
    [1, kana[0]],
    [2, grammar[0]],
    [5, kana[1]],
    [8, sentences[0]],
    [15, kana[2]],
    [22, kana[3]],
    [25, sentences[1]],
    [38, kana[4]],
    [50, kana[5]],
  ];
  for (const [position, question] of inserts) speed.splice(position, 0, question);
  return [...speed, ...reading, ...listening];
}
