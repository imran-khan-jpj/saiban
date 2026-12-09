"use client";

import * as React from "react";
import Link from "next/link";
import {
  IconShoppingCart,
  IconDashboard,
  IconBook2,
  IconUsers,
  IconPackage,
} from "@tabler/icons-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useApp } from "@/providers/app-provider";
import { ADMIN_HOME_PATH, ADMIN_NAV, type AdminNavKey } from "@/lib/admin-routes";
import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";

const NAV_ICONS: Record<AdminNavKey, typeof IconDashboard> = {
  dashboard: IconDashboard,
  inventory: IconPackage,
  customers: IconUsers,
  orders: IconShoppingCart,
  ledger: IconBook2,
};

const navMainItems = ADMIN_NAV.map((item) => ({
  title: item.title,
  url: item.url,
  icon: NAV_ICONS[item.key],
}));

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const { user } = useApp();

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              className="data-[slot=sidebar-menu-button]:p-2!"
            >
              <Link href={ADMIN_HOME_PATH}>
                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-md bg-foreground text-background">
                  <span className="text-base font-bold tracking-tight">S</span>
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="text-sm font-semibold tracking-tight text-foreground">
                    Saiban
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Homoeopathic Pharma
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-2">
        <NavMain items={navMainItems} />
      </SidebarContent>

      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
