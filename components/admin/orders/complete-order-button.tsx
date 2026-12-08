"use client";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconCheck } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

interface CompleteOrderButtonProps {
  onClick: () => void;
  className?: string;
}

export function CompleteOrderButton({
  onClick,
  className,
}: CompleteOrderButtonProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Mark as Completed"
            className={cn(
              "h-9 min-h-9 gap-1.5 border-emerald-200 bg-emerald-50 px-3 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950",
              className,
            )}
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
          >
            <IconCheck className="h-4 w-4 shrink-0" />
            <span>Complete</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Mark as Completed</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
