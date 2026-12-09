import { redirect } from "next/navigation";
import { ADMIN_ROUTES } from "@/lib/admin-routes";

const SAFE_CUSTOMER_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export default async function LegacyCustomerLedgerRecordsPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { customerId } = await params;
  const trimmedId = customerId.trim();
  if (!SAFE_CUSTOMER_ID_PATTERN.test(trimmedId)) {
    redirect(ADMIN_ROUTES.ledger);
  }

  const sp = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (Array.isArray(value)) {
      for (const v of value) query.append(key, v);
    } else if (value !== undefined) {
      query.set(key, value);
    }
  }
  const qs = query.toString();
  const base = `${ADMIN_ROUTES.ledger}/${encodeURIComponent(trimmedId)}`;
  redirect(qs ? `${base}?${qs}` : base);
}
