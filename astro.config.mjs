import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import swup from "@swup/astro";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import icon from "astro-icon";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeComponents from "rehype-components"; /* Render the custom directive content */
import rehypeExpressiveCode from "rehype-expressive-code";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import remarkDirective from "remark-directive"; /* Handle directives */
import remarkGithubAdmonitionsToDirectives from "remark-github-admonitions-to-directives";
import remarkMath from "remark-math";
import remarkSectionize from "remark-sectionize";
import { expressiveCodeConfig, siteConfig } from "./src/config.ts";
import {
	ALL_PREFIXED_LOCALES,
	PREFIXED_LOCALES,
	supportedLanguages,
} from "./src/i18n/locales.ts";
import { pluginCustomCopyButton } from "./src/plugins/expressive-code/custom-copy-button.js";
import { pluginLanguageBadge } from "./src/plugins/expressive-code/language-badge.ts";
import { AdmonitionComponent } from "./src/plugins/rehype-component-admonition.mjs";
import { GithubCardComponent } from "./src/plugins/rehype-component-github-card.mjs";
import { LinkCardComponent } from "./src/plugins/rehype-component-link-card.mjs";
import { parseDirectiveNode } from "./src/plugins/remark-directive-rehype.js";
import { remarkExcerpt } from "./src/plugins/remark-excerpt.js";
import { remarkReadingTime } from "./src/plugins/remark-reading-time.mjs";
import { iconifyOffline } from "./src/plugins/vite-iconify-offline.mjs";
import {
	collectExpiredPostPaths,
	isExpiredSitemapPage,
} from "./src/utils/expired-post-paths.ts";

const site = process.env.SITE || siteConfig.url || "https://example.com";
const base = process.env.SITE_BASE || process.env.BASE_PATH || "/";

const ENABLED_ASTRO_LOCALES = supportedLanguages.map(
	(entry) => entry.urlPrefix || "zh-cn",
);
const SITEMAP_LOCALES = Object.fromEntries(
	supportedLanguages.map((entry) => [
		entry.urlPrefix || "zh-cn",
		entry.htmlLang,
	]),
);

let expiredPostPaths;
function getExpiredPostPaths() {
	expiredPostPaths ??= collectExpiredPostPaths({
		base,
		allPrefixedLocales: ALL_PREFIXED_LOCALES,
		prefixedLocales: PREFIXED_LOCALES,
	});
	return expiredPostPaths;
}

// https://astro.build/config
export default defineConfig({
	site,
	base,
	trailingSlash: "always",
	i18n: {
		defaultLocale: "zh-cn",
		locales: ENABLED_ASTRO_LOCALES,
		routing: {
			prefixDefaultLocale: false,
		},
	},
	build: {
		// Use Vite's inline limit for component stylesheets too.
		inlineStylesheets: "auto",
	},
	integrations: [
		mdx(),
		sitemap({
			i18n: {
				defaultLocale: "zh-cn",
				locales: SITEMAP_LOCALES,
			},
			filter: (page) => !isExpiredSitemapPage(page, getExpiredPostPaths()),
		}),
		swup({
			theme: false,
			animationClass: "transition-swup-", // see https://swup.js.org/options/#animationselector
			// the default value `transition-` cause transition delay
			// when the Tailwind class `transition-all` is used
			containers: ["main", "#toc"],
			smoothScrolling: true,
			cache: true,
			preload: true,
			accessibility: true,
			updateHead: true,
			updateBodyClass: false,
			globalInstance: true,
		}),
		icon({
			include: {
				"fa6-brands": [
					"bilibili",
					"cloudflare",
					"creative-commons",
					"discord",
					"docker",
					"facebook",
					"git-alt",
					"github",
					"golang",
					"instagram",
					"js",
					"linux",
					"node-js",
					"python",
					"reddit",
					"rust",
					"telegram",
					"tiktok",
					"x-twitter",
					"youtube",
				],
				"fa6-regular": ["address-card"],
				"fa6-solid": [
					"arrow-rotate-left",
					"arrow-up-right-from-square",
					"chevron-left",
					"chevron-right",
					"house",
				],
			},
		}),
		svelte({
			compilerOptions: {
				experimental: {
					async: true,
				},
			},
		}),
	],
	markdown: {
		processor: unified({
			remarkPlugins: [
				remarkMath,
				remarkReadingTime,
				remarkExcerpt,
				remarkGithubAdmonitionsToDirectives,
				remarkDirective,
				remarkSectionize,
				parseDirectiveNode,
			],
			rehypePlugins: [
				rehypeKatex,
				rehypeSlug,
				[
					rehypeExpressiveCode,
					{
						themes: [expressiveCodeConfig.theme, expressiveCodeConfig.theme],
						plugins: [
							pluginCollapsibleSections(),
							pluginLineNumbers(),
							pluginLanguageBadge(),
							pluginCustomCopyButton(),
						],
						defaultProps: {
							wrap: true,
							overridesByLang: {
								shellsession: {
									showLineNumbers: false,
								},
							},
						},
						styleOverrides: {
							codeBackground: "var(--codeblock-bg)",
							borderRadius: "0.75rem",
							borderColor: "none",
							codeFontSize: "0.875rem",
							codeFontFamily:
								"'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
							codeLineHeight: "1.5rem",
							frames: {
								editorBackground: "var(--codeblock-bg)",
								terminalBackground: "var(--codeblock-bg)",
								terminalTitlebarBackground: "var(--codeblock-topbar-bg)",
								editorTabBarBackground: "var(--codeblock-topbar-bg)",
								editorActiveTabBackground: "none",
								editorActiveTabIndicatorBottomColor: "var(--primary)",
								editorActiveTabIndicatorTopColor: "none",
								editorTabBarBorderBottomColor: "var(--codeblock-topbar-bg)",
								terminalTitlebarBorderBottomColor: "none",
							},
							textMarkers: {
								delHue: 0,
								insHue: 180,
								markHue: 250,
							},
						},
						frames: {
							showCopyToClipboardButton: false,
						},
					},
				],
				[
					rehypeComponents,
					{
						// Bump when directive rendering changes so Astro invalidates cached HTML.
						linkCardVersion: 2,
						components: {
							github: GithubCardComponent,
							link: LinkCardComponent,
							note: (x, y) => AdmonitionComponent(x, y, "note"),
							tip: (x, y) => AdmonitionComponent(x, y, "tip"),
							important: (x, y) => AdmonitionComponent(x, y, "important"),
							caution: (x, y) => AdmonitionComponent(x, y, "caution"),
							warning: (x, y) => AdmonitionComponent(x, y, "warning"),
						},
					},
				],
				[
					rehypeAutolinkHeadings,
					{
						behavior: "append",
						properties: {
							className: ["anchor"],
						},
						content: {
							type: "element",
							tagName: "span",
							properties: {
								className: ["anchor-icon"],
								"data-pagefind-ignore": true,
							},
							children: [
								{
									type: "text",
									value: "#",
								},
							],
						},
					},
				],
			],
		}),
	},
	vite: {
		plugins: [tailwindcss(), iconifyOffline()],
		build: {
			// Keep small snippets inline, cache larger scripts and styles across routes.
			assetsInlineLimit: 1024,
			rollupOptions: {
				onwarn(warning, warn) {
					// temporarily suppress this warning
					if (
						warning.message.includes("is dynamically imported by") &&
						warning.message.includes("but also statically imported by")
					) {
						return;
					}
					warn(warning);
				},
			},
		},
	},
});
