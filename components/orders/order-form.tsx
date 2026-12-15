"use client";

import * as React from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  IconPlus,
  IconX,
  IconCheck,
  IconSelector,
  IconInfoCircle,
} from "@tabler/icons-react";
import {
  useGetAllCustomers,
  type Customer,
} from "@/app/api/customers/use-get-all";
import { useGetAllProducts, type Product } from "@/app/api/products/use-get-all";
import { ExpiryBadge } from "@/components/admin/products/expiry-badge";
import { filterActiveProducts, isActiveProduct } from "@/lib/order-safe";
import { calculateOrderSummary } from "@/lib/order-summary";
import {
  canSubmitOrderForm,
  syncAdjustedPriceFromDiscount,
  syncDiscountFromAdjustedPrice,
  validateOrderItemRow,
} from "@/lib/order-form-utils";
import {
  cn,
  formatCurrency,
  formatProductName,
  formatPercent,
  getMarginPercent,
  parseCurrency,
  roundCurrency,
} from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useIdempotencyKey } from "@/hooks/use-idempotency-key";

const orderFormSchema = z.object({
  customer: z.string().min(1, "Customer is required"),
  note: z.string().optional(),
  items: z
    .array(
      z.object({
        product: z.string(),
        quantity: z.number(),
        price: z.number().min(0),
        cost: z.number().min(0).optional(),
        discountedPrice: z.number().min(0),
        discountPercentage: z.number().min(0).max(100),
      }),
    )
    .min(1, "At least one item is required"),
});

type OrderFormValues = z.infer<typeof orderFormSchema>;

const emptyOrderItem: OrderFormValues["items"][number] = {
  product: "",
  quantity: 1,
  price: 0,
  cost: 0,
  discountedPrice: 0,
  discountPercentage: 0,
};

