"use client";

import * as React from "react";
import Link from "next/link";
import { IconAlertTriangle, IconArrowLeft, IconRefresh } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { ADMIN_ROUTES } from "@/lib/admin-routes";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Admin route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <IconAlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Could not display this page
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Something went wrong while rendering this view. Try reloading the
          section or return to Orders.
        </p>
        <div className="mt-5 flex items-center justify-center gap-2">
          <Button type="button" variant="outline" onClick={() => reset()}>
            <IconRefresh className="mr-1.5 h-4 w-4" />
            Try again
          </Button>
          <Button asChild>
            <Link href={ADMIN_ROUTES.orders}>
              <IconArrowLeft className="mr-1.5 h-4 w-4" />
              Back to Orders
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
