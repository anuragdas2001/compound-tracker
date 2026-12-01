"use client";

import { RecoilRoot } from "recoil";
import { GamificationProvider } from "../store/gamification";
import { QueryProvider, setApiAuthToken, setApiTokenResolver } from "@repo/query/providers/query-provider";
import { SessionProvider, useSession, getSession } from "next-auth/react";
import { useEffect, useState } from "react";

function AuthTokenSync() {
  const { data: session } = useSession();

  // Keep synchronous assignment so immediate child queries have the bearer token on first render
  setApiAuthToken(session?.apiToken || null);

  useEffect(() => {
    setApiTokenResolver(async () => {
      const s = await getSession();
      return s?.apiToken || null;
    });
  }, []);

  useEffect(() => {
    setApiAuthToken(session?.apiToken || null);
  }, [session?.apiToken]);

  return null;
}

export function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <SessionProvider>
        <AuthTokenSync />
        <QueryProvider>{children}</QueryProvider>
      </SessionProvider>
    );
  }

  return (
    <SessionProvider>
      <AuthTokenSync />
      <RecoilRoot>
        <QueryProvider>
          <GamificationProvider>{children}</GamificationProvider>
        </QueryProvider>
      </RecoilRoot>
    </SessionProvider>
  );
}
