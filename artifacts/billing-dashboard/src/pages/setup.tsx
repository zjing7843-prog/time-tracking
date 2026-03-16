import { motion } from "framer-motion";
import { Mail, FileText, ArrowRight, Download, CheckCircle2 } from "lucide-react";

import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Setup() {
  return (
    <Layout>
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-4xl mx-auto flex flex-col gap-8"
      >
        <div>
          <h2 className="text-3xl font-serif font-semibold text-foreground tracking-tight">Add-in Setup</h2>
          <p className="text-muted-foreground mt-1 text-lg">
            Install the LexLog AI extensions to log time directly from Microsoft Outlook and Word.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Outlook Card */}
          <Card className="shadow-sm border-border">
            <CardHeader className="pb-4">
              <div className="w-12 h-12 rounded-xl bg-[#0078D4]/10 text-[#0078D4] flex items-center justify-center mb-4">
                <Mail className="w-6 h-6" />
              </div>
              <CardTitle className="text-xl">Outlook Integration</CardTitle>
              <CardDescription>
                Log emails instantly. AI auto-drafts your work summary and detects client details from the email thread.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h4 className="font-medium text-sm text-foreground flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                  Installation Steps
                </h4>
                <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside ml-2">
                  <li>Download the manifest XML file below.</li>
                  <li>Open Outlook (Web or Desktop).</li>
                  <li>Go to <strong>Get Add-ins</strong> &gt; <strong>My add-ins</strong>.</li>
                  <li>Select <strong>Add a custom add-in</strong> &gt; <strong>Add from file</strong>.</li>
                  <li>Upload the downloaded manifest file.</li>
                </ol>
              </div>
              <Button className="w-full" variant="outline" asChild>
                <a href="/api/addin/outlook-manifest.xml" download="outlook-manifest.xml">
                  <Download className="w-4 h-4 mr-2" />
                  Download Outlook Manifest
                </a>
              </Button>
            </CardContent>
          </Card>

          {/* Word Card */}
          <Card className="shadow-sm border-border">
            <CardHeader className="pb-4">
              <div className="w-12 h-12 rounded-xl bg-[#185ABD]/10 text-[#185ABD] flex items-center justify-center mb-4">
                <FileText className="w-6 h-6" />
              </div>
              <CardTitle className="text-xl">Word Integration</CardTitle>
              <CardDescription>
                Log time spent drafting memos and contracts. Click one button to summarize the open document into a billing entry.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h4 className="font-medium text-sm text-foreground flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                  Installation Steps
                </h4>
                <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside ml-2">
                  <li>Download the manifest XML file below.</li>
                  <li>Open Microsoft Word.</li>
                  <li>Go to <strong>Insert</strong> &gt; <strong>Get Add-ins</strong>.</li>
                  <li>Click <strong>Manage My Add-ins</strong> &gt; <strong>Upload My Add-in</strong>.</li>
                  <li>Upload the downloaded manifest file.</li>
                </ol>
              </div>
              <Button className="w-full" variant="outline" asChild>
                <a href="/api/addin/word-manifest.xml" download="word-manifest.xml">
                  <Download className="w-4 h-4 mr-2" />
                  Download Word Manifest
                </a>
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 p-6 bg-secondary/50 rounded-xl border border-border flex items-start gap-4">
          <div className="mt-1">
            <div className="w-8 h-8 rounded-full bg-background border border-border shadow-sm flex items-center justify-center">
              <ArrowRight className="w-4 h-4 text-muted-foreground" />
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-foreground">Using the Add-ins</h4>
            <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
              Once installed, you will see a new "Log to Bill Sheet" button in your ribbon in both Outlook and Word. 
              Clicking this button will open a task pane. The add-in securely sends the document text to our API, generates the AI draft, 
              and presents it to you for review before saving directly to your central billing log here on the dashboard.
            </p>
          </div>
        </div>

      </motion.div>
    </Layout>
  );
}
