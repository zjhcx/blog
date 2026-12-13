import { unified } from "@astrojs/markdown-remark";
import sitemap from "@astrojs/sitemap";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import mdx from "@astrojs/mdx";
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

const site = process.env.SITE || siteConfig.url || "https://example.com";
const base = process.env.SITE_BASE || process.env.BASE_PATH || "/";

const ALL_LOCALE_DIRS = new Set(ALL_PREFIXED_LOCALES);
const ENABLED_ASTRO_LOCALES = supportedLanguages.map((entry) =>
	entry.urlPrefix || "zh-cn",
);
const SITEMAP_LOCALES = Object.fromEntries(
	supportedLanguages.map((entry) => [entry.urlPrefix || "zh-cn", entry.htmlLang]),
);

function collectExpiredPostPaths(postsDir = path.resolve("src/content/posts")) {
	const entries = [];
	const walk = (dir, prefix = "") => {
		for (const item of readdirSync(dir, { withFileTypes: true })) {
			if (item.name.startsWith("_")) continue;
			const full = path.join(dir, item.name);
			if (item.isDirectory()) {
				// Skip locale translation directories when collecting canonical root posts.
				if (!prefix && ALL_LOCALE_DIRS.has(item.name.toLowerCase())) continue;
				walk(full, prefix ? `${prefix}/${item.name}` : item.name);
			} else if (/\.mdx?$/i.test(item.name)) {
				const raw = readFileSync(full, "utf8");
				const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
				const isDraft = /^\s*draft\s*:\s*true\b/im.test(fm);
				if (isDraft) continue;
				const expired = /^\s*expired\s*:\s*true\b/im.test(fm);
				const titleMatch = fm.match(/^\s*title\s*:\s*(.+)$/m);
				const title = (titleMatch?.[1] ?? "")
					.trim()
					.replace(/^["']|["']$/g, "")
					.toLowerCase();
				const baseName = item.name.replace(/\.mdx?$/i, "");
				const id =
					baseName === "index" && prefix
						? prefix
						: prefix
							? `${prefix}/${baseName}`
							: baseName;
				entries.push({ id, title, expired });
			}
		}
	};
	try {
		walk(postsDir);
	} catch {
		return new Set();
	}
	const activeTitles = new Set(
		entries.filter((e) => !e.expired && e.title).map((e) => e.title),
	);
	const basePrefix = base === "/" ? "" : base.replace(/\/+$/, "");
	const excluded = new Set();
	for (const entry of entries) {
		if (!entry.expired) continue;
		const hasDuplicateTitle = Boolean(entry.title && activeTitles.has(entry.title));
		const slug =
			hasDuplicateTitle && !entry.id.endsWith("-old")
				? `${entry.id}-old`
				: entry.id;
		excluded.add(`${basePrefix}/posts/${slug}/`);
		for (const loc of PREFIXED_LOCALES) {
			excluded.add(`${basePrefix}/${loc}/posts/${slug}/`);
		}
	}
	return excluded;
}

const expiredPostPaths = collectExpiredPostPaths();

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
		// Inline tiny (<4KB) component stylesheets to avoid extra render-blocking requests,
		// while keeping large shared stylesheets as cacheable external files.
		inlineStylesheets: "auto",
	},
	integrations: [
		mdx(),
		sitemap({
			i18n: {
				defaultLocale: "zh-cn",
				locales: SITEMAP_LOCALES,
			},
			filter: (page) => {
				const pathname = decodeURIComponent(new URL(page).pathname);
				const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;
				return !expiredPostPaths.has(normalized);
			},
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
				"preprocess: vitePreprocess(),": ["*"],
				"fa6-brands": ["*"],
				"fa6-regular": ["*"],
				"fa6-solid": ["*"],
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
