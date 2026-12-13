<script lang="ts">
import { onMount } from "svelte";
import { language, translate } from "@/i18n/client";
import I18nKey from "@/i18n/i18nKey";
import type {
	OpenListDirectoryData,
	OpenListJsonSnapshot,
	OpenListRawEntry,
} from "@/utils/files";
import Icon from "@/utils/iconify-offline";

type SortField = "modifiedAt" | "name" | "size" | "type" | "createdAt";
type SortOrder = "asc" | "desc";
type EntryCategory =
	| "folder"
	| "image"
	| "video"
	| "audio"
	| "document"
	| "other";

interface BrowserItem {
	key: string;
	name: string;
	fullPath: string;
	parentPath: string;
	isDir: boolean;
	size: number;
	category: EntryCategory;
	extension: string;
	rawType: number;
	modifiedAt?: string;
	createdAt?: string;
	sign?: string;
	thumb?: string;
	rawUrl?: string;
	provider?: string;
}

interface OpenListEnvelope<T> {
	code: number;
	message?: string;
	data: T | null;
}

interface OpenListMeData {
	base_path?: string;
}

interface OpenListSearchData {
	content?: OpenListRawEntry[] | null;
	total?: number;
}

interface OpenListGetData extends OpenListRawEntry {
	readme?: string;
	header?: string;
}

export let enabled = true;
export let source: "json" | "api" = "api";
export let apiBaseUrl = "https://ol.zcx.app";
export let rootPath = "/";
export let perPage = 50;
export let initialSnapshot: OpenListJsonSnapshot | null = null;
export let initialError = "";

const IMAGE_EXTENSIONS = new Set([
	"png",
	"jpg",
	"jpeg",
	"gif",
	"webp",
	"avif",
	"svg",
	"bmp",
	"ico",
	"tif",
	"tiff",
]);
const VIDEO_EXTENSIONS = new Set([
	"mp4",
	"mkv",
	"webm",
	"mov",
	"avi",
	"flv",
	"m4v",
	"ts",
]);
const AUDIO_EXTENSIONS = new Set([
	"mp3",
	"flac",
	"wav",
	"ogg",
	"m4a",
	"aac",
	"opus",
	"wma",
]);
const DOCUMENT_EXTENSIONS = new Set([
	"pdf",
	"md",
	"mdx",
	"txt",
	"rtf",
	"doc",
	"docx",
	"xls",
	"xlsx",
	"ppt",
	"pptx",
	"csv",
	"json",
	"yaml",
	"yml",
	"toml",
	"xml",
	"html",
	"css",
	"js",
	"mjs",
	"cjs",
	"jsx",
	"tsx",
	"go",
	"rs",
	"py",
	"c",
	"cc",
	"cpp",
	"h",
	"hpp",
	"java",
	"sh",
	"log",
]);

const sortOptions: { value: SortField; labelKey: I18nKey }[] = [
	{ value: "modifiedAt", labelKey: I18nKey.filesModifiedAt },
	{ value: "name", labelKey: I18nKey.filesName },
	{ value: "size", labelKey: I18nKey.filesSize },
	{ value: "type", labelKey: I18nKey.filesType },
	{ value: "createdAt", labelKey: I18nKey.filesCreatedAt },
];

const typeOptions: { value: "" | EntryCategory; labelKey: I18nKey }[] = [
	{ value: "", labelKey: I18nKey.filesAllTypes },
	{ value: "folder", labelKey: I18nKey.filesFolder },
	{ value: "image", labelKey: I18nKey.filesTypeImage },
	{ value: "video", labelKey: I18nKey.filesTypeVideo },
	{ value: "audio", labelKey: I18nKey.filesTypeAudio },
	{ value: "document", labelKey: I18nKey.filesTypeDocument },
	{ value: "other", labelKey: I18nKey.filesTypeOther },
];

function normalizeApiPath(rawPath: string): string {
	const cleaned = rawPath.trim().replace(/\/+/g, "/").replace(/\/+$/g, "");
	if (!cleaned || cleaned === "/") return "/";
	return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
}

function joinApiPath(parentPath: string, childName: string): string {
	const base = normalizeApiPath(parentPath);
	const child = childName.trim().replace(/^\/+|\/+$/g, "");
	if (!child) return base;
	return base === "/" ? `/${child}` : `${base}/${child}`;
}

function encodeApiPath(fullPath: string): string {
	return normalizeApiPath(fullPath)
		.split("/")
		.map((segment) => encodeURIComponent(segment))
		.join("/");
}

function normalizeBaseUrl(rawUrl: string): string {
	let base = rawUrl.trim().replace(/\/+$/g, "");
	base = base.replace(
		/\/api(?:\/(?:fs(?:\/(?:list|get|search))?|files))?$/i,
		"",
	);
	if (base && !/^https?:\/\//i.test(base) && !base.startsWith("/")) {
		base = `https://${base}`;
	}
	return base;
}

