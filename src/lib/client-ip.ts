// The visitor's address, for rate limits. X-Forwarded-For is a list that every proxy adds to on
// the right, and whatever the visitor sent in it sits on the left, so the first value can be
// anything the visitor likes. The address to trust is the one the outermost proxy of ours wrote:
// counted from the right, by how many proxies stand in front of the app (TRUSTED_PROXY_HOPS,
// 1 for Caddy alone, 2 with a CDN in front of it).

export function trustedHops(value = process.env.TRUSTED_PROXY_HOPS): number {
  const hops = Number(value)
  return Number.isInteger(hops) && hops >= 1 && hops <= 10 ? hops : 1
}

export function clientIp(forwardedFor: string | null | undefined, hops = trustedHops()): string {
  const list = (forwardedFor ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  // Fewer values than proxies: a request that didn't come through them all. Take the leftmost.
  return addressKey(list[Math.max(0, list.length - hops)] ?? 'unknown')
}

const hextets = (parts: string[]) => parts.reduce((n, part) => n + (part.includes('.') ? 2 : 1), 0)

/**
 * The key an address is counted under (security audit M6, 17.12.2026). An IPv4 address is
 * itself. An IPv6 address is its first 64 bits: one home or one server has all of a /64, so
 * counting each address alone would give it 2⁶⁴ tries. An IPv4 address written as IPv6
 * («::ffff:192.0.2.1») is the IPv4 one.
 */
export function addressKey(address: string): string {
  const value = address
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/%.*$/, '')
  const mapped = /^(?:0{0,4}:){0,5}:?ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(value)
  if (mapped) return mapped[1]!
  if (!value.includes(':')) return value
  const halves = value.split('::')
  if (halves.length > 2) return value
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves[1] ? halves[1].split(':') : []
  const gap = halves.length === 2 ? Math.max(8 - hextets(head) - hextets(tail), 0) : 0
  const full = [...head, ...Array<string>(gap).fill('0'), ...tail]
  return `${full
    .slice(0, 4)
    .map((part) => (parseInt(part, 16) || 0).toString(16))
    .join(':')}::/64`
}
