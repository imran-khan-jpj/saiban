"use client";

import Link from "next/link";
import {
  IconArrowRight,
  IconMail,
  IconMapPin,
  IconPhone,
} from "@tabler/icons-react";
import { CustomerAvatar } from "@/components/admin/customers/customer-avatar";
import { buildCustomerDetailHref } from "@/lib/admin-navigation";
import { resolveOrderCustomer } from "@/lib/order-safe";
import { formatLocation } from "@/lib/utils";
import type { Order } from "@/app/api/orders/use-get-all";

interface OrderCustomerCardProps {
  customer: Order["customerId"];
  orderId?: string;
  orderLabel?: string;
}

export function OrderCustomerCard({
  customer,
  orderId,
  orderLabel,
}: OrderCustomerCardProps) {
  const resolved = resolveOrderCustomer(customer);
  const address = formatLocation({
    streetAddress: resolved.streetAddress,
    city: resolved.city,
    state: resolved.state,
  });
  const canLinkProfile = !resolved.isMissing && Boolean(resolved.id);
  const customerHref = resolved.id
    ? buildCustomerDetailHref(
        resolved.id,
        orderId ? { from: "order", orderId, orderLabel } : { from: "orders" },
      )
    : "";

  return (
    <section className="rounded-xl border bg-card">
      <header className="flex items-center justify-between gap-4 border-b px-5 py-3">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Customer
        </h2>
        {canLinkProfile ? (
          <Link
            href={customerHref}
            className="inline-flex items-center gap-1 text-xs font-medium text-foreground/70 hover:text-foreground"
          >
            View profile
            <IconArrowRight className="h-3 w-3" />
          </Link>
        ) : null}
      </header>

      <div className="flex items-start gap-3 px-5 py-3">
        <CustomerAvatar
          firstName={resolved.firstName}
          lastName={resolved.lastName}
          size="md"
        />
        <div className="min-w-0 flex-1">
          {canLinkProfile ? (
            <Link
              href={customerHref}
              className="text-sm font-medium text-foreground hover:underline underline-offset-4"
            >
              {resolved.fullName}
            </Link>
          ) : (
            <span className="text-sm font-medium text-muted-foreground italic">
              {resolved.fullName}
            </span>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {resolved.phoneNumber && (
              <a
                href={`tel:${resolved.phoneNumber}`}
                className="inline-flex items-center gap-1.5 tabular-nums hover:text-foreground transition-colors"
              >
                <IconPhone className="h-3 w-3" />
                {resolved.phoneNumber}
              </a>
            )}
            {resolved.email && (
              <a
                href={`mailto:${resolved.email}`}
                className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
              >
                <IconMail className="h-3 w-3" />
                {resolved.email}
              </a>
            )}
            {address && (
              <span className="inline-flex items-center gap-1.5">
                <IconMapPin className="h-3 w-3" />
                {address}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
