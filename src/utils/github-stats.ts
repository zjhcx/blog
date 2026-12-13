import { readFile } from "node:fs/promises";
import path from "node:path";
import { fetchWithTimeout } from "./request-utils";

export type GithubContributionDay = {
	date: string;
	level: 0 | 1 | 2 | 3 | 4;
};

export type GithubStatsData = {
	username: string;
	stars: number;
	repos: number;
	followers: number;
	following: number;
	forks: number;
	totalContributions: number;
	contributions: GithubContributionDay[];
};

export type GithubStatsOptions = {
	username: string;
	source?: "api" | "json";
	jsonPath?: string;
	weeks?: number;
};

const statsCache = new Map<string, Promise<GithubStatsData>>();

function emptyStats(username: string): GithubStatsData {
	return {
		username,
		stars: 0,
		repos: 0,
		followers: 0,
		following: 0,
		forks: 0,
		totalContributions: 0,
		contributions: [],
	};
}

function sliceRecentWeeks(
	days: GithubContributionDay[],
	weeks: number,
): GithubContributionDay[] {
	if (days.length === 0) return [];
	const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
	const count = Math.max(1, weeks) * 7;
	return sorted.slice(-count);
}

async function loadFromJson(
	username: string,
	jsonPath: string,
	weeks: number,
): Promise<GithubStatsData | null> {
	try {
		const raw = await readFile(path.resolve(process.cwd(), jsonPath), "utf8");
		const parsed = JSON.parse(raw) as Partial<GithubStatsData>;
		if (!parsed || typeof parsed !== "object") return null;
		const contributions = Array.isArray(parsed.contributions)
			? sliceRecentWeeks(parsed.contributions, weeks)
			: [];
		return {
			username: parsed.username || username,
			stars: Number(parsed.stars) || 0,
			repos: Number(parsed.repos) || 0,
			followers: Number(parsed.followers) || 0,
			following: Number(parsed.following) || 0,
			forks: Number(parsed.forks) || 0,
			totalContributions: Number(parsed.totalContributions) || 0,
			contributions,
		};
	} catch {
		return null;
	}
}

async function loadFromApi(
	username: string,
	weeks: number,
): Promise<GithubStatsData> {
	const apiHeaders: Record<string, string> = {
		Accept: "application/vnd.github+json",
		"User-Agent": "fuwari-blog-build",
	};
	const token = process.env.GITHUB_TOKEN?.trim();
	if (token) {
		apiHeaders.Authorization = `Bearer ${token}`;
	}

	const [userRes, reposRes, contribRes] = await Promise.all([
		fetchWithTimeout(`https://api.github.com/users/${encodeURIComponent(username)}`, {
			headers: apiHeaders,
		}).catch(() => null),
		fetchWithTimeout(
			`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner`,
			{ headers: apiHeaders },
		).catch(() => null),
		fetchWithTimeout(
			`https://github.com/users/${encodeURIComponent(username)}/contributions`,
			{ headers: { "User-Agent": "fuwari-blog-build" } },
		).catch(() => null),
	]);

	const result = emptyStats(username);

	if (userRes?.ok) {
		const user = (await userRes.json()) as {
			public_repos?: number;
			followers?: number;
			following?: number;
		};
		result.repos = Number(user.public_repos) || 0;
		result.followers = Number(user.followers) || 0;
		result.following = Number(user.following) || 0;
	}

	if (reposRes?.ok) {
		const repos = (await reposRes.json()) as Array<{
			stargazers_count?: number;
			forks_count?: number;
		}>;
		if (Array.isArray(repos)) {
			result.stars = repos.reduce(
				(sum, r) => sum + (Number(r.stargazers_count) || 0),
				0,
			);
			result.forks = repos.reduce(
				(sum, r) => sum + (Number(r.forks_count) || 0),
				0,
			);
		}
	}

	if (contribRes?.ok) {
		const html = await contribRes.text();
		const totalMatch = html.match(
			/([\d,]+)\s+contributions?\s+in the last year/i,
		);
		if (totalMatch?.[1]) {
			result.totalContributions = Number(totalMatch[1].replaceAll(",", "")) || 0;
		}
		const days: GithubContributionDay[] = [];
		for (const match of html.matchAll(
			/data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"/g,
		)) {
			days.push({
				date: match[1],
				level: Number(match[2]) as 0 | 1 | 2 | 3 | 4,
			});
		}
		result.contributions = sliceRecentWeeks(days, weeks);
	}

	return result;
}

export function getGithubStats(
	options: GithubStatsOptions,
): Promise<GithubStatsData> {
	const {
		username,
		source = "api",
		jsonPath = "src/data/github-stats.json",
		weeks = 16,
	} = options;
	const cacheKey = `${source}:${username}:${jsonPath}:${weeks}`;
	const compute = async (): Promise<GithubStatsData> => {
		if (source === "json") {
			return (
				(await loadFromJson(username, jsonPath, weeks)) ?? emptyStats(username)
			);
		}
		const apiData = await loadFromApi(username, weeks);
		if (
			apiData.repos === 0 &&
			apiData.stars === 0 &&
			apiData.contributions.length === 0
		) {
			const fallback = await loadFromJson(username, jsonPath, weeks);
			if (fallback) return fallback;
		}
		return apiData;
	};

	if (import.meta.env.DEV) return compute();
	let cached = statsCache.get(cacheKey);
	if (!cached) {
		cached = compute();
		statsCache.set(cacheKey, cached);
	}
	return cached;
}
