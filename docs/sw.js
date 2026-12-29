/* Cascarón de la app: guarda la pantalla y sus archivos para que abra rápido y también sin internet.
   Los datos (Firebase) no se guardan aquí. Cambia el número si quieres borrar lo guardado. */
// Varios sitios pueden compartir dominio (github.io): cada uno borra solo lo suyo.
const SCOPE = new URL(self.registration.scope).pathname
const CACHE = `app-v1:${SCOPE}`
// Rutas relativas a donde está este archivo.
const SHELL = ['./', 'manifest.webmanifest', 'favicon.webp', 'icons/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await cache.addAll(SHELL)
      // Los archivos con nombre cambiante se leen de la misma página.
      const html = await (await cache.match('./')).text()
      await cache.addAll([...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((found) => found[1]))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((key) => key !== CACHE && key.endsWith(`:${SCOPE}`))
      await Promise.all(old.map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

async function save(key, response) {
  if (response.ok) (await caches.open(CACHE)).put(key, response.clone())
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return

  // Páginas: primero internet (así llegan las actualizaciones); sin conexión, la copia.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => save('./', response)).catch(() => caches.match('./')))
    return
  }
  // /assets cambia de nombre en cada versión: la copia siempre sirve.
  if (url.pathname.startsWith(`${SCOPE}assets/`)) {
    event.respondWith(caches.match(request).then((copy) => copy ?? fetch(request).then((response) => save(request, response))))
    return
  }
  event.respondWith(
    fetch(request)
      .then((response) => save(request, response))
      .catch(() => caches.match(request)),
  )
})
