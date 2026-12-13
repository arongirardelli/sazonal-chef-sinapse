// Service Worker para Sazonal Chef
const SW_VERSION = 'v11.4.0'
const STATIC_CACHE = `sazonal-chef-static-${SW_VERSION}`
const DYNAMIC_CACHE = `sazonal-chef-dynamic-${SW_VERSION}`
// Imagens e fontes não mudam de conteúdo entre versões do app: o cache delas
// tem nome fixo e sobrevive às atualizações do SW (ver 'activate').
const IMAGE_CACHE = 'sazonal-chef-images'
const FONT_CACHE = 'sazonal-chef-fonts'
const PERSISTENT_CACHES = [IMAGE_CACHE, FONT_CACHE]
const IMAGE_CACHE_MAX = 600
// Rede lenta na abertura do app: depois disso usa o index.html guardado.
const NAVIGATION_TIMEOUT_MS = 3500

// Recursos estáticos para cache imediato
const STATIC_ASSETS = [
  '/index.html',
  '/manifest.json',
  '/icons/icon-96x96.png',
  '/icons/favicon-32x32.png',
  '/icons/favicon-16x16.png'
]

// Instalação do Service Worker
self.addEventListener('install', (event) => {
  console.log(`[SW] Instalando Service Worker ${SW_VERSION}...`)
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('[SW] Cacheando recursos estáticos...')
        return cache.addAll(STATIC_ASSETS)
      })
      .then(() => {
        console.log('[SW] Recursos estáticos cacheados com sucesso')
        return self.skipWaiting()
      })
      .catch((error) => {
        console.error('[SW] Erro ao cachear recursos estáticos:', error)
      })
  )
})

// Ativação do Service Worker
self.addEventListener('activate', (event) => {
  console.log(`[SW] Ativando Service Worker ${SW_VERSION}...`)
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            // Limpar apenas caches de versoes anteriores (nao os que acabamos de criar nesta versao)
            if (!cacheName.includes(SW_VERSION) && !PERSISTENT_CACHES.includes(cacheName)) {
              console.log('[SW] Removendo cache antigo:', cacheName)
              return caches.delete(cacheName)
            }
          })
        )
      })
      .then(() => {
        console.log(`[SW] Service Worker ${SW_VERSION} ativado`)
        return self.clients.claim()
      })
  )
})

// Estratégia de cache para requisições
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Ignorar requisições não-HTTP e tudo que não é leitura
  if (!request.url.startsWith('http') || request.method !== 'GET') return

  // Ignorar funis de vendas e páginas de marketing estáticas (Network direta sem cache do PWA)
  // central-de-receitas é a Central de Receitas (Hub estático do funil de Receitas Proteicas),
  // servida via rewrite do Vercel a partir de outro projeto — o SW nunca deve interceptar essa
  // navegação, senão o React Router do App assume a rota e redireciona pra /inicio ou /login.
  if (
    url.pathname.startsWith('/receitas-proteicas') ||
    url.pathname === '/proteicas' ||
    url.pathname.startsWith('/central-de-receitas')
  ) {
    return
  }

  // Vídeos: o navegador pede em pedaços (Range) e toca em streaming. Passar
  // pelo Cache Storage quebraria o avanço/retrocesso, então vão direto à rede.
  if (request.destination === 'video' || url.pathname.endsWith('.mp4') || request.headers.has('range')) return

  // JS/CSS do build têm hash no nome: o conteúdo de uma URL nunca muda.
  // Cache first = troca de página sem ir à rede depois da primeira vez.
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(hashedAsset(request))
    return
  }

  // Capas e pôsteres no Supabase Storage (original ou redimensionado).
  if (url.hostname.endsWith('supabase.co') && (
    url.pathname.startsWith('/storage/v1/render/image/') ||
    url.pathname.startsWith('/storage/v1/object/public/')
  )) {
    // Com ?v= a URL muda quando a imagem é trocada: pode servir do cache
    // para sempre. Sem versão (legado), serve do cache e confere por trás.
    event.respondWith(url.searchParams.has('v')
      ? cacheFirst(request, IMAGE_CACHE, IMAGE_CACHE_MAX)
      : staleWhileRevalidate(event, request, IMAGE_CACHE, IMAGE_CACHE_MAX))
    return
  }

  // Google Fonts: arquivos de fonte são imutáveis; o CSS pode mudar.
  if (url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, FONT_CACHE))
    return
  }
  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(staleWhileRevalidate(event, request, FONT_CACHE))
    return
  }

  // APIs do Supabase: respostas REST podem variar por usuário/RLS. Cacheá-las
  // só pela URL poderia devolver dados de uma sessão anterior no mesmo aparelho.
  // O cache de consultas do app já cuida, com chaves seguras, do conteúdo público.
  if (url.hostname.endsWith('supabase.co')) {
    return
  }

  // Outros domínios (GTM, analytics etc.): não interferir.
  if (url.origin !== self.location.origin) return

  // Navegação (qualquer rota do SPA): rede primeiro para pegar deploy novo,
  // mas sem deixar a pessoa olhando tela branca em rede ruim.
  if (request.mode === 'navigate') {
    event.respondWith(navigation(request))
    return
  }

  // Ícones e manifest listados na instalação
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE))
    return
  }

  // Insígnias e medalhões do perfil são pré-buscados em baixa prioridade pelo
  // HTML. Depois da primeira visita, cache-first evita atrasos na interface.
  if (url.pathname.startsWith('/badges/') || url.pathname.startsWith('/profile/')) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, IMAGE_CACHE_MAX))
    return
  }

  event.respondWith(networkFirst(request, DYNAMIC_CACHE))
})

