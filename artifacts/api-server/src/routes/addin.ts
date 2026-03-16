import { Router, type IRouter } from "express";
import { db, billingEntriesTable } from "@workspace/db";
import {
  CreateBillingEntryBody,
  SummarizeBillingContentBody,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const MAX_SUMMARIZE_LENGTH = 50000;

function getBaseUrl(req: { headers: Record<string, string | string[] | undefined>; protocol: string }): string {
  if (process.env.REPLIT_DOMAINS) {
    const domain = process.env.REPLIT_DOMAINS.split(",")[0];
    return `https://${domain}`;
  }
  const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https");
  const proto = rawProto === "http" || rawProto === "https" ? rawProto : "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const sanitizedHost = String(host).replace(/[^a-zA-Z0-9.\-:]/g, "");
  return `${proto}://${sanitizedHost}`;
}

router.get("/addin/outlook", (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.setHeader("Content-Type", "text/html");
  res.send(getAddinHtml("outlook", baseUrl));
});

router.get("/addin/word", (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.setHeader("Content-Type", "text/html");
  res.send(getAddinHtml("word", baseUrl));
});

router.get("/addin/outlook-manifest.xml", (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.setHeader("Content-Type", "application/xml");
  res.send(getOutlookManifest(baseUrl));
});

router.get("/addin/word-manifest.xml", (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.setHeader("Content-Type", "application/xml");
  res.send(getWordManifest(baseUrl));
});

function generateIcon(size: number): Buffer {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" rx="${Math.round(size * 0.15)}" fill="#2563eb"/>
    <text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" fill="white" font-family="Segoe UI,sans-serif" font-weight="700" font-size="${Math.round(size * 0.35)}">BL</text>
  </svg>`;
  return Buffer.from(svg);
}

router.get("/addin/icon-16.png", (_req, res) => {
  res.setHeader("Content-Type", "image/svg+xml");
  res.send(generateIcon(16));
});

router.get("/addin/icon-32.png", (_req, res) => {
  res.setHeader("Content-Type", "image/svg+xml");
  res.send(generateIcon(32));
});

router.get("/addin/icon-80.png", (_req, res) => {
  res.setHeader("Content-Type", "image/svg+xml");
  res.send(generateIcon(80));
});

router.post("/addin/proxy/summarize", async (req, res, next) => {
  try {
    const body = SummarizeBillingContentBody.parse(req.body);

    if (body.text.length > MAX_SUMMARIZE_LENGTH) {
      res.status(400).json({ error: `Text exceeds maximum length of ${MAX_SUMMARIZE_LENGTH} characters` });
      return;
    }

    const systemPrompt = `You are an assistant for a lawyer who needs to create billing entries. Given the content of an email or document, you must:

1. Extract or infer the matter number if present (look for patterns like case numbers, file references, matter references, project codes). If not found, return "N/A".
2. Extract or infer the client name if present (look for company names, individual names in greetings/signatures, addressees). If not found, return "N/A".
3. Generate a concise one-liner summary of the work done. The summary must:
   - Start with a verb in gerund form (e.g., "Advising", "Reviewing", "Drafting", "Analyzing", "Responding")
   - Be professional and suitable for a legal billing entry
   - Be one sentence only, around 15-30 words
4. Estimate the hours spent. Return as a decimal string (e.g., "0.50", "1.25", "2.00")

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
    let parsed: Record<string, string>;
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

router.post("/addin/proxy/entries", async (req, res, next) => {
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

function escapeXml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function getAddinHtml(type: "outlook" | "word", baseUrl: string): string {
  const title = type === "outlook" ? "Log Email to Bill Sheet" : "Log Document to Bill Sheet";
  const safeBaseUrl = baseUrl.replace(/"/g, "&quot;").replace(/'/g, "\\'");
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif; padding: 16px; background: #f8f9fa; color: #1a1a2e; font-size: 13px; }
    h2 { font-size: 16px; margin-bottom: 12px; color: #1a1a2e; }
    .field { margin-bottom: 10px; }
    label { display: block; font-weight: 600; margin-bottom: 3px; font-size: 12px; color: #4a4a5a; }
    input, textarea { width: 100%; padding: 7px 10px; border: 1px solid #d1d5db; border-radius: 6px; font-size: 13px; font-family: inherit; }
    textarea { resize: vertical; min-height: 60px; }
    input:focus, textarea:focus { outline: none; border-color: #3b82f6; box-shadow: 0 0 0 2px rgba(59,130,246,0.15); }
    .btn { width: 100%; padding: 10px; border: none; border-radius: 6px; font-size: 14px; font-weight: 600; cursor: pointer; margin-top: 6px; }
    .btn-primary { background: #2563eb; color: white; }
    .btn-primary:hover { background: #1d4ed8; }
    .btn-primary:disabled { background: #94a3b8; cursor: not-allowed; }
    .btn-secondary { background: #e2e8f0; color: #334155; }
    .btn-secondary:hover { background: #cbd5e1; }
    .status { margin-top: 10px; padding: 8px; border-radius: 6px; font-size: 12px; display: none; }
    .status.success { display: block; background: #dcfce7; color: #166534; }
    .status.error { display: block; background: #fef2f2; color: #991b1b; }
    .status.loading { display: block; background: #eff6ff; color: #1e40af; }
    .divider { border-top: 1px solid #e2e8f0; margin: 12px 0; }
  </style>
</head>
<body>
  <h2>${title}</h2>
  <div id="status" class="status"></div>
  
  <button class="btn btn-secondary" onclick="extractAndSummarize()" id="extractBtn">
    Extract & Summarize
  </button>
  
  <div class="divider"></div>
  
  <div class="field">
    <label>Date</label>
    <input type="date" id="date" />
  </div>
  <div class="field">
    <label>Matter Number</label>
    <input type="text" id="matterNumber" placeholder="e.g. M-2024-001" />
  </div>
  <div class="field">
    <label>Client Name</label>
    <input type="text" id="clientName" placeholder="e.g. ABC Corp" />
  </div>
  <div class="field">
    <label>Estimated Hours</label>
    <input type="number" id="hours" step="0.25" min="0.25" placeholder="e.g. 1.50" />
  </div>
  <div class="field">
    <label>Work Summary</label>
    <textarea id="summary" placeholder="AI-generated summary will appear here..."></textarea>
  </div>
  
  <button class="btn btn-primary" onclick="saveEntry()" id="saveBtn">
    Save to Bill Sheet
  </button>

  <script>
    var API_BASE = '${safeBaseUrl}/api';
    var SOURCE = '${type}';
    
    function setStatus(msg, type) {
      var el = document.getElementById("status");
      el.textContent = msg;
      el.className = "status " + type;
    }

    Office.onReady(function(info) {
      document.getElementById("date").value = new Date().toISOString().split("T")[0];
      extractAndSummarize();
    });

    async function extractAndSummarize() {
      var btn = document.getElementById("extractBtn");
      btn.disabled = true;
      setStatus("Extracting content and summarizing...", "loading");

      try {
        var text = "";
        var subject = "";

        ${type === "outlook" ? `
        var item = Office.context.mailbox.item;
        subject = item.subject || "";
        text = await new Promise(function(resolve, reject) {
          item.body.getAsync(Office.CoercionType.Text, function(result) {
            if (result.status === Office.AsyncResultStatus.Succeeded) {
              resolve(result.value);
            } else {
              reject(new Error("Failed to get email body"));
            }
          });
        });
        
        var dateReceived = item.dateTimeCreated;
        if (dateReceived) {
          document.getElementById("date").value = new Date(dateReceived).toISOString().split("T")[0];
        }
        ` : `
        text = await new Promise(function(resolve, reject) {
          Office.context.document.getSelectedDataAsync(
            Office.CoercionType.Text,
            { valueFormat: "unformatted" },
            function(result) {
              if (result.status === Office.AsyncResultStatus.Succeeded && result.value && result.value.trim()) {
                resolve(result.value);
              } else {
                Office.context.document.body.getAsync(Office.CoercionType.Text, function(bodyResult) {
                  if (bodyResult.status === Office.AsyncResultStatus.Succeeded) {
                    resolve(bodyResult.value);
                  } else {
                    reject(new Error("Failed to get document body"));
                  }
                });
              }
            }
          );
        });
        `}

        var resp = await fetch(API_BASE + "/addin/proxy/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text, subject: subject }),
        });
        
        if (!resp.ok) throw new Error("Summarize failed: " + resp.status);
        
        var data = await resp.json();
        document.getElementById("matterNumber").value = data.matterNumber || "";
        document.getElementById("clientName").value = data.clientName || "";
        document.getElementById("hours").value = data.estimatedHours || "0.50";
        document.getElementById("summary").value = data.summary || "";
        
        setStatus("Content extracted and summarized!", "success");
      } catch (err) {
        setStatus("Error: " + err.message, "error");
      } finally {
        btn.disabled = false;
      }
    }

    async function saveEntry() {
      var btn = document.getElementById("saveBtn");
      btn.disabled = true;
      setStatus("Saving...", "loading");

      try {
        var entry = {
          date: document.getElementById("date").value,
          matterNumber: document.getElementById("matterNumber").value,
          clientName: document.getElementById("clientName").value,
          hours: document.getElementById("hours").value,
          summary: document.getElementById("summary").value,
          source: SOURCE,
        };

        if (!entry.date || !entry.matterNumber || !entry.clientName || !entry.hours || !entry.summary) {
          throw new Error("All fields are required");
        }

        var resp = await fetch(API_BASE + "/addin/proxy/entries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        });

        if (!resp.ok) throw new Error("Save failed: " + resp.status);

        setStatus("Saved successfully!", "success");
        
        document.getElementById("matterNumber").value = "";
        document.getElementById("clientName").value = "";
        document.getElementById("hours").value = "";
        document.getElementById("summary").value = "";
      } catch (err) {
        setStatus("Error: " + err.message, "error");
      } finally {
        btn.disabled = false;
      }
    }
  </script>
</body>
</html>`;
}

function getOutlookManifest(baseUrl: string): string {
  const safeUrl = escapeXml(baseUrl);
  return `<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
           xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
           xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
           xmlns:mailappor="http://schemas.microsoft.com/office/mailappversionoverrides/1.0"
           xsi:type="MailApp">
  <Id>a1b2c3d4-e5f6-7890-abcd-ef1234567890</Id>
  <Version>1.0.0.0</Version>
  <ProviderName>Billing Log Tool</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  <DisplayName DefaultValue="Log to Bill Sheet" />
  <Description DefaultValue="Summarize emails and log billing entries with one click." />
  <IconUrl DefaultValue="${safeUrl}/api/addin/icon-32.png" />
  <HighResolutionIconUrl DefaultValue="${safeUrl}/api/addin/icon-80.png" />
  <SupportUrl DefaultValue="${safeUrl}" />
  <AppDomains>
    <AppDomain>${safeUrl}</AppDomain>
  </AppDomains>
  <Hosts>
    <Host Name="Mailbox" />
  </Hosts>
  <Requirements>
    <Sets>
      <Set Name="Mailbox" MinVersion="1.1" />
    </Sets>
  </Requirements>
  <FormSettings>
    <Form xsi:type="ItemRead">
      <DesktopSettings>
        <SourceLocation DefaultValue="${safeUrl}/api/addin/outlook" />
        <RequestedHeight>450</RequestedHeight>
      </DesktopSettings>
    </Form>
  </FormSettings>
  <Permissions>ReadItem</Permissions>
  <Rule xsi:type="RuleCollection" Mode="Or">
    <Rule xsi:type="ItemIs" ItemType="Message" FormType="Read" />
  </Rule>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/mailappversionoverrides" xsi:type="VersionOverridesV1_0">
    <Hosts>
      <Host xsi:type="MailHost">
        <DesktopFormFactor>
          <ExtensionPoint xsi:type="MessageReadCommandSurface">
            <OfficeTab id="TabDefault">
              <Group id="billingGroup">
                <Label resid="groupLabel" />
                <Control xsi:type="Button" id="billingButton">
                  <Label resid="buttonLabel" />
                  <Supertip>
                    <Title resid="buttonLabel" />
                    <Description resid="buttonDesc" />
                  </Supertip>
                  <Icon>
                    <bt:Image size="16" resid="icon16" />
                    <bt:Image size="32" resid="icon32" />
                    <bt:Image size="80" resid="icon80" />
                  </Icon>
                  <Action xsi:type="ShowTaskpane">
                    <SourceLocation resid="taskpaneUrl" />
                  </Action>
                </Control>
              </Group>
            </OfficeTab>
          </ExtensionPoint>
        </DesktopFormFactor>
      </Host>
    </Hosts>
    <Resources>
      <bt:Images>
        <bt:Image id="icon16" DefaultValue="${safeUrl}/api/addin/icon-16.png" />
        <bt:Image id="icon32" DefaultValue="${safeUrl}/api/addin/icon-32.png" />
        <bt:Image id="icon80" DefaultValue="${safeUrl}/api/addin/icon-80.png" />
      </bt:Images>
      <bt:Urls>
        <bt:Url id="taskpaneUrl" DefaultValue="${safeUrl}/api/addin/outlook" />
      </bt:Urls>
      <bt:ShortStrings>
        <bt:String id="groupLabel" DefaultValue="Billing" />
        <bt:String id="buttonLabel" DefaultValue="Log to Bill Sheet" />
      </bt:ShortStrings>
      <bt:LongStrings>
        <bt:String id="buttonDesc" DefaultValue="Extract email content and log a billing entry" />
      </bt:LongStrings>
    </Resources>
  </VersionOverrides>
</OfficeApp>`;
}

function getWordManifest(baseUrl: string): string {
  const safeUrl = escapeXml(baseUrl);
  return `<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
           xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
           xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
           xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides"
           xsi:type="TaskPaneApp">
  <Id>f1e2d3c4-b5a6-7890-fedc-ba9876543210</Id>
  <Version>1.0.0.0</Version>
  <ProviderName>Billing Log Tool</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  <DisplayName DefaultValue="Log to Bill Sheet" />
  <Description DefaultValue="Summarize documents and log billing entries with one click." />
  <IconUrl DefaultValue="${safeUrl}/api/addin/icon-32.png" />
  <HighResolutionIconUrl DefaultValue="${safeUrl}/api/addin/icon-80.png" />
  <SupportUrl DefaultValue="${safeUrl}" />
  <AppDomains>
    <AppDomain>${safeUrl}</AppDomain>
  </AppDomains>
  <Hosts>
    <Host Name="Document" />
  </Hosts>
  <Requirements>
    <Sets>
      <Set Name="DocumentEvents" MinVersion="1.1" />
    </Sets>
  </Requirements>
  <DefaultSettings>
    <SourceLocation DefaultValue="${safeUrl}/api/addin/word" />
  </DefaultSettings>
  <Permissions>ReadDocument</Permissions>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
    <Hosts>
      <Host xsi:type="Document">
        <DesktopFormFactor>
          <ExtensionPoint xsi:type="PrimaryCommandSurface">
            <OfficeTab id="TabHome">
              <Group id="billingGroup">
                <Label resid="groupLabel" />
                <Control xsi:type="Button" id="billingButton">
                  <Label resid="buttonLabel" />
                  <Supertip>
                    <Title resid="buttonLabel" />
                    <Description resid="buttonDesc" />
                  </Supertip>
                  <Icon>
                    <bt:Image size="16" resid="icon16" />
                    <bt:Image size="32" resid="icon32" />
                    <bt:Image size="80" resid="icon80" />
                  </Icon>
                  <Action xsi:type="ShowTaskpane">
                    <SourceLocation resid="taskpaneUrl" />
                  </Action>
                </Control>
              </Group>
            </OfficeTab>
          </ExtensionPoint>
        </DesktopFormFactor>
      </Host>
    </Hosts>
    <Resources>
      <bt:Images>
        <bt:Image id="icon16" DefaultValue="${safeUrl}/api/addin/icon-16.png" />
        <bt:Image id="icon32" DefaultValue="${safeUrl}/api/addin/icon-32.png" />
        <bt:Image id="icon80" DefaultValue="${safeUrl}/api/addin/icon-80.png" />
      </bt:Images>
      <bt:Urls>
        <bt:Url id="taskpaneUrl" DefaultValue="${safeUrl}/api/addin/word" />
      </bt:Urls>
      <bt:ShortStrings>
        <bt:String id="groupLabel" DefaultValue="Billing" />
        <bt:String id="buttonLabel" DefaultValue="Log to Bill Sheet" />
      </bt:ShortStrings>
      <bt:LongStrings>
        <bt:String id="buttonDesc" DefaultValue="Extract document content and log a billing entry" />
      </bt:LongStrings>
    </Resources>
  </VersionOverrides>
</OfficeApp>`;
}

export default router;
