import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import LandingClient from "./_components/LandingClient";
import type { Lang } from "@/content/i18n";

async function DynamicLanding() {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const cookieLang = cookieStore.get("riyaz_lang")?.value;
  const acceptLang = headerStore.get("accept-language") ?? "";

  const initialLang: Lang =
    cookieLang === "hi" || cookieLang === "en"
      ? cookieLang
      : acceptLang.toLowerCase().startsWith("hi")
      ? "hi"
      : "en";

  return <LandingClient initialLang={initialLang} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<LandingClient initialLang="en" />}>
      <DynamicLanding />
    </Suspense>
  );
}
