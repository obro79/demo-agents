export function isBrowserbaseCaptchaSolvingEnabled(): boolean {
  const env = globalThisWithEnv().process?.env ?? {};
  return Boolean(env.BROWSERBASE_API_KEY) && env.BROWSERBASE_SOLVE_CAPTCHAS !== "0";
}

function globalThisWithEnv(): typeof globalThis & {
  process?: { env?: Record<string, string | undefined> };
} {
  return globalThis as typeof globalThis & {
    process?: { env?: Record<string, string | undefined> };
  };
}
