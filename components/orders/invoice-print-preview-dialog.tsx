"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { IconPrinter } from "@tabler/icons-react";
import type { Order } from "@/app/api/orders/use-get-all";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InvoicePrintSheet } from "./invoice-print-sheet";

interface InvoicePrintPreviewDialogProps {
  order: Order;
  orderNumber: string;
  customNote: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasUnsavedWarrantyNote?: boolean;
}

export function InvoicePrintPreviewDialog({
  order,
  orderNumber,
  customNote,
  open,
  onOpenChange,
  hasUnsavedWarrantyNote = false,
}: InvoicePrintPreviewDialogProps) {
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const handlePrint = React.useCallback(() => {
    window.print();
  }, []);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92vh] w-[95vw] max-w-[920px]">
          <DialogHeader className="sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
            <div className="space-y-1">
              <DialogTitle>Invoice Print Preview</DialogTitle>
              <DialogDescription>
                Order {orderNumber} &middot; Formatted for A4 printing with
                repeating table headers across pages.
                {hasUnsavedWarrantyNote
                  ? " Showing last saved warranty note."
                  : ""}
              </DialogDescription>
            </div>
            <div className="mt-2 flex items-center gap-2 sm:mt-0 sm:mr-4">
              <Button type="button" size="sm" onClick={handlePrint}>
                <IconPrinter className="mr-1.5 h-4 w-4" />
                Print
              </Button>
            </div>
          </DialogHeader>

          <DialogBody className="bg-muted/60 p-4 sm:p-6">
            <InvoicePrintSheet order={order} customNote={customNote} />
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            <Button type="button" onClick={handlePrint}>
              <IconPrinter className="mr-1.5 h-4 w-4" />
              Print Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dedicated top-level print portal so `@media print` paginates cleanly
          across multiple pages without Radix Dialog or AdminShell clipping. */}
      {isMounted
        ? createPortal(
            <div className="invoice-print-root" aria-hidden="true">
              <InvoicePrintSheet order={order} customNote={customNote} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
