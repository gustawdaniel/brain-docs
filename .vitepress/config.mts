import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

import { fileURLToPath } from 'node:url';

// Publiczny (albo tailnetowy) adres Mermaid Studio, do którego prowadzi przycisk
// „Studio” pod każdym diagramem. Dokumentacja jest statyczna i leży w obrazie
// `brain-caddy`, wspólnym dla wszystkich instalacji, więc adres nie może przyjść
// z `site.yaml` w czasie działania — wchodzi przy budowaniu obrazu
// (`docker build --build-arg MERMAID_STUDIO_URL=…`, patrz apps/caddy/Dockerfile).
// Pusta wartość = przycisk znika (instalacja bez własnego studia).
const mermaidStudioUrl = (
	process.env.MERMAID_STUDIO_URL ?? 'https://mermaid.gustawdaniel.com'
).trim();

export default withMermaid(
	defineConfig({
	base: '/docs/',
	title: 'Brain OS',
	description: 'Omniscient Life OS & Hyper-Productivity — Master Documentation',
	lang: 'pl-PL',
	cleanUrls: false,
	ignoreDeadLinks: 'localhostLinks',
	vite: {
		server: {
			allowedHosts: true
		},
		resolve: {
			alias: {
				vue: fileURLToPath(new URL('../node_modules/vue', import.meta.url))
			}
		},
		optimizeDeps: {
			include: ['mermaid', 'dayjs']
		}
	},
	head: [
		['link', { rel: 'icon', href: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🧠</text></svg>' }]
	],
	themeConfig: {
		// Czytane przez .vitepress/theme/EnhancedMermaid.vue (przycisk „Studio”).
		mermaidStudioUrl,
		logo: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🧠</text></svg>',
		siteTitle: 'Brain OS Docs',
		nav: [
			{ text: 'Start', link: '/' },
			{ text: '🧠 Jak działa', link: '/overview' },
			{ text: '🧱 Architektura', link: '/instances' },
			{ text: '🚀 Wdrożenie', link: '/client-onboarding' }
		],
		sidebar: [
			{
				text: '🧠 System',
				items: [
					{ text: 'Wprowadzenie & cel', link: '/' },
					{ text: 'Jak działa Brain OS', link: '/overview' },
					{ text: '🧱 Architektura instancji', link: '/instances' },
					{ text: '🔭 Pulse: metryki i logi floty', link: '/pulse' },
					{ text: '🩺 Health-checki i manifest wydania', link: '/health-and-release' }
				]
			},
			{
				text: '🛠️ Konfiguracja & wdrożenie',
				items: [
					{ text: '🗂️ Konfiguracja klienta (sites/)', link: '/sites' },
					{ text: '🔤 Zmienne BRAIN_* (referencja)', link: '/env' },
					{ text: '🚀 Instrukcja wdrożeniowa dla klienta', link: '/client-onboarding' },
					{ text: '📅 Google Calendar — własny klucz', link: '/google-calendar' },
					{ text: '🧰 Samodzielne utrzymanie i PR', link: '/self-service' }
				]
			},
			{
				text: '🔧 Serwis',
				items: [
					{ text: '🔧 Rozmowy serwisowe: oczyszczanie', link: '/service-conversations' }
				]
			}
		],
		socialLinks: [
			{ icon: 'github', link: 'https://github.com/gustawdaniel/brain-workspace' }
		],
		search: {
			provider: 'local',
			options: {
				translations: {
					button: { buttonText: 'Szukaj w dokumentacji...', buttonAriaLabel: 'Szukaj' },
					modal: {
						noResultsText: 'Brak wyników dla',
						resetButtonTitle: 'Wyczyść',
						footer: { selectText: 'wybierz', navigateText: 'nawiguj', closeText: 'zamknij' }
					}
				}
			}
		},
		outline: { level: [2, 3], label: 'Spis treści' },
		docFooter: { prev: 'Poprzednia strona', next: 'Następna strona' },
		// W obrazie kontenerowym (apps/caddy/Dockerfile) nie ma repo git, więc VitePress
		// nie wyliczy daty zmiany pliku — tam wyłączamy sam znacznik, reszta bez zmian.
		lastUpdated: process.env.VITEPRESS_LAST_UPDATED === 'false' ? false : { text: 'Ostatnia zmiana' },
		darkModeSwitchLabel: 'Motyw'
	}
})
);
