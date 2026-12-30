// Mostra uma página amigável quando não há internet. Nada mais é guardado: as
// fotos são privadas e não ficam no aparelho.
const GUARDADOS = "meu-canto-1";
const PAGINA = "/sem-internet.html";
const ARQUIVOS = [
	PAGINA,
	"/fontes/bree-serif-400-latin.woff2",
	"/fontes/cabin-latin.woff2",
];

self.addEventListener("install", (evento) => {
	evento.waitUntil(
		caches
			.open(GUARDADOS)
			.then((cache) => cache.addAll(ARQUIVOS))
			.then(() => self.skipWaiting()),
	);
});

self.addEventListener("activate", (evento) => {
	evento.waitUntil(
		caches
			.keys()
			.then((nomes) =>
				Promise.all(
					nomes
						.filter((nome) => nome !== GUARDADOS)
						.map((nome) => caches.delete(nome)),
				),
			),
	);
});

self.addEventListener("fetch", (evento) => {
	const { request } = evento;
	if (request.mode === "navigate") {
		evento.respondWith(fetch(request).catch(() => caches.match(PAGINA)));
	} else if (request.url.includes("/fontes/")) {
		// A página de sem internet usa as mesmas letras do app.
		evento.respondWith(fetch(request).catch(() => caches.match(request)));
	}
});