function getExtension(name: string, isDir: boolean): string {
	if (isDir) return "";
	const dotIndex = name.lastIndexOf(".");
	if (dotIndex <= 0 || dotIndex === name.length - 1) return "";
	return name.slice(dotIndex + 1).toLowerCase();
}

function classifyEntry(raw: OpenListRawEntry): {
	isDir: boolean;
	category: EntryCategory;
	extension: string;
} {
	const isDir = Boolean(raw.is_dir || raw.type === 1);
	const extension = getExtension(raw.name, isDir);
	if (isDir) {
		return { isDir: true, category: "folder", extension: "" };
	}
	if (raw.type === 5 || IMAGE_EXTENSIONS.has(extension)) {
		return { isDir: false, category: "image", extension };
	}
	if (raw.type === 2 || VIDEO_EXTENSIONS.has(extension)) {
		return { isDir: false, category: "video", extension };
	}
	if (raw.type === 3 || AUDIO_EXTENSIONS.has(extension)) {
		return { isDir: false, category: "audio", extension };
	}
	if (raw.type === 4 || DOCUMENT_EXTENSIONS.has(extension)) {
		return { isDir: false, category: "document", extension };
	}
	return { isDir: false, category: "other", extension };
}

function sanitizePlainHeader(rawHeader?: string): string {
	if (!rawHeader) return "";
	return rawHeader
		.replace(/<[^>]*>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

const normalizedRoot = normalizeApiPath(rootPath || "/");
$: normalizedBaseUrl = normalizeBaseUrl(apiBaseUrl);
$: pageSize = Math.max(1, Number(perPage) || 50);

let currentApiPath = normalizedRoot;
let directoryItems: BrowserItem[] = [];
let searchResultItems: BrowserItem[] | null = null;
let dirHeader = "";
let dirProvider = "";
let offset = 0;
let query = "";
let typeFilter: "" | EntryCategory = "";
let sort: SortField = "modifiedAt";
let order: SortOrder = "desc";
let isLoading = true;
let errorMessage = initialError;
let selectedFile: BrowserItem | null = null;
let isDetailLoading = false;
let detailError = "";
let initialized = false;
let userBasePath: string | null = null;
let userBasePathPromise: Promise<string> | null = null;
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let requestController: AbortController | null = null;
let detailController: AbortController | null = null;

function getText(key: I18nKey, langCode = $language): string {
	return translate(key, langCode);
}

function stripUserBasePath(parentPath: string, basePath: string): string {
	const normParent = normalizeApiPath(parentPath);
	const normBase = normalizeApiPath(basePath);
	if (!normBase || normBase === "/") return normParent;
	if (normParent === normBase) return "/";
	if (normParent.startsWith(`${normBase}/`)) {
		return normParent.slice(normBase.length) || "/";
	}
	return normParent;
}

async function resolveUserBasePath(): Promise<string> {
	if (source !== "api" || !normalizedBaseUrl) return "/";
	if (userBasePath !== null) return userBasePath;
	if (!userBasePathPromise) {
		userBasePathPromise = (async () => {
			try {
				const response = await fetch(`${normalizedBaseUrl}/api/me`, {
					method: "GET",
					headers: { Accept: "application/json" },
				});
				if (!response.ok) return "/";
				const payload =
					(await response.json()) as OpenListEnvelope<OpenListMeData>;
				if (payload.code === 200 && payload.data?.base_path) {
					userBasePath = normalizeApiPath(payload.data.base_path);
					return userBasePath;
				}
			} catch {
				// Ignore and fall back to "/"
			}
			userBasePath = "/";
			return "/";
		})();
	}
	return userBasePathPromise;
}

function toBrowserItem(
	raw: OpenListRawEntry,
	parentDir: string,
	inheritedProvider = "",
): BrowserItem {
	const normParent = normalizeApiPath(parentDir);
	const fullPath = joinApiPath(normParent, raw.name);
	const { isDir, category, extension } = classifyEntry(raw);
	return {
		key: `${isDir ? "dir" : "file"}:${fullPath}`,
		name: raw.name,
		fullPath,
		parentPath: normParent,
		isDir,
		size: Number.isFinite(raw.size) ? Number(raw.size) : 0,
		category,
		extension,
		rawType: typeof raw.type === "number" ? raw.type : 0,
		modifiedAt: raw.modified,
		createdAt: raw.created,
		sign: raw.sign,
		thumb: raw.thumb,
		rawUrl: raw.raw_url,
		provider:
			raw.provider && raw.provider !== "unknown"
				? raw.provider
				: inheritedProvider && inheritedProvider !== "unknown"
					? inheritedProvider
					: "",
	};
}

function buildFallbackDownloadUrl(item: BrowserItem): string {
	if (item.rawUrl) return item.rawUrl;
	if (!normalizedBaseUrl) return "";
	const base =
		userBasePath && userBasePath !== "/"
			? joinApiPath(userBasePath, item.fullPath)
			: item.fullPath;
	const encoded = encodeApiPath(base);
	const signQuery = item.sign ? `?sign=${encodeURIComponent(item.sign)}` : "";
	return `${normalizedBaseUrl}/d${encoded}${signQuery}`;
}

function buildOpenListWebUrl(item: BrowserItem): string {
	if (item.rawUrl) return item.rawUrl;
	return buildFallbackDownloadUrl(item);
}

function loadFromJsonSnapshot(targetPath: string): void {
	const normTarget = normalizeApiPath(targetPath);
	const dirData: OpenListDirectoryData | undefined =
		initialSnapshot?.directories?.[normTarget];
	const rawList = Array.isArray(dirData?.content) ? dirData.content : [];
	dirHeader = sanitizePlainHeader(dirData?.header);
	dirProvider =
		dirData?.provider && dirData.provider !== "unknown" ? dirData.provider : "";
	directoryItems = rawList.map((raw) =>
		toBrowserItem(raw, normTarget, dirProvider),
	);
	searchResultItems = null;
	offset = 0;
	errorMessage = initialError;
	isLoading = false;
}

function searchInJsonSnapshot(keyword: string): void {
	const lower = keyword.toLowerCase();
	const prefix = currentApiPath === "/" ? "/" : `${currentApiPath}/`;
	const matched: BrowserItem[] = [];
	const directories = initialSnapshot?.directories ?? {};
	for (const [dirPath, dirData] of Object.entries(directories)) {
		const normDir = normalizeApiPath(dirPath);
		if (
			currentApiPath !== "/" &&
			normDir !== currentApiPath &&
			!normDir.startsWith(prefix)
		) {
			continue;
		}
		const content = Array.isArray(dirData?.content) ? dirData.content : [];
		for (const raw of content) {
			if (raw.name?.toLowerCase().includes(lower)) {
				matched.push(
					toBrowserItem(raw, normDir, dirData?.provider || ""),
				);
			}
		}
	}
	searchResultItems = matched;
	offset = 0;
	isLoading = false;
}

async function fetchDirectory(targetPath = currentApiPath): Promise<void> {
	if (!initialized || !enabled) return;
	const normTarget = normalizeApiPath(targetPath);
	currentApiPath = normTarget;

	detailController?.abort();
	detailController = null;
	isDetailLoading = false;
	detailError = "";

	if (source === "json") {
		loadFromJsonSnapshot(normTarget);
		if (
			selectedFile &&
			!directoryItems.some((item) => item.fullPath === selectedFile?.fullPath)
		) {
			selectedFile = null;
		}
		return;
	}

	requestController?.abort();
	const controller = new AbortController();
	requestController = controller;
	isLoading = true;
	errorMessage = "";
	searchResultItems = null;

	try {
		void resolveUserBasePath();
		const response = await fetch(`${normalizedBaseUrl}/api/fs/list`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json",
			},
			body: JSON.stringify({
				path: normTarget,
				password: "",
				page: 1,
				per_page: 0,
				refresh: false,
			}),
			signal: controller.signal,
		});

		if (!response.ok) {
			throw new Error(`${response.status} ${response.statusText}`);
		}

		const payload =
			(await response.json()) as OpenListEnvelope<OpenListDirectoryData>;
		if (!initialized || controller.signal.aborted) return;

		if (payload.code !== 200) {
			throw new Error(payload.message || `OpenList error (${payload.code})`);
		}

		const data = payload.data;
		const content = Array.isArray(data?.content) ? data.content : [];
		dirHeader = sanitizePlainHeader(data?.header);
		dirProvider =
			data?.provider && data.provider !== "unknown" ? data.provider : "";
		directoryItems = content.map((raw) =>
			toBrowserItem(raw, normTarget, dirProvider),
		);
		offset = 0;

		if (
			selectedFile &&
			!directoryItems.some((item) => item.fullPath === selectedFile?.fullPath)
		) {
			selectedFile = null;
		}
	} catch (error) {
		if (error instanceof DOMException && error.name === "AbortError") {
			return;
		}
		errorMessage = error instanceof Error ? error.message : String(error);
		directoryItems = [];
	} finally {
		if (requestController === controller) {
			requestController = null;
			isLoading = false;
		}
	}
}

