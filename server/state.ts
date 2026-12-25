/* The Vercel entry. "npm run build" bundles this file into api/state.js. */
import { handle, redis } from './api'
process.env.TZ = 'Africa/Addis_Ababa'
const kv = () => redis(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL, process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN)
export const GET = (r: Request) => handle(r, kv())
export const POST = (r: Request) => handle(r, kv())
