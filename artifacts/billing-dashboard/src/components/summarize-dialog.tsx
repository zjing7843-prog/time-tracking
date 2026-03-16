import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useSummarizeBillingContent } from "@workspace/api-client-react";
import type { SummarizeResponse } from "@workspace/api-client-react";

interface SummarizeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (data: SummarizeResponse) => void;
}

export function SummarizeDialog({ open, onOpenChange, onSuccess }: SummarizeDialogProps) {
  const { toast } = useToast();
  const summarizeMutation = useSummarizeBillingContent();
  
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");

  const handleSummarize = () => {
    if (!text.trim()) {
      toast({
        title: "Empty content",
        description: "Please paste some text to summarize.",
        variant: "destructive",
      });
      return;
    }

    summarizeMutation.mutate(
      {
        data: { text, subject }
      },
      {
        onSuccess: (data) => {
          onSuccess(data);
          onOpenChange(false);
          setText("");
          setSubject("");
        },
        onError: (error: unknown) => {
          const message = error instanceof Error ? error.message : "Could not process the text.";
          toast({
            title: "Summarization failed",
            description: message,
            variant: "destructive",
          });
        }
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            AI Draft from Text
          </DialogTitle>
          <DialogDescription>
            Paste the contents of an email or document. The AI will extract the matter number, client, and generate a concise one-liner summary.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="subject">Subject / Title (Optional)</Label>
            <Input 
              id="subject" 
              placeholder="e.g. Fwd: Executed SHA for Project Apollo" 
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="bg-muted/50"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="text">Document or Email Body</Label>
            <Textarea 
              id="text" 
              placeholder="Paste content here..." 
              className="min-h-[250px] font-mono text-sm resize-none bg-muted/50"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button 
            onClick={handleSummarize} 
            disabled={!text.trim() || summarizeMutation.isPending}
            className="gap-2"
          >
            {summarizeMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {summarizeMutation.isPending ? "Analyzing..." : "Generate Draft"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
