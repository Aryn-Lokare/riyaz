function cleanEnv(value: string | undefined): string {
  if (!value) return "";
  return value.trim().replace(/^["'\s]+|["';\s]+$/g, "");
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function getSupabaseEnv(): { url: string; anonKey: string } | null {
  const url = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!url || !anonKey || !isValidHttpUrl(url)) {
    return null;
  }

  return { url, anonKey };
}
