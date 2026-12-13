import { readFile } from "node:fs/promises";
import path from "node:path";
import { FilesConfig } from "@/config";

export interface OpenListRawEntry {
	name: string;
	parent?: string;
	size?: number;
	is_dir?: boolean;
	modified?: string;
	created?: string;
	sign?: string;
	thumb?: string;
	type?: number;
	raw_url?: string;
	provider?: string;
}

export interface OpenListDirectoryData {
	content?: OpenListRawEntry[] | null;
	total?: number;
	readme?: string;
	header?: string;
	provider?: string;
}

export interface OpenListJsonSnapshot {
	directories: Record<string, OpenListDirectoryData>;
}

export interface FilesSnapshotResult {
	snapshot: OpenListJsonSnapshot | null;
	errorMessage: string;
}

let snapshotPromise: Promise<FilesSnapshotResult> | null = null;

function normalizeDirPath(dirPath: string): string {
	const cleaned = dirPath.trim().replace(/\/+/g, "/").replace(/\/+$/g, "");
	if (!cleaned || cleaned === "/") return "/";
	return cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
}

function parseSnapshot(payload: unknown, rootPath: string): OpenListJsonSnapshot {
	const normalizedRoot = normalizeDirPath(rootPath);
	if (!payload || typeof payload !== "object") {
		return { directories: {} };
	}

	const record = payload as Record<string, unknown>;

	// Support `{ directories: { "/": { content: [...] }, "/sub": { content: [...] } } }`
	if (record.directories && typeof record.directories === "object" && !Array.isArray(record.directories)) {
		const directories: Record<string, OpenListDirectoryData> = {};
		for (const [dirKey, dirVal] of Object.entries(record.directories as Record<string, unknown>)) {
			if (dirVal && typeof dirVal === "object") {
				directories[normalizeDirPath(dirKey)] = dirVal as OpenListDirectoryData;
			}
		}
		return { directories };
	}

	// Support direct OpenList `/api/fs/list` response `{ code: 200, data: { content: [...], total: ... } }`
	if (record.data && typeof record.data === "object" && !Array.isArray(record.data)) {
		return {
			directories: {
				[normalizedRoot]: record.data as OpenListDirectoryData,
			},
		};
	}

	// Support `{ content: [...], total: ... }`
	if ("content" in record) {
		return {
			directories: {
				[normalizedRoot]: record as OpenListDirectoryData,
			},
		};
	}

	// Support `{ files: [...] }` or raw array `[...]`
	if (Array.isArray(payload)) {
		return {
			directories: {
				[normalizedRoot]: {
					content: payload as OpenListRawEntry[],
					total: payload.length,
				},
			},
		};
	}

	return { directories: {} };
}

async function readFilesSnapshot(): Promise<FilesSnapshotResult> {
	const jsonPath = FilesConfig.jsonPath || "src/data/files.json";
	const rootPath = FilesConfig.rootPath || "/";
	try {
		const raw = await readFile(path.resolve(process.cwd(), jsonPath), "utf-8");
		if (!raw.trim()) {
			return { snapshot: { directories: {} }, errorMessage: "" };
		}
		const parsed: unknown = JSON.parse(raw);
		return {
			snapshot: parseSnapshot(parsed, rootPath),
			errorMessage: "",
		};
	} catch (error) {
		return {
			snapshot: { directories: {} },
			errorMessage: error instanceof Error ? error.message : String(error),
		};
	}
}

export async function getFilesInitialSnapshot(): Promise<FilesSnapshotResult> {
	if (!FilesConfig.enable || (FilesConfig.source ?? "api") !== "json") {
		return { snapshot: null, errorMessage: "" };
	}
	if (import.meta.env.DEV) {
		return readFilesSnapshot();
	}
	snapshotPromise ??= readFilesSnapshot();
	return snapshotPromise;
}
