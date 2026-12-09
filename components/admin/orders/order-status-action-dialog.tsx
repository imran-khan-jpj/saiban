"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatCurrency, type ApiCurrencyAmount } from "@/lib/utils";

export type OrderStatusActionType = "complete" | "cancel";

export interface OrderStatusActionTarget {
  orderId: string;
  invoiceLabel: string;
  customerName: string;
  totalAmount: ApiCurrencyAmount;
  action: OrderStatusActionType;
}

interface OrderStatusActionDialogProps {
  target: OrderStatusActionTarget | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPending: boolean;
}

export function OrderStatusActionDialog({
  target,
  onOpenChange,
  onConfirm,
  isPending,
}: OrderStatusActionDialogProps) {
  const isCancel = target?.action === "cancel";

  const title = isCancel
    ? "Cancel / Void this order?"
    : "Mark order as completed?";

  const description = isCancel
    ? "This action cannot be undone. Review the order details and balance impact before voiding."
    : "Review the order details and balance impact before marking this order as completed.";

  const stockImpact = isCancel
    ? "Will be restored (ordered item quantities returned to stock)"
    : "No change (stock was already reserved when the order was created)";

  const ledgerImpact = isCancel
    ? "Will be updated (order voided from customer ledger balance)"
    : "Will be updated (order finalized on customer ledger balance)";

  return (
    <AlertDialog
      open={!!target}
      onOpenChange={(open) => {
        if (!isPending) onOpenChange(open);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {target && (
          <dl className="grid gap-2.5 rounded-lg border bg-muted/40 p-3.5 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">Invoice #</dt>
              <dd className="font-mono font-semibold text-foreground">
                {target.invoiceLabel}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">Customer</dt>
              <dd
                className="truncate font-medium text-foreground"
                title={target.customerName}
              >
                {target.customerName}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">Total amount</dt>
              <dd className="font-semibold tabular-nums text-foreground">
                {formatCurrency(target.totalAmount)}
              </dd>
            </div>
            <div className="my-0.5 border-t" />
            <div className="grid gap-1">
              <dt className="text-xs font-medium text-muted-foreground">
                Stock balance
              </dt>
              <dd className="text-xs leading-relaxed text-foreground">
                {stockImpact}
              </dd>
            </div>
            <div className="grid gap-1">
              <dt className="text-xs font-medium text-muted-foreground">
                Ledger balance
              </dt>
              <dd className="text-xs leading-relaxed text-foreground">
                {ledgerImpact}
              </dd>
            </div>
          </dl>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {isCancel ? "Keep order" : "Cancel"}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={onConfirm}
            className={
              isCancel
                ? "bg-destructive text-white hover:bg-destructive/90"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }
          >
            {isCancel
              ? isPending
                ? "Cancelling…"
                : "Cancel / Void Order"
              : isPending
                ? "Completing…"
                : "Mark as Completed"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
