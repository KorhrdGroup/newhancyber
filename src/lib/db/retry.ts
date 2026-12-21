import "server-only";

/**
 * 교착(1205)으로 밀린 트랜잭션을 다시 한다 — 같은 회원의 장바구니 · 쿠폰을 결제 · 발급이 같은 순간에 잠그면 드물게 한쪽이 밀린다.
 * SQL Server 가 밀린 쪽을 통째로 되돌리므로, **한 번의 query 로 BEGIN ~ COMMIT 을 모두 하는 처리에만** 쓴다(여러 번 나눠 쓰는 처리에는 안 됨).
 * 홈페이지 · 관리자 같은 내용.
 */
export async function retryDeadlock<T>(work: () => Promise<T>): Promise<T> {
  for (let left = 3; ; left--) {
    try {
      return await work();
    } catch (err) {
      if (left === 0 || (err as { number?: number } | null)?.number !== 1205) throw err;
      await new Promise((done) => setTimeout(done, 30 + Math.random() * 120));
    }
  }
}
