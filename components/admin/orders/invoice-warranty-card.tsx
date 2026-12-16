"use client";

import * as React from "react";
import {
  IconAlertCircle,
  IconCheck,
  IconDeviceFloppy,
  IconRotate,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_INVOICE_WARRANTY_NOTE } from "@/components/orders/constants";
import { formatSavedTimestamp } from "@/lib/invoice-warranty-storage";

export type WarrantySaveStatus = "idle" | "saving" | "saved" | "error";

interface InvoiceWarrantyCardProps {
  draftNote: string;
  isDirty: boolean;
  saveStatus: WarrantySaveStatus;
  savedAt: string | null;
  saveError: string | null;
  onDraftChange: (value: string) => void;
  onSave: () => void;
  onResetDefault: () => void;
}

export function InvoiceWarrantyCard({
  draftNote,
  isDirty,
  saveStatus,
  savedAt,
  saveError,
  onDraftChange,
  onSave,
  onResetDefault,
}: InvoiceWarrantyCardProps) {
  const formattedTime = savedAt ? formatSavedTimestamp(savedAt) : "";
  const isDefault = draftNote === DEFAULT_INVOICE_WARRANTY_NOTE;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && isDirty) {
      event.preventDefault();
      onSave();
    }
  };

  return (
    <section className="flex flex-col rounded-xl border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Invoice warranty
        </h2>

        <div className="flex items-center gap-2 text-xs">
          {saveStatus === "error" ? (
            <span className="inline-flex items-center gap-1 font-medium text-destructive">
              <IconAlertCircle className="h-3.5 w-3.5" />
              Save failed
            </span>
          ) : isDirty ? (
            <span className="font-medium text-amber-600 dark:text-amber-400">
              Unsaved changes
            </span>
          ) : saveStatus === "saved" || savedAt ? (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
              <IconCheck className="h-3.5 w-3.5" />
              {formattedTime ? `Saved at ${formattedTime}` : "Saved"}
            </span>
          ) : (
            <span className="text-muted-foreground">No extra remarks</span>
          )}
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-3 px-5 py-4">
        <Textarea
          id="invoice-warranty-note"
          aria-label="Invoice warranty note"
          placeholder="Optional additional remarks for this invoice..."
          value={draftNote}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={5}
          className="flex-1"
        />

        {saveError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            <IconAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-xs text-muted-foreground">
            Form 10 legal warranty is permanently included on every invoice. Add
            any optional extra remarks below.
          </p>

          <div className="flex items-center gap-2">
            {!isDefault && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onResetDefault}
              >
                <IconRotate className="mr-1.5 h-3.5 w-3.5" />
                Reset default
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={!isDirty || saveStatus === "saving"}
              onClick={onSave}
            >
              <IconDeviceFloppy className="mr-1.5 h-3.5 w-3.5" />
              {saveStatus === "saving" ? "Saving..." : "Save note"}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
