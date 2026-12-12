import { useEffect, useState } from 'react';
import { rankForElo, ranks, type RankedLeaderboard } from '@learnjp/shared';
import { api } from '../../api';
import { Dialog, GameButton } from '../ui';

export function rankIcon(icon: string) {
  return '/assets/art/ranking/' + icon;
}

export function RankedRules({ close }: { close: () => void }) {
  return (
    <Dialog title="Luật đấu xếp hạng" onClose={close}>
      <dl className="f-ranked-rules">
        <dt>Ghép trận và độ khó</dt>
        <dd>Elo càng gần nhau càng dễ gặp. Đề lấy theo bậc thấp hơn trong cặp, từ N5 đến N1.</dd>
        <dt>Thời gian và dạng câu</dt>
        <dd>
          Hai người làm cùng đề 60 câu trong 2 phút. Có 48 câu trắc nghiệm, xen kẽ cách đọc Kanji,
          xếp câu, đọc hiểu và nghe hiểu. Đoạn nghe dài khoảng 24–32 giây.
        </dd>
        <dt>Tính điểm và bỏ qua</dt>
        <dd>
          Câu nhanh đúng được 1 điểm. Đọc và nghe đúng được 2 điểm. Sai hoặc bỏ qua được 0 điểm. Bỏ
          qua khóa câu tiếp theo trong 3 giây, đồng hồ trận vẫn chạy.
        </dd>
        <dt>Thắng, thua và hòa</dt>
        <dd>
          Cao điểm hơn thắng. Khi bằng điểm, ưu tiên người hoàn thành đề sớm hơn. Nếu cả hai chưa
          hoàn thành, người đạt tổng điểm cuối sớm hơn thắng. Cùng 0 điểm khi cả hai chưa hoàn thành
          hoặc cùng thời gian dùng để phân thắng bại thì hòa.
        </dd>
        <dt>Elo và bậc xếp hạng</dt>
        <dd>
          Bắt đầu ở 1.000 Elo. Khi hai người cùng có 1.000 Elo, người thắng nhận 16 điểm và người
          thua mất 16 điểm. Thắng đối thủ Elo cao hơn được cộng nhiều hơn.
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
