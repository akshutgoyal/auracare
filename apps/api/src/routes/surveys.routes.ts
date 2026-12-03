import { Router } from "express";
import multer from "multer";
import { parse } from "csv-parse/sync";
import { prisma } from "@auracare/database";
import type { SurveyAggregate } from "@auracare/shared-types";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created } from "../lib/http.js";
import { badRequest, notFound } from "../lib/errors.js";
import { seniorAdminOnly } from "./admin.helpers.js";
import { recordAudit } from "../lib/auditLog.js";

export const surveysRouter: Router = Router();

surveysRouter.use(authenticate, seniorAdminOnly);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["text/csv", "application/csv", "application/vnd.ms-excel", "text/plain"];
    if (!allowed.includes(file.mimetype) && !file.originalname.toLowerCase().endsWith(".csv")) {
      cb(new Error("Only CSV files are accepted"));
      return;
    }
    cb(null, true);
  },
});

/**
 * Google Form CSV import.
 *
 * Design decisions:
 * - We never assume a Google account/apps script integration exists.
 * - Rows are reduced to aggregate dimensions on import. Free-text suggestions
 *   are retained only as anonymous strings, and any column that looks like an
 *   email/phone/name is dropped entirely.
 * - The raw file is never persisted; only the parsed aggregates are.
 */
const PII_PATTERNS = [
  /[\w.+-]+@[\w-]+\.[\w.]+/,
  /\+?\d[\d\s-]{7,}\d/,
];

function looksLikePii(value: string): boolean {
  return PII_PATTERNS.some((re) => re.test(value));
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function findColumn(headers: string[], candidates: string[]): string | undefined {
  return headers.find((h) => candidates.some((c) => normalizeHeader(h).includes(c)));
}

function splitMulti(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(/[;,|]/)
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 10);
}

surveysRouter.post(
  "/import",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest("Attach a CSV file in the 'file' field.");

    let records: Record<string, string>[];
    try {
      records = parse(req.file.buffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
        bom: true,
        to: 5000,
      }) as Record<string, string>[];
    } catch {
      throw badRequest("We couldn't read that CSV. Check the file and try again.");
    }

    if (records.length === 0) throw badRequest("That CSV contains no responses.");
    if (records.length > 5000) throw badRequest("Please import at most 5,000 responses at a time.");

    const headers = Object.keys(records[0]!);
    const columns = {
      ageGroup: findColumn(headers, ["age"]),
      challenges: findColumn(headers, ["challenge", "struggle", "difficult"]),
      peerSupportInterest: findColumn(headers, ["peer support", "peer-support", "community interest"]),
      preferredFeatures: findColumn(headers, ["feature", "prefer", "most useful"]),
      specialistInterest: findColumn(headers, ["specialist", "professional", "counsell"]),
      plusInterest: findColumn(headers, ["auraplus", "premium", "membership", "paid"]),
      suggestions: findColumn(headers, ["suggest", "comment", "additional", "anything else"]),
    };

    // Reject files that appear to contain identifying columns we must not store
    const piiHeaders = headers.filter((h) =>
      ["email", "phone", "mobile", "name", "address", "roll", "student id"].some((p) =>
        normalizeHeader(h).includes(p),
      ),
    );
    const safeRecords = records.map((row) => {
      const clean: Record<string, string> = {};
      for (const [key, value] of Object.entries(row)) {
        if (piiHeaders.includes(key)) continue;
        if (typeof value === "string" && looksLikePii(value)) continue;
        clean[key] = String(value ?? "").slice(0, 1000);
      }
      return clean;
    });

    const importRecord = await prisma.surveyImport.create({
      data: {
        fileName: req.file.originalname.slice(0, 200),
        importedById: req.user!.id,
        rowCount: safeRecords.length,
        columnMapping: columns,
      },
    });

    await prisma.surveyResponse.createMany({
      data: safeRecords.map((row) => ({
        importId: importRecord.id,
        ageGroup: columns.ageGroup ? row[columns.ageGroup]?.slice(0, 60) || null : null,
        challenges: columns.challenges ? row[columns.challenges]?.slice(0, 60) || null : null,
        peerSupportInterest: columns.peerSupportInterest
          ? row[columns.peerSupportInterest]?.slice(0, 60) || null
          : null,
        preferredFeatures: columns.preferredFeatures
          ? row[columns.preferredFeatures]?.slice(0, 60) || null
          : null,
        specialistInterest: columns.specialistInterest
          ? row[columns.specialistInterest]?.slice(0, 60) || null
          : null,
        plusInterest: columns.plusInterest ? row[columns.plusInterest]?.slice(0, 60) || null : null,
        suggestion: columns.suggestions ? row[columns.suggestions]?.slice(0, 500) || null : null,
      })),
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "survey.imported",
      entityType: "SurveyImport",
      entityId: importRecord.id,
      metadata: { fileName: importRecord.fileName, rows: safeRecords.length, droppedPiiColumns: piiHeaders.length },
    });

    return created(res, {
      importId: importRecord.id,
      rowCount: safeRecords.length,
      droppedColumns: piiHeaders,
      mapping: columns,
      message:
        "Imported and aggregated. Identifying columns were not stored.",
    });
  }),
);

function countValues(values: (string | null)[], multi = false): { label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    const parts = multi ? splitMulti(v) : [v.trim()];
    for (const part of parts) {
      if (!part) continue;
      map.set(part, (map.get(part) ?? 0) + 1);
    }
  }
  return [...map.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
}

async function aggregate(importId: string): Promise<SurveyAggregate> {
  const record = await prisma.surveyImport.findUnique({ where: { id: importId } });
  if (!record) throw notFound("That import could not be found.");
  const rows = await prisma.surveyResponse.findMany({ where: { importId } });

  return {
    importId: record.id,
    fileName: record.fileName,
    importedAt: record.importedAt.toISOString(),
    respondentCount: rows.length,
    ageGroups: countValues(rows.map((r) => r.ageGroup)),
    challenges: countValues(rows.map((r) => r.challenges), true),
    peerSupportInterest: countValues(rows.map((r) => r.peerSupportInterest)),
    preferredFeatures: countValues(rows.map((r) => r.preferredFeatures), true),
    specialistInterest: countValues(rows.map((r) => r.specialistInterest)),
    plusInterest: countValues(rows.map((r) => r.plusInterest)),
    suggestions: rows
      .map((r) => r.suggestion)
      .filter((s): s is string => Boolean(s && s.trim().length > 3))
      .slice(0, 50),
  };
}

surveysRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const imports = await prisma.surveyImport.findMany({
      orderBy: { importedAt: "desc" },
      include: { _count: { select: { responses: true } } },
    });
    return ok(
      res,
      imports.map((i) => ({
        importId: i.id,
        fileName: i.fileName,
        importedAt: i.importedAt.toISOString(),
        respondentCount: i._count.responses,
      })),
    );
  }),
);

surveysRouter.get(
  "/:id/aggregate",
  asyncHandler(async (req, res) => {
    return ok(res, await aggregate(req.params.id as string));
  }),
);

surveysRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.surveyImport.delete({ where: { id: req.params.id as string } });
    await recordAudit({
      actorId: req.user!.id,
      action: "survey.deleted",
      entityType: "SurveyImport",
      entityId: req.params.id,
    });
    return ok(res, { deleted: true });
  }),
);
