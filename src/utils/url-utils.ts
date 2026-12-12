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

export function getPostSlug(slug: string, expired = false): string {
	if (!expired) return slug;
	return slug.endsWith("-old") ? slug : `${slug}-old`;
}

export function getPostUrlBySlug(slug: string): string {
	return url(`/posts/${slug}/`);
}

export function resolveNewPostUrl(target: string): string {
	const trimmed = target.trim();
	if (!trimmed) return "";
	if (/^https?:\/\//i.test(trimmed)) return trimmed;
	if (trimmed.startsWith("/")) return url(trimmed);
	const cleanSlug = trimmed
		.replace(/^posts\//i, "")
		.replace(/^\/+|\/+$/g, "");
	return getPostUrlBySlug(cleanSlug);
}

export function getNovelUrl(slug: string): string {
	return url(`/novels/${slug}/`);
}

export function getChapterUrl(novelSlug: string, chapterId: string): string {
	const cleanId = chapterId.replace(/\.mdx?$/, "");
	const chapterSlug = cleanId.replace(`${novelSlug}/`, "");
	return url(`/novels/${novelSlug}/${chapterSlug}/`);
}

export function getTagUrl(tag: string): string {
	if (!tag) return url("/archive/");
	return url(`/tag/${encodeURIComponent(tag.trim())}/`);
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

export function absoluteUrl(
	path: string,
	site: string | URL = import.meta.env.SITE || "https://fuwari.vercel.app",
) {
	return new URL(url(path), site).href;
}