async function performSearch(rawKeyword: string): Promise<void> {
	if (!initialized || !enabled) return;
	const keyword = rawKeyword.trim();
	if (!keyword) {
		searchResultItems = null;
		offset = 0;
		if (directoryItems.length === 0 && !errorMessage) {
			await fetchDirectory(currentApiPath);
		}
		return;
	}

	if (source === "json") {
		searchInJsonSnapshot(keyword);
		return;
	}

	requestController?.abort();
	const controller = new AbortController();
	requestController = controller;
	isLoading = true;
	errorMessage = "";

	try {
		const basePath = await resolveUserBasePath();
		const response = await fetch(`${normalizedBaseUrl}/api/fs/search`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json",
			},
			body: JSON.stringify({
				parent: currentApiPath,
				keywords: keyword,
				scope: 0,
				page: 1,
				per_page: 100,
				password: "",
			}),
			signal: controller.signal,
		});

		if (!response.ok) {
			throw new Error(`${response.status} ${response.statusText}`);
		}

		const payload =
			(await response.json()) as OpenListEnvelope<OpenListSearchData>;
		if (!initialized || controller.signal.aborted) return;

		if (payload.code === 200) {
			const content = Array.isArray(payload.data?.content)
				? payload.data.content
				: [];
			searchResultItems = content.map((raw) => {
				const relativeParent = raw.parent
					? stripUserBasePath(raw.parent, basePath)
					: currentApiPath;
				return toBrowserItem(raw, relativeParent);
			});
		} else {
			// Fallback to local filtering when OpenList search index is not enabled
			const lower = keyword.toLowerCase();
			searchResultItems = directoryItems.filter((item) =>
				item.name.toLowerCase().includes(lower),
			);
		}
		offset = 0;
	} catch (error) {
		if (error instanceof DOMException && error.name === "AbortError") {
			return;
		}
		// Fallback to local directory filtering on transient search failure if directory is loaded
		if (directoryItems.length > 0) {
			const lower = keyword.toLowerCase();
			searchResultItems = directoryItems.filter((item) =>
				item.name.toLowerCase().includes(lower),
			);
			offset = 0;
		} else {
			errorMessage = error instanceof Error ? error.message : String(error);
		}
	} finally {
		if (requestController === controller) {
			requestController = null;
			isLoading = false;
		}
	}
}

