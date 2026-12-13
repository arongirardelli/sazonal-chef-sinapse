/// <reference types="@types/deno" />
// deno-lint-ignore-file no-explicit-any
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { corsHeaders } from '../_shared/cors.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SUPABASE_SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const SITE_URL = Deno.env.get('VITE_SITE_URL') || 'https://sazonalchef.com.br'
const LOGO_ICON = `${SITE_URL}/icons/logo-sazonal.png`
const BADGE_ICON = `${SITE_URL}/icons/icon-96x96.png`

// Mensagens criativas com personalidade Sazonal Chef
const MESSAGES = {
    seasonal: [
        { title: '🌱 A natureza preparou um banquete!', body: 'Os ingredientes da estação estão no ponto certo. Descubra receitas que celebram o sabor do momento!' },
        { title: '🌾 Colhido hoje, no seu prato amanhã!', body: 'Ingredientes sazonais = mais sabor, menos custo e mais saúde. Veja o que a estação oferece pra você!' },
        { title: '🍂 A estação mudou, seu cardápio também!', body: 'Novas receitas com ingredientes frescos chegaram no Sazonal Chef. Cozinhe com o ritmo da natureza!' }
    ],
    daily: [
        { title: '🍽️ O que vai ser hoje, chef?', body: 'Preparamos uma sugestão irresistível pensada especialmente pra você. Um clique e já tem receita!' },
        { title: '🥘 Sua receita do dia chegou!', body: 'Ingredientes fáceis, sabor de restaurante. O Sazonal Chef trouxe a inspiração que você precisava!' },
        { title: '✨ Novidade quentinha no cardápio!', body: 'Uma receita nova esperando por você. Simples, saborosa e cheia de personalidade — assim como o Sazonal Chef!' }
    ],
    reminder: [
        { title: '⏰ Chef, chegou a hora!', body: 'Sua receita favorita ainda está te esperando. Que tal transformar o seu dia com um jantar especial?' },
        { title: '👨‍🍳 O fogão está chamando seu nome!', body: 'Você tem receitas salvas esperando você. Esse é o sinal que você precisava para cozinhar hoje!' },
        { title: '🌿 Lembrete do seu Sazonal Chef!', body: 'Ingredientes frescos + receitas salvas = jantar perfeito. Começa agora e surpreenda-se!' }
    ]
} as const

function getRandomMessage(type: 'seasonal' | 'daily' | 'reminder') {
    const arr = MESSAGES[type]
    return arr[Math.floor(Math.random() * arr.length)]
}

async function callWebPush(userId: string, title: string, body: string, type: string, url = '/') {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/web-push`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`,
            'apikey': SUPABASE_ANON_KEY
        },
        body: JSON.stringify({ userId, title, body, url, type, icon: LOGO_ICON, badge: BADGE_ICON })
    })
    return res.json()
}

Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }
    if (req.method !== 'POST' && req.method !== 'GET') {
        return new Response('Method Not Allowed', { status: 405, headers: corsHeaders })
    }

    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {}
    const targetType = body?.type
    const targetUserId = body?.userId

    try {
        let query = `${SUPABASE_URL}/rest/v1/user_settings?select=user_id,seasonal_alerts_enabled,daily_recipes_enabled,cooking_reminders_enabled`
        if (targetUserId) query += `&user_id=eq.${encodeURIComponent(targetUserId)}`

        const settingsRes = await fetch(query, {
            headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`, 'apikey': SUPABASE_ANON_KEY }
        })
        if (!settingsRes.ok) return new Response('Failed to fetch settings', { status: 500, headers: corsHeaders })
        const allSettings: any[] = await settingsRes.json()

        const results: any[] = []

        for (const s of allSettings) {
            const { user_id, seasonal_alerts_enabled, daily_recipes_enabled, cooking_reminders_enabled } = s
            const subCheck = await fetch(
                `${SUPABASE_URL}/rest/v1/push_subscriptions?user_id=eq.${encodeURIComponent(user_id)}&select=id&limit=1`,
                { headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`, 'apikey': SUPABASE_ANON_KEY } }
            )
            const subs = subCheck.ok ? await subCheck.json() : []
            if (!subs?.length) continue

            if ((!targetType || targetType === 'seasonal') && seasonal_alerts_enabled) {
                const msg = getRandomMessage('seasonal')
                const r = await callWebPush(user_id, msg.title, msg.body, 'seasonal', '/')
                results.push({ userId: user_id, type: 'seasonal', result: r })
            }
            if ((!targetType || targetType === 'daily') && daily_recipes_enabled) {
                const msg = getRandomMessage('daily')
                const r = await callWebPush(user_id, msg.title, msg.body, 'daily', '/')
                results.push({ userId: user_id, type: 'daily', result: r })
            }
            if ((!targetType || targetType === 'reminder') && cooking_reminders_enabled) {
                const msg = getRandomMessage('reminder')
                const r = await callWebPush(user_id, msg.title, msg.body, 'reminder', '/')
                results.push({ userId: user_id, type: 'reminder', result: r })
            }
        }

        return new Response(
            JSON.stringify({ ok: true, processed: allSettings.length, sent: results.length, results }),
            { headers: { 'Content-Type': 'application/json', ...corsHeaders } }
        )
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e?.message }), { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } })
    }
})
