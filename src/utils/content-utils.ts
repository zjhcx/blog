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
	if (
		!category ||
		category.trim() === "" ||
		category.trim().toLowerCase() ===
			i18n(I18nKey.uncategorized, lang).toLowerCase()
	)
		return localeUrl("/categories/uncategorized/", lang);
	return localeUrl(`/categories/${encodeURIComponent(category.trim())}/`, lang);
}

let allPostsPromise: Promise<CollectionEntry<"posts">[]> | null = null;
const rawSortedPostsCache = new Map<
	SupportedLanguage,
	Promise<CollectionEntry<"posts">[]>
>();
const sortedPostsCache = new Map<
	SupportedLanguage,
	Promise<CollectionEntry<"posts">[]>
>();
const sortedPostsListCache = new Map<SupportedLanguage, Promise<PostForList[]>>();
const tagListCache = new Map<SupportedLanguage, Promise<Tag[]>>();
const categoryListCache = new Map<SupportedLanguage, Promise<Category[]>>();

function loadAllPosts(): Promise<CollectionEntry<"posts">[]> {
	if (import.meta.env.DEV) {
		return getCollection("posts", ({ data }) =>
			import.meta.env.PROD ? data.draft !== true : true,
		);
	}
	allPostsPromise ??= getCollection("posts", ({ data }) =>
		import.meta.env.PROD ? data.draft !== true : true,
	);
	return allPostsPromise;
}

// Retrieve posts for a given locale, preferring `src/content/posts/<locale>/<slug>`
// when an AI-translated file exists and falling back to the original root post.
async function computeRawSortedPosts(
	lang: SupportedLanguage = DEFAULT_LOCALE,
): Promise<CollectionEntry<"posts">[]> {
	const allBlogPosts = await loadAllPosts();

	const rootPosts = allBlogPosts.filter((post) => !isTranslatedPostId(post.id));
	const localePrefix = getLocalePrefix(lang);
	const translatedByCanonicalId = new Map<string, CollectionEntry<"posts">>();

	if (localePrefix) {
		const prefixWithSlash = `${localePrefix}/`;
		for (const post of allBlogPosts) {
			if (post.id.toLowerCase().startsWith(prefixWithSlash)) {
				const canonicalId = post.id.slice(prefixWithSlash.length);
				translatedByCanonicalId.set(canonicalId, post);
			}
		}
	}

	const sortedRoots = [...rootPosts].sort((a, b) => {
		const dateA = new Date(a.data.published);
		const dateB = new Date(b.data.published);
		return dateA > dateB ? -1 : 1;
	});

	const activeTitles = new Set(
		sortedRoots
			.filter((post) => !post.data.expired)
			.map((post) => post.data.title.trim().toLowerCase()),
	);

	return sortedRoots.map((rootPost) => {
		const hasDuplicateTitle =
			Boolean(rootPost.data.expired) &&
			activeTitles.has(rootPost.data.title.trim().toLowerCase());
		const resolvedSlug = getPostSlug(
			rootPost.id,
			rootPost.data.expired,
			hasDuplicateTitle,
		);
		const translated = translatedByCanonicalId.get(rootPost.id);
		const source = translated ?? rootPost;
		return {
			...source,
			data: {
				...source.data,
				expired: Boolean(source.data.expired || rootPost.data.expired),
				new: source.data.new || rootPost.data.new,
				ai:
					source.data.ai && source.data.ai !== "none"
						? source.data.ai
						: rootPost.data.ai,
				image: source.data.image || rootPost.data.image,
				resolvedSlug,
				prevTitle: "",
				prevSlug: "",
				nextTitle: "",
				nextSlug: "",
			},
		};
	});
}

function getRawSortedPosts(
	lang: SupportedLanguage = DEFAULT_LOCALE,
): Promise<CollectionEntry<"posts">[]> {
	if (import.meta.env.DEV) return computeRawSortedPosts(lang);
	let cached = rawSortedPostsCache.get(lang);
	if (!cached) {
		cached = computeRawSortedPosts(lang);
		rawSortedPostsCache.set(lang, cached);
	}
	return cached;
}

