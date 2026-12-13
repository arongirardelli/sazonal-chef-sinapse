import 'jsr:@supabase/functions-js/edge-runtime.d.ts'

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, DELETE'
}

Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }
    if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: corsHeaders })

    try {
        const auth = req.headers.get('Authorization') || ''
        if (!auth.startsWith('Bearer ')) return new Response('Unauthorized', { status: 401, headers: corsHeaders })
        const jwt = auth.replace('Bearer ', '')
        const body = await req.json().catch(() => null) as { endpoint: string } | null
        if (!body?.endpoint) return new Response('Bad Request', { status: 400, headers: corsHeaders })

        const url = Deno.env.get('SUPABASE_URL')!
        const anon = Deno.env.get('SUPABASE_ANON_KEY')!
        const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

        const user = await fetch(url + '/auth/v1/user', { headers: { Authorization: `Bearer ${jwt}`, apikey: anon } }).then(r => r.ok ? r.json() : null)
        if (!user?.id) return new Response('Unauthorized', { status: 401, headers: corsHeaders })

        // Find the subscription with matching endpoint for this user
        const queryUrl = `${url}/rest/v1/push_subscriptions?user_id=eq.${user.id}&endpoint=eq.${encodeURIComponent(body.endpoint)}`

        const delRes = await fetch(queryUrl, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${service || anon}`, 'apikey': anon }
        })

        if (!delRes.ok) return new Response('DB Error', { status: 500, headers: corsHeaders })
        return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json', ...corsHeaders } })
    } catch (e) {
        return new Response('Internal Error', { status: 500, headers: corsHeaders })
    }
})