async function selectFile(item: BrowserItem): Promise<void> {
	if (!initialized) return;
	detailController?.abort();
	selectedFile = item;
	detailError = "";

	if (source === "json" || item.rawUrl) {
		isDetailLoading = false;
		return;
	}

	const controller = new AbortController();
	detailController = controller;
	isDetailLoading = true;

	try {
		const response = await fetch(`${normalizedBaseUrl}/api/fs/get`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json",
			},
			body: JSON.stringify({
				path: item.fullPath,
				password: "",
			}),
			signal: controller.signal,
		});

		if (!response.ok) {
			throw new Error(`${response.status} ${response.statusText}`);
		}

		const payload =
			(await response.json()) as OpenListEnvelope<OpenListGetData>;
		if (
			!initialized ||
			controller.signal.aborted ||
			selectedFile?.fullPath !== item.fullPath
		) {
			return;
		}

		if (payload.code !== 200 || !payload.data) {
			throw new Error(payload.message || `OpenList error (${payload.code})`);
		}

		const detail = payload.data;
		const updated: BrowserItem = {
			...item,
			size: Number.isFinite(detail.size) ? Number(detail.size) : item.size,
			modifiedAt: detail.modified || item.modifiedAt,
			createdAt: detail.created || item.createdAt,
			sign: detail.sign || item.sign,
			thumb: detail.thumb || item.thumb,
			rawUrl: detail.raw_url || item.rawUrl,
			provider:
				detail.provider && detail.provider !== "unknown"
					? detail.provider
					: item.provider,
		};
		selectedFile = updated;

		// Cache fetched detail on the list entry so re-selecting doesn't re-request
		directoryItems = directoryItems.map((entry) =>
			entry.fullPath === updated.fullPath ? updated : entry,
		);
		if (searchResultItems) {
			searchResultItems = searchResultItems.map((entry) =>
				entry.fullPath === updated.fullPath ? updated : entry,
			);
		}
	} catch (error) {
		if (
			!initialized ||
			controller.signal.aborted ||
			selectedFile?.fullPath !== item.fullPath
		) {
			return;
		}
		detailError = error instanceof Error ? error.message : String(error);
	} finally {
		if (detailController === controller) {
			detailController = null;
			isDetailLoading = false;
		}
	}
}

function scheduleSearch(): void {
	if (!initialized || !enabled) return;
	if (searchTimer) clearTimeout(searchTimer);
	searchTimer = setTimeout(() => {
		void performSearch(query);
	}, 250);
}

function handleRefresh(): void {
	if (query.trim()) {
		void performSearch(query);
	} else {
		void fetchDirectory(currentApiPath);
	}
}

function handleFilterOrSortChange(): void {
	offset = 0;
}

function toggleOrder(): void {
	order = order === "desc" ? "asc" : "desc";
	offset = 0;
}

function openFolder(targetPath: string): void {
	if (searchTimer) clearTimeout(searchTimer);
	query = "";
	searchResultItems = null;
	selectedFile = null;
	void fetchDirectory(targetPath);
}

function openRoot(): void {
	openFolder(normalizedRoot);
}

function getRelativeSegments(fullDirPath: string): string[] {
	const normDir = normalizeApiPath(fullDirPath);
	if (normDir === normalizedRoot) return [];
	if (normalizedRoot === "/") {
		return normDir.split("/").filter(Boolean);
	}
	if (normDir.startsWith(`${normalizedRoot}/`)) {
		return normDir
			.slice(normalizedRoot.length + 1)
			.split("/")
			.filter(Boolean);
	}
	return normDir.split("/").filter(Boolean);
}

