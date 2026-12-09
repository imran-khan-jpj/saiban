"use client";

import { useSearchParams } from "next/navigation";
import {
  IconCash,
  IconMail,
  IconMapPin,
  IconPencil,
  IconPhone,
  IconPrinter,
  IconScale,
  IconUser,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AdminDetailBreadcrumb } from "@/components/admin/shared/detail-breadcrumb";
import { resolveCustomerDetailNav } from "@/lib/admin-navigation";
import { mapCustomerToBusinessFields } from "@/lib/customer-utils";
import { formatLocation } from "@/lib/utils";
import { CustomerAvatar } from "./customer-avatar";

interface CustomerProfileHeaderProps {
  firstName: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  onEdit: () => void;
  onAdjustBalance: () => void;
  onRecordPayment: () => void;
  onPrintLedger?: () => void;
  isPrintingLedger?: boolean;
  canPrintLedger?: boolean;
}

export function CustomerProfileHeader({
  firstName,
  lastName,
  email,
  phoneNumber,
  streetAddress,
  city,
  state,
  onEdit,
  onAdjustBalance,
  onRecordPayment,
  onPrintLedger,
  isPrintingLedger = false,
  canPrintLedger = true,
}: CustomerProfileHeaderProps) {
  const searchParams = useSearchParams();
  const mapped = mapCustomerToBusinessFields({ firstName, lastName, city });
  const displayName = mapped.businessName || firstName;
  const address = formatLocation({
    streetAddress,
    city: mapped.city || city,
    state,
  });
  const nav = resolveCustomerDetailNav(searchParams, displayName);

  return (
    <div className="flex flex-col gap-5">
      <AdminDetailBreadcrumb
        backHref={nav.backHref}
        backLabel={nav.backLabel}
        breadcrumbs={nav.breadcrumbs}
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-1 items-start gap-4 min-w-0">
          <CustomerAvatar
            firstName={firstName}
            lastName={lastName}
            city={city}
            size="lg"
          />
          <div className="min-w-0">
            <h1
              className="text-2xl font-semibold leading-tight tracking-tight text-foreground break-words"
              title={displayName}
            >
              {displayName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
              {mapped.contactPerson && (
                <span className="inline-flex items-center gap-1.5">
                  <IconUser className="h-3.5 w-3.5" />
                  {mapped.contactPerson}
                </span>
              )}
              {phoneNumber && (
                <a
                  href={`tel:${phoneNumber}`}
                  className="inline-flex items-center gap-1.5 tabular-nums hover:text-foreground transition-colors"
                >
                  <IconPhone className="h-3.5 w-3.5" />
                  {phoneNumber}
                </a>
              )}
              {email && (
                <a
                  href={`mailto:${email}`}
                  className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                >
                  <IconMail className="h-3.5 w-3.5" />
                  {email}
                </a>
              )}
              {address && (
                <span className="inline-flex items-center gap-1.5">
                  <IconMapPin className="h-3.5 w-3.5" />
                  {address}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onPrintLedger && (
            <Button
              variant="outline"
              size="sm"
              onClick={onPrintLedger}
              disabled={isPrintingLedger || !canPrintLedger}
            >
              {isPrintingLedger ? (
                <Spinner className="h-4 w-4 mr-1.5" />
              ) : (
                <IconPrinter className="h-4 w-4 mr-1.5" />
              )}
              {isPrintingLedger ? "Preparing…" : "Print Ledger"}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onEdit}>
            <IconPencil className="h-4 w-4 mr-1.5" />
            Edit
          </Button>
          <Button variant="outline" size="sm" onClick={onAdjustBalance}>
            <IconScale className="h-4 w-4 mr-1.5" />
            Adjust balance
          </Button>
          <Button size="sm" onClick={onRecordPayment}>
            <IconCash className="h-4 w-4 mr-1.5" />
            Record payment
          </Button>
        </div>
      </div>
    </div>
  );
}
