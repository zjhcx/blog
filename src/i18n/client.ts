import { type Writable, writable } from "svelte/store";
import type I18nKey from "./i18nKey";
import { zh_CN } from "./languages/zh_CN";
import {
	DEFAULT_LOCALE,
	getLocaleFromHtmlLang,
	type SupportedLanguage,
	supportedLanguages,
} from "./locales";
import type { Translation } from "./translation";

export { supportedLanguages, type SupportedLanguage };

const translationLoaders: Record<
	Exclude<SupportedLanguage, "zh_CN">,
	() => Promise<Translation>
> = {
	zh_TW: () => import("./languages/zh_TW").then((module) => module.zh_TW),
	en: () => import("./languages/en").then((module) => module.en),
	ja: () => import("./languages/ja").then((module) => module.ja),
	ko: () => import("./languages/ko").then((module) => module.ko),
	es: () => import("./languages/es").then((module) => module.es),
	th: () => import("./languages/th").then((module) => module.th),
	vi: () => import("./languages/vi").then((module) => module.vi),
	tr: () => import("./languages/tr").then((module) => module.tr),
	id: () => import("./languages/id").then((module) => module.id),
};

const translations = new Map<SupportedLanguage, Translation>([
	["zh_CN", zh_CN],
]);
const pendingTranslations = new Map<SupportedLanguage, Promise<Translation>>();

export function getCurrentLanguage(): SupportedLanguage {
	if (typeof document === "undefined") {
		return DEFAULT_LOCALE;
	}
	return getLocaleFromHtmlLang(document.documentElement.lang);
}

export const language: Writable<SupportedLanguage> =
	writable<SupportedLanguage>(DEFAULT_LOCALE);
export const languageLoading: Writable<boolean> = writable(false);

async function loadTranslation(lang: SupportedLanguage): Promise<Translation> {
	const cached = translations.get(lang);
	if (cached) return cached;

	const pending = pendingTranslations.get(lang);
	if (pending) return pending;

	const loader =
		translationLoaders[lang as Exclude<SupportedLanguage, "zh_CN">];
	const request = loader()
		.then((translation) => {
			translations.set(lang, translation);
			return translation;
		})
		.finally(() => {
			pendingTranslations.delete(lang);
		});
	pendingTranslations.set(lang, request);
	return request;
}

export function translate(
	key: I18nKey,
	lang: SupportedLanguage = DEFAULT_LOCALE,
): string {
	return translations.get(lang)?.[key] ?? zh_CN[key];
}

// Automatically sync Svelte client islands with the static page's <html lang>.
if (typeof document !== "undefined") {
	const pageLang = getCurrentLanguage();
	if (pageLang !== DEFAULT_LOCALE) {
		void loadTranslation(pageLang).then(() => {
			language.set(pageLang);
		});
	}
}
