"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import dayjs from "dayjs";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CustomerCombobox } from "@/components/admin/ledgers/customer-combobox";
import { useGetCustomerById } from "@/app/api/customers/use-get-by-id";
import {
  computeBalanceAfterPayment,
  getFullBalancePayableAmount,
  normalizeCustomerBalance,
  type BalanceDirection,
} from "@/lib/payment-balance";
import {
  cn,
  formatCurrency,
  parseCurrency,
  roundCurrency,
  sanitizeCurrencyInput,
  type CurrencyAmount,
} from "@/lib/utils";

const paymentFormSchema = z.object({
  customerId: z.string().optional(),
  orderId: z.string().optional(),
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine(
      (value) => /^\d+(\.\d{1,2})?$/.test(value),
      "Amount can have at most 2 decimal places",
    )
    .refine(
      (value) => parseFloat(value) >= 0.01,
      "Amount must be at least PKR 0.01",
    ),
  paymentMethod: z.enum(["cash", "jazzcash", "easypaisa", "bank_transfer"]),
  paymentDate: z.date({ message: "Payment date is required" }),
  note: z.string(),
});

export type PaymentFormValues = z.infer<typeof paymentFormSchema>;

export type PaymentFormOutput = Omit<
  PaymentFormValues,
  "amount" | "paymentDate"
> & {
  amount: number;
  paymentDate: string;
};

export interface PaymentBalanceInput {
  netBalance?: CurrencyAmount;
  direction?: string;
  absoluteAmount?: CurrencyAmount;
}

interface PaymentFormProps {
  onSubmit: (data: PaymentFormOutput) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
  defaultOrderId?: string;
  /** Fixed customer ID when launched from a customer or order context. */
  customerId?: string;
  /** Optional preloaded balance for the customer; fetched automatically if omitted. */
  currentBalance?: PaymentBalanceInput | null;
  /** Show a searchable customer selector (e.g. when launched from /admin/ledgers). */
  showCustomerSelector?: boolean;
  /** Optional initial customer ID when showCustomerSelector is enabled. */
  defaultCustomerId?: string;
}

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label
        htmlFor={id}
        className="flex items-center gap-1 text-xs font-medium text-foreground"
      >
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

const PAYMENT_METHODS: {
  value: PaymentFormValues["paymentMethod"];
  label: string;
}[] = [
  { value: "cash", label: "Cash" },
  { value: "jazzcash", label: "JazzCash" },
  { value: "easypaisa", label: "EasyPaisa" },
  { value: "bank_transfer", label: "Bank transfer" },
];

const BALANCE_META: Record<
  BalanceDirection,
  { label: string; dot: string; pill: string; amountClass: string }
> = {
  settled: {
    label: "Settled",
    dot: "bg-gray-400",
    pill: "bg-gray-100 text-gray-700 dark:bg-gray-900/40 dark:text-gray-300",
    amountClass: "text-foreground",
  },
  we_owe_customer: {
    label: "Advance",
    dot: "bg-emerald-500",
    pill:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    amountClass: "text-emerald-600 dark:text-emerald-400",
  },
  customer_owes: {
    label: "Pending payment",
    dot: "bg-red-500",
    pill: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
    amountClass: "text-red-600 dark:text-red-400",
  },
};

