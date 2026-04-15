import { Router, type IRouter } from "express";
import { db, patientsTable } from "@workspace/db";
import { desc, eq, count, avg, sum } from "drizzle-orm";
import {
  PredictSepsisBody,
  DeleteHistoryRecordParams,
} from "@workspace/api-zod";
import { predictSepsis, generateSimulatedVitals } from "../lib/sepsisPredictor";

const router: IRouter = Router();

router.post("/predict", async (req, res): Promise<void> => {
  const parsed = PredictSepsisBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", details: parsed.error.message });
    return;
  }

  const vitals = parsed.data;
  const prediction = predictSepsis(vitals);

  const [record] = await db
    .insert(patientsTable)
    .values({
      heart_rate: vitals.heart_rate,
      temperature: vitals.temperature,
      bp: vitals.bp,
      resp_rate: vitals.resp_rate,
      spo2: vitals.spo2,
      lactate: vitals.lactate ?? null,
      wbc: vitals.wbc ?? null,
      risk_score: prediction.risk_score,
      risk_level: prediction.risk_level,
      explanation: prediction.explanation,
      shock_index: prediction.shock_index,
    })
    .returning();

  req.log.info({ id: record.id, risk_level: prediction.risk_level }, "Prediction stored");

  res.json({
    id: record.id,
    risk_score: prediction.risk_score,
    risk_level: prediction.risk_level,
    explanation: prediction.explanation,
    factors: prediction.factors,
    shock_index: prediction.shock_index,
    timestamp: record.timestamp.toISOString(),
  });
});

router.get("/history", async (req, res): Promise<void> => {
  const records = await db
    .select()
    .from(patientsTable)
    .orderBy(desc(patientsTable.timestamp))
    .limit(10);

  const total = await db.select({ count: count() }).from(patientsTable);

  res.json({
    records: records.map((r) => ({
      ...r,
      timestamp: r.timestamp.toISOString(),
    })),
    total: total[0]?.count ?? 0,
  });
});

router.delete("/history/:id", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteHistoryRecordParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ success: false, message: "Invalid record ID" });
    return;
  }

  const [deleted] = await db
    .delete(patientsTable)
    .where(eq(patientsTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ success: false, message: "Record not found" });
    return;
  }

  req.log.info({ id: params.data.id }, "History record deleted");
  res.json({ success: true, message: "Record deleted successfully" });
});

router.get("/simulate", async (_req, res): Promise<void> => {
  const vitals = generateSimulatedVitals();
  res.json(vitals);
});

router.get("/stats", async (_req, res): Promise<void> => {
  const allRecords = await db.select().from(patientsTable);

  const total = allRecords.length;
  const high = allRecords.filter((r) => r.risk_level === "High").length;
  const medium = allRecords.filter((r) => r.risk_level === "Medium").length;
  const low = allRecords.filter((r) => r.risk_level === "Low").length;
  const avgScore =
    total > 0
      ? allRecords.reduce((sum, r) => sum + r.risk_score, 0) / total
      : 0;

  const sorted = [...allRecords].sort(
    (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
  );
  const lastTime = sorted[0]?.timestamp?.toISOString() ?? null;

  res.json({
    total_predictions: total,
    high_risk_count: high,
    medium_risk_count: medium,
    low_risk_count: low,
    avg_risk_score: parseFloat(avgScore.toFixed(1)),
    last_prediction_time: lastTime,
  });
});

export default router;