function openBreadcrumb(index: number): void {
	const segments = getRelativeSegments(currentApiPath).slice(0, index + 1);
	const nextPath =
		normalizedRoot === "/"
			? `/${segments.join("/")}`
			: `${normalizedRoot}/${segments.join("/")}`;
	openFolder(nextPath);
}

function parseTimestamp(value?: string): number {
	if (!value) return 0;
	const ms = Date.parse(value);
	return Number.isFinite(ms) ? ms : 0;
}

function compareItems(
	a: BrowserItem,
	b: BrowserItem,
	sortBy: SortField,
	sortDir: SortOrder,
): number {
	// Keep folders grouped at top when browsing directories
	if (a.isDir !== b.isDir) {
		return a.isDir ? -1 : 1;
	}

	let cmp = 0;
	switch (sortBy) {
		case "name":
			cmp = a.name.localeCompare(b.name, undefined, {
				numeric: true,
				sensitivity: "base",
			});
			break;
		case "size":
			cmp = a.size - b.size;
			break;
		case "type":
			cmp = (a.extension || a.category).localeCompare(
				b.extension || b.category,
			);
			break;
		case "createdAt":
			cmp = parseTimestamp(a.createdAt) - parseTimestamp(b.createdAt);
			break;
		case "modifiedAt":
		default:
			cmp = parseTimestamp(a.modifiedAt) - parseTimestamp(b.modifiedAt);
			break;
	}

	if (cmp === 0) {
		cmp = a.name.localeCompare(b.name, undefined, {
			numeric: true,
			sensitivity: "base",
		});
	}
	return sortDir === "asc" ? cmp : -cmp;
}

