import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { GithubCardComponent } from "../src/plugins/rehype-component-github-card.mjs";

const script = fileURLToPath(
	new URL("../scripts/new-post.js", import.meta.url),
);

function workspace(t) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "blog-security-test-"));
	t.after(() => {
		// Only remove the absolute temporary directory created by this fixture.
		assert.equal(path.dirname(root), fs.realpathSync(os.tmpdir()));
		assert.ok(path.basename(root).startsWith("blog-security-test-"));
		fs.rmSync(root, { recursive: true, force: true });
	});
	const posts = path.join(root, "src/content/posts");
	fs.mkdirSync(posts, { recursive: true });
	const run = (...args) =>
		spawnSync(process.execPath, [script, ...args], {
			cwd: root,
			encoding: "utf8",
		});
	return { root, posts, run };
}

test("new-post preserves nested posts and md/mdx extensions without overwriting", (t) => {
	const { posts, run } = workspace(t);
	assert.equal(run().status, 1);
	for (const name of ["hello", "nested/post.mdx", "nested/UPPER.MD"]) {
		const result = run(name);
		assert.equal(result.status, 0, result.stderr);
		const file = path.join(posts, /\.mdx?$/i.test(name) ? name : `${name}.md`);
		const original = fs.readFileSync(file, "utf8");
		assert.match(original, /published: \d{4}-\d{2}-\d{2}/);
		assert.equal(run(name).status, 1);
		assert.equal(fs.readFileSync(file, "utf8"), original);
	}
});

test("new-post rejects traversal and absolute paths before creating directories", (t) => {
	const { root, posts, run } = workspace(t);
	for (const name of [
		"../escape",
		"a/../../escape",
		"a/../normalized",
		"../../posts-other/escape",
		path.join(root, "absolute"),
		"C:\\outside\\post",
		"..\\escape",
		"\\\\server\\share\\post",
	]) {
		assert.equal(run(name).status, 1, name);
	}
	assert.deepEqual(fs.readdirSync(posts), []);
	assert.equal(fs.existsSync(path.join(root, "absolute.md")), false);
});

test("new-post rejects ancestor, root, existing and dangling file symlinks", (t) => {
	const { root, posts, run } = workspace(t);
	const outside = path.join(root, "outside");
	fs.mkdirSync(outside);
	fs.symlinkSync(outside, path.join(posts, "linked"));
	assert.equal(run("linked/nested/escape").status, 1);
	assert.deepEqual(fs.readdirSync(outside), []);
	const existing = path.join(outside, "existing.md");
	fs.writeFileSync(existing, "untouched");
	fs.symlinkSync(existing, path.join(posts, "existing.md"));
	fs.symlinkSync(
		path.join(outside, "missing.md"),
		path.join(posts, "dangling.md"),
	);
	assert.equal(run("existing").status, 1);
	assert.equal(run("dangling").status, 1);
	assert.equal(fs.readFileSync(existing, "utf8"), "untouched");
	assert.equal(fs.existsSync(path.join(outside, "missing.md")), false);
	// A symlink at the posts root is forbidden too.
	const rootPosts = path.join(root, "linked-root/src/content/posts");
	fs.mkdirSync(path.dirname(rootPosts), { recursive: true });
	fs.symlinkSync(outside, rootPosts);
	const result = spawnSync(process.execPath, [script, "escape"], {
		cwd: path.join(root, "linked-root"),
		encoding: "utf8",
	});
	assert.equal(result.status, 1);
	assert.equal(fs.existsSync(path.join(outside, "escape.md")), false);

	// An ancestor symlink above the workspace root (e.g. macOS /var -> /private/var) is allowed.
	const realWorkspace = path.join(root, "real-workspace");
	fs.mkdirSync(path.join(realWorkspace, "src/content/posts"), {
		recursive: true,
	});
	const symlinkedWorkspace = path.join(root, "linked-workspace");
	fs.symlinkSync(realWorkspace, symlinkedWorkspace);
	const allowedResult = spawnSync(
		process.execPath,
		[script, "inside-symlinked-cwd"],
		{
			cwd: symlinkedWorkspace,
			encoding: "utf8",
		},
	);
	assert.equal(allowedResult.status, 0, allowedResult.stderr);
	assert.equal(
		fs.existsSync(
			path.join(realWorkspace, "src/content/posts/inside-symlinked-cwd.md"),
		),
		true,
	);
});

