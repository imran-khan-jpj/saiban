import { redirect } from "next/navigation";

import { Register } from "@/components/auth/register";
import { ADMIN_HOME_PATH } from "@/lib/admin-routes";
import { verifyServerAdminSession } from "@/lib/server-security";
import { isAdminRole } from "@/lib/user";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const adminUser = await verifyServerAdminSession();
  if (!adminUser) {
    redirect("/login");
  }
  if (!isAdminRole(adminUser.role)) {
    redirect(ADMIN_HOME_PATH);
  }

  return <Register />;
}
