import "server-only";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { db, schema } from "@/db";

const S = schema;
export async function violationRows(opts: { from: string; to: string; classId?: number | null; includeInactive?: boolean }) {
  return db.select({
    id: S.violationRecords.id, violationId: S.violationRecords.violationId, date: S.violationRecords.date, classId: S.violationRecords.classId, quantity: S.violationRecords.quantity,
    note: S.violationRecords.note, createdBy: S.violationRecords.createdBy, history: S.violationRecords.history, weekId: S.violationRecords.weekId,
    isActive: S.violationRecords.isActive, description: S.violations.description, subtract: S.violations.subtractGrade, typeName: S.violationTypes.name,
  }).from(S.violationRecords)
    .innerJoin(S.violations, eq(S.violationRecords.violationId, S.violations.id))
    .innerJoin(S.violationTypes, eq(S.violations.typeId, S.violationTypes.id))
    .where(and(gte(S.violationRecords.date, opts.from), lte(S.violationRecords.date, opts.to),
      opts.classId ? eq(S.violationRecords.classId, opts.classId) : undefined,
      opts.includeInactive ? undefined : eq(S.violationRecords.isActive, true)))
    .orderBy(desc(S.violationRecords.date), asc(S.violationRecords.classId), asc(S.violations.typeId));
}
