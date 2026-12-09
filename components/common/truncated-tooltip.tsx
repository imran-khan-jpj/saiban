"use client";

import * as React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface TruncatedTooltipProps {
  /** Full untruncated text shown inside the styled tooltip. */
  content: string;
  /** Single React element acting as the trigger (e.g. <p>, <span>, <Link>, <button>). */
  children: React.ReactElement;
  /** Delay in ms before opening on hover. Defaults to 150ms for snappy feedback. */
  delayDuration?: number;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
}

/**
 * Wraps a truncated label/cell in an instant styled Radix Tooltip that opens on
 * both pointer hover and keyboard focus.
 */
export function TruncatedTooltip({
  content,
  children,
  delayDuration = 150,
  side = "top",
  className,
}: TruncatedTooltipProps) {
  if (!content) return children;

  return (
    <TooltipProvider delayDuration={delayDuration}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent
          side={side}
          className={cn("max-w-[320px] break-words", className)}
        >
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
