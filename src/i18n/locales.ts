export const supportedLanguages = [
	{ code: "zh_CN", urlPrefix: "", htmlLang: "zh-CN", label: "简体中文" },
	{ code: "zh_TW", urlPrefix: "zh-tw", htmlLang: "zh-TW", label: "繁體中文" },
	{ code: "en", urlPrefix: "en", htmlLang: "en", label: "English" },
	{ code: "ja", urlPrefix: "ja", htmlLang: "ja", label: "日本語" },
	{ code: "ko", urlPrefix: "ko", htmlLang: "ko", label: "한국어" },
	{ code: "es", urlPrefix: "es", htmlLang: "es", label: "Español" },
	{ code: "th", urlPrefix: "th", htmlLang: "th", label: "ไทย" },
	{ code: "vi", urlPrefix: "vi", htmlLang: "vi", label: "Tiếng Việt" },
	{ code: "tr", urlPrefix: "tr", htmlLang: "tr", label: "Türkçe" },
	{ code: "id", urlPrefix: "id", htmlLang: "id", label: "Indonesia" },
] as const;

export type LocaleEntry = (typeof supportedLanguages)[number];
export type SupportedLanguage = LocaleEntry["code"];
export type PrefixedLocale = Exclude<LocaleEntry["urlPrefix"], "">;

export const DEFAULT_LOCALE: SupportedLanguage = "zh_CN";

export const PREFIXED_LOCALES: PrefixedLocale[] = supportedLanguages
	.map((l) => l.urlPrefix)
	.filter((prefix): prefix is PrefixedLocale => prefix !== "");

const PREFIXED_LOCALE_SET = new Set<string>(PREFIXED_LOCALES);

const CODE_TO_ENTRY = new Map<SupportedLanguage, LocaleEntry>(
	supportedLanguages.map((entry) => [entry.code, entry]),
);

const PREFIX_TO_ENTRY = new Map<string, LocaleEntry>(
	supportedLanguages
		.filter((entry) => entry.urlPrefix !== "")
		.map((entry) => [entry.urlPrefix.toLowerCase(), entry]),
);

const HTML_LANG_TO_CODE = new Map<string, SupportedLanguage>(
	supportedLanguages.map((entry) => [entry.htmlLang.toLowerCase(), entry.code]),
);

export function isSupportedLanguage(
	value: string | null | undefined,
): value is SupportedLanguage {
	return Boolean(value && CODE_TO_ENTRY.has(value as SupportedLanguage));
}

export function isPrefixedLocale(value: string): value is PrefixedLocale {
	return PREFIXED_LOCALE_SET.has(value.toLowerCase());
}

export function getLocaleEntry(lang: SupportedLanguage): LocaleEntry {
	return CODE_TO_ENTRY.get(lang) ?? supportedLanguages[0];
}

export function getLocalePrefix(lang: SupportedLanguage): string {
	return getLocaleEntry(lang).urlPrefix;
}

export function getHtmlLang(lang: SupportedLanguage): string {
	return getLocaleEntry(lang).htmlLang;
}

export function getLocaleFromParam(
	param: string | undefined | null,
): SupportedLanguage {
	if (!param) return DEFAULT_LOCALE;
	const normalized = param.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
	if (!normalized) return DEFAULT_LOCALE;
	return PREFIX_TO_ENTRY.get(normalized)?.code ?? DEFAULT_LOCALE;
}

export function getLocaleFromHtmlLang(
	htmlLang: string | undefined | null,
): SupportedLanguage {
	if (!htmlLang) return DEFAULT_LOCALE;
	const normalized = htmlLang.trim().replace("_", "-").toLowerCase();
	return (
		HTML_LANG_TO_CODE.get(normalized) ??
		PREFIX_TO_ENTRY.get(normalized)?.code ??
		DEFAULT_LOCALE
	);
}

export function getLocaleFromPath(pathname: string): SupportedLanguage {
	const clean = pathname.replace(/^\/+/, "");
	const firstSegment = clean.split("/")[0]?.toLowerCase() ?? "";
	return PREFIX_TO_ENTRY.get(firstSegment)?.code ?? DEFAULT_LOCALE;
}

export function stripLocalePrefix(pathname: string): string {
	const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
	const segments = normalized.split("/");
	const first = segments[1]?.toLowerCase() ?? "";
	if (first && PREFIXED_LOCALE_SET.has(first)) {
		const rest = segments.slice(2).join("/");
		return rest ? `/${rest}` : "/";
	}
	return normalized;
}

export function localizePathname(
	pathname: string,
	lang: SupportedLanguage,
): string {
	const basePath = stripLocalePrefix(pathname);
	const prefix = getLocalePrefix(lang);
	if (!prefix) return basePath;
	if (basePath === "/") return `/${prefix}/`;
	return `/${prefix}${basePath}`;
}

/**
 * Static path params for `[...locale]/...` routes covering default (undefined) + all 9 prefixed locales.
 */
export function getAllLocaleRestParams(): Array<{
	params: { locale: string | undefined };
	props: { locale: SupportedLanguage };
}> {
	return supportedLanguages.map((entry) => ({
		params: { locale: entry.urlPrefix || undefined },
		props: { locale: entry.code },
	}));
}

/**
 * Static path params for `[locale]/...` routes covering only the 9 prefixed locales.
 */
export function getPrefixedLocaleParams(): Array<{
	params: { locale: PrefixedLocale };
	props: { locale: SupportedLanguage };
}> {
	return supportedLanguages
		.filter((entry) => entry.urlPrefix !== "")
		.map((entry) => ({
			params: { locale: entry.urlPrefix as PrefixedLocale },
			props: { locale: entry.code },
		}));
}
