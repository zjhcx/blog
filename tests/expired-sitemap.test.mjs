import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
	collectExpiredPostPaths,
	isExpiredSitemapPage,
	resolvePostEntryId,
} from "../src/utils/expired-post-paths.ts";

const ALL_LOCALES = ["zh-tw", "en", "ja", "ko", "es", "th", "vi", "tr", "id"];
const ENABLED_LOCALES = ["zh-tw", "en", "ja", "ko"];

test("resolvePostEntryId matches Astro glob() slugification and custom slug override", () => {
	assert.equal(resolvePostEntryId("4r.ink.md"), "4rink");
	assert.equal(resolvePostEntryId("en/4r.ink.md"), "en/4rink");
	assert.equal(
		resolvePostEntryId("Folder/Hello World.mdx"),
		"folder/hello-world",
	);
	assert.equal(resolvePostEntryId("v1.2/index.md"), "v12");
	assert.equal(resolvePostEntryId("联系方式.md"), "联系方式");
	assert.equal(resolvePostEntryId("4r.ink.md", "custom-4r"), "custom-4r");
});

test("collectExpiredPostPaths excludes slugified, CJK, duplicate-title, custom-slug, and locale-expired posts", (t) => {
	const tmpDir = mkdtempSync(path.join(os.tmpdir(), "expired-sitemap-"));
	t.after(() => rmSync(tmpDir, { recursive: true, force: true }));

	mkdirSync(path.join(tmpDir, "en"), { recursive: true });
	mkdirSync(path.join(tmpDir, "v1.0"), { recursive: true });
	mkdirSync(path.join(tmpDir, ".obsidian"), { recursive: true });

	// 1. Filename with dot -> Astro glob slugifies "4r.ink" to "4rink"
	writeFileSync(
		path.join(tmpDir, "4r.ink.md"),
		"---\ntitle: 关于 4r.ink\npublished: 2026-08-09\nexpired: true\n---\nBody\n",
	);

	// 2. Duplicate title with active post -> gets "-old" suffix
	writeFileSync(
		path.join(tmpDir, "service.md"),
		'---\ntitle: "服务"\npublished: 2026-07-18\nexpired: true\n---\nOld\n',
	);
	writeFileSync(
		path.join(tmpDir, "services.md"),
		'---\ntitle: "服务"\npublished: 2026-12-12\n---\nNew\n',
	);

	// 3. CJK filename
	writeFileSync(
		path.join(tmpDir, "联系方式.md"),
		"---\ntitle: 联系方式\npublished: 2026-07-15\nexpired: true\n---\nContact\n",
	);

	// 4. Nested directory index.md with dot + custom frontmatter slug
	writeFileSync(
		path.join(tmpDir, "v1.0", "index.md"),
		"---\ntitle: Release v1.0\npublished: 2026-01-01\nexpired: true\n---\nV1\n",
	);
	writeFileSync(
		path.join(tmpDir, "legacy.md"),
		"---\ntitle: Legacy\nslug: custom/legacy-post\npublished: 2026-01-01\nexpired: true\n---\nLegacy\n",
	);

	// 5. Active root post with locale-specific expired translation
	writeFileSync(
		path.join(tmpDir, "guide.md"),
		"---\ntitle: Guide\npublished: 2026-10-01\n---\nActive root\n",
	);
	writeFileSync(
		path.join(tmpDir, "en", "guide.md"),
		"---\ntitle: Guide\npublished: 2026-10-01\nexpired: true\n---\nExpired EN translation\n",
	);

	// 6. Draft post with same title as expired post should NOT trigger "-old"
	writeFileSync(
		path.join(tmpDir, "draft-4r.md"),
		"---\ntitle: 关于 4r.ink\npublished: 2026-12-01\ndraft: true\n---\nDraft\n",
	);

	const excluded = collectExpiredPostPaths({
		postsDir: tmpDir,
		base: "/",
		allPrefixedLocales: ALL_LOCALES,
		prefixedLocales: ENABLED_LOCALES,
	});

	assert.ok(excluded.has("/posts/4rink/"));
	assert.ok(excluded.has("/en/posts/4rink/"));
	assert.ok(excluded.has("/zh-tw/posts/4rink/"));
	assert.ok(!excluded.has("/posts/4r.ink/"));

	assert.ok(excluded.has("/posts/service-old/"));
	assert.ok(excluded.has("/ja/posts/service-old/"));
	assert.ok(!excluded.has("/posts/services/"));

	assert.ok(excluded.has("/posts/联系方式/"));
	assert.ok(
		isExpiredSitemapPage(
			"https://zjh.li/posts/%E8%81%94%E7%B3%BB%E6%96%B9%E5%BC%8F/",
			excluded,
		),
	);

	assert.ok(excluded.has("/posts/v10/"));
	assert.ok(excluded.has("/posts/custom/legacy-post/"));

	assert.ok(!excluded.has("/posts/guide/"));
	assert.ok(excluded.has("/en/posts/guide/"));
	assert.ok(!excluded.has("/ja/posts/guide/"));
});

test("real repository src/content/posts excludes all expired posts from sitemap", () => {
	const excluded = collectExpiredPostPaths({
		postsDir: path.resolve("src/content/posts"),
		base: "/",
		allPrefixedLocales: ALL_LOCALES,
		prefixedLocales: ENABLED_LOCALES,
	});

	for (const slug of ["4rink", "service-old", "联系方式"]) {
		assert.ok(
			isExpiredSitemapPage(
				`https://zjh.li/posts/${encodeURIComponent(slug)}/`,
				excluded,
			),
			`Expected /posts/${slug}/ to be excluded`,
		);
		for (const loc of ENABLED_LOCALES) {
			assert.ok(
				isExpiredSitemapPage(
					`https://zjh.li/${loc}/posts/${encodeURIComponent(slug)}/`,
					excluded,
				),
				`Expected /${loc}/posts/${slug}/ to be excluded`,
			);
		}
	}

	for (const activeSlug of ["free-aws", "services"]) {
		assert.ok(
			!isExpiredSitemapPage(`https://zjh.li/posts/${activeSlug}/`, excluded),
			`Expected active post /posts/${activeSlug}/ to remain in sitemap`,
		);
	}
});
