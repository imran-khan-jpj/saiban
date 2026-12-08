"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  IconCash,
  IconCheck,
  IconDots,
  IconEye,
  IconX,
} from "@tabler/icons-react";

interface OrderRowActionsProps {
  status: string;
  onView: () => void;
  onRecordPayment: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function OrderRowActions({
  status,
  onView,
  onRecordPayment,
  onConfirm,
  onCancel,
}: OrderRowActionsProps) {
  const isPending = status === "pending";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-muted-foreground hover:text-foreground"
          aria-label="Order actions"
          onClick={(e) => e.stopPropagation()}
        >
          <IconDots className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-52"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenuItem onClick={onView}>
          <IconEye className="mr-2 h-4 w-4" />
          Open order
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onRecordPayment}>
          <IconCash className="mr-2 h-4 w-4" />
          Record payment
        </DropdownMenuItem>
        {isPending && (
          <>
            <DropdownMenuSeparator />
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuItem
                    aria-label="Mark as Completed"
                    onClick={onConfirm}
                    className="text-emerald-700 focus:text-emerald-700 dark:text-emerald-400"
                  >
                    <IconCheck className="mr-2 h-4 w-4" />
                    Mark as Completed
                  </DropdownMenuItem>
                </TooltipTrigger>
                <TooltipContent side="left">Mark as Completed</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuItem
                    aria-label="Cancel Order"
                    onClick={onCancel}
                    className="text-destructive focus:text-destructive"
                  >
                    <IconX className="mr-2 h-4 w-4" />
                    Cancel / Void Order
                  </DropdownMenuItem>
                </TooltipTrigger>
                <TooltipContent side="left">Cancel Order</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
