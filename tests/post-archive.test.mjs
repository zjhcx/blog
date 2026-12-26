import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPostArchive } from "../src/utils/post-archive.ts";

function post(slug, tags, category) {
	return { slug, data: { tags, category } };
}

test("archive keeps chronological order and counts each post once per tag", () => {
	const recent = post("recent", ["web", "Astro", "web"], " Blog ");
	const older = post("older", ["web"], "Blog");
	const { tags, categories } = buildPostArchive([recent, older], "未分类");
	assert.deepEqual(tags, [
		{ name: "Astro", count: 1, posts: [recent] },
		{ name: "web", count: 2, posts: [recent, older] },
	]);
	assert.deepEqual(categories, [
		{ name: "Blog", slug: "Blog", count: 2, posts: [recent, older] },
	]);
});

test("empty categories share a localized label and a stable route", () => {
	const posts = [
		post("a", [], null),
		post("b", [], "  "),
		post("c", [], ""),
		post("d", [], "未分類"),
		post("e", [], "uncategorized"),
	];
	const { tags, categories } = buildPostArchive(posts, "未分類");
	assert.deepEqual(tags, []);
	assert.deepEqual(categories, [
		{ name: "未分類", slug: "uncategorized", count: 5, posts },
	]);
	assert.deepEqual(buildPostArchive([], "未分類").categories, []);
});

test("tag and category names can match object properties", () => {
	const entry = post("example", ["__proto__", "constructor"], "toString");
	const { tags, categories } = buildPostArchive([entry], "Uncategorized");
	assert.equal(tags.length, 2);
	for (const group of [...tags, ...categories]) {
		assert.equal(group.count, 1);
		assert.deepEqual(group.posts, [entry]);
	}
	assert.equal(categories[0].slug, "toString");
});
