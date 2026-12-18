import "server-only";
import { isDbConfigured } from "./db/client";
import {
  addBoardView,
  getBoardPost,
  listBoardPosts,
  listFaqs,
  listMemberInquiries,
  type BoardListFilter,
  type FaqRow,
  type InquiryRow,
  type BoardListRow,
  type BoardPostDetail,
  type PublicBoard,
} from "./db/boardPosts";
import { listMyReplies, readMyQuestion, type MyQuestion, type MyQuestionBoard, type MyReply } from "./db/myQuestions";
import { getCurrentMember, isAdminViewing } from "./memberAuth";
import type { MemberSession } from "./memberSession";

/**
 * 공개 게시판 화면이 DB 를 읽는 곳 — DB 설정이 없거나 잠깐 안 되면 화면은 「불러올 수 없어요」로 보이고 오류는 서버 로그에만.
 */

export function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number; message?: string; stack?: string };
  const head = [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
  // 코드 오류(TypeError 등)는 문구 · 위치까지 — DB 오류 문구는 입력값이 들어갈 수 있어 남기지 않는다.
  // V8 문구에도 값이 통째로 들어갈 수 있어(예: Cannot create property 'x' on string '010-…') 긴 따옴표 글자 · 긴 숫자는 가리고 자른다.
  if ((err instanceof TypeError || err instanceof ReferenceError) && !e.code) {
    const message = (e.message ?? "")
      .replace(/'[^']{12,}'/g, "'…'")
      .replace(/\S*@\S*/g, "…")
      .replace(/\d{6,}/g, "…")
      .slice(0, 160);
    // 우리 코드 줄 — Array.map · node 내부 · 라이브러리 줄은 건너뛴다
    const at =
      e.stack
        ?.split("\n")
        .map((l) => l.trim())
        .find((l) => l.startsWith("at ") && !/<anonymous>|node:|node_modules/.test(l)) ?? "";
    return [`${head}:`, message, at].filter(Boolean).join(" ");
  }
  return head;
}

export async function loadBoardList(f: BoardListFilter): Promise<{ rows: BoardListRow[]; total: number; failed: boolean }> {
  if (!isDbConfigured()) return { rows: [], total: 0, failed: true };
  try {
    return { ...(await listBoardPosts(f)), failed: false };
  } catch (err) {
    console.error(`게시판 목록 읽기 실패 (${f.board})`, errorSummary(err));
    return { rows: [], total: 0, failed: true };
  }
}

/**
 * 글 하나 + 조회수 +1. 글이 없으면(번호가 틀리거나 지운 글) "missing", DB 가 안 되면 "failed".
 * 조회수를 못 올려도 글은 보여 준다.
 */
export async function loadBoardPost(board: PublicBoard, rawId: string): Promise<BoardPostDetail | "missing" | "failed"> {
  if (!/^\d{1,9}$/.test(rawId)) return "missing";
  if (!isDbConfigured()) return "failed";
  let post: BoardPostDetail | null;
  try {
    post = await getBoardPost(board, Number(rawId));
  } catch (err) {
    console.error(`게시글 읽기 실패 (${board})`, errorSummary(err));
    return "failed";
  }
  if (!post) return "missing";
  try {
    // 관리자가 회원 화면을 보는 중이면 세지 않는다 (DB 067)
    if (!(await isAdminViewing())) {
      await addBoardView(post.postId);
      post.viewCount += 1; // 지금 본 것까지 센 수로 보인다
    }
  } catch (err) {
    console.error("조회수 올리기 실패", errorSummary(err));
  }
  return post;
}

/** 자주 묻는 질문 전부 (질문 = title, 답 = content) */
export async function loadFaqs(): Promise<{ rows: FaqRow[]; failed: boolean }> {
  if (!isDbConfigured()) return { rows: [], failed: true };
  try {
    return { rows: await listFaqs(), failed: false };
  } catch (err) {
    console.error("자주 묻는 질문 읽기 실패", errorSummary(err));
    return { rows: [], failed: true };
  }
}

/** 지금 로그인한 회원 — 로그인 안 했으면 null, 로그인 상태를 DB 에서 못 읽었으면 "failed" */
export async function loadCurrentMember(): Promise<MemberSession | null | "failed"> {
  try {
    return await getCurrentMember();
  } catch (err) {
    console.error("로그인 상태 확인 실패", errorSummary(err));
    return "failed";
  }
}

/** 이 회원의 1:1 문의 (자기 글만) */
export async function loadMemberInquiries(
  memberId: number,
  search: { title?: string; content?: string } = {},
): Promise<{ rows: InquiryRow[]; replies: Map<number, MyReply[]>; failed: boolean }> {
  try {
    const [rows, replies] = await Promise.all([listMemberInquiries(memberId, search), listMyReplies(memberId, "qna")]);
    return { rows, replies, failed: false };
  } catch (err) {
    console.error("1:1 문의 목록 읽기 실패", errorSummary(err));
    return { rows: [], replies: new Map(), failed: true };
  }
}

/** 고치기 화면에 채울 내 질문 — 답변이 달렸거나 내 글이 아니면 null (DB 064) */
export async function loadMyQuestion(memberId: number, board: MyQuestionBoard, raw: string | string[]): Promise<MyQuestion | null | "failed"> {
  const id = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) return null;
  try {
    return await readMyQuestion(memberId, board, id);
  } catch (err) {
    console.error("내 질문 읽기 실패", errorSummary(err));
    return "failed";
  }
}

/** 회원 글쓴이 이름 가리기 — 「김지우」 → 「김*우」, 「김지」 → 「김*」 (글자 하나면 그대로) */
export function maskName(name: string): string {
  const chars = Array.from(name.trim());
  if (chars.length <= 1) return chars.join("");
  if (chars.length === 2) return `${chars[0]}*`;
  return `${chars[0]}${"*".repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}

/** 목록 · 상세의 글쓴이 — 회원은 가린 이름, 관리자 · 운영팀 글은 옛 화면처럼 「한*생」(한평생) */
export function writerLabel(authorType: string, authorName: string | null): string {
  if (authorType === "member") return authorName ? maskName(authorName) : "(탈퇴 회원)";
  return "한*생";
}

/** 첨부 받기 주소 (src/app/board/files/[fileId]/route.ts) */
export const boardFileHref = (fileId: number) => `/board/files/${fileId}`;

/** 장학후기 썸네일 주소 (src/app/board/thumbs/[fileId]/route.ts) */
export const boardThumbHref = (fileId: number) => `/board/thumbs/${fileId}`;
