"use client";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { IconFilter, IconX } from "@tabler/icons-react";
import type { LedgerTransactionTypeFilter } from "@/lib/table-utils";
import { cn } from "@/lib/utils";
import { CustomerCombobox } from "./customer-combobox";

interface LedgersToolbarProps {
  customerId: string;
  onCustomerIdChange: (id: string) => void;
  transactionType: LedgerTransactionTypeFilter;
  onTransactionTypeChange: (value: LedgerTransactionTypeFilter) => void;
  startDate?: Date;
  endDate?: Date;
  onStartDateChange: (date: Date | undefined) => void;
  onEndDateChange: (date: Date | undefined) => void;
}

export function LedgersToolbar({
  customerId,
  onCustomerIdChange,
  transactionType,
  onTransactionTypeChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}: LedgersToolbarProps) {
  const hasTypeFilter = transactionType !== "all";
  const hasFilters = !!customerId || hasTypeFilter || !!startDate || !!endDate;

  const clearAll = () => {
    onCustomerIdChange("");
    onTransactionTypeChange("all");
    onStartDateChange(undefined);
    onEndDateChange(undefined);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <CustomerCombobox value={customerId} onChange={onCustomerIdChange} />

      <div
        className={cn(
          "flex items-center gap-1.5 rounded-lg border bg-card pl-3 pr-1 h-10",
          hasTypeFilter && "border-foreground/30",
        )}
      >
        <IconFilter className="h-3.5 w-3.5 text-muted-foreground" />
        <Select
          value={transactionType}
          onValueChange={(value) =>
            onTransactionTypeChange(value as LedgerTransactionTypeFilter)
          }
        >
          <SelectTrigger
            aria-label="Filter by transaction type"
            className="border-0 shadow-none focus:ring-0 focus:ring-offset-0 px-2 h-8 w-[140px]"
          >
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="order">Order</SelectItem>
            <SelectItem value="payment">Payment</SelectItem>
            <SelectItem value="credit">Credit</SelectItem>
            <SelectItem value="debit">Debit</SelectItem>
          </SelectContent>
        </Select>
        {hasTypeFilter && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onTransactionTypeChange("all")}
            aria-label="Clear transaction type filter"
            className="h-8 w-8 text-muted-foreground"
          >
            <IconX className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Label
          htmlFor="ledgers-start-date"
          className="text-xs font-medium text-muted-foreground"
        >
          From
        </Label>
        <DatePicker
          id="ledgers-start-date"
          date={startDate}
          onDateChange={onStartDateChange}
          placeholder="Pick start date"
          className="h-10 w-[170px]"
        />
      </div>

      <div className="flex items-center gap-2">
        <Label
          htmlFor="ledgers-end-date"
          className="text-xs font-medium text-muted-foreground"
        >
          To
        </Label>
        <DatePicker
          id="ledgers-end-date"
          date={endDate}
          onDateChange={onEndDateChange}
          placeholder="Pick end date"
          className="h-10 w-[170px]"
        />
      </div>

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={clearAll}
          className="h-9 text-muted-foreground"
        >
          Clear all
        </Button>
      )}
    </div>
  );
}
