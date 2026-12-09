import { redirect } from "next/navigation";
import { ADMIN_ROUTES } from "@/lib/admin-routes";

export default async function LegacyCustomerLedgerRecordsPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { customerId } = await params;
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
  const base = `${ADMIN_ROUTES.ledger}/${customerId}`;
  redirect(qs ? `${base}?${qs}` : base);
}
