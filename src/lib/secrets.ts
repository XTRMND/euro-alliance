// The keys the server signs with (security audit, Lows, 17.12.2026). PAYLOAD_SECRET signs every
// editor's session: a short or sample one can be guessed offline from any session cookie.

type Env = Record<string, string | undefined>

/** The sample values the examples and CI carry, never a real key. */
const samples = new Set(['change-me', 'ci-only-not-a-secret'])

/** What's wrong with the server's keys, if anything: none in a key 32 characters or longer. */
export function weakSecrets(env: Env = process.env): string[] {
  const secret = env.PAYLOAD_SECRET ?? ''
  if (samples.has(secret)) return ['PAYLOAD_SECRET is a sample value.']
  if (secret.length < 32)
    return [`PAYLOAD_SECRET has ${secret.length} characters; 32 or more (openssl rand -hex 32).`]
  return []
}
