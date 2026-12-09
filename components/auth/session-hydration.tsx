"use client";

import { useEffect, type ReactNode } from "react";

import { useMe } from "@/app/api/auth/use-me";
import { useApp } from "@/providers/app-provider";
import { mapApiUserToAppUser } from "@/lib/user";

type AppUser = ReturnType<typeof mapApiUserToAppUser>;

interface SessionHydrationProps {
  initialUser?: AppUser;
  children: ReactNode;
}

export function SessionHydration({
  initialUser,
  children,
}: SessionHydrationProps) {
  const { setUser } = useApp();
  const { data, isError, error } = useMe();

  useEffect(() => {
    if (initialUser) {
      setUser(initialUser);
    }
  }, [initialUser, setUser]);

  useEffect(() => {
    if (data?.user) {
      setUser(mapApiUserToAppUser(data.user));
    }
  }, [data, setUser]);

  useEffect(() => {
    if (isError && error?.isUnauthorized) {
      setUser(null);
      window.location.href = "/login?expired=1";
    }
  }, [isError, error, setUser]);

  return <>{children}</>;
}
