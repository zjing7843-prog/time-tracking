import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, billingEntriesTable } from "@workspace/db";
import {
  CreateBillingEntryBody,
  DeleteBillingEntryParams,
  UpdateBillingEntryBody,
  UpdateBillingEntryParams,
  SummarizeBillingContentBody,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import ExcelJS from "exceljs";

const router: IRouter = Router();

const MAX_SUMMARIZE_LENGTH = 50000;

router.get("/billing/entries", async (_req, res, next) => {
  try {
    const entries = await db
      .select()
      .from(billingEntriesTable)
      .orderBy(desc(billingEntriesTable.date));
    res.json(entries);
  } catch (err) {
    next(err);
  }
});

router.post("/billing/entries", async (req, res, next) => {
  try {
    const body = CreateBillingEntryBody.parse(req.body);
    const [entry] = await db
      .insert(billingEntriesTable)
      .values({
        date: body.date,
        matterNumber: body.matterNumber,
        clientName: body.clientName,
        hours: body.hours,
        summary: body.summary,
        source: body.source ?? "manual",
      })
      .returning();
    res.status(201).json(entry);
  } catch (err) {
    next(err);
  }
});

router.put("/billing/entries/:id", async (req, res, next) => {
  try {
    const { id } = UpdateBillingEntryParams.parse({ id: req.params.id });
    const body = UpdateBillingEntryBody.parse(req.body);
    const [entry] = await db
      .update(billingEntriesTable)
      .set({
        date: body.date,
        matterNumber: body.matterNumber,
        clientName: body.clientName,
        hours: body.hours,
        summary: body.summary,
        source: body.source ?? "manual",
      })
      .where(eq(billingEntriesTable.id, id))
      .returning();
    if (!entry) {
      res.status(404).json({ success: false });
      return;
    }
    res.json(entry);
  } catch (err) {
    next(err);
  }
});

router.delete("/billing/entries/:id", async (req, res, next) => {
  try {
    const { id } = DeleteBillingEntryParams.parse({ id: req.params.id });
    await db
      .delete(billingEntriesTable)
      .where(eq(billingEntriesTable.id, id));
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post("/billing/summarize", async (req, res, next) => {
  try {
    const body = SummarizeBillingContentBody.parse(req.body);

    if (body.text.length > MAX_SUMMARIZE_LENGTH) {
      res.status(400).json({
        error: `Text exceeds maximum length of ${MAX_SUMMARIZE_LENGTH} characters`,
      });
      return;
    }

    const systemPrompt = `You are an assistant for a lawyer who needs to create billing entries. Given the content of an email or document, you must:

1. Extract or infer the matter number if present (look for patterns like case numbers, file references, matter references, project codes). If not found, return "N/A".
2. Extract or infer the client name if present (look for company names, individual names in greetings/signatures, addressees). If not found, return "N/A".
3. Generate a concise one-liner summary of the work done. The summary must:
   - Start with a verb in gerund form (e.g., "Advising", "Reviewing", "Drafting", "Analyzing", "Responding")
   - Be professional and suitable for a legal billing entry
   - Capture the key legal work described
   - Be one sentence only, around 15-30 words
4. Estimate the hours spent. Consider:
   - Simple email responses: 0.25-0.5 hours
   - Detailed advisory emails: 0.5-1.5 hours
   - Document review/drafting: 1-3 hours
   - Complex legal analysis: 2-5 hours
   - Return as a decimal string (e.g., "0.50", "1.25", "2.00")

Respond ONLY in valid JSON format with these exact keys:
{
  "matterNumber": "string",
  "clientName": "string", 
  "summary": "string",
  "estimatedHours": "string"
}`;

    const userContent = body.subject
      ? `Email Subject: ${body.subject}\n\nEmail Body:\n${body.text}`
      : `Document Content:\n${body.text}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.2",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    });

    const content = completion.choices[0]?.message?.content ?? "{}";

    let parsed;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      parsed = {
        matterNumber: "N/A",
        clientName: "N/A",
        summary: "Unable to parse content",
        estimatedHours: "0.50",
      };
    }

    res.json({
      matterNumber: parsed.matterNumber || "N/A",
      clientName: parsed.clientName || "N/A",
      summary: parsed.summary || "Unable to summarize",
      estimatedHours: parsed.estimatedHours || "0.50",
    });
  } catch (err) {
    next(err);
  }
});

router.get("/billing/export", async (_req, res, next) => {
  try {
    const entries = await db
      .select()
      .from(billingEntriesTable)
      .orderBy(desc(billingEntriesTable.date));

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Billing Entries");

    sheet.columns = [
      { header: "Date", key: "date", width: 15 },
      { header: "Matter Number", key: "matterNumber", width: 20 },
      { header: "Client Name", key: "clientName", width: 25 },
      { header: "Hours", key: "hours", width: 10 },
      { header: "Work Summary", key: "summary", width: 60 },
      { header: "Source", key: "source", width: 12 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF2B3A4E" },
    };
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };

    for (const entry of entries) {
      sheet.addRow({
        date: entry.date,
        matterNumber: entry.matterNumber,
        clientName: entry.clientName,
        hours: parseFloat(entry.hours),
        summary: entry.summary,
        source: entry.source,
      });
    }

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=billing_entries_${new Date().toISOString().split("T")[0]}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

export default router;
