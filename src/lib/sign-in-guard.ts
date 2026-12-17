import { rateLimiter } from './inquiries'

// Sign-in attempts per address (security audit M7, 17.12.2026). Payload locks an account after
// five wrong passwords, but from one address an attacker could go through account after account;
// here every route that takes a password or sends a reset link counts, per address (by /64 for
// IPv6, src/lib/client-ip.ts), before Payload sees the request.

/** Payload's routes that take a password, send a reset link or make the first account. */
const signInPath = /^\/api\/users\/(login|forgot-password|reset-password|unlock|first-register)\/?$/

/** Tries per address in 15 minutes: SIGN_IN_ATTEMPTS, else 10 (the e2e tests sign in often). */
export function signInLimit(value = process.env.SIGN_IN_ATTEMPTS): number {
  const limit = Number(value)
  return Number.isInteger(limit) && limit >= 1 ? limit : 10
}

export const signInWindowMs = 15 * 60 * 1000

/** Whether a request may go on: true for anything but a sign-in past its address's tries. */
export function signInGuard(limit = signInLimit(), windowMs = signInWindowMs) {
  const allow = rateLimiter(limit, windowMs)
  return (method: string, pathname: string, address: string, now = Date.now()): boolean =>
    method !== 'POST' || !signInPath.test(pathname) || allow(address, now)
}
