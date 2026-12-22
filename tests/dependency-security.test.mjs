import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const require = createRequire(import.meta.url);

test("npm and pnpm locks contain no vulnerable KaTeX or transitive versions", () => {
	const lock = JSON.parse(
		fs.readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"),
	);
	for (const [name, entry] of Object.entries(lock.packages)) {
		if (name.endsWith("/katex") && !name.endsWith("/@types/katex")) {
			assert.equal(entry.version, "0.19.1", name);
		}
		if (name.endsWith("/css-what")) {
			assert.equal(entry.version, "8.1.0", name);
		}
		if (name.endsWith("/domutils")) {
			assert.equal(entry.version, "4.1.2", name);
		}
		if (name.endsWith("/glob")) {
			assert.equal(entry.version, "14.0.9", name);
		}
		if (name.endsWith("/picomatch")) {
			assert.equal(entry.version, "4.0.7", name);
		}
		assert.equal(name.endsWith("/microbundle"), false, name);
		assert.equal(name.endsWith("/rollup-plugin-terser"), false, name);
	}

	const pnpmLock = fs.readFileSync(
		new URL("../pnpm-lock.yaml", import.meta.url),
		"utf8",
	);
	const expectedVersions = [
		["katex", "0.19.1"],
		["css-what", "8.1.0"],
		["domutils", "4.1.2"],
		["glob", "14.0.9"],
		["picomatch", "4.0.7"],
	];
	for (const [pkg, expected] of expectedVersions) {
		const matches = [
			...pnpmLock.matchAll(new RegExp(`^ {2}'?${pkg}@([^(':\\s>]+)`, "gm")),
		].map((m) => m[1]);
		assert.ok(matches.length > 0, `Expected ${pkg} in pnpm-lock.yaml`);
		for (const version of matches) {
			assert.equal(version, expected, `${pkg}@${version}`);
		}
	}
	assert.doesNotMatch(pnpmLock, /^ {2}'?microbundle@/m);
	assert.doesNotMatch(pnpmLock, /^ {2}'?rollup-plugin-terser@/m);
});

test("math integrations resolve safe KaTeX and retain rendering/trust checks", () => {
	const remarkMathRequire = createRequire(require.resolve("remark-math"));
	const mathIntegrations = [
		createRequire(require.resolve("rehype-katex")),
		createRequire(remarkMathRequire.resolve("micromark-extension-math")),
	];
	for (const localRequire of mathIntegrations) {
		const katex = localRequire("katex");
		assert.equal(katex.version, "0.19.1");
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

test("Swup plugins, SVGO, and anymatch work with upgraded security overrides", async () => {
	const swupAstroRequire = createRequire(require.resolve("@swup/astro"));
	for (const pluginName of [
		"@swup/parallel-plugin",
		"@swup/route-name-plugin",
	]) {
		const PluginClass = swupAstroRequire(pluginName);
		const instance = new (PluginClass.default ?? PluginClass)();
		assert.equal(instance.isSwupPlugin, true);
	}

	const astroRequire = createRequire(require.resolve("astro"));
	const svgoEntry = astroRequire.resolve("svgo");
	const { optimize } = await import(svgoEntry);
	const result = optimize(
		'<svg xmlns="http://www.w3.org/2000/svg"><style>.cls { fill: #ff0000; }</style><rect class="cls" width="10" height="10"/></svg>',
	);
	assert.match(result.data, /<svg/);
	assert.match(result.data, /style="fill:red"|fill="#f00"|fill="red"/);

	const unstorageRequire = createRequire(astroRequire.resolve("unstorage"));
	const anymatch = unstorageRequire("anymatch");
	assert.equal(anymatch(["**/*.md", "!**/draft/**"], "posts/hello.md"), true);
	assert.equal(
		anymatch(["**/*.md", "!**/draft/**"], "posts/draft/hello.md"),
		false,
	);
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
