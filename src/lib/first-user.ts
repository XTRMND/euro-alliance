// The first account (security audit M8, 17.12.2026). Payload lets whoever reaches an empty
// install first make the first account, and the first account is the admin
// (src/collections/Users.ts). On a new server that is a race with anyone who finds its address.
// The page and its form answer only where ALLOW_FIRST_USER=true: set it for the first start,
// make the account, then take it out.

type Env = Record<string, string | undefined>

const firstUserPaths = ['/admin/create-first-user', '/api/users/first-register']

/** Whether a request makes, or opens the page that makes, the first account. */
export const makesFirstUser = (pathname: string) =>
  firstUserPaths.includes(pathname.replace(/\/+$/, ''))

export const firstUserAllowed = (env: Env = process.env) => env.ALLOW_FIRST_USER === 'true'