function formatSize(size?: number): string {
	if (!Number.isFinite(size) || Number(size) < 0) return "-";
	const units = ["B", "KB", "MB", "GB", "TB"];
	let value = Number(size);
	let unitIndex = 0;
	while (value >= 1024 && unitIndex < units.length - 1) {
		value /= 1024;
		unitIndex += 1;
	}
	return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDate(value?: string, langCode = $language): string {
	if (!value) return "-";
	const date = new Date(value);
	if (Number.isNaN(date.getTime()) || date.getFullYear() <= 1970) return "-";
	return new Intl.DateTimeFormat(langCode.replace("_", "-"), {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
	}).format(date);
}

function getCategoryLabelKey(category: EntryCategory): I18nKey {
	switch (category) {
		case "folder":
			return I18nKey.filesFolder;
		case "image":
			return I18nKey.filesTypeImage;
		case "video":
			return I18nKey.filesTypeVideo;
		case "audio":
			return I18nKey.filesTypeAudio;
		case "document":
			return I18nKey.filesTypeDocument;
		default:
			return I18nKey.filesTypeOther;
	}
}

function formatItemType(item: BrowserItem, langCode = $language): string {
	const categoryText = getText(getCategoryLabelKey(item.category), langCode);
	if (item.isDir || !item.extension) return categoryText;
	return `${categoryText} · ${item.extension.toUpperCase()}`;
}

function getFileIcon(item: BrowserItem): string {
	if (item.isDir) return "material-symbols:folder-outline-rounded";
	if (item.category === "image")
		return "material-symbols:image-outline-rounded";
	if (item.category === "video")
		return "material-symbols:movie-outline-rounded";
	if (item.category === "audio")
		return "material-symbols:audio-file-outline-rounded";
	if (item.extension === "pdf")
		return "material-symbols:picture-as-pdf-outline-rounded";
	return "material-symbols:draft-outline-rounded";
}

function getPreviewImageUrl(item: BrowserItem | null): string {
	if (!item || item.category !== "image") return "";
	if (item.rawUrl) return item.rawUrl;
	if (item.thumb) return item.thumb;
	return "";
}

onMount(() => {
	initialized = true;
	if (enabled) {
		void fetchDirectory(currentApiPath);
	} else {
		isLoading = false;
	}
	return () => {
		initialized = false;
		if (searchTimer) clearTimeout(searchTimer);
		requestController?.abort();
		detailController?.abort();
	};
});

$: activeItems =
	searchResultItems !== null ? searchResultItems : directoryItems;
$: filteredSortedItems = activeItems
	.filter((item) => !typeFilter || item.category === typeFilter)
	.slice()
	.sort((a, b) => compareItems(a, b, sort, order));
$: total = filteredSortedItems.length;
$: pagedEntries = filteredSortedItems.slice(offset, offset + pageSize);
$: pathSegments = getRelativeSegments(currentApiPath);
$: isSearching = searchResultItems !== null && query.trim().length > 0;
$: canPrevious = offset > 0;
$: canNext = offset + pageSize < total;
$: pageStart = total === 0 ? 0 : offset + 1;
$: pageEnd = Math.min(offset + pageSize, total);
$: selectedPreviewUrl = getPreviewImageUrl(selectedFile);
$: selectedOpenUrl = selectedFile ? buildOpenListWebUrl(selectedFile) : "";
</script>

<div class="files-page">
	<section class="files-hero card-base">
		<div>
			<h1 class="files-title text-90">{translate(I18nKey.files, $language)}</h1>
			<p class="files-description text-50">{translate(I18nKey.filesDescription, $language)}</p>
		</div>
		<button class="btn-plain files-icon-button" type="button" aria-label={translate(I18nKey.filesRefresh, $language)} on:click={handleRefresh}>
			<Icon icon="material-symbols:refresh-rounded" />
		</button>
	</section>

	<section class="files-toolbar card-base">
		<label class="files-search">
			<Icon icon="material-symbols:search-rounded" />
			<input
				bind:value={query}
				placeholder={translate(I18nKey.filesSearch, $language)}
				aria-label={translate(I18nKey.filesSearch, $language)}
				on:input={scheduleSearch}
			/>
		</label>

		<select
			bind:value={typeFilter}
			on:change={handleFilterOrSortChange}
			aria-label={translate(I18nKey.filesType, $language)}
		>
			{#each typeOptions as option}
				<option value={option.value}>{translate(option.labelKey, $language)}</option>
			{/each}
		</select>

		<select
			bind:value={sort}
			on:change={handleFilterOrSortChange}
			aria-label={translate(I18nKey.filesSort, $language)}
		>
			{#each sortOptions as item}
				<option value={item.value}>{translate(item.labelKey, $language)}</option>
			{/each}
		</select>

		<button class="btn-plain files-order-button" type="button" on:click={toggleOrder}>
			<Icon icon={order === "desc" ? "material-symbols:south-rounded" : "material-symbols:north-rounded"} />
			<span>{translate(order === "desc" ? I18nKey.filesOrderDesc : I18nKey.filesOrderAsc, $language)}</span>
		</button>
	</section>

	<section class="files-breadcrumb card-base">
		<div class="files-breadcrumb-trail">
			<button class="btn-plain files-crumb" type="button" on:click={openRoot}>
				<Icon icon="material-symbols:home-rounded" />
				<span>{translate(I18nKey.filesRoot, $language)}</span>
			</button>
			{#each pathSegments as segment, index}
				<Icon class="files-crumb-separator" icon="fa6-solid:chevron-right" />
				<button class="btn-plain files-crumb" type="button" on:click={() => openBreadcrumb(index)}>
					{segment}
				</button>
			{/each}
		</div>
		{#if dirHeader && !isSearching}
			<span class="files-dir-header text-50">{dirHeader}</span>
		{/if}
	</section>

	{#if !enabled}
		<section class="files-state card-base text-50">{translate(I18nKey.filesDisabled, $language)}</section>
	{:else if errorMessage}
		<section class="files-state card-base text-50">
			{translate(I18nKey.filesLoadFailed, $language)}{errorMessage}
		</section>
	{:else if isLoading}
		<section class="files-state card-base text-50">
			<Icon icon="material-symbols:progress-activity-rounded" />
			{translate(I18nKey.filesLoading, $language)}
		</section>
	{:else if pagedEntries.length === 0}
		<section class="files-state card-base text-50">{translate(I18nKey.filesEmpty, $language)}</section>
	{:else}
		<section class="files-content">
			<div class="files-list card-base">
				{#each pagedEntries as entry (entry.key)}
					{#if entry.isDir}
						<button class="files-row files-folder-row" type="button" on:click={() => openFolder(entry.fullPath)}>
							<span class="files-row-icon files-folder-icon">
								<Icon icon="material-symbols:folder-outline-rounded" />
							</span>
							<span class="files-row-main">
								<span class="files-row-name text-90">{entry.name}</span>
								<span class="files-row-meta text-50">
									{translate(I18nKey.filesFolder, $language)}
									{#if isSearching}
										· {entry.parentPath}
									{/if}
								</span>
							</span>
							<Icon class="files-row-enter text-30" icon="fa6-solid:chevron-right" />
						</button>
					{:else}
						<button
							class="files-row"
							type="button"
							class:selected={selectedFile?.fullPath === entry.fullPath}
							on:click={() => selectFile(entry)}
						>
							<span class="files-row-icon">
								<Icon icon={getFileIcon(entry)} />
							</span>
							<span class="files-row-main">
								<span class="files-row-name text-90">{entry.name}</span>
								<span class="files-row-meta text-50">
									{formatSize(entry.size)} · {formatItemType(entry, $language)}
									{#if isSearching}
										· {entry.parentPath}
									{/if}
								</span>
							</span>
							<span class="files-row-date text-50">{formatDate(entry.modifiedAt, $language)}</span>
						</button>
					{/if}
				{/each}
			</div>

			<aside class="files-detail card-base">
				{#if selectedFile}
					{#if selectedPreviewUrl}
						<img
							class="files-preview"
							src={selectedPreviewUrl}
							alt={selectedFile.name}
							loading="lazy"
							referrerpolicy="no-referrer"
						/>
					{:else}
						<div class="files-preview-placeholder">
							<Icon icon={getFileIcon(selectedFile)} />
						</div>
					{/if}
					<div class="files-detail-header">
						<h2 class="files-detail-title text-90">{selectedFile.name}</h2>
						{#if selectedOpenUrl && !isDetailLoading}
							<a
								class="btn-plain files-open-link"
								href={selectedOpenUrl}
								target="_blank"
								rel="noopener noreferrer"
							>
								<Icon icon="material-symbols:open-in-new-rounded" />
								<span>{translate(I18nKey.filesOpen, $language)}</span>
							</a>
						{/if}
					</div>
					{#if isDetailLoading}
						<p class="files-detail-loading text-50">{translate(I18nKey.filesLoading, $language)}</p>
					{/if}
					{#if detailError}
						<p class="files-detail-loading text-50">{translate(I18nKey.filesLoadFailed, $language)}{detailError}</p>
					{/if}
					<dl class="files-meta-list">
						<div>
							<dt class="text-50">{translate(I18nKey.filesPath, $language)}</dt>
							<dd class="text-90">{selectedFile.fullPath}</dd>
						</div>
						<div>
							<dt class="text-50">{translate(I18nKey.filesSize, $language)}</dt>
							<dd class="text-90">{formatSize(selectedFile.size)}</dd>
						</div>
						<div>
							<dt class="text-50">{translate(I18nKey.filesType, $language)}</dt>
							<dd class="text-90">{formatItemType(selectedFile, $language)}</dd>
						</div>
						<div>
							<dt class="text-50">{translate(I18nKey.filesModifiedAt, $language)}</dt>
							<dd class="text-90">{formatDate(selectedFile.modifiedAt, $language)}</dd>
						</div>
						<div>
							<dt class="text-50">{translate(I18nKey.filesCreatedAt, $language)}</dt>
							<dd class="text-90">{formatDate(selectedFile.createdAt, $language)}</dd>
						</div>
						{#if selectedFile.provider}
							<div>
								<dt class="text-50">{translate(I18nKey.filesProvider, $language)}</dt>
								<dd class="text-90">{selectedFile.provider}</dd>
							</div>
						{/if}
					</dl>
				{:else}
					<div class="files-detail-empty text-50">
						<Icon icon="material-symbols:info-outline-rounded" />
						{translate(I18nKey.filesDetails, $language)}
					</div>
				{/if}
			</aside>
		</section>
	{/if}

	<section class="files-pagination card-base">
		<div class="text-50">
			{translate(I18nKey.filesTotal, $language)}: {total}
			{#if total > 0}
				<span> · {pageStart}-{pageEnd}</span>
			{/if}
		</div>
		<div class="files-page-actions">
			<button
				class="btn-plain files-page-button"
				type="button"
				disabled={!canPrevious}
				on:click={() => {
					offset = Math.max(0, offset - pageSize);
				}}
			>
				<Icon icon="fa6-solid:chevron-left" />
				<span>{translate(I18nKey.filesPrevious, $language)}</span>
			</button>
			<button
				class="btn-plain files-page-button"
				type="button"
				disabled={!canNext}
				on:click={() => {
					offset = offset + pageSize;
				}}
			>
				<span>{translate(I18nKey.filesNext, $language)}</span>
				<Icon icon="fa6-solid:chevron-right" />
			</button>
		</div>
	</section>
</div>

<style>
	.files-page {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.files-hero,
	.files-toolbar,
	.files-breadcrumb,
	.files-pagination {
		padding: 1rem;
	}

	.files-hero,
	.files-pagination {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.files-title {
		font-size: 1.75rem;
		font-weight: 700;
		line-height: 1.2;
	}

	.files-description {
		margin-top: 0.25rem;
		font-size: 0.9375rem;
	}

	.files-icon-button,
	.files-order-button,
	.files-page-button,
	.files-open-link,
	.files-crumb {
		border-radius: 0.75rem;
	}

	.files-icon-button {
		width: 2.75rem;
		height: 2.75rem;
		flex: 0 0 auto;
	}

	.files-toolbar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(8rem, auto) minmax(8rem, auto) auto;
		gap: 0.75rem;
		align-items: center;
	}

	.files-search {
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		height: 2.75rem;
		padding: 0 0.875rem;
		border-radius: 0.75rem;
		background: rgba(0, 0, 0, 0.04);
	}

	:global(.dark) .files-search {
		background: rgba(255, 255, 255, 0.06);
	}

	.files-search input,
	.files-toolbar select {
		width: 100%;
		border: 0;
		outline: 0;
		background: transparent;
		color: inherit;
		font-size: 0.9375rem;
	}

	.files-toolbar select {
		height: 2.75rem;
		padding: 0 0.875rem;
		border-radius: 0.75rem;
		background: rgba(0, 0, 0, 0.04);
	}

	:global(.dark) .files-toolbar select {
		background: rgba(255, 255, 255, 0.06);
	}

	.files-order-button,
	.files-page-button,
	.files-open-link {
		gap: 0.375rem;
		height: 2.75rem;
		padding: 0 0.875rem;
		white-space: nowrap;
	}

	.files-breadcrumb {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		overflow-x: auto;
	}

	.files-breadcrumb-trail {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
	}

	.files-dir-header {
		flex: 0 0 auto;
		font-size: 0.8125rem;
		padding: 0.2rem 0.625rem;
		border-radius: 0.5rem;
		background: rgba(0, 0, 0, 0.04);
	}

	:global(.dark) .files-dir-header {
		background: rgba(255, 255, 255, 0.06);
	}

	.files-crumb {
		flex: 0 0 auto;
		gap: 0.375rem;
		height: 2.25rem;
		padding: 0 0.625rem;
	}

	.files-crumb-separator {
		flex: 0 0 auto;
		font-size: 0.65rem;
		opacity: 0.35;
	}

	.files-state {
		min-height: 12rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 2rem;
		text-align: center;
	}

	.files-state :global(svg) {
		font-size: 1.25rem;
	}

	.files-content {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(17rem, 22rem);
		gap: 1rem;
		align-items: start;
	}

	.files-list {
		padding: 0.5rem;
	}

	.files-row {
		width: 100%;
		min-height: 4.25rem;
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) auto;
		gap: 0.75rem;
		align-items: center;
		padding: 0.625rem;
		border: 0;
		border-radius: 0.75rem;
		background: transparent;
		text-align: left;
		cursor: pointer;
		transition: background 150ms ease, color 150ms ease;
	}

	.files-row:hover,
	.files-row.selected {
		background: rgba(0, 0, 0, 0.05);
	}

	:global(.dark) .files-row:hover,
	:global(.dark) .files-row.selected {
		background: rgba(255, 255, 255, 0.07);
	}

	.files-row-icon {
		width: 2.75rem;
		height: 2.75rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.75rem;
		background: rgba(0, 0, 0, 0.04);
		font-size: 1.45rem;
		color: var(--primary);
	}

	:global(.dark) .files-row-icon {
		background: rgba(255, 255, 255, 0.06);
	}

	.files-folder-icon {
		color: oklch(0.72 0.14 85);
	}

	.files-row-main {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.files-row-name,
	.files-row-meta {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.files-row-name {
		font-weight: 700;
	}

	.files-row-meta,
	.files-row-date {
		font-size: 0.8125rem;
	}

	.files-row-date {
		white-space: nowrap;
	}

	.files-row-enter {
		justify-self: end;
	}

	.files-detail {
		position: sticky;
		top: 5.5rem;
		padding: 1rem;
	}

	.files-preview,
	.files-preview-placeholder {
		width: 100%;
		aspect-ratio: 16 / 10;
		border-radius: 0.75rem;
		background: rgba(0, 0, 0, 0.04);
		object-fit: cover;
	}

	:global(.dark) .files-preview,
	:global(.dark) .files-preview-placeholder {
		background: rgba(255, 255, 255, 0.06);
	}

	.files-preview-placeholder,
	.files-detail-empty {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.files-preview-placeholder {
		font-size: 3rem;
		color: var(--primary);
	}

	.files-detail-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 1rem;
	}

	.files-detail-title {
		min-width: 0;
		font-size: 1.125rem;
		font-weight: 700;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}

	.files-detail-loading {
		margin-top: 0.75rem;
		font-size: 0.875rem;
	}

	.files-meta-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		margin-top: 1rem;
	}

	.files-meta-list div {
		display: grid;
		grid-template-columns: 6rem minmax(0, 1fr);
		gap: 0.75rem;
		font-size: 0.875rem;
	}

	.files-meta-list dd {
		min-width: 0;
		margin: 0;
		overflow-wrap: anywhere;
	}

	.files-detail-empty {
		min-height: 16rem;
		flex-direction: column;
		gap: 0.5rem;
		font-size: 0.9375rem;
	}

	.files-detail-empty :global(svg) {
		font-size: 2rem;
	}

	.files-page-actions {
		display: flex;
		gap: 0.5rem;
	}

	.files-page-button:disabled {
		opacity: 0.35;
		pointer-events: none;
	}

	@media (max-width: 900px) {
		.files-toolbar {
			grid-template-columns: 1fr 1fr;
		}

		.files-search {
			grid-column: 1 / -1;
		}

		.files-content {
			grid-template-columns: 1fr;
		}

		.files-detail {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.files-hero,
		.files-pagination {
			align-items: stretch;
		}

		.files-pagination {
			flex-direction: column;
		}

		.files-toolbar {
			grid-template-columns: 1fr;
		}

		.files-row {
			grid-template-columns: 2.75rem minmax(0, 1fr);
		}

		.files-row-date,
		.files-row-enter {
			display: none;
		}

		.files-page-actions {
			width: 100%;
		}

		.files-page-button {
			flex: 1 1 0;
		}
	}
</style>
