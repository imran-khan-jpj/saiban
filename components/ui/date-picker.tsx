"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import dayjs from "dayjs";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface DatePickerProps {
  id?: string;
  date?: Date;
  onDateChange?: (date: Date | undefined) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  disabledDate?: (date: Date) => boolean;
  formatString?: string;
  error?: boolean;
}

export function DatePicker({
  id,
  date,
  onDateChange,
  placeholder = "Pick a date",
  className,
  disabled,
  disabledDate,
  formatString = "DD-MMM-YYYY",
  error,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          data-empty={!date}
          className={cn(
            "data-[empty=true]:text-muted-foreground justify-between text-left font-normal",
            error && "border-destructive",
            className,
          )}
          disabled={disabled}
        >
          {date ? dayjs(date).format(formatString) : <span>{placeholder}</span>}
          <ChevronDownIcon className="h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={(selected) => {
            onDateChange?.(selected);
            if (selected) setOpen(false);
          }}
          disabled={disabledDate}
          defaultMonth={date}
        />
      </PopoverContent>
    </Popover>
  );
}