async function hashedAsset(request) {
  const cache = await caches.open(STATIC_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    if (response.status === 200) {
      await cache.put(request, response.clone())
      return response
    }
    if (response.status === 404) {
      // Chunk de um deploy anterior que não existe mais: o index.html em
      // memória está velho. Volta para a raiz para carregar a versão nova.
      console.log('[SW] Asset 404 detectado:', request.url)
      await cache.delete('/index.html')
      await notifyClients({ type: 'SC_CHUNK_MISSING' })
    }
    return response
  } catch (error) {
    console.log('[SW] Erro ao buscar asset:', error)
    return new Response('', { status: 503 })
  }
}

async function navigation(request) {
  const cache = await caches.open(STATIC_CACHE)
  const network = fetch(request).then((response) => {
    if (response.status === 200) cache.put('/index.html', response.clone())
    return response
  })
  const timeout = new Promise((resolve) => setTimeout(resolve, NAVIGATION_TIMEOUT_MS))
  try {
    const first = await Promise.race([network, timeout])
    if (first) return first
    // Rede lenta: usa o shell guardado (se houver) e deixa a rede terminar
    // em segundo plano para atualizar o cache.
    const cached = await cache.match('/index.html')
    if (cached) {
      network.catch(() => {})
      return cached
    }
    return await network
  } catch {
    const cached = await cache.match('/index.html')
    return cached || new Response('Página não disponível offline', { status: 503 })
  }
}

// Cache Storage aceita respostas opacas de <img>/<link>. Preservar o Request
// original é obrigatório: responder a um pedido no-cors com uma Response cors
// é rejeitado pelo navegador.
const fetchAsset = (request) => fetch(request)
const isCacheable = (response) => response.status === 200 || response.type === 'opaque'

// Estratégia Cache First
async function cacheFirst(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetchAsset(request)
    if (isCacheable(response)) {
      await cache.put(request, response.clone())
      if (maxEntries) await trimCache(cacheName, maxEntries)
    }
    return response
  } catch (error) {
    console.error('[SW] Erro em cacheFirst:', error)
    return new Response('Recurso não disponível offline', { status: 503 })
  }
}

// Estratégia Stale While Revalidate: responde do cache na hora e atualiza por trás
async function staleWhileRevalidate(event, request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  const network = fetchAsset(request).then(async (response) => {
    if (isCacheable(response)) {
      await cache.put(request, response.clone())
      if (maxEntries) await trimCache(cacheName, maxEntries)
    }
    return response
  })
  if (cached) {
    event.waitUntil(network.then(() => undefined).catch(() => undefined))
    return cached
  }
  try {
    return await network
  } catch {
    return new Response('Recurso não disponível offline', { status: 503 })
  }
}

async function notifyClients(message) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  windows.forEach((client) => client.postMessage(message))
}

// Mantém o cache de imagens num tamanho razoável (remove as mais antigas)
let trimming = false
async function trimCache(cacheName, maxEntries) {
  if (trimming) return
  trimming = true
  try {
    const cache = await caches.open(cacheName)
    const keys = await cache.keys()
    for (let i = 0; i < keys.length - maxEntries; i++) await cache.delete(keys[i])
  } finally {
    trimming = false
  }
}

// Estratégia Network First
async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request)

    // Só fazer cache de requisições GET bem-sucedidas
    if (response.status === 200 && request.method === 'GET') {
      const cache = await caches.open(cacheName)
      cache.put(request, response.clone())
    }

    return response
  } catch (error) {
    console.log('[SW] Network falhou, tentando cache:', request.url)
    const cache = await caches.open(cacheName)
    const cached = await cache.match(request)

    if (cached) {
      return cached
    }

    // Fallback para páginas
    if (request.mode === 'navigate') {
      return caches.match('/index.html')
    }

    return new Response('Recurso não disponível offline', { status: 503 })
  }
}

// Notificações Push
self.addEventListener('push', (event) => {
  console.log('[SW] Push recebido:', event)

  if (!event.data) return

  let payload
  try {
    payload = event.data.json()
  } catch (error) {
    payload = { title: 'Sazonal Chef', body: event.data.text() }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || '/icons/logo-sazonal.png',
    badge: payload.badge || '/icons/icon-96x96.png',
    vibrate: [200, 100, 200],
    data: payload.data || {},
    actions: [
      {
        action: 'open',
        title: 'Abrir App',
        icon: '/icons/icon-96x96.png'
      },
      {
        action: 'close',
        title: 'Fechar',
        icon: '/icons/icon-96x96.png'
      }
    ]
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || 'Sazonal Chef', options)
  )
})

// Clique em notificação
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notificação clicada:', event)

  event.notification.close()

  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      clients.openWindow('/')
    )
  }
})

// Background Sync
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync:', event.tag)

  if (event.tag === 'background-sync') {
    event.waitUntil(
      // Implementar sincronização em background
      Promise.resolve()
    )
  }
})

// Limpeza periódica de cache
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }

  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => {
            console.log('[SW] Limpando cache:', cacheName)
            return caches.delete(cacheName)
          })
        )
      })
    )
  }
})
