"use client";

import * as React from "react";
import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { TruncatedTooltip } from "@/components/common/truncated-tooltip";
import type { BreadcrumbTrailItem } from "@/lib/admin-navigation";

interface AdminDetailBreadcrumbProps {
  backHref: string;
  backLabel: string;
  breadcrumbs: BreadcrumbTrailItem[];
}

export function AdminDetailBreadcrumb({
  backHref,
  backLabel,
  breadcrumbs,
}: AdminDetailBreadcrumbProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <IconArrowLeft className="h-3.5 w-3.5 shrink-0" />
        <span>{backLabel}</span>
      </Link>

      <Separator
        orientation="vertical"
        className="hidden h-3.5 sm:block data-[orientation=vertical]:h-3.5"
      />

      <Breadcrumb>
        <BreadcrumbList className="text-xs sm:gap-1.5">
          {breadcrumbs.map((item, idx) => (
            <React.Fragment key={`${item.label}-${idx}`}>
              {idx > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {item.href ? (
                  <TruncatedTooltip content={item.label}>
                    <BreadcrumbLink asChild>
                      <Link
                        href={item.href}
                        title={item.label}
                        className="truncate max-w-[200px]"
                      >
                        {item.label}
                      </Link>
                    </BreadcrumbLink>
                  </TruncatedTooltip>
                ) : (
                  <TruncatedTooltip content={item.label}>
                    <BreadcrumbPage
                      tabIndex={0}
                      title={item.label}
                      className="font-medium text-foreground truncate max-w-[240px] rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      {item.label}
                    </BreadcrumbPage>
                  </TruncatedTooltip>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}
