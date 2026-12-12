import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);

test("npm and pnpm locks contain no vulnerable KaTeX or serializer versions", () => {
	const lock = JSON.parse(
		fs.readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"),
	);
	for (const [name, entry] of Object.entries(lock.packages)) {
		if (name.endsWith("/katex") && !name.endsWith("/@types/katex")) {
			assert.equal(entry.version, "0.18.10", name);
		}
		if (name.endsWith("/serialize-javascript")) {
			assert.equal(entry.version, "7.1.4", name);
		}
	}

	const pnpmLock = fs.readFileSync(
		new URL("../pnpm-lock.yaml", import.meta.url),
		"utf8",
	);
	const katexMatches = [...pnpmLock.matchAll(/^ {2}'?katex@([^(':\s]+)/gm)].map(
		(m) => m[1],
	);
	const serializerMatches = [
		...pnpmLock.matchAll(/^ {2}'?serialize-javascript@([^(':\s]+)/gm),
	].map((m) => m[1]);
	assert.ok(katexMatches.length > 0);
	assert.ok(serializerMatches.length > 0);
	for (const version of katexMatches) assert.equal(version, "0.18.10");
	for (const version of serializerMatches) assert.equal(version, "7.1.4");
});

test("math integrations resolve safe KaTeX and retain rendering/trust checks", () => {
	const remarkMathRequire = createRequire(require.resolve("remark-math"));
	const mathIntegrations = [
		createRequire(require.resolve("rehype-katex")),
		createRequire(remarkMathRequire.resolve("micromark-extension-math")),
	];
	for (const localRequire of mathIntegrations) {
		const katex = localRequire("katex");
		assert.equal(katex.version, "0.18.10");
		for (const displayMode of [false, true]) {
			assert.match(
				katex.renderToString("\\frac{a}{b} + x^2", { displayMode }),
				/katex/,
			);
		}
		assert.throws(() => katex.renderToString("\\invalidcommand"));
		assert.doesNotMatch(
			katex.renderToString("\\href{javascript:alert(1)}{x}", { trust: false }),
			/href="javascript:/,
		);
	}
});

test("updated serializer preserves supported values and escapes HTML", () => {
	let localRequire = require;
	for (const dependency of [
		"@swup/astro",
		"@swup/parallel-plugin",
		"@swup/plugin",
		"microbundle",
		"rollup-plugin-terser",
	]) {
		localRequire = createRequire(localRequire.resolve(dependency));
	}
	const serialize = localRequire("serialize-javascript");
	const source = serialize({
		date: new Date(0),
		pattern: /abc/gi,
		fn: () => 1,
		text: "</script>",
	});
	assert.doesNotMatch(source, /<\/script>/);
	const value = vm.runInNewContext(`(${source})`);
	assert.equal(value.date.getTime(), 0);
	assert.equal(value.pattern.source, "abc");
	assert.equal(value.fn(), 1);
	assert.equal(value.text, "</script>");
});

test("Stylus retains wildcard imports with the updated glob API", () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "blog-dependency-test-"));
	try {
		fs.mkdirSync(path.join(root, "parts"));
		fs.writeFileSync(path.join(root, "parts/a.styl"), "body\n  color red\n");
		const stylus = require("stylus");
		const css = stylus('@import "parts/*"')
			.set("filename", path.join(root, "main.styl"))
			.render();
		assert.match(css, /body\s*\{/);
		assert.match(css, /color: #f00/);
	} finally {
		assert.equal(path.dirname(root), fs.realpathSync(os.tmpdir()));
		assert.ok(path.basename(root).startsWith("blog-dependency-test-"));
		fs.rmSync(root, { recursive: true, force: true });
	}
});
