"use client";

import * as React from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useGetAllProducts } from "@/app/api/products/use-get-all";
import type { Product } from "@/app/api/products/use-get-all";
import { ADMIN_ROUTES } from "@/lib/admin-routes";
import { StatusBadge } from "@/components/common/status-badge";
import { TruncatedTooltip } from "@/components/common/truncated-tooltip";
import { filterActiveProducts } from "@/lib/order-safe";
import { formatProductName } from "@/lib/utils";

interface InventoryRowProps {
  product: Product;
  tone: "warn" | "danger";
}

function InventoryRow({ product, tone }: InventoryRowProps) {
  const productName = formatProductName(product.name);
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <TruncatedTooltip content={productName}>
          <p
            tabIndex={0}
            className="truncate text-sm font-semibold text-foreground rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            title={productName}
          >
            {productName}
          </p>
        </TruncatedTooltip>
        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
          {product.size} {product.packType} · Threshold{" "}
          {product.lowStockThreshold.toLocaleString()}
        </p>
      </div>
      <StatusBadge
        variant={tone === "warn" ? "warning" : "danger"}
        className="shrink-0 tabular-nums"
      >
        {product.quantityInStock.toLocaleString()} in stock
      </StatusBadge>
    </li>
  );
}

export function InventoryAlerts() {
  const { data: lowData, isLoading: isLoadingLow } = useGetAllProducts(
    1,
    6,
    undefined,
    "low_stock",
  );
  const { data: outData, isLoading: isLoadingOut } = useGetAllProducts(
    1,
    6,
    undefined,
    "out_of_stock",
  );

  const lowStock = filterActiveProducts(lowData?.data);
  const outOfStock = filterActiveProducts(outData?.data);
  const lowTotal = lowData?.pagination.total ?? 0;
  const outTotal = outData?.pagination.total ?? 0;

  return (
    <section className="rounded-xl border bg-card">
      <header className="flex items-baseline justify-between border-b px-5 py-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Inventory alerts
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Items that need restocking
          </p>
        </div>
        <Link
          href={ADMIN_ROUTES.inventory}
          className="text-xs font-medium text-foreground/70 hover:text-foreground"
        >
          View inventory
        </Link>
      </header>
      <Tabs defaultValue="low" className="px-5 py-3">
        <TabsList className="bg-transparent p-0 h-auto gap-2">
          <TabsTrigger
            value="low"
            className="data-[state=active]:bg-muted data-[state=active]:shadow-none rounded-md px-3 py-1.5 text-sm font-medium"
          >
            Low stock
            <StatusBadge
              variant="warning"
              size="sm"
              className="ml-2 px-1.5 py-0 text-[10px] font-semibold tabular-nums"
            >
              {lowTotal}
            </StatusBadge>
          </TabsTrigger>
          <TabsTrigger
            value="out"
            className="data-[state=active]:bg-muted data-[state=active]:shadow-none rounded-md px-3 py-1.5 text-sm font-medium"
          >
            Out of stock
            <StatusBadge
              variant="danger"
              size="sm"
              className="ml-2 px-1.5 py-0 text-[10px] font-semibold tabular-nums"
            >
              {outTotal}
            </StatusBadge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="low" className="mt-3">
          {isLoadingLow ? (
            <div className="flex h-32 items-center justify-center">
              <Spinner className="h-5 w-5" />
            </div>
          ) : lowStock.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No products are low on stock
            </p>
          ) : (
            <ul className="divide-y">
              {lowStock.map((p) => (
                <InventoryRow key={p._id} product={p} tone="warn" />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="out" className="mt-3">
          {isLoadingOut ? (
            <div className="flex h-32 items-center justify-center">
              <Spinner className="h-5 w-5" />
            </div>
          ) : outOfStock.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nothing is out of stock right now
            </p>
          ) : (
            <ul className="divide-y">
              {outOfStock.map((p) => (
                <InventoryRow key={p._id} product={p} tone="danger" />
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}
