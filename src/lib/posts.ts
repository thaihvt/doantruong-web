import "server-only";
import { and, count, desc, eq, ilike } from "drizzle-orm";
import { db, schema } from "@/db";
import { PostStatus } from "./constants";
import { textSummary } from "./sanitize";
import { coverOf, requireSchool } from "./tenant";

const S = schema;

export async function publishedPosts({ page = 1, size = 9, q = "" } = {}) {
  const school = await requireSchool();
  const where = and(eq(S.posts.status, PostStatus.PUBLISHED), q ? ilike(S.posts.title, `%${q}%`) : undefined);
  const [rows, [{ n }]] = await Promise.all([
    db.select({
      id: S.posts.id, title: S.posts.title, summary: S.posts.summary, content: S.posts.content, coverImage: S.posts.coverImage,
      createdAt: S.posts.createdAt, isPinned: S.posts.isPinned, author: S.users.fullName, username: S.users.username,
    }).from(S.posts).innerJoin(S.users, eq(S.posts.authorId, S.users.id)).where(where)
      .orderBy(desc(S.posts.isPinned), desc(S.posts.createdAt)).limit(size).offset((page - 1) * size),
    db.select({ n: count() }).from(S.posts).where(where),
  ]);
  return {
    total: n,
    pages: Math.max(1, Math.ceil(n / size)),
    items: rows.map(({ content, author, username, ...r }) => ({ ...r, coverImage: coverOf(school, r.coverImage), author: author || username, summary: r.summary || textSummary(content) })),
  };
}
