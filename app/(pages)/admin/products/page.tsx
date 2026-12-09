import { redirect } from "next/navigation";
import { ADMIN_ROUTES } from "@/lib/admin-routes";

export default async function LegacyProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const v of value) query.append(key, v);
    } else if (value !== undefined) {
      query.set(key, value);
    }
  }
  const qs = query.toString();
  redirect(qs ? `${ADMIN_ROUTES.inventory}?${qs}` : ADMIN_ROUTES.inventory);
}
