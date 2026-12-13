/// <reference types="@types/deno" />
// deno-lint-ignore-file no-explicit-any
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SUPABASE_SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY')!
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')!
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:contato@sazonalchef.com.br'

// ─── VAPID JWT ────────────────────────────────────────────────────────────────

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let str = ''
  bytes.forEach(b => { str += String.fromCharCode(b) })
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

async function buildVapidJwt(audience: string): Promise<string> {
  const header = { typ: 'JWT', alg: 'ES256' }
  const now = Math.floor(Date.now() / 1000)
  const payload = { aud: audience, exp: now + 43200, sub: VAPID_SUBJECT }

  const encHeader = uint8ArrayToBase64Url(new TextEncoder().encode(JSON.stringify(header)))
  const encPayload = uint8ArrayToBase64Url(new TextEncoder().encode(JSON.stringify(payload)))
  const signing = `${encHeader}.${encPayload}`

  const keyBytes = urlBase64ToUint8Array(VAPID_PRIVATE_KEY)
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    buildPkcs8(keyBytes),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  )

  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    cryptoKey,
    new TextEncoder().encode(signing)
  )

  const encSig = uint8ArrayToBase64Url(new Uint8Array(sig))
  return `${signing}.${encSig}`
}

// Build minimal DER PKCS#8 wrapper for raw 32-byte EC private key
function buildPkcs8(rawKey: Uint8Array): any {
  // OID for prime256v1 (P-256): 1.2.840.10045.3.1.7
  const oidP256 = new Uint8Array([0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07])
  // OID for ecPublicKey: 1.2.840.10045.2.1
  const oidEcPk = new Uint8Array([0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01])

  // ECPrivateKey ::= SEQUENCE { version INTEGER, privateKey OCTET STRING, parameters [0] OID }
  const ecPrivKey = concat([
    new Uint8Array([0x30]), // SEQUENCE
    encodeLen(
      1 + 1 + 1 + // version INTEGER 1
      2 + rawKey.length + // privateKey OCTET STRING
      2 + oidP256.length  // [0] OID
    ),
    new Uint8Array([0x02, 0x01, 0x01]), // version = 1
    new Uint8Array([0x04, rawKey.length]), rawKey,
    new Uint8Array([0xa0, oidP256.length]), oidP256
  ])

  // AlgorithmIdentifier SEQUENCE { ecPublicKey OID, curve OID }
  const algId = concat([
    new Uint8Array([0x30]),
    encodeLen(oidEcPk.length + oidP256.length),
    oidEcPk, oidP256
  ])

  // PKCS#8 PrivateKeyInfo ::= SEQUENCE { version 0, algId, privateKey OCTET STRING }
  const privateKeyOctet = concat([new Uint8Array([0x04, ecPrivKey.length]), ecPrivKey])
  const pkcs8 = concat([
    new Uint8Array([0x30]),
    encodeLen(3 + algId.length + privateKeyOctet.length),
    new Uint8Array([0x02, 0x01, 0x00]),
    algId,
    privateKeyOctet
  ])

  return pkcs8
}

function concat(arrays: (Uint8Array | number[])[]): Uint8Array {
  const flat = arrays.flat().flatMap(a => a instanceof Uint8Array ? [...a] : a)
  return new Uint8Array(flat)
}

function encodeLen(len: number): Uint8Array {
  if (len < 0x80) return new Uint8Array([len])
  const bytes: number[] = []
  let l = len
  while (l > 0) { bytes.unshift(l & 0xff); l >>= 8 }
  return new Uint8Array([0x80 | bytes.length, ...bytes])
}

// ─── Web Push Encryption (RFC 8291 + RFC 8188) ────────────────────────────────

async function encryptPayload(subscription: any, payloadStr: string): Promise<{
  body: Uint8Array
  salt: Uint8Array
  serverPublicKey: Uint8Array
}> {
  const p256dh = subscription.keys.p256dh
  const auth = subscription.keys.auth

  const clientPublicKey = urlBase64ToUint8Array(p256dh)
  const authSecret = urlBase64ToUint8Array(auth)

  // Generate server ephemeral key pair
  const serverKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']
  ) as CryptoKeyPair

  const serverPublicKeyRaw = new Uint8Array(
    await crypto.subtle.exportKey('raw', serverKeyPair.publicKey)
  )

  // Import client public key
  const clientKey = await crypto.subtle.importKey(
    'raw', clientPublicKey as any, { name: 'ECDH', namedCurve: 'P-256' }, false, []
  )

  // ECDH shared secret
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: clientKey }, serverKeyPair.privateKey, 256)
  )

  // Build PRK using HKDF
  const salt = crypto.getRandomValues(new Uint8Array(16))

  const prk = await hkdf(authSecret, sharedSecret,
    buildInfo('auth', new Uint8Array(), clientPublicKey, serverPublicKeyRaw), 32)

  const contentEncKey = await hkdf(salt, prk,
    buildInfo('aesgcm', clientPublicKey, serverPublicKeyRaw, new Uint8Array()), 16)

  const nonce = await hkdf(salt, prk,
    buildInfo('nonce', clientPublicKey, serverPublicKeyRaw, new Uint8Array()), 12)

  // Encrypt
  const cryptoKey = await crypto.subtle.importKey(
    'raw', contentEncKey as any, { name: 'AES-GCM' }, false, ['encrypt']
  )

  const padding = new Uint8Array(2) // 2-byte zero padding
  const plaintext = concat([padding, new TextEncoder().encode(payloadStr)])

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as any }, cryptoKey, plaintext as any)
  )

  return { body: ciphertext, salt, serverPublicKey: serverPublicKeyRaw }
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm as any, { name: 'HKDF' }, false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as any, info: info as any }, key, length * 8
  )
  return new Uint8Array(bits)
}

