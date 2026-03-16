import { useState } from "react";
import { Plus, Sparkles, Download, ArrowDownToLine } from "lucide-react";
import { motion } from "framer-motion";

import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { BillingTable } from "@/components/billing-table";
import { AddEntryDialog } from "@/components/add-entry-dialog";
import { SummarizeDialog } from "@/components/summarize-dialog";
import { getExportBillingEntriesUrl } from "@workspace/api-client-react";
import type { SummarizeResponse } from "@workspace/api-client-react";

export default function Dashboard() {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showSummarizeDialog, setShowSummarizeDialog] = useState(false);
  const [aiDraftData, setAiDraftData] = useState<SummarizeResponse | null>(null);

  const handleAiSuccess = (data: SummarizeResponse) => {
    setAiDraftData(data);
    setShowAddDialog(true);
  };

  const handleManualAdd = () => {
    setAiDraftData(null);
    setShowAddDialog(true);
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
              asChild
            >
              <a href={getExportBillingEntriesUrl()} download>
                <ArrowDownToLine className="w-4 h-4 mr-2 text-muted-foreground" />
                Export to Excel
              </a>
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