test("new-post YAML title is one quoted scalar and round-trips hostile values", (t) => {
	const { posts, run } = workspace(t);
	for (const title of [
		'quoted "title": # comment',
		"post\n---\ndraft: true",
		"!tag [false]",
		"unicode\u007f\u0085\u009f\u2028\u2029title",
		"single ' quote",
	]) {
		const result = run(title);
		assert.equal(result.status, 0, result.stderr);
		const content = fs.readFileSync(path.join(posts, `${title}.md`), "utf8");
		const titleLine = content.split("\n")[1];
		assert.ok(titleLine.startsWith('title: "'));
		assert.equal(JSON.parse(titleLine.slice(7)), title);
		assert.equal(
			content.split("\n").filter((line) => line === "---").length,
			2,
		);
		assert.match(content, /\ndraft: false /);
	}
});

function scriptFor(tree) {
	return tree.children.find((node) => node.tagName === "script").children[0]
		.value;
}

test("GitHub card rejects malformed or script-bearing owner/repo values", () => {
	const invalid = [
		undefined,
		null,
		true,
		42,
		{},
		[],
		"owner",
		"/repo",
		"owner/",
		"a/b/c",
		"a/.",
		"a/..",
		"-a/b",
		"a-/b",
		"a--b/c",
		`${"a".repeat(40)}/b`,
		`a/${"b".repeat(101)}`,
		"a/b\n",
		"a/b ",
		"a/b?x=y",
		"a/b#fragment",
		"a/b%2fother",
		"a/b\\c",
		"a/b';alert(1)//",
		"a/</script><script>alert(1)</script>",
		"用户/repo",
	];
	for (const repo of invalid) {
		const tree = GithubCardComponent({ repo }, []);
		assert.equal(tree.tagName, "div", String(repo));
		assert.equal(
			tree.children.some((node) => node.tagName === "script"),
			false,
		);
	}
	assert.equal(GithubCardComponent(undefined, []).tagName, "div");
	assert.equal(
		GithubCardComponent({ repo: "owner/repo" }, [{}]).tagName,
		"div",
	);
});

test("GitHub card keeps valid repository names, links and executable scripts", () => {
	for (const repo of [
		"octocat/Hello-World",
		"a/b",
		"some-owner/repo.name_1--ok",
		`${"a".repeat(39)}/${"b".repeat(100)}`,
	]) {
		const tree = GithubCardComponent({ repo }, []);
		assert.equal(tree.tagName, "a", repo);
		assert.equal(tree.properties.href, `https://github.com/${repo}`);
		const source = scriptFor(tree);
		assert.doesNotMatch(source, /</);
		assert.doesNotThrow(() => new vm.Script(source));
	}
});

test("GitHub inline script uses data for fetch and both log paths", async () => {
	const repo = "octocat/Hello-World";
	const tree = GithubCardComponent({ repo }, []);
	const source = scriptFor(tree);
	// Repository data occurs only once in the serialized declaration, not in logs.
	assert.equal(source.split(repo).length - 1, 1);
	for (const fail of [false, true]) {
		const calls = [];
		const nodes = new Map();
		const context = {
			fetch: async (url, options) => {
				assert.equal(url, `https://api.github.com/repos/${repo}`);
				assert.equal(options.referrerPolicy, "no-referrer");
				if (fail) throw new Error("offline");
				return {
					json: async () => ({
						description: "Hello :wave:",
						language: "JS",
						forks: 12,
						stargazers_count: 25,
						owner: { avatar_url: "https://example.com/avatar" },
						license: { spdx_id: "MIT" },
					}),
				};
			},
			document: {
				getElementById(id) {
					if (!nodes.has(id))
						nodes.set(id, { style: {}, classList: { add() {}, remove() {} } });
					return nodes.get(id);
				},
			},
			console: {
				log: (...args) => calls.push(args),
				warn: (...args) => calls.push(args),
			},
			Intl,
		};
		vm.runInNewContext(source, context);
		await new Promise((resolve) => setImmediate(resolve));
		assert.equal(calls.length, 1);
		assert.equal(calls[0][1], repo);
		if (!fail)
			assert.ok(
				// biome-ignore lint/performance/useDomNodeTextContent: GithubCardComponent assigns innerText on mock nodes
				[...nodes.values()].some((node) => node.innerText === "Hello "),
			);
	}
});

test("post JSON-LD escapes HTML script delimiters while preserving JSON data", () => {
	const page = fs.readFileSync(
		new URL("../src/components/PostDetailPage.astro", import.meta.url),
		"utf8",
	);
	const expression = page.match(
		/type="application\/ld\+json" set:html=\{([^\n]+)\}><\/script>/,
	)?.[1];
	assert.ok(
		expression,
		"must test the actual JSON-LD expression in the Astro template",
	);
	const jsonLd = {
		headline: '</script><script>alert("x")</script><!--',
		description: 'quotes " & unicode 中文\u2028',
		tags: ["<tag>"],
	};
	const serialized = vm.runInNewContext(expression, { jsonLd });
	assert.doesNotMatch(serialized, /</);
	assert.match(serialized, /\\u003c/);
	assert.deepEqual(JSON.parse(serialized), jsonLd);
});
