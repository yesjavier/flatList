/**
 * Is the app actually configured?
 *
 * Without this the failure mode is silent and baffling: every Supabase call
 * fails, `getUser()` returns nobody, the route guard sends you to /login, and
 * signing in fails for the same reason. You get a login page that does nothing
 * and no clue why. Better to detect it and say so.
 */

/** Values shipped in .env.local.example, which mean "not filled in yet". */
const PLACEHOLDERS = ["your-project", "your-anon-key", "sk-ant-...", "you@email.com"];

function isPlaceholder(value: string | undefined): boolean {
  if (!value || value.trim() === "") return true;
  return PLACEHOLDERS.some((p) => value.includes(p));
}

export type ConfigProblem = {
  key: string;
  what: string;
  where: string;
};

/** Everything that must be set before the app can work at all. */
export function missingConfig(): ConfigProblem[] {
  const problems: ConfigProblem[] = [];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (isPlaceholder(url)) {
    problems.push({
      key: "NEXT_PUBLIC_SUPABASE_URL",
      what: "Your Supabase project URL",
      where: "Supabase dashboard → Project Settings → Data API",
    });
  } else {
    try {
      new URL(url!);
    } catch {
      problems.push({
        key: "NEXT_PUBLIC_SUPABASE_URL",
        what: "This is not a valid URL",
        where: "It should look like https://abcdefgh.supabase.co",
      });
    }
  }

  if (isPlaceholder(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
    problems.push({
      key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      what: "Your Supabase anon / publishable key",
      where: "Supabase dashboard → Project Settings → API Keys",
    });
  }

  return problems;
}

export function isConfigured(): boolean {
  return missingConfig().length === 0;
}

/**
 * Features that degrade rather than break. The app runs without these; the
 * screens that need them explain themselves.
 */
export function optionalConfig(): ConfigProblem[] {
  const problems: ConfigProblem[] = [];

  if (isPlaceholder(process.env.ANTHROPIC_API_KEY)) {
    problems.push({
      key: "ANTHROPIC_API_KEY",
      what: "Reading tickets and suggesting substitutes",
      where: "console.anthropic.com → API keys",
    });
  }

  if (
    isPlaceholder(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) ||
    isPlaceholder(process.env.VAPID_PRIVATE_KEY)
  ) {
    problems.push({
      key: "NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY",
      what: "Push notifications for shop runs",
      where: `node -e "console.log(require('web-push').generateVAPIDKeys())"`,
    });
  }

  return problems;
}
