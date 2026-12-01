"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/src/lib/supabase/client";
import { isDemoSessionClient } from "@/src/lib/auth/demoSession";

export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    if (isDemoSessionClient()) {
      setAuthorized(true);
      return;
    }

    if (!isSupabaseConfigured()) {
      router.replace(`/auth?next=${encodeURIComponent(pathname || "/dashboard")}`);
      return;
    }

    const supabase = createSupabaseBrowserClient();

    void supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (!active) return;
        if (!user) {
          router.replace(`/auth?next=${encodeURIComponent(pathname || "/dashboard")}`);
          return;
        }
        setAuthorized(true);
      })
      .catch(() => {
        if (!active) return;
        router.replace(`/auth?next=${encodeURIComponent(pathname || "/dashboard")}`);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session?.user) {
        setAuthorized(false);
        router.replace(`/auth?next=${encodeURIComponent(pathname || "/dashboard")}`);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [pathname, router]);

  if (!authorized) {
    return (
      <div className="min-h-dvh bg-[#090909] flex items-center justify-center text-sm text-[#999999]">
        Checking session…
      </div>
    );
  }

  return <>{children}</>;
}
