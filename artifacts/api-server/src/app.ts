import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import router from "./routes";
import { requireApiKey } from "./middleware/apiKey";

const app: Express = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api/billing", requireApiKey);

app.use("/api", router);

interface ZodIssue {
  path: (string | number)[];
  message: string;
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (
    err !== null &&
    typeof err === "object" &&
    "issues" in err &&
    Array.isArray((err as { issues: unknown[] }).issues)
  ) {
    const issues = (err as { issues: ZodIssue[] }).issues;
    res.status(400).json({
      error: "Validation error",
      details: issues.map((i) => ({
        path: Array.isArray(i.path) ? i.path.join(".") : String(i.path || ""),
        message: i.message || "Invalid value",
      })),
    });
    return;
  }

  const message = err instanceof Error ? err.message : "Internal server error";
  console.error("Unhandled error:", message);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
