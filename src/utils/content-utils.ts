import { type CollectionEntry, getCollection, getEntry } from "astro:content";
import I18nKey from "@i18n/i18nKey";
import {
	DEFAULT_LOCALE,
	getLocalePrefix,
	isKnownLocalePrefix,
	type SupportedLanguage,
} from "@i18n/locales";
import { i18n } from "@i18n/translation";
import { getPostSlug, localeUrl } from "@utils/url-utils.ts";
import { buildPostArchive, getCategorySlug } from "./post-archive";

export type { Category, PostForList, Tag } from "./post-archive";

type Post = CollectionEntry<"posts">;

export function isTranslatedPostId(id: string): boolean {
	const slashIndex = id.indexOf("/");
	if (slashIndex <= 0) return false;
	return isKnownLocalePrefix(id.slice(0, slashIndex));
}

export function getCanonicalPostId(id: string): string {
	if (!isTranslatedPostId(id)) return id;
	return id.slice(id.indexOf("/") + 1);
}

export async function getLocalizedSpec(
	slug: string,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): Promise<CollectionEntry<"spec"> | undefined> {
	const cleanSlug = slug.replace(/^\/+|\/+$/g, "");
	const localePrefix = getLocalePrefix(lang);
	if (localePrefix) {
		const translated = await getEntry("spec", `${localePrefix}/${cleanSlug}`);
		if (translated) return translated;
	}
	return getEntry("spec", cleanSlug);
}

export function getCategoryUrl(
	category: string | null,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	const slug = getCategorySlug(category, i18n(I18nKey.uncategorized, lang));
	return localeUrl(`/categories/${encodeURIComponent(slug)}/`, lang);
}

// Build the chronology and canonical slugs from originals, regardless of translation dates.
async function buildPostIndex() {
	const posts = await getCollection(
		"posts",
		({ data }) => !import.meta.env.PROD || !data.draft,
	);
	const roots: Post[] = [];
	const translations = new Map<string, Post>();
	const activeTitles = new Set<string>();
	for (const post of posts) {
		if (isTranslatedPostId(post.id)) {
			const slash = post.id.indexOf("/");
			const prefix = post.id.slice(0, slash).toLowerCase();
			translations.set(prefix + post.id.slice(slash), post);
			continue;
		}
		roots.push(post);
		if (!post.data.expired)
			activeTitles.add(post.data.title.trim().toLowerCase());
	}
	roots.sort((a, b) => b.data.published.getTime() - a.data.published.getTime());
	const originals = roots.map((root) => ({
		root,
		resolvedSlug: getPostSlug(
			root.id,
			root.data.expired,
			root.data.expired &&
				activeTitles.has(root.data.title.trim().toLowerCase()),
		),
	}));
	return { originals, translations };
}

let postIndex: ReturnType<typeof buildPostIndex> | undefined;

function getPostIndex() {
	if (import.meta.env.DEV) return buildPostIndex();
	postIndex ??= buildPostIndex();
	return postIndex;
}

function cacheByLanguage<T>(load: (lang: SupportedLanguage) => Promise<T>) {
	const cache = new Map<SupportedLanguage, Promise<T>>();
	return (lang: SupportedLanguage = DEFAULT_LOCALE): Promise<T> => {
		if (import.meta.env.DEV) return load(lang);
		let result = cache.get(lang);
		if (!result) {
			result = load(lang);
			cache.set(lang, result);
		}
		return result;
	};
}

export const getSortedPosts = cacheByLanguage(async (lang): Promise<Post[]> => {
	const { originals, translations } = await getPostIndex();
	const prefix = getLocalePrefix(lang);
	const posts = originals.map(({ root, resolvedSlug }) => {
		const source = (prefix && translations.get(`${prefix}/${root.id}`)) || root;
		return {
			...source,
			data: {
				...source.data,
				expired: source.data.expired || root.data.expired,
				new: source.data.new || root.data.new,
				ai:
					source.data.ai && source.data.ai !== "none"
						? source.data.ai
						: root.data.ai,
				image: source.data.image || root.data.image,
				resolvedSlug,
				prevTitle: "",
				prevSlug: "",
				nextTitle: "",
				nextSlug: "",
			},
		};
	});
	for (let i = 1; i < posts.length; i++) {
		const newer = posts[i - 1];
		const older = posts[i];
		older.data.nextSlug = newer.data.resolvedSlug || newer.id;
		older.data.nextTitle = newer.data.title;
		newer.data.prevSlug = older.data.resolvedSlug || older.id;
		newer.data.prevTitle = older.data.title;
	}
	return posts;
});

const getPostArchive = cacheByLanguage(async (lang) => {
	const posts = await getSortedPosts(lang);
	const archive = buildPostArchive(
		posts.map(({ id, data }) => ({ slug: data.resolvedSlug || id, data })),
		i18n(I18nKey.uncategorized, lang),
	);
	return {
		...archive,
		categories: archive.categories.map((category) => ({
			...category,
			url: getCategoryUrl(category.name, lang),
		})),
	};
});

export async function getSortedPostsList(
	lang: SupportedLanguage = DEFAULT_LOCALE,
) {
	return (await getPostArchive(lang)).posts;
}

export async function getTagList(lang: SupportedLanguage = DEFAULT_LOCALE) {
	return (await getPostArchive(lang)).tags;
}

export async function getCategoryList(
	lang: SupportedLanguage = DEFAULT_LOCALE,
) {
	return (await getPostArchive(lang)).categories;
}
