"use client";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { SessionHydration } from "@/components/auth/session-hydration";
import type { mapApiUserToAppUser } from "@/lib/user";

type InitialAdminUser = ReturnType<typeof mapApiUserToAppUser>;

interface AdminShellProps {
  initialUser: InitialAdminUser;
  children: React.ReactNode;
}

export function AdminShell({ initialUser, children }: AdminShellProps) {
  return (
    <SidebarProvider>
      <SessionHydration initialUser={initialUser}>
        <AppSidebar />
        <SidebarInset className="h-screen overflow-hidden p-4 pt-2">
          {children}
        </SidebarInset>
      </SessionHydration>
    </SidebarProvider>
  );
}