export function getSortedPosts(
	lang: SupportedLanguage = DEFAULT_LOCALE,
): Promise<CollectionEntry<"posts">[]> {
	const compute = async () => {
		const sorted = await getRawSortedPosts(lang);

		for (let i = 1; i < sorted.length; i++) {
			sorted[i].data.nextSlug =
				sorted[i - 1].data.resolvedSlug || sorted[i - 1].id;
			sorted[i].data.nextTitle = sorted[i - 1].data.title;
		}
		for (let i = 0; i < sorted.length - 1; i++) {
			sorted[i].data.prevSlug =
				sorted[i + 1].data.resolvedSlug || sorted[i + 1].id;
			sorted[i].data.prevTitle = sorted[i + 1].data.title;
		}

		return sorted;
	};
	if (import.meta.env.DEV) return compute();
	let cached = sortedPostsCache.get(lang);
	if (!cached) {
		cached = compute();
		sortedPostsCache.set(lang, cached);
	}
	return cached;
}

export type PostForList = {
	slug: string;
	data: CollectionEntry<"posts">["data"];
};

export function getSortedPostsList(
	lang: SupportedLanguage = DEFAULT_LOCALE,
): Promise<PostForList[]> {
	const compute = async () => {
		const sortedFullPosts = await getRawSortedPosts(lang);
		return sortedFullPosts.map((post) => ({
			slug: post.data.resolvedSlug || post.id,
			data: post.data,
		}));
	};
	if (import.meta.env.DEV) return compute();
	let cached = sortedPostsListCache.get(lang);
	if (!cached) {
		cached = compute();
		sortedPostsListCache.set(lang, cached);
	}
	return cached;
}

export type Tag = {
	name: string;
	count: number;
};

export function getTagList(
	lang: SupportedLanguage = DEFAULT_LOCALE,
): Promise<Tag[]> {
	const compute = async () => {
		const allBlogPosts = await getRawSortedPosts(lang);

		const countMap: { [key: string]: number } = {};
		allBlogPosts.forEach((post: { data: { tags: string[] } }) => {
			post.data.tags.forEach((tag: string) => {
				if (!countMap[tag]) countMap[tag] = 0;
				countMap[tag]++;
			});
		});

		const keys: string[] = Object.keys(countMap).sort((a, b) => {
			return a.toLowerCase().localeCompare(b.toLowerCase());
		});

		return keys.map((key) => ({ name: key, count: countMap[key] }));
	};
	if (import.meta.env.DEV) return compute();
	let cached = tagListCache.get(lang);
	if (!cached) {
		cached = compute();
		tagListCache.set(lang, cached);
	}
	return cached;
}

export type Category = {
	name: string;
	count: number;
	url: string;
};

export function getCategoryList(
	lang: SupportedLanguage = DEFAULT_LOCALE,
): Promise<Category[]> {
	const compute = async () => {
		const allBlogPosts = await getRawSortedPosts(lang);
		const count: { [key: string]: number } = {};
		allBlogPosts.forEach((post: { data: { category: string | null } }) => {
			if (!post.data.category) {
				const ucKey = i18n(I18nKey.uncategorized, lang);
				count[ucKey] = count[ucKey] ? count[ucKey] + 1 : 1;
				return;
			}

			const categoryName =
				typeof post.data.category === "string"
					? post.data.category.trim()
					: String(post.data.category).trim();

			count[categoryName] = count[categoryName] ? count[categoryName] + 1 : 1;
		});

		const lst = Object.keys(count).sort((a, b) => {
			return a.toLowerCase().localeCompare(b.toLowerCase());
		});

		const ret: Category[] = [];
		for (const c of lst) {
			ret.push({
				name: c,
				count: count[c],
				url: getCategoryUrl(c, lang),
			});
		}
		return ret;
	};
	if (import.meta.env.DEV) return compute();
	let cached = categoryListCache.get(lang);
	if (!cached) {
		cached = compute();
		categoryListCache.set(lang, cached);
	}
	return cached;
}
