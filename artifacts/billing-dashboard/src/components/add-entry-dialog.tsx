import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useCreateBillingEntry, useUpdateBillingEntry, getListBillingEntriesQueryKey } from "@workspace/api-client-react";
import type { SummarizeResponse, BillingEntry } from "@workspace/api-client-react";

const formSchema = z.object({
  date: z.string().min(1, "Date is required"),
  matterNumber: z.string().min(1, "Matter number is required"),
  clientName: z.string().min(1, "Client name is required"),
  hours: z.string().regex(/^\d+(\.\d{1,2})?$/, "Must be a valid decimal (e.g. 1.5)"),
  summary: z.string().min(5, "Summary must be at least 5 characters"),
});

type FormValues = z.infer<typeof formSchema>;

interface AddEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: SummarizeResponse | null;
  editEntry?: BillingEntry | null;
  onSuccess?: () => void;
}

export function AddEntryDialog({ open, onOpenChange, initialData, editEntry, onSuccess }: AddEntryDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateBillingEntry();
  const updateMutation = useUpdateBillingEntry();

  const isEditMode = !!editEntry;
  const isPending = createMutation.isPending || updateMutation.isPending;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      date: format(new Date(), "yyyy-MM-dd"),
      matterNumber: "",
      clientName: "",
      hours: "",
      summary: "",
    },
  });

  useEffect(() => {
    if (!open) return;

    if (editEntry) {
      const dateStr = editEntry.date.includes("T")
        ? editEntry.date.split("T")[0]
        : editEntry.date;
      form.reset({
        date: dateStr,
        matterNumber: editEntry.matterNumber || "",
        clientName: editEntry.clientName || "",
        hours: editEntry.hours || "",
        summary: editEntry.summary || "",
      });
    } else if (initialData) {
      form.reset({
        date: format(new Date(), "yyyy-MM-dd"),
        matterNumber: initialData.matterNumber || "",
        clientName: initialData.clientName || "",
        hours: initialData.estimatedHours || "",
        summary: initialData.summary || "",
      });
    } else {
      form.reset({
        date: format(new Date(), "yyyy-MM-dd"),
        matterNumber: "",
        clientName: "",
        hours: "",
        summary: "",
      });
    }
  }, [editEntry, initialData, open, form]);

  const onSubmit = (values: FormValues) => {
    if (isEditMode) {
      updateMutation.mutate(
        {
          id: editEntry!.id,
          data: {
            ...values,
            source: editEntry!.source,
          },
        },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListBillingEntriesQueryKey() });
            toast({
              title: "Entry updated",
              description: "Billing entry has been successfully updated.",
            });
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error: unknown) => {
            const message = error instanceof Error ? error.message : "Failed to update entry.";
            toast({
              variant: "destructive",
              title: "Error",
              description: message,
            });
          },
        }
      );
    } else {
      createMutation.mutate(
        {
          data: {
            ...values,
            source: initialData ? "ai-assist" : "manual",
          },
        },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListBillingEntriesQueryKey() });
            toast({
              title: "Entry saved",
              description: "Billing entry has been successfully logged.",
            });
            onOpenChange(false);
            onSuccess?.();
          },
          onError: (error: unknown) => {
            const message = error instanceof Error ? error.message : "Failed to save entry.";
            toast({
              variant: "destructive",
              title: "Error",
              description: message,
            });
          },
        }
      );
    }
  };

  const dialogTitle = isEditMode
    ? "Edit Entry"
    : initialData
      ? "Review & Save AI Entry"
      : "Log Manual Entry";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Update the details below and save your changes."
              : "Verify the details below before saving to your billing log."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} className="bg-muted/50" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="hours"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hours</FormLabel>
                    <FormControl>
                      <Input placeholder="0.0" {...field} className="bg-muted/50" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="matterNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Matter Number</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. 2024-001" {...field} className="bg-muted/50" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="clientName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Client Co." {...field} className="bg-muted/50" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="summary"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Work Summary (One-liner)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Concise, verb-led summary of work done..." 
                      className="min-h-[100px] resize-none bg-muted/50"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {isEditMode ? "Update Entry" : "Save Entry"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
