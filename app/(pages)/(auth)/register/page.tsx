import { redirect } from "next/navigation";

import { Register } from "@/components/auth/register";
import { verifyServerAdminSession } from "@/lib/server-security";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const adminUser = await verifyServerAdminSession();
  if (!adminUser) {
    redirect("/login");
  }

  return <Register />;
}
