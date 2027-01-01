import "server-only";
import { and, eq, gte, lt, max } from "drizzle-orm";
import { db, schema } from "@/db";
import { Role } from "../constants";
import { MAIN_CAMPUS, campusList } from "../queries";
import { ServiceError } from "./emulation";

const S = schema;

type Star = { id: number; username: string; fullName: string; classId: number; grade: number; campusId: number | null };
type Cls = { id: number; grade: number; campusId: number | null };

/** Bộ sinh số ngẫu nhiên có seed (để thử lại cho kết quả ổn định khi cần) */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/**
 * Sinh phân công: mỗi lớp 2 Sao đỏ. Ràng buộc (như thuật toán di truyền ở hệ thống cũ):
 *  - Sao đỏ không chấm lớp cùng khối với lớp mình;
 *  - Không lặp lại lớp đã chấm ở lần phân công trước;
 *  - Không chấm chéo: Sao đỏ lớp A chấm lớp B thì Sao đỏ lớp B không chấm lớp A;
 *  - Hai Sao đỏ chấm cùng một lớp đến từ hai lớp khác nhau.
 * Nếu không thỏa hết, chọn phương án vi phạm ít ràng buộc nhất.
 * Trường có phân hiệu thì phân công riêng ở từng nơi, vì Sao đỏ không sang nơi khác để chấm được.
 */
export async function generateAssignment(fromDate: string, seed = Date.now()) {
  const allClasses: Cls[] = await db.select({ id: S.classes.id, grade: S.classes.grade, campusId: S.classes.campusId }).from(S.classes).where(eq(S.classes.isActive, true));
  const allStars: Star[] = (await db.select({
    id: S.users.id, username: S.users.username, fullName: S.users.fullName, classId: S.users.classId, grade: S.classes.grade, campusId: S.classes.campusId,
  }).from(S.users).innerJoin(S.classes, eq(S.users.classId, S.classes.id))
    .where(and(eq(S.users.role, Role.RED_STAR), eq(S.users.isActive, true), eq(S.classes.isActive, true)))) as Star[];

  const campuses = new Map((await campusList()).map((c) => [c.id, c.name]));
  const groups = [...new Set(allClasses.map((c) => c.campusId))].map((id) => ({
    where: campuses.size ? ` ở ${id ? campuses.get(id) : MAIN_CAMPUS}` : "",
    classes: allClasses.filter((c) => c.campusId === id), stars: allStars.filter((s) => s.campusId === id),
  }));
  if (!groups.length) throw new ServiceError("Trường chưa có lớp nào đang hoạt động.");
  for (const { where, classes, stars } of groups) {
    if (stars.length < classes.length * 2) {
      throw new ServiceError(`Số lượng Sao đỏ${where} (${stars.length}) không đủ để phân công cho ${classes.length} lớp (cần ${classes.length * 2}).`);
    }
  }

  const [{ prev }] = await db.select({ prev: max(S.redStarAssignments.fromDate) }).from(S.redStarAssignments)
    .where(lt(S.redStarAssignments.fromDate, fromDate));
  const prevPairs = new Set<string>();
  if (prev) {
    for (const a of await db.select().from(S.redStarAssignments).where(eq(S.redStarAssignments.fromDate, prev))) {
      prevPairs.add(`${a.redStarId}:${a.classId}`);
    }
  }
  const parts = groups.map((g) => assign(g.classes, g.stars, prevPairs, seed));
  return { fails: parts.reduce((n, p) => n + p.fails, 0), pairs: parts.flatMap((p) => p.pairs) };
}

function assign(classes: Cls[], stars: Star[], prevPairs: Set<string>, seed: number) {
  const allowed = (s: Star, c: Cls) => s.grade !== c.grade && !prevPairs.has(`${s.id}:${c.id}`);
  const rand = rng(seed);
  const shuffle = <T,>(a: T[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let best: { fails: number; pairs: [Star, Cls][] } | null = null;
  for (let attempt = 0; attempt < 3000; attempt++) {
    const order = shuffle([...classes]).sort(
      (a, b) => stars.filter((s) => allowed(s, a)).length - stars.filter((s) => allowed(s, b)).length,
    );
    const used = new Set<number>();
    const judgedBy = new Map<number, Set<number>>(); // lớp -> các lớp có Sao đỏ chấm nó
    const jb = (id: number) => judgedBy.get(id) ?? judgedBy.set(id, new Set()).get(id)!;
    const pairs: [Star, Cls][] = [];
    let fails = 0;
    let broken = false;
    for (const c of order) {
      for (let slot = 0; slot < 2; slot++) {
        let cand = stars.filter((s) => !used.has(s.id) && allowed(s, c) && !jb(c.id).has(s.classId) && !jb(s.classId).has(c.id));
        if (!cand.length) {
          fails++;
          cand = stars.filter((s) => !used.has(s.id) && s.classId !== c.id);
          if (!cand.length) {
            broken = true;
            break;
          }
        }
        const s = cand[Math.floor(rand() * cand.length)];
        used.add(s.id);
        jb(c.id).add(s.classId);
        pairs.push([s, c]);
      }
      if (broken) break;
    }
    if (!broken && (!best || fails < best.fails)) {
      best = { fails, pairs };
      if (fails === 0) break;
    }
  }
  if (!best) throw new ServiceError("Không tìm được phương án phân công phù hợp.");
  return { fails: best.fails, pairs: best.pairs.map(([s, c]) => ({ redStarId: s.id, classId: c.id })) };
}

export async function saveAssignment(fromDate: string, pairs: { redStarId: number; classId: number }[]) {
  await db.transaction(async (tx) => {
    await tx.delete(S.redStarAssignments).where(gte(S.redStarAssignments.fromDate, fromDate));
    if (pairs.length) await tx.insert(S.redStarAssignments).values(pairs.map((p) => ({ ...p, fromDate })));
  });
}
