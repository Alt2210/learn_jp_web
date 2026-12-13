import { useEffect, useState } from 'react';
import {
  rankedDailyRewardWins,
  rankedWinReward,
  rankForElo,
  ranks,
  type RankedLeaderboard,
} from '@learnjp/shared';
import { api } from '../api';
import { Dialog, GameButton } from '../components/ui';

export function rankIcon(icon: string) {
  return '/assets/art/ranking/' + icon;
}

export function RankedRules({ close }: { close: () => void }) {
  return (
    <Dialog title="Luật đấu xếp hạng" onClose={close}>
      <dl className="f-ranked-rules">
        <dt>Ghép trận và độ khó</dt>
        <dd>
          Elo càng gần nhau càng dễ gặp. Đề lấy theo bậc thấp hơn trong cặp, từ N5 đến N1. Trong
          cùng một cấp, Elo cao hơn dễ gặp bài đọc và nghe khó hơn.
        </dd>
        <dt>Thời gian và dạng câu</dt>
        <dd>
          Hai người làm cùng đề theo thứ tự: 30 giây đấu tốc độ, 45 giây đọc hai câu và 40 giây nghe
          hai câu. Mỗi câu nghe có 15 giây nghe và 5 giây chọn đáp án. Sau mỗi phần, hai người xem
          điểm tạm thời trong 5 giây.
        </dd>
        <dt>Tính điểm và bỏ qua</dt>
        <dd>
          Câu từ vựng, Kanji và ngữ pháp đúng được 10 điểm. Câu đọc đúng được 50 điểm, câu nghe đúng
          được 20 điểm. Bỏ qua ở phần tốc độ hoặc đọc hiểu sẽ khóa trả lời trong 3 giây. Đồng hồ vẫn
          chạy.
        </dd>
        <dt>Thắng, thua và hòa</dt>
        <dd>
          Cao điểm hơn thắng. Khi bằng điểm, người đạt tổng điểm cuối sớm hơn thắng. Cùng 0 điểm
          hoặc đạt tổng điểm cuối cùng lúc thì hòa.
        </dd>
        <dt>Elo và bậc xếp hạng</dt>
        <dd>
          Bắt đầu ở 1.000 Elo. Khi hai người cùng có 1.000 Elo, người thắng nhận 16 điểm và người
          thua mất 16 điểm. Thắng đối thủ Elo cao hơn được cộng nhiều hơn.
        </dd>
        <dt>Thưởng thắng</dt>
        <dd>
          Nhận {rankedWinReward.gold} vàng, {rankedWinReward.wood} gỗ và {rankedWinReward.knowledge}{' '}
          tri thức khi thắng và cả hai đã nộp ít nhất một đáp án. Mỗi người nhận tối đa{' '}
          {rankedDailyRewardWins} lượt thưởng mỗi ngày.
        </dd>
      </dl>
      <ul className="f-ranked-tiers" aria-label="Các bậc xếp hạng">
        {ranks.map((rank) => (
          <li key={rank.title}>
            <img src={rankIcon(rank.icon)} alt="" />
            <strong>{rank.title}</strong>
            <span>
              {rank.level} · {rank.minimum}+
            </span>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export function RankedLeaderboardDialog({ close }: { close: () => void }) {
  const [board, setBoard] = useState<RankedLeaderboard>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    api<RankedLeaderboard>('/ranked/leaderboard?page=' + page, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.page > result.totalPages) {
          setPage(result.totalPages);
          return;
        }
        setBoard(result);
        setLoading(false);
      })
      .catch((error: Error) => {
        if (controller.signal.aborted) return;
        setError(error.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [attempt, page]);

  function goTo(next: number) {
    setLoading(true);
    setPage(next);
  }

  return (
    <Dialog title="Bảng xếp hạng" onClose={close}>
      {error ? (
        <>
          <p className="f-error" role="alert">
            {error}
          </p>
          <GameButton
            compact
            onClick={() => {
              setError('');
              setLoading(true);
              setAttempt((value) => value + 1);
            }}
          >
            Thử lại
          </GameButton>
        </>
      ) : !board ? (
        <p role="status">Đang tải bảng xếp hạng…</p>
      ) : (
        <>
          <p className="f-ranked-own-position">
            {board.you ? (
              <>
                <strong>Hạng của bạn</strong> #{board.you.position} · {board.you.elo} Elo
              </>
            ) : (
              'Vị trí của bạn sẽ xuất hiện sau khi có trường.'
            )}
          </p>
          {board.totalPages > 1 && (
            <nav className="f-ranked-pager" aria-label="Phân trang bảng xếp hạng">
              <GameButton
                compact
                disabled={loading || board.page <= 1}
                onClick={() => goTo(board.page - 1)}
              >
                Trang trước
              </GameButton>
              <span role="status">
                {loading
                  ? 'Đang tải trang ' + page + '…'
                  : 'Trang ' + board.page + '/' + board.totalPages}
              </span>
              <GameButton
                compact
                disabled={loading || board.page >= board.totalPages}
                onClick={() => goTo(board.page + 1)}
              >
                Trang sau
              </GameButton>
            </nav>
          )}
          {board.entries.length === 0 ? (
            <p>Chưa có người chơi nào trên bảng xếp hạng.</p>
          ) : (
            <table className="f-ranked-leaderboard">
              <caption>{board.totalPlayers} người chơi · Xếp theo Elo</caption>
              <thead>
                <tr>
                  <th scope="col">Hạng</th>
                  <th scope="col">Trường</th>
                  <th scope="col">Elo</th>
                </tr>
              </thead>
              <tbody>
                {board.entries.map(({ position, name, elo, isYou, played }, index) => {
                  const rank = rankForElo(elo);
                  return (
                    <tr key={index} className={isYou ? 'f-ranked-own-row' : undefined}>
                      <td>#{position}</td>
                      <td>
                        <div className="f-ranked-leaderboard-player">
                          <img src={rankIcon(rank.icon)} alt="" />
                          <div>
                            <strong>{name}</strong>
                            {isYou && ' · Bạn'}
                            <small>
                              {rank.title}
                              {!played && ' · Chưa đấu'}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>{elo}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}
    </Dialog>
  );
}
