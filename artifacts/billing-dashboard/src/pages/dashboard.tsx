import { useState } from "react";
import { Plus, Sparkles, ArrowDownToLine } from "lucide-react";
import { motion } from "framer-motion";

import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { BillingTable } from "@/components/billing-table";
import { AddEntryDialog } from "@/components/add-entry-dialog";
import { SummarizeDialog } from "@/components/summarize-dialog";
import { getExportBillingEntriesUrl } from "@workspace/api-client-react";
import type { SummarizeResponse } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export default function Dashboard() {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showSummarizeDialog, setShowSummarizeDialog] = useState(false);
  const [aiDraftData, setAiDraftData] = useState<SummarizeResponse | null>(null);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const handleAiSuccess = (data: SummarizeResponse) => {
    setAiDraftData(data);
    setShowAddDialog(true);
  };

  const handleManualAdd = () => {
    setAiDraftData(null);
    setShowAddDialog(true);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const url = getExportBillingEntriesUrl();
      const headers: Record<string, string> = {};
      const apiKey = import.meta.env.VITE_LEXLOG_API_KEY;
      if (apiKey) headers["x-api-key"] = apiKey;
      const resp = await fetch(url, { headers });
      if (!resp.ok) throw new Error(`Export failed: ${resp.status}`);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `billing_entries_${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Export failed";
      toast({ variant: "destructive", title: "Export Error", description: message });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout>
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col gap-8"
      >
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-serif font-semibold text-foreground tracking-tight">Billing Log</h2>
            <p className="text-muted-foreground mt-1">Review and manage your daily billable activities.</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <Button 
              variant="outline" 
              className="bg-card shadow-sm hover:shadow-md transition-all duration-200"
              onClick={handleExport}
              disabled={exporting}
            >
              <ArrowDownToLine className="w-4 h-4 mr-2 text-muted-foreground" />
              {exporting ? "Exporting..." : "Export to Excel"}
            </Button>
            
            <Button 
              variant="secondary" 
              onClick={() => setShowSummarizeDialog(true)}
              className="shadow-sm hover:shadow-md transition-all duration-200 border border-border"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              AI Draft
            </Button>
            
            <Button 
              onClick={handleManualAdd}
              className="shadow-sm hover:shadow-md transition-all duration-200"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Entry
            </Button>
          </div>
        </div>

        {/* Data Table */}
        <BillingTable />

        {/* Modals */}
        <AddEntryDialog 
          open={showAddDialog} 
          onOpenChange={setShowAddDialog} 
          initialData={aiDraftData}
          onSuccess={() => setAiDraftData(null)}
        />
        
        <SummarizeDialog
          open={showSummarizeDialog}
          onOpenChange={setShowSummarizeDialog}
          onSuccess={handleAiSuccess}
        />
      </motion.div>
    </Layout>
  );
}
