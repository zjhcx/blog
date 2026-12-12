import {
	DEFAULT_LOCALE,
	localizePathname,
	type SupportedLanguage,
} from "../i18n/locales";

export function pathsEqual(path1: string, path2: string) {
	const normalizePath = (path: string) =>
		new URL(path, "https://example.com").pathname
			.replace(/^\/|\/$/g, "")
			.toLowerCase();
	const normalizedPath1 = normalizePath(path1);
	const normalizedPath2 = normalizePath(path2);
	return normalizedPath1 === normalizedPath2;
}

function joinUrl(...parts: string[]): string {
	const joined = parts.join("/");
	return joined.replace(/\/+/g, "/");
}

export function getPostSlug(
	slug: string,
	expired = false,
	hasDuplicateTitle = false,
): string {
	if (!expired || !hasDuplicateTitle) return slug;
	return slug.endsWith("-old") ? slug : `${slug}-old`;
}

export function getPostUrlBySlug(
	slug: string,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	return localeUrl(`/posts/${slug}/`, lang);
}

export function resolveNewPostUrl(
	target: string,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	const trimmed = target.trim();
	if (!trimmed) return "";
	if (/^https?:\/\//i.test(trimmed)) return trimmed;
	if (trimmed.startsWith("/")) return localeUrl(trimmed, lang);
	const cleanSlug = trimmed
		.replace(/^posts\//i, "")
		.replace(/^\/+|\/+$/g, "");
	return getPostUrlBySlug(cleanSlug, lang);
}

export function getNovelUrl(
	slug: string,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	return localeUrl(`/novels/${slug}/`, lang);
}

export function getChapterUrl(
	novelSlug: string,
	chapterId: string,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	const cleanId = chapterId.replace(/\.mdx?$/, "");
	const chapterSlug = cleanId.replace(`${novelSlug}/`, "");
	return localeUrl(`/novels/${novelSlug}/${chapterSlug}/`, lang);
}

export function getTagUrl(
	tag: string,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	if (!tag) return localeUrl("/archive/", lang);
	return localeUrl(`/tag/${encodeURIComponent(tag.trim())}/`, lang);
}

export function getDir(path: string): string {
	const lastSlashIndex = path.lastIndexOf("/");
	if (lastSlashIndex < 0) {
		return "/";
	}
	return path.substring(0, lastSlashIndex + 1);
}

export function url(path: string) {
	return joinUrl("", import.meta.env.BASE_URL, path);
}

export function localeUrl(
	path: string,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	return url(localizePathname(path, lang));
}

export function absoluteUrl(
	path: string,
	site: string | URL = import.meta.env.SITE || "https://fuwari.vercel.app",
) {
	return new URL(url(path), site).href;
}
