import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "@astrojs/markdown-remark";
import { slug as githubSlug } from "github-slugger";

export interface CollectExpiredPostPathsOptions {
	postsDir?: string;
	base?: string;
	allPrefixedLocales?: Iterable<string>;
	prefixedLocales?: Iterable<string>;
}

/**
 * Computes a post's collection `entry.id` using the same rules as Astro's
 * `glob()` loader (`generateIdDefault` + `getContentEntryIdAndSlug`).
 */
export function resolvePostEntryId(
	relativeFile: string,
	frontmatterSlug?: unknown,
): string {
	if (frontmatterSlug) {
		return String(frontmatterSlug);
	}
	return relativeFile
		.replace(/\\/g, "/")
		.replace(/\.(md|mdx)$/i, "")
		.split("/")
		.map((segment) => githubSlug(segment))
		.join("/")
		.replace(/\/index$/, "");
}

export function collectExpiredPostPaths(
	options: CollectExpiredPostPathsOptions = {},
): Set<string> {
	const postsDir = options.postsDir ?? path.resolve("src/content/posts");
	const base = options.base ?? "/";
	const allLocaleSet = new Set(
		Array.from(options.allPrefixedLocales ?? [], (loc) => loc.toLowerCase()),
	);
	const enabledLocales = Array.from(options.prefixedLocales ?? []);

	const rootEntries: Array<{ id: string; title: string; expired: boolean }> =
		[];
	const translatedExpiredByKey = new Map<string, boolean>();

	const walk = (dir: string, prefix = ""): void => {
		for (const item of readdirSync(dir, { withFileTypes: true })) {
			if (item.name.startsWith(".") || item.name.startsWith("_")) continue;
			const full = path.join(dir, item.name);
			const relPath = prefix ? `${prefix}/${item.name}` : item.name;
			if (item.isDirectory()) {
				walk(full, relPath);
			} else if (item.isFile() && /\.(md|mdx)$/i.test(item.name)) {
				const raw = readFileSync(full, "utf8").replace(/^\uFEFF/, "");
				let data: Record<string, unknown>;
				try {
					const parsed = parseFrontmatter(raw);
					if (
						!parsed.frontmatter ||
						typeof parsed.frontmatter !== "object" ||
						Array.isArray(parsed.frontmatter)
					) {
						continue;
					}
					data = parsed.frontmatter as Record<string, unknown>;
				} catch {
					continue;
				}
				if (data.draft === true) continue;

				const id = resolvePostEntryId(relPath, data.slug);
				if (!id) continue;

				const expired = data.expired === true;
				const slashIndex = id.indexOf("/");
				const firstSegment =
					slashIndex > 0 ? id.slice(0, slashIndex).toLowerCase() : "";
				if (firstSegment && allLocaleSet.has(firstSegment)) {
					const canonicalId = id.slice(slashIndex + 1);
					translatedExpiredByKey.set(`${firstSegment}/${canonicalId}`, expired);
					continue;
				}

				const title =
					typeof data.title === "string" ? data.title.trim().toLowerCase() : "";
				rootEntries.push({ id, title, expired });
			}
		}
	};

	try {
		walk(postsDir);
	} catch {
		return new Set<string>();
	}

	const activeTitles = new Set(
		rootEntries
			.filter((entry) => !entry.expired && entry.title !== "")
			.map((entry) => entry.title),
	);

	const trimmedBase = base.replace(/^\/+|\/+$/g, "");
	const basePrefix = trimmedBase ? `/${trimmedBase}` : "";
	const excluded = new Set<string>();

	for (const entry of rootEntries) {
		const hasDuplicateTitle =
			entry.expired && entry.title !== "" && activeTitles.has(entry.title);
		const resolvedSlug =
			entry.expired && hasDuplicateTitle && !entry.id.endsWith("-old")
				? `${entry.id}-old`
				: entry.id;

		if (entry.expired) {
			excluded.add(`${basePrefix}/posts/${resolvedSlug}/`);
			for (const loc of enabledLocales) {
				excluded.add(`${basePrefix}/${loc}/posts/${resolvedSlug}/`);
			}
			continue;
		}

		for (const loc of enabledLocales) {
			if (translatedExpiredByKey.get(`${loc.toLowerCase()}/${entry.id}`)) {
				excluded.add(`${basePrefix}/${loc}/posts/${resolvedSlug}/`);
			}
		}
	}

	return excluded;
}

export function isExpiredSitemapPage(
	pageUrl: string,
	expiredPaths: ReadonlySet<string>,
): boolean {
	let pathname = new URL(pageUrl).pathname;
	try {
		pathname = decodeURIComponent(pathname);
	} catch {
		// Preserve raw pathname if percent-encoding is malformed.
	}
	const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;
	return expiredPaths.has(normalized);
}
