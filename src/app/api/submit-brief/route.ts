import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const schema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100).optional().default(""),
  email: z.string().email().max(254),
  companyName: z.string().max(200).optional().default(""),
  website: z.string().max(500).optional().default(""),
  service: z.string().max(100).optional().default(""),
  message: z.string().max(5000).optional().default(""),
  recaptchaToken: z.string().min(1),
})

// ---------------------------------------------------------------------------
// Rate limiter — uses Upstash Redis when KV env vars are present (Vercel KV /
// any Upstash Redis REST endpoint), otherwise falls back to an in-process map
// that at least protects against abuse within a single warm instance.
// To enable persistent rate limiting on Vercel: add KV_REST_API_URL and
// KV_REST_API_TOKEN to your project environment variables (Vercel KV or
// Upstash Redis).
// ---------------------------------------------------------------------------

const RATE_LIMIT = 5          // max requests
const WINDOW_SECONDS = 3600   // per hour

/** Persistent rate-limit check via Upstash Redis REST API */
async function checkRedisRateLimit(ip: string): Promise<boolean> {
  const url = process.env.KV_REST_API_URL
  const token = process.env.KV_REST_API_TOKEN
  if (!url || !token) return false // signal: fall through to in-process

  const key = `rl:brief:${ip}`
  const pipeline = [
    ["INCR", key],
    ["EXPIRE", key, String(WINDOW_SECONDS)],
  ]

  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(pipeline),
  })

  if (!res.ok) return false // on Redis error, allow the request (fail open)
  const data = await res.json() as Array<{ result: number }>
  const count = data[0]?.result ?? 0
  return count > RATE_LIMIT
}

// Fallback: in-process map — resets on cold start, but still deters within a warm instance.
const rateLimitMap = new Map<string, { count: number; resetAt: number }>()

function checkInProcessRateLimit(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + WINDOW_SECONDS * 1000 })
    return false
  }
  if (entry.count >= RATE_LIMIT) return true
  entry.count++
  return false
}

async function isRateLimited(ip: string): Promise<boolean> {
  // Try Redis first; if env vars absent checkRedisRateLimit returns false (not limited) — fall back.
  const hasRedis = !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)
  if (hasRedis) return checkRedisRateLimit(ip)
  return checkInProcessRateLimit(ip)
}

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
    if (await isRateLimited(ip)) {
      return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 })
    }

    // Input validation
    const body = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 })
    }
    const { firstName, lastName, email, companyName, website, service, message, recaptchaToken } = parsed.data

    // Verify Turnstile token
    const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `secret=${process.env.RECAPTCHA_SECRET_KEY}&response=${recaptchaToken}`,
    })
    const verifyData = await verifyRes.json()
    if (!verifyData.success) {
      return NextResponse.json({ ok: false, error: "Captcha failed" }, { status: 403 })
    }

    const apiKey = process.env.GHL_PRIVATE_API_KEY
    const locationId = process.env.GHL_LOCATION_ID

    if (apiKey) {
      await fetch("https://services.leadconnectorhq.com/contacts/", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Version": "2021-07-28",
        },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          companyName,
          website,
          source: "Website Brief Form",
          tags: ["website-brief", service].filter(Boolean),
          customFields: [
            { key: "message", field_value: message },
            { key: "service_interest", field_value: service },
          ],
          locationId,
        }),
      })
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
