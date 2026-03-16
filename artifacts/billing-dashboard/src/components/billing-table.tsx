import { useState } from "react";
import { format } from "date-fns";
import { Trash2, Pencil, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { AddEntryDialog } from "@/components/add-entry-dialog";
import { useListBillingEntries, useDeleteBillingEntry, getListBillingEntriesQueryKey } from "@workspace/api-client-react";
import type { BillingEntry } from "@workspace/api-client-react";

export function BillingTable() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: entries, isLoading, isError } = useListBillingEntries();
  const deleteMutation = useDeleteBillingEntry();
  const [editingEntry, setEditingEntry] = useState<BillingEntry | null>(null);

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this entry?")) {
      deleteMutation.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListBillingEntriesQueryKey() });
            toast({ title: "Entry deleted successfully" });
          },
          onError: () => {
            toast({ 
              title: "Failed to delete entry", 
              variant: "destructive" 
            });
          }
        }
      );
    }
  };

  if (isLoading) {
    return (
      <div className="border border-border rounded-xl bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-muted/50">
              <TableHead>Date</TableHead>
              <TableHead>Matter</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Hours</TableHead>
              <TableHead>Summary</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[1, 2, 3, 4, 5].map((i) => (
              <TableRow key={i}>
                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                <TableCell><Skeleton className="h-4 w-full max-w-md" /></TableCell>
                <TableCell><Skeleton className="h-8 w-8 rounded-md" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center border border-border border-dashed rounded-xl bg-card">
        <AlertCircle className="w-10 h-10 text-destructive mb-4 opacity-80" />
        <h3 className="text-lg font-medium text-foreground">Failed to load entries</h3>
        <p className="text-muted-foreground mt-1 max-w-sm">There was a problem communicating with the server. Please try refreshing the page.</p>
      </div>
    );
  }

  if (!entries || entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center border border-border rounded-xl bg-card shadow-sm">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8 text-muted-foreground opacity-50" />
        </div>
        <h3 className="text-lg font-medium text-foreground">No billing entries yet</h3>
        <p className="text-muted-foreground mt-1 max-w-sm">Use the buttons above to log your first billable hours manually or via AI assist.</p>
      </div>
    );
  }

  return (
    <>
      <div className="border border-border rounded-xl bg-card shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-muted/30">
              <TableHead className="w-[120px] font-medium text-foreground">Date</TableHead>
              <TableHead className="w-[140px] font-medium text-foreground">Matter</TableHead>
              <TableHead className="w-[180px] font-medium text-foreground">Client</TableHead>
              <TableHead className="w-[80px] font-medium text-foreground text-right">Hours</TableHead>
              <TableHead className="font-medium text-foreground">Summary</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.id} className="group transition-colors">
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {format(new Date(entry.date), "MMM d, yyyy")}
                </TableCell>
                <TableCell className="font-medium">{entry.matterNumber}</TableCell>
                <TableCell>{entry.clientName}</TableCell>
                <TableCell className="text-right font-medium">{entry.hours}</TableCell>
                <TableCell className="text-muted-foreground max-w-md truncate" title={entry.summary}>
                  {entry.summary}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted"
                      onClick={() => setEditingEntry(entry)}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(entry.id)}
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AddEntryDialog
        open={!!editingEntry}
        onOpenChange={(open) => { if (!open) setEditingEntry(null); }}
        editEntry={editingEntry}
        onSuccess={() => setEditingEntry(null)}
      />
    </>
  );
}