interface OrderFormProps {
  onSubmit: (
    data: {
      customerId: string;
      items: Array<{
        productId: string;
        quantity: number;
        discountPercentage: number;
      }>;
      note: string;
      idempotencyKey: string;
    },
    callbacks?: { onSuccess?: () => void },
  ) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function OrderForm({
  onSubmit,
  onCancel,
  isSubmitting = false,
}: OrderFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    control,
  } = useForm<OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: {
      customer: "",
      note: "",
      items: [emptyOrderItem],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const itemRowRefs = React.useRef<(HTMLTableRowElement | null)[]>([]);
  const productTriggerRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const pendingScrollToIndex = React.useRef<number | null>(null);
  const pendingOpenProductIndex = React.useRef<number | null>(null);

  const items = watch("items");
  const selectedCustomer = watch("customer");
  const watchedValues = watch();
  const { getKey: getIdempotencyKey, reset: resetIdempotencyKey } =
    useIdempotencyKey(watchedValues);
  const [searchCustomer, setSearchCustomer] = React.useState("");
  const [searchProduct, setSearchProduct] = React.useState("");
  const debouncedSearchCustomer = useDebouncedValue(searchCustomer, 300);
  const debouncedSearchProduct = useDebouncedValue(searchProduct, 300);
  const [customerOpen, setCustomerOpen] = React.useState(false);
  const [productOpenStates, setProductOpenStates] = React.useState<
    Record<number, boolean>
  >({});

  const [selectedCustomerObj, setSelectedCustomerObj] =
    React.useState<Customer | null>(null);
  const [selectedProducts, setSelectedProducts] = React.useState<Product[]>([]);

  const { data: customersData } = useGetAllCustomers(
    1,
    25,
    debouncedSearchCustomer,
  );
  const { data: productsData, isLoading: isLoadingProducts } =
    useGetAllProducts(1, 50, debouncedSearchProduct);

  const customers = React.useMemo(
    () => customersData?.data || [],
    [customersData],
  );

  const apiProducts = React.useMemo<Product[]>(
    () => filterActiveProducts(productsData?.data),
    [productsData],
  );

  const products = React.useMemo(() => {
    const all = [...apiProducts, ...selectedProducts];
    const seen = new Set<string>();
    return all.filter((p) => {
      if (!isActiveProduct(p) || !p._id || seen.has(p._id)) return false;
      seen.add(p._id);
      return true;
    });
  }, [apiProducts, selectedProducts]);

  const productsById = React.useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p._id, p);
    }
    return map;
  }, [products]);

  const stockLimits = React.useMemo(() => {
    const limits: Record<number, number | undefined> = {};
    items.forEach((item, idx) => {
      if (item.product) {
        limits[idx] = productsById.get(item.product)?.quantityInStock;
      }
    });
    return limits;
  }, [items, productsById]);

  const validItems = items.filter((item) => Boolean(item.product));

  const summary = calculateOrderSummary({
    items: validItems.map((item) => ({
      quantity: Number.isFinite(item.quantity) ? item.quantity : 0,
      unitPrice: item.price || 0,
      discountPercentage: Number.isFinite(item.discountPercentage)
        ? item.discountPercentage
        : 0,
    })),
  });

  const totalUnits = validItems.reduce(
    (sum, item) => sum + (Number.isFinite(item.quantity) ? item.quantity : 0),
    0,
  );
  const totalCost = validItems.reduce(
    (sum, item) =>
      sum +
      (Number.isFinite(item.quantity) ? item.quantity : 0) * (item.cost || 0),
    0,
  );
  const totalProfit = roundCurrency(summary.grandTotal - totalCost);
  const hasCostData = validItems.some((item) => (item.cost || 0) > 0);

  const canSubmit = canSubmitOrderForm({
    customerId: selectedCustomer,
    items,
    stockLimits,
  });

  const handleAddItem = React.useCallback(
    (options?: { openProductPicker?: boolean }) => {
      const newIndex = fields.length;
      pendingScrollToIndex.current = newIndex;
      if (options?.openProductPicker) {
        pendingOpenProductIndex.current = newIndex;
      }
      append(emptyOrderItem);
    },
    [append, fields.length],
  );

  React.useEffect(() => {
    const index = pendingScrollToIndex.current;
    if (index === null) return;

    pendingScrollToIndex.current = null;
    const openProductIndex = pendingOpenProductIndex.current;
    pendingOpenProductIndex.current = null;

    requestAnimationFrame(() => {
      const row = itemRowRefs.current[index];
      if (row) {
        row.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      if (openProductIndex !== null) {
        productTriggerRefs.current[openProductIndex]?.focus();
        setSearchProduct("");
        setProductOpenStates((prev) => ({
          ...prev,
          [openProductIndex]: true,
        }));
      }
    });
  }, [fields.length]);

  const handleProductChange = (index: number, productId: string) => {
    const product = productsById.get(productId);
    if (!product || !isActiveProduct(product)) return;

    setSelectedProducts((prev) => {
      if (prev.some((p) => p._id === productId)) return prev;
      return [...prev, product];
    });

    const unitPrice = parseCurrency(product.unitPrice);
    const unitCost = parseCurrency(product.purchasePrice);
    const currentDiscount = items[index]?.discountPercentage || 0;
    const adjustedPrice = syncAdjustedPriceFromDiscount(
      unitPrice,
      currentDiscount,
    );

    setValue(`items.${index}.product`, productId, {
      shouldTouch: true,
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue(`items.${index}.price`, unitPrice, {
      shouldTouch: true,
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue(`items.${index}.cost`, unitCost, {
      shouldTouch: true,
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue(`items.${index}.discountedPrice`, adjustedPrice, {
      shouldTouch: true,
      shouldDirty: true,
      shouldValidate: true,
    });

    const currentQty = items[index]?.quantity || 1;
    if (currentQty > product.quantityInStock && product.quantityInStock > 0) {
      setValue(
        `items.${index}.quantity`,
        Math.min(1, product.quantityInStock),
        {
          shouldTouch: true,
          shouldDirty: true,
          shouldValidate: true,
        },
      );
    }
  };

  const handleAdjustedPriceChange = (index: number, rawValue: string) => {
    const unitPrice = items[index]?.price || 0;
    const parsed = rawValue === "" ? Number.NaN : parseFloat(rawValue);
    const nextPct = syncDiscountFromAdjustedPrice(unitPrice, parsed);
    setValue(`items.${index}.discountPercentage`, nextPct, {
      shouldTouch: true,
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleDiscountPercentageChange = (index: number, rawValue: string) => {
    const unitPrice = items[index]?.price || 0;
    const parsed = rawValue === "" ? 0 : parseFloat(rawValue);
    const nextAdjusted = syncAdjustedPriceFromDiscount(unitPrice, parsed);
    setValue(`items.${index}.discountedPrice`, nextAdjusted, {
      shouldTouch: true,
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleRemoveOrClearRow = (index: number) => {
    if (fields.length > 1) {
      remove(index);
      return;
    }
    setValue(`items.0`, emptyOrderItem, {
      shouldTouch: false,
      shouldDirty: false,
      shouldValidate: false,
    });
  };

  const handleFormSubmit = React.useCallback(
    (data: OrderFormValues) => {
      if (
        !canSubmitOrderForm({
          customerId: data.customer,
          items: data.items,
          stockLimits,
        })
      ) {
        return;
      }

      const payload = {
        customerId: data.customer,
        items: data.items
          .filter((item) => Boolean(item.product) && item.quantity > 0)
          .map((item) => ({
            productId: item.product,
            quantity: item.quantity,
            discountPercentage: item.discountPercentage,
          })),
        note: data.note || "",
      };
      const idempotencyKey = getIdempotencyKey(JSON.stringify(payload));
      onSubmit(
        { ...payload, idempotencyKey },
        { onSuccess: resetIdempotencyKey },
      );
    },
    [getIdempotencyKey, onSubmit, resetIdempotencyKey, stockLimits],
  );

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (canSubmit && !isSubmitting) {
        handleSubmit(handleFormSubmit)();
      }
    }
  };

  const activeCustomerLabel = selectedCustomerObj
    ? `${selectedCustomerObj.firstName} ${selectedCustomerObj.lastName}`
    : selectedCustomer
      ? (() => {
          const found = customers.find((c) => c._id === selectedCustomer);
          return found
            ? `${found.firstName} ${found.lastName}`
            : "Select customer";
        })()
      : "Select customer";

  return (
    <TooltipProvider delayDuration={200}>
      <form
        onSubmit={handleSubmit(handleFormSubmit)}
        onKeyDown={handleFormKeyDown}
        className="flex h-full flex-col overflow-hidden"
      >
        {/* Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5">
            {/* Customer & Note Header Card */}
            <div className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-12">
              <div className="space-y-1.5 md:col-span-5">
                <Label htmlFor="customer-select">
                  Customer <span className="text-destructive">*</span>
                </Label>
                <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="customer-select"
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={customerOpen}
                      className={cn(
                        "h-9 w-full justify-between font-normal",
                        !selectedCustomer && "text-muted-foreground",
                        errors.customer && "border-destructive",
                      )}
                    >
                      <span className="truncate" title={activeCustomerLabel}>
                        {activeCustomerLabel}
                      </span>
                      <IconSelector className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[340px] p-0" align="start">
                    <Command>
                      <CommandInput
                        placeholder="Search customer by name or email..."
                        value={searchCustomer}
                        onValueChange={setSearchCustomer}
                      />
                      <CommandList>
                        <CommandEmpty>No customer found.</CommandEmpty>
                        <CommandGroup>
                          {customers.map((customer) => (
                            <CommandItem
                              key={customer._id}
                              value={`${customer.firstName} ${customer.lastName} ${customer.email}`}
                              onSelect={() => {
                                setValue("customer", customer._id, {
                                  shouldValidate: true,
                                  shouldDirty: true,
                                });
                                setSelectedCustomerObj(customer);
                                setCustomerOpen(false);
                              }}
                            >
                              <IconCheck
                                className={cn(
                                  "mr-2 h-4 w-4 shrink-0",
                                  selectedCustomer === customer._id
                                    ? "opacity-100"
                                    : "opacity-0",
                                )}
                              />
                              <div className="min-w-0 flex-1">
                                <p
                                  className="truncate text-sm font-medium"
                                  title={`${customer.firstName} ${customer.lastName ?? ""}`.trim()}
                                >
                                  {customer.firstName} {customer.lastName}
                                </p>
                                {customer.email && (
                                  <p
                                    className="truncate text-xs text-muted-foreground"
                                    title={customer.email}
                                  >
                                    {customer.email}
                                  </p>
                                )}
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {errors.customer && (
                  <p className="text-xs text-destructive">
                    {errors.customer.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 md:col-span-7">
                <Label htmlFor="note">Order Note (Optional)</Label>
                <Input
                  id="note"
                  placeholder="Delivery instructions, batch notes, or payment terms..."
                  className="h-9"
                  {...register("note")}
                />
              </div>
            </div>

            {/* Spreadsheet Line-Item Table */}
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold">Line Items</h2>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                    {fields.length} {fields.length === 1 ? "row" : "rows"}
                  </span>
                </div>
                <p className="hidden text-xs text-muted-foreground sm:block">
                  Press <kbd className="rounded border bg-muted px-1 py-0.5 text-[10px]">Enter</kbd> or{" "}
                  <kbd className="rounded border bg-muted px-1 py-0.5 text-[10px]">Tab</kbd> on the last cell to add a row
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b bg-muted/20 text-left text-xs font-medium text-muted-foreground">
                      <th className="w-10 px-2 py-2 text-center">#</th>
                      <th className="min-w-[260px] px-2 py-2">Product</th>
                      <th className="w-24 px-2 py-2">Qty</th>
                      <th className="w-28 px-2 py-2 text-right">Unit Price</th>
                      <th className="w-28 px-2 py-2">
                        <span className="inline-flex items-center gap-1">
                          Discount %
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                tabIndex={-1}
                                aria-label="Discount percentage and adjusted price relationship"
                                className="text-muted-foreground hover:text-foreground"
                              >
                                <IconInfoCircle className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              Discount % and Adjusted Price stay in sync: editing
                              either field automatically recalculates the other.
                            </TooltipContent>
                          </Tooltip>
                        </span>
                      </th>
                      <th className="w-32 px-2 py-2">
                        <span className="inline-flex items-center gap-1">
                          Adjusted Price
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                tabIndex={-1}
                                aria-label="Adjusted price and discount percentage relationship"
                                className="text-muted-foreground hover:text-foreground"
                              >
                                <IconInfoCircle className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              Net unit price after discount. Editing Adjusted
                              Price updates Discount % automatically.
                            </TooltipContent>
                          </Tooltip>
                        </span>
                      </th>
                      <th className="w-32 px-2 py-2 text-right">Line Total</th>
                      <th className="w-11 px-2 py-2 text-center">
                        <span className="sr-only">Remove</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {fields.map((field, index) => {
                      const item = items[index] ?? emptyOrderItem;
                      const selectedProduct = item.product
                        ? productsById.get(item.product)
                        : undefined;
                      const stockLimit = selectedProduct?.quantityInStock;
                      const rowErrors = validateOrderItemRow(item, stockLimit);
                      const isLastRow = index === fields.length - 1;

                      const lineTotal = roundCurrency(
                        (Number.isFinite(item.quantity) ? item.quantity : 0) *
                          (item.price || 0) *
                          (1 -
                            (Number.isFinite(item.discountPercentage)
                              ? item.discountPercentage
                              : 0) /
                              100),
                      );

                      const otherSelectedIds = new Set(
                        items
                          .map((other, i) => (i !== index ? other.product : ""))
                          .filter(Boolean),
                      );

                      return (
                        <tr
                          key={field.id}
                          ref={(el) => {
                            itemRowRefs.current[index] = el;
                          }}
                          className="h-10 align-top transition-colors hover:bg-muted/20"
                        >
                          {/* # */}
                          <td className="px-2 py-1 text-center align-middle text-xs font-medium text-muted-foreground tabular-nums">
                            {index + 1}
                          </td>

                          {/* Product */}
                          <td className="px-2 py-1">
                            <Popover
                              open={productOpenStates[index] || false}
                              onOpenChange={(open) => {
                                if (open) setSearchProduct("");
                                setProductOpenStates((prev) => ({
                                  ...prev,
                                  [index]: open,
                                }));
                              }}
                            >
                              <PopoverTrigger asChild>
                                <Button
                                  ref={(el) => {
                                    productTriggerRefs.current[index] = el;
                                  }}
                                  type="button"
                                  variant="outline"
                                  role="combobox"
                                  aria-expanded={
                                    productOpenStates[index] || false
                                  }
                                  className={cn(
                                    "h-8 w-full justify-between px-2.5 text-sm font-normal",
                                    !selectedProduct && "text-muted-foreground",
                                  )}
                                >
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <span
                                      className="truncate"
                                      title={
                                        selectedProduct
                                          ? formatProductName(
                                              selectedProduct.name,
                                            )
                                          : undefined
                                      }
                                    >
                                      {selectedProduct
                                        ? formatProductName(selectedProduct.name)
                                        : "Select product..."}
                                    </span>
                                    {selectedProduct?.expiry && (
                                      <ExpiryBadge
                                        expiry={selectedProduct.expiry}
                                        compact
                                        className="shrink-0"
                                      />
                                    )}
                                  </span>
                                  <IconSelector className="ml-1.5 h-3.5 w-3.5 shrink-0 opacity-50" />
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent
                                className="w-[380px] p-0"
                                align="start"
                              >
                                <Command>
                                  <CommandInput
                                    placeholder="Search product..."
                                    value={searchProduct}
                                    onValueChange={setSearchProduct}
                                  />
                                  <CommandList>
                                    <CommandEmpty>
                                      {isLoadingProducts
                                        ? "Loading..."
                                        : "No product found."}
                                    </CommandEmpty>
                                    <CommandGroup>
                                      {products
                                        .filter(
                                          (product) =>
                                            !otherSelectedIds.has(product._id),
                                        )
                                        .map((product) => (
                                          <CommandItem
                                            key={product._id}
                                            value={`${product.name} ${product.unitPrice}`}
                                            onSelect={() => {
                                              handleProductChange(
                                                index,
                                                product._id,
                                              );
                                              setProductOpenStates((prev) => ({
                                                ...prev,
                                                [index]: false,
                                              }));
                                            }}
                                            disabled={
                                              product.quantityInStock === 0
                                            }
                                          >
                                            <IconCheck
                                              className={cn(
                                                "mr-2 h-4 w-4 shrink-0",
                                                item.product === product._id
                                                  ? "opacity-100"
                                                  : "opacity-0",
                                              )}
                                            />
                                            <div className="min-w-0 flex-1">
                                              <div className="flex items-center justify-between gap-2">
                                                <span
                                                  className="truncate font-medium"
                                                  title={formatProductName(
                                                    product.name,
                                                  )}
                                                >
                                                  {formatProductName(product.name)}
                                                </span>
                                                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                                                  {formatCurrency(
                                                    product.unitPrice,
                                                  )}
                                                </span>
                                              </div>
                                              <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                                <span
                                                  className={cn(
                                                    product.quantityInStock ===
                                                      0 && "text-destructive",
                                                  )}
                                                >
                                                  Stock:{" "}
                                                  {product.quantityInStock.toLocaleString()}
                                                  {product.quantityInStock === 0
                                                    ? " (Out of stock)"
                                                    : ""}
                                                </span>
                                                <ExpiryBadge
                                                  expiry={product.expiry}
                                                  compact
                                                  showValidDate
                                                  className="shrink-0"
                                                />
                                              </div>
                                            </div>
                                          </CommandItem>
                                        ))}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                          </td>

                          {/* Qty */}
                          <td className="px-2 py-1">
                            <input
                              id={`items.${index}.quantity`}
                              type="number"
                              min={1}
                              max={stockLimit}
                              disabled={!item.product}
                              aria-label={`Row ${index + 1} quantity`}
                              className={cn(
                                "flex h-8 w-full rounded-md border bg-transparent px-2 text-right text-sm tabular-nums shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50",
                                rowErrors.quantity
                                  ? "border-destructive focus-visible:ring-destructive"
                                  : "border-input focus-visible:ring-ring",
                              )}
                              {...register(`items.${index}.quantity`, {
                                valueAsNumber: true,
                              })}
                            />
                            {rowErrors.quantity && (
                              <p className="mt-0.5 text-[11px] leading-tight text-destructive">
                                {rowErrors.quantity}
                              </p>
                            )}
                          </td>

                          {/* Unit Price */}
                          <td className="px-2 py-1 text-right align-middle text-sm tabular-nums text-muted-foreground">
                            {item.product ? formatCurrency(item.price) : "—"}
                          </td>

                          {/* Discount % */}
                          <td className="px-2 py-1">
                            <input
                              id={`items.${index}.discountPercentage`}
                              type="number"
                              min={0}
                              max={100}
                              step="0.01"
                              disabled={!item.product}
                              aria-label={`Row ${index + 1} discount percentage`}
                              className={cn(
                                "flex h-8 w-full rounded-md border bg-transparent px-2 text-right text-sm tabular-nums shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50",
                                rowErrors.discountPercentage
                                  ? "border-destructive focus-visible:ring-destructive"
                                  : "border-input focus-visible:ring-ring",
                              )}
                              {...register(
                                `items.${index}.discountPercentage`,
                                {
                                  valueAsNumber: true,
                                  onChange: (e) =>
                                    handleDiscountPercentageChange(
                                      index,
                                      e.target.value,
                                    ),
                                },
                              )}
                            />
                            {rowErrors.discountPercentage && (
                              <p className="mt-0.5 text-[11px] leading-tight text-destructive">
                                {rowErrors.discountPercentage}
                              </p>
                            )}
                          </td>

                          {/* Adjusted Price */}
                          <td className="px-2 py-1">
                            <input
                              id={`items.${index}.discountedPrice`}
                              type="number"
                              min={0}
                              max={item.price || undefined}
                              step="0.01"
                              disabled={!item.product}
                              aria-label={`Row ${index + 1} adjusted price`}
                              onKeyDown={(e) => {
                                if (
                                  isLastRow &&
                                  (e.key === "Enter" ||
                                    (e.key === "Tab" && !e.shiftKey))
                                ) {
                                  e.preventDefault();
                                  handleAddItem({ openProductPicker: true });
                                }
                              }}
                              className={cn(
                                "flex h-8 w-full rounded-md border bg-transparent px-2 text-right text-sm tabular-nums shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50",
                                rowErrors.discountedPrice
                                  ? "border-destructive focus-visible:ring-destructive"
                                  : "border-input focus-visible:ring-ring",
                              )}
                              {...register(`items.${index}.discountedPrice`, {
                                valueAsNumber: true,
                                onChange: (e) =>
                                  handleAdjustedPriceChange(
                                    index,
                                    e.target.value,
                                  ),
                              })}
                            />
                            {rowErrors.discountedPrice && (
                              <p className="mt-0.5 text-[11px] leading-tight text-destructive">
                                {rowErrors.discountedPrice}
                              </p>
                            )}
                          </td>

                          {/* Line Total */}
                          <td className="px-2 py-1 text-right align-middle font-medium tabular-nums">
                            {item.product ? formatCurrency(lineTotal) : "—"}
                          </td>

                          {/* Remove (×) */}
                          <td className="px-2 py-1 text-center align-middle">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveOrClearRow(index)}
                              disabled={fields.length === 0}
                              aria-label={
                                fields.length > 1
                                  ? `Remove row ${index + 1}`
                                  : `Clear row ${index + 1}`
                              }
                              title={
                                fields.length > 1 ? "Remove row" : "Clear row"
                              }
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            >
                              <IconX className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="border-t bg-muted/10 p-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 w-full justify-start text-muted-foreground hover:text-foreground"
                  onClick={() => handleAddItem({ openProductPicker: true })}
                >
                  <IconPlus className="mr-1.5 h-4 w-4" />
                  Add line item
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Summary Footer */}
        <footer className="shrink-0 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6">
          <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <div>
                <span className="text-xs text-muted-foreground">Items</span>
                <p className="font-semibold tabular-nums">
                  {validItems.length}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    ({totalUnits} {totalUnits === 1 ? "unit" : "units"})
                  </span>
                </p>
              </div>

              <div>
                <span className="text-xs text-muted-foreground">
                  Gross Subtotal
                </span>
                <p className="font-medium tabular-nums">
                  {formatCurrency(summary.grossSubtotal)}
                </p>
              </div>

              <div>
                <span className="text-xs text-muted-foreground">
                  Total Discount
                </span>
                <p
                  className={cn(
                    "font-medium tabular-nums",
                    summary.discountTotal > 0 && "text-emerald-600 dark:text-emerald-500",
                  )}
                >
                  {summary.discountTotal > 0
                    ? `-${formatCurrency(summary.discountTotal)}`
                    : formatCurrency(0)}
                </p>
              </div>

              <div>
                <span className="text-xs text-muted-foreground">
                  Grand Total
                </span>
                <p className="text-base font-bold tabular-nums">
                  {formatCurrency(summary.grandTotal)}
                </p>
              </div>

              {hasCostData && (
                <div className="hidden lg:block">
                  <span className="text-xs text-muted-foreground">
                    Est. Gross Profit
                  </span>
                  <p
                    className={cn(
                      "font-semibold tabular-nums",
                      totalProfit < 0
                        ? "text-destructive"
                        : "text-emerald-600 dark:text-emerald-500",
                    )}
                  >
                    {formatCurrency(totalProfit)}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {formatPercent(
                        getMarginPercent(summary.grandTotal, totalCost),
                      )}
                    </span>
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!canSubmit || isSubmitting}>
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Spinner className="size-4" />
                    Creating...
                  </span>
                ) : (
                  <span>Create Order</span>
                )}
              </Button>
            </div>
          </div>
        </footer>
      </form>
    </TooltipProvider>
  );
}
