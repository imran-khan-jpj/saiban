import { redirect } from "next/navigation";

import { verifyServerAdminSession } from "@/lib/server-security";
import { mapApiUserToAppUser } from "@/lib/user";
import { AdminShell } from "./admin-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const apiUser = await verifyServerAdminSession();
  if (!apiUser) {
    redirect("/login?expired=1");
  }

  return (
    <AdminShell initialUser={mapApiUserToAppUser(apiUser)}>
      {children}
    </AdminShell>
  );
}
