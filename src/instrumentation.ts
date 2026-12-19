// Runs once when the Next.js server starts. Checks the database up front so a
// misconfigured DATABASE_URL produces one clear warning instead of silent
// cache misses and dropped writes across every API route.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const url = process.env.DATABASE_URL ?? '';
  if (!/^postgres(ql)?:\/\//.test(url)) {
    console.warn(
      '[chash-orbit] DATABASE_URL is missing or is not a PostgreSQL URL. ' +
        'NASA caching and farm persistence are disabled. ' +
        'See README "Initialize the Database" (docker compose up -d && npm run db:push).',
    );
    return;
  }

  try {
    const { db } = await import('@/lib/db');
    await db.$queryRaw`SELECT 1`;
  } catch (error) {
    console.warn(
      '[chash-orbit] Could not connect to the database; NASA caching and farm persistence are disabled:',
      error instanceof Error ? error.message.split('\n')[0] : error,
    );
  }
}
