// @ts-check
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import sidebar from './src/generated/sidebar.json' with { type: 'json' };
import rehypeLanguide from './src/lib/rehype-languide.mjs';

// Pages are generated from languages/ and paths/ by scripts/sync-content.mjs.
export default defineConfig({
	site: process.env.LANGUIDE_SITE_URL ?? 'https://languide.urmzd.com',
	trailingSlash: 'always',
	markdown: {
		rehypePlugins: [rehypeLanguide],
	},
	integrations: [
		starlight({
			title: 'Languide',
			favicon: '/favicon.svg',
			description: 'Phrase guides for real conversations, with a staged path for each language.',
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/urmzd/languide' }],
			customCss: ['./src/styles/custom.css'],
			components: {
				Head: './src/components/Head.astro',
				PageTitle: './src/components/PageTitle.astro',
				SiteTitle: './src/components/SiteTitle.astro',
				SocialIcons: './src/components/SocialIcons.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			routeMiddleware: './src/routeData.ts',
			// Chapters are long reference tables; the page outline helps on desktop.
			tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 2 },
			sidebar,
		}),
	],
});
