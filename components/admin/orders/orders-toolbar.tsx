"use client";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  IconCalendar,
  IconFilter,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import type { OrderDatePreset } from "@/lib/table-utils";
import { cn } from "@/lib/utils";

interface OrdersToolbarProps {
  searchInput: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  datePreset: OrderDatePreset;
  onDatePresetChange: (value: OrderDatePreset) => void;
  customStartDate?: Date;
  customEndDate?: Date;
  onCustomStartDateChange: (date: Date | undefined) => void;
  onCustomEndDateChange: (date: Date | undefined) => void;
}

export function OrdersToolbar({
  searchInput,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  datePreset,
  onDatePresetChange,
  customStartDate,
  customEndDate,
  onCustomStartDateChange,
  onCustomEndDateChange,
}: OrdersToolbarProps) {
  const hasDateFilter = datePreset !== "all";
  const hasActiveFilters = !!searchInput || !!statusFilter || hasDateFilter;

  const clearDateFilter = () => {
    onDatePresetChange("all");
    onCustomStartDateChange(undefined);
    onCustomEndDateChange(undefined);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative max-w-sm flex-1 min-w-[240px]">
        <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by invoice # or customer…"
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9 pr-9 h-10"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <IconX className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div
        className={cn(
          "flex items-center gap-1.5 rounded-lg border bg-card pl-3 pr-1 h-10",
          statusFilter && "border-foreground/30",
        )}
      >
        <IconFilter className="h-3.5 w-3.5 text-muted-foreground" />
        <Select value={statusFilter} onValueChange={onStatusFilterChange}>
          <SelectTrigger
            aria-label="Filter by status"
            className="border-0 shadow-none focus:ring-0 focus:ring-offset-0 px-2 h-8 w-[145px]"
          >
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        {statusFilter && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onStatusFilterChange("")}
            aria-label="Clear status filter"
            className="h-8 w-8 text-muted-foreground"
          >
            <IconX className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <div
        className={cn(
          "flex items-center gap-1.5 rounded-lg border bg-card pl-3 pr-1 h-10",
          hasDateFilter && "border-foreground/30",
        )}
      >
        <IconCalendar className="h-3.5 w-3.5 text-muted-foreground" />
        <Select
          value={datePreset}
          onValueChange={(value) => {
            const next = value as OrderDatePreset;
            onDatePresetChange(next);
            if (next !== "custom") {
              onCustomStartDateChange(undefined);
              onCustomEndDateChange(undefined);
            }
          }}
        >
          <SelectTrigger
            aria-label="Filter by date range"
            className="border-0 shadow-none focus:ring-0 focus:ring-offset-0 px-2 h-8 w-[145px]"
          >
            <SelectValue placeholder="All dates" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All dates</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="last_7_days">Last 7 days</SelectItem>
            <SelectItem value="this_month">This month</SelectItem>
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
        {hasDateFilter && (
          <Button
            variant="ghost"
            size="icon"
            onClick={clearDateFilter}
            aria-label="Clear date range filter"
            className="h-8 w-8 text-muted-foreground"
          >
            <IconX className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {datePreset === "custom" && (
        <>
          <div className="flex items-center gap-2">
            <Label
              htmlFor="orders-start-date"
              className="text-xs font-medium text-muted-foreground"
            >
              From
            </Label>
            <DatePicker
              id="orders-start-date"
              date={customStartDate}
              onDateChange={onCustomStartDateChange}
              placeholder="Start date"
              className="h-10 w-[155px]"
            />
          </div>
          <div className="flex items-center gap-2">
            <Label
              htmlFor="orders-end-date"
              className="text-xs font-medium text-muted-foreground"
            >
              To
            </Label>
            <DatePicker
              id="orders-end-date"
              date={customEndDate}
              onDateChange={onCustomEndDateChange}
              placeholder="End date"
              className="h-10 w-[155px]"
            />
          </div>
        </>
      )}

      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onSearchChange("");
            onStatusFilterChange("");
            clearDateFilter();
          }}
          className="h-9 text-muted-foreground"
        >
          Clear all
        </Button>
      )}
    </div>
  );
}