export function PaymentForm({
  onSubmit,
  onCancel,
  isSubmitting = false,
  defaultOrderId = "",
  customerId,
  currentBalance,
  showCustomerSelector = false,
  defaultCustomerId = "",
}: PaymentFormProps) {
  const initialCustomerId = customerId || defaultCustomerId || "";

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
    watch,
    setValue,
    setError,
    clearErrors,
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      customerId: initialCustomerId,
      orderId: defaultOrderId,
      amount: "",
      paymentMethod: "cash",
      paymentDate: new Date(),
      note: "",
    },
  });

  const selectedCustomerId = watch("customerId") || "";
  const watchedAmount = watch("amount") || "";
  const activeCustomerId = showCustomerSelector
    ? selectedCustomerId
    : customerId || "";

  const shouldFetchCustomer = !!activeCustomerId && !currentBalance;
  const { data: fetchedCustomer, isLoading: isLoadingCustomer } =
    useGetCustomerById(shouldFetchCustomer ? activeCustomerId : "");

  const effectiveBalance = currentBalance ?? fetchedCustomer?.balance ?? null;
  const hasBalance = !!activeCustomerId && !isLoadingCustomer && !!effectiveBalance;
  const currentSnapshot = normalizeCustomerBalance(effectiveBalance);
  const fullBalanceAmount = hasBalance
    ? getFullBalancePayableAmount(effectiveBalance)
    : null;

  const parsedAmount = parseCurrency(watchedAmount);
  const afterSnapshot = computeBalanceAfterPayment(
    effectiveBalance,
    parsedAmount,
  );

  const currentTone = BALANCE_META[currentSnapshot.direction];
  const afterTone = BALANCE_META[afterSnapshot.direction];

  const handlePayFullBalance = () => {
    if (!fullBalanceAmount) return;
    setValue("amount", fullBalanceAmount, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const handleFormSubmit = (data: PaymentFormValues) => {
    const resolvedCustomerId = showCustomerSelector
      ? (data.customerId || "").trim()
      : customerId || "";

    if (showCustomerSelector && !resolvedCustomerId) {
      setError("customerId", {
        type: "manual",
        message: "Please select a customer",
      });
      return;
    }

    onSubmit({
      ...data,
      customerId: resolvedCustomerId || undefined,
      amount: roundCurrency(Number(data.amount)),
      paymentDate: dayjs(data.paymentDate).format("YYYY-MM-DD"),
    });

    reset({
      customerId: initialCustomerId,
      orderId: defaultOrderId,
      amount: "",
      paymentMethod: "cash",
      paymentDate: new Date(),
      note: "",
    });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
      {showCustomerSelector && (
        <Field
          id="payment-customer"
          label="Customer"
          required
          error={errors.customerId?.message}
        >
          <Controller
            name="customerId"
            control={control}
            render={({ field }) => (
              <CustomerCombobox
                id="payment-customer"
                value={field.value || ""}
                onChange={(nextId) => {
                  field.onChange(nextId);
                  if (nextId) clearErrors("customerId");
                }}
                placeholder="Select a customer…"
                allowClear={false}
                className="w-full"
                triggerClassName="w-full max-w-none"
                error={!!errors.customerId}
                disabled={isSubmitting}
              />
            )}
          />
        </Field>
      )}

      {/* Current Outstanding Balance Banner */}
      <div className="rounded-lg border bg-muted/40 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Current Outstanding Balance
          </span>
          {hasBalance && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium",
                currentTone.pill,
              )}
            >
              <span
                className={cn("h-1.5 w-1.5 rounded-full", currentTone.dot)}
              />
              {currentTone.label}
            </span>
          )}
        </div>

        {!activeCustomerId ? (
          <p className="mt-1.5 text-sm text-muted-foreground">
            Select a customer to view their current balance.
          </p>
        ) : isLoadingCustomer ? (
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Spinner className="h-3.5 w-3.5" />
            Loading balance…
          </div>
        ) : (
          <p
            className={cn(
              "mt-1 text-2xl font-semibold tabular-nums tracking-tight",
              currentTone.amountClass,
            )}
          >
            {formatCurrency(currentSnapshot.absoluteAmount)}
          </p>
        )}
      </div>

      {/* Amount + Pay full balance */}
      <Field
        id="amount"
        label="Amount"
        required
        error={errors.amount?.message}
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
              PKR
            </span>
            <Input
              id="amount"
              type="text"
              inputMode="decimal"
              placeholder="250.50"
              className="pl-12 tabular-nums"
              error={!!errors.amount}
              {...register("amount", {
                onChange: (e) => {
                  e.target.value = sanitizeCurrencyInput(e.target.value);
                },
              })}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePayFullBalance}
            disabled={!fullBalanceAmount || isSubmitting}
            className="h-9 shrink-0 whitespace-nowrap text-xs"
            title={
              fullBalanceAmount
                ? `Fill full outstanding balance (${formatCurrency(fullBalanceAmount)})`
                : "No outstanding balance to fill"
            }
          >
            Pay full balance
          </Button>
        </div>
      </Field>

      {/* Payment Method + Payment Date */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="paymentMethod"
          label="Payment method"
          required
          error={errors.paymentMethod?.message}
        >
          <Controller
            name="paymentMethod"
            control={control}
            render={({ field }) => (
              <Select onValueChange={field.onChange} value={field.value}>
                <SelectTrigger
                  id="paymentMethod"
                  className={cn(
                    errors.paymentMethod && "border-destructive",
                  )}
                >
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>

        <Field
          id="paymentDate"
          label="Payment date"
          required
          error={errors.paymentDate?.message}
        >
          <Controller
            name="paymentDate"
            control={control}
            render={({ field }) => (
              <DatePicker
                id="paymentDate"
                date={field.value}
                onDateChange={(selected) => {
                  if (selected) field.onChange(selected);
                }}
                placeholder="Select date"
                className="h-9 w-full"
                disabled={isSubmitting}
                disabledDate={(date) => dayjs(date).isAfter(dayjs(), "day")}
                error={!!errors.paymentDate}
              />
            )}
          />
        </Field>
      </div>

      <Field
        id="note"
        label="Note"
        hint="Optional. Useful for reconciliation later."
        error={errors.note?.message}
      >
        <Textarea
          id="note"
          placeholder="e.g. Cleared invoice #123 in cash"
          className={cn(errors.note && "border-destructive")}
          {...register("note")}
        />
      </Field>

      {/* Live Balance After Payment Preview */}
      {hasBalance && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/20 px-4 py-2.5"
          aria-live="polite"
        >
          <div className="flex flex-col">
            <span className="text-xs font-medium text-muted-foreground">
              Balance After Payment
            </span>
            <span className="text-[11px] text-muted-foreground">
              {parsedAmount > 0
                ? afterSnapshot.direction === "settled"
                  ? "Account will be fully settled"
                  : afterSnapshot.direction === "we_owe_customer"
                    ? "Customer will have an advance credit"
                    : "Remaining amount due"
                : "Enter an amount to preview updated balance"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                afterTone.pill,
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", afterTone.dot)} />
              {afterTone.label}
            </span>
            <span
              className={cn(
                "text-sm font-semibold tabular-nums tracking-tight",
                afterTone.amountClass,
              )}
            >
              {formatCurrency(afterSnapshot.absoluteAmount)}
            </span>
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <Spinner className="size-4" />
              Recording…
            </span>
          ) : (
            "Record payment"
          )}
        </Button>
      </div>
    </form>
  );
}