function buildInfo(type: string, clientKey: Uint8Array, serverKey: Uint8Array, context: Uint8Array): Uint8Array {
  const encoder = new TextEncoder()
  if (type === 'auth') {
    return encoder.encode('Content-Encoding: auth\0')
  }
  const label = encoder.encode(`Content-Encoding: ${type}\0`)
  const prefix = encoder.encode('P-256\0')
  const clientLen = new Uint8Array([0, clientKey.length])
  const serverLen = new Uint8Array([0, serverKey.length])
  return concat([label, prefix, clientLen, clientKey, serverLen, serverKey])
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      }
    })
  }

  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 })

  try {
    const { userId, title, body, url = '/', icon, tag, type } = await req.json()

    if (!userId || !title || !body) {
      return new Response('Bad Request: userId, title and body are required', { status: 400 })
    }

    // Buscar subscriptions do usuário
    const subsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/push_subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=subscription_object`,
      { headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`, 'apikey': SUPABASE_ANON_KEY } }
    )

    if (!subsRes.ok) {
      return new Response('Failed to fetch subscriptions', { status: 500 })
    }

    const subs: Array<{ subscription_object: any }> = await subsRes.json()

    if (!subs?.length) {
      return new Response(JSON.stringify({ ok: true, sent: 0, reason: 'No subscriptions found' }), {
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Verificar preferências do usuário
    const settingsRes = await fetch(
      `${SUPABASE_URL}/rest/v1/user_settings?user_id=eq.${encodeURIComponent(userId)}&select=seasonal_alerts_enabled,daily_recipes_enabled,cooking_reminders_enabled`,
      { headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`, 'apikey': SUPABASE_ANON_KEY } }
    )

    const userSettingsArr = settingsRes.ok ? await settingsRes.json() : []
    const userSettings = userSettingsArr[0] ?? { seasonal_alerts_enabled: true, daily_recipes_enabled: true, cooking_reminders_enabled: true }

    // Verificar se o tipo de notificação está habilitado
    const typeMap: Record<string, keyof typeof userSettings> = {
      'seasonal': 'seasonal_alerts_enabled',
      'daily': 'daily_recipes_enabled',
      'reminder': 'cooking_reminders_enabled',
    }

    if (type && typeMap[type] && !userSettings[typeMap[type]]) {
      return new Response(JSON.stringify({ ok: true, sent: 0, reason: `Notification type '${type}' disabled by user` }), {
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const payload = JSON.stringify({
      title,
      body,
      icon: icon || '/icons/icon-192x192.png',
      badge: '/icons/icon-96x96.png',
      url,
      tag: tag || 'sazonal-chef',
      data: { url, type }
    })

    let sent = 0
    const errors: string[] = []

    for (const { subscription_object: sub } of subs) {
      try {
        const endpoint = sub.endpoint as string
        const origin = new URL(endpoint).origin

        const jwt = await buildVapidJwt(origin)
        const vapidPublic = VAPID_PUBLIC_KEY

        const { body: encryptedBody, salt, serverPublicKey } = await encryptPayload(sub, payload)

        const saltB64 = uint8ArrayToBase64Url(salt)
        const serverKeyB64 = uint8ArrayToBase64Url(serverPublicKey)

        const pushRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `vapid t=${jwt},k=${vapidPublic}`,
            'Content-Type': 'application/octet-stream',
            'Content-Encoding': 'aesgcm',
            'Encryption': `salt=${saltB64}`,
            'Crypto-Key': `dh=${serverKeyB64}`,
            'TTL': '86400',
          },
          body: encryptedBody as any
        })

        if (pushRes.ok || pushRes.status === 201) {
          sent++
        } else {
          const errText = await pushRes.text()
          errors.push(`${pushRes.status}: ${errText}`)

          // Subscription expirada/inválida — remover do banco
          if (pushRes.status === 404 || pushRes.status === 410) {
            await fetch(
              `${SUPABASE_URL}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
              { method: 'DELETE', headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`, 'apikey': SUPABASE_ANON_KEY } }
            )
          }
        }
      } catch (err: any) {
        errors.push(err?.message || 'Unknown error')
      }
    }

    return new Response(JSON.stringify({ ok: true, sent, total: subs.length, errors }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    })
  } catch (e: any) {
    console.error('web-push error:', e)
    return new Response(JSON.stringify({ error: e?.message }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }
})
