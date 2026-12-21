// The contact wizard's form (src/lib/inquiry-route.ts). A static route, so it answers before
// Payload's own /api/[...slug]; the proxy's matcher leaves it out, so it isn't buffered first.
export { POST } from '@/lib/inquiry-route'
