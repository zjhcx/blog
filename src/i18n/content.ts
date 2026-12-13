import { siteConfig } from "../config";

type ContentTranslations = Record<string, string>;

const modules = import.meta.glob<ContentTranslations>("../content/i18n/*.json", {
	eager: true,
	import: "default",
});

const contentMap: Record<string, ContentTranslations> = {};

for (const [filePath, data] of Object.entries(modules)) {
	const fileName = filePath.split("/").pop()?.replace(/\.json$/i, "");
	if (!fileName) continue;
	const lower = fileName.toLowerCase();
	contentMap[lower] = data;
	contentMap[lower.replace("_", "-")] = data;
	contentMap[lower.replace("-", "_")] = data;
}

function getContentTranslation(lang: string): ContentTranslations | undefined {
	const normalized = lang.trim().toLowerCase();
	return (
		contentMap[normalized] ??
		contentMap[normalized.replace("-", "_")] ??
		contentMap[normalized.replace("_", "-")]
	);
}

/**
 * Look up site/content-specific translations stored in `src/content/i18n/<locale>.json`.
 * Falls back to the default locale (`siteConfig.lang` / `zh_CN`), then `fallback`, then `key`.
 */
export function contentI18n(
	key: string,
	lang?: string,
	fallback?: string,
): string {
	const targetLang = lang || siteConfig.lang || "zh_CN";
	const defaultLang = siteConfig.lang || "zh_CN";
	return (
		getContentTranslation(targetLang)?.[key] ??
		getContentTranslation(defaultLang)?.[key] ??
		getContentTranslation("zh_CN")?.[key] ??
		fallback ??
		key
	);
}
