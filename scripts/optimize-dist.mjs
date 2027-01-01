// Parallel post-build optimizer with worker_threads, deduplicated inline JS/CSS
// minification (minified once per unique snippet), and content-addressed disk caching.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

import { shareIcons } from "./shared-icons.mjs";

const CACHE_VERSION = "v4";
const CACHE_DIR = path.resolve("node_modules/.cache/optimize-dist", CACHE_VERSION);
const ROOT = path.resolve("dist");
const SKIP_DIRS = new Set(["pagefind", "vendor"]);

function hashKey(prefix, buf) {
	return `${prefix}-${createHash("sha256").update(buf).digest("hex").slice(0, 24)}`;
}

async function readCache(key) {
	try {
		return await readFile(path.join(CACHE_DIR, key));
	} catch {
		return null;
	}
}

async function writeCache(key, buf) {
	try {
		await writeFile(path.join(CACHE_DIR, key), buf);
	} catch {
		// Cache write failure is non-fatal.
	}
}

const SCRIPT_RE = /(<script\b([^>]*)>)([\s\S]*?)(<\/script>)/gi;
const STYLE_RE = /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi;
const HAS_SRC_RE = /\bsrc\s*=/i;
const LD_JSON_RE = /\btype\s*=\s*["']?application\/ld\+json["']?/i;
const NON_JS_SCRIPT_RE = /\btype\s*=\s*["']?(?!text\/javascript|application\/javascript|module)([^"'\s>]+)/i;

function isInlineJsScript(attrs, body) {
	if (!body || !body.trim()) return false;
	if (HAS_SRC_RE.test(attrs)) return false;
	if (LD_JSON_RE.test(attrs)) return false;
	if (NON_JS_SCRIPT_RE.test(attrs)) return false;
	return true;
}

if (!isMainThread) {
	const { minify } = await import("html-minifier-terser");
	const { jsMap, cssMap } = workerData;

	let sharpMod = null;
	const getSharp = async () => {
		if (!sharpMod) sharpMod = (await import("sharp")).default;
		return sharpMod;
	};

	const htmlOptions = {
		collapseWhitespace: true,
		conservativeCollapse: true,
		collapseBooleanAttributes: true,
		decodeEntities: false,
		minifyCSS: false,
		minifyJS: false,
		removeComments: true,
		ignoreCustomComments: [/^\s*pagefind/],
		removeRedundantAttributes: true,
		removeScriptTypeAttributes: false,
		removeStyleLinkTypeAttributes: true,
		sortAttributes: false,
		sortClassName: false,
		useShortDoctype: true,
		keepClosingSlash: false,
		processScripts: ["application/ld+json"],
	};

	let before = 0;
	let after = 0;
	let images = 0;
	let cacheHits = 0;

	for (const file of workerData.files) {
		const ext = path.extname(file).toLowerCase();
		if (ext === ".html") {
			const raw = await readFile(file);
			const key = hashKey("html", raw);
			let outBuf = await readCache(key);
			if (outBuf) {
				cacheHits++;
			} else {
				let src = raw.toString("utf8");
				if (jsMap.size > 0) {
					src = src.replace(SCRIPT_RE, (full, open, attrs, body, close) => {
						if (!isInlineJsScript(attrs, body)) return full;
						const min = jsMap.get(body);
						return min !== undefined ? `${open}${min}${close}` : full;
					});
				}
				if (cssMap.size > 0) {
					src = src.replace(STYLE_RE, (full, open, body, close) => {
						const min = cssMap.get(body);
						return min !== undefined ? `${open}${min}${close}` : full;
					});
				}
				try {
					const out = await minify(src, htmlOptions);
					outBuf = Buffer.from(out, "utf8");
					await writeCache(key, outBuf);
				} catch (error) {
					console.warn(`Skip HTML minify for ${path.relative(ROOT, file)}: ${error.message}`);
					continue;
				}
			}
			before += raw.length;
			after += outBuf.length;
			await writeFile(file, outBuf);
		} else if (ext === ".jpg" || ext === ".jpeg" || ext === ".png") {
			const src = await readFile(file);
			const key = hashKey(ext.slice(1), src);
			let outBuf = await readCache(key);
			if (outBuf) {
				cacheHits++;
			} else {
				const sharp = await getSharp();
				const pipeline = sharp(src);
				const encoded =
					ext === ".png"
						? await pipeline.png({ compressionLevel: 9, effort: 10 }).toBuffer()
						: await pipeline.jpeg({ quality: 78, mozjpeg: true, progressive: true }).toBuffer();
				outBuf = encoded.length < src.length ? encoded : src;
				await writeCache(key, outBuf);
			}
			if (outBuf.length < src.length) {
				before += src.length;
				after += outBuf.length;
				images++;
				await writeFile(file, outBuf);
			}
		}
	}

	parentPort.postMessage({ before, after, images, cacheHits });
} else {
	async function* walk(dir) {
		for (const entry of await readdir(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				if (dir === ROOT && SKIP_DIRS.has(entry.name)) continue;
				yield* walk(full);
			} else {
				yield full;
			}
		}
	}

	async function dirSize(dir) {
		let total = 0;
		for (const entry of await readdir(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			total += entry.isDirectory() ? await dirSize(full) : (await stat(full)).size;
		}
		return total;
	}

	await mkdir(CACHE_DIR, { recursive: true });

	const files = [];
	for await (const file of walk(ROOT)) {
		const ext = path.extname(file).toLowerCase();
		if (ext === ".html" || ext === ".jpg" || ext === ".jpeg" || ext === ".png") {
			files.push(file);
		}
	}

	// Deduplicate and minify unique inline JS/CSS snippets once on the main thread
	// (only for HTML files not already in the disk cache).
	const uniqueScripts = new Set();
	const uniqueStyles = new Set();
	const workFiles = [];
	let mainCacheHits = 0;
	let mainBefore = 0;
	let mainAfter = 0;

	await Promise.all(
		files.map(async (file) => {
			const ext = path.extname(file).toLowerCase();
			if (ext !== ".html") {
				workFiles.push(file);
				return;
			}
			const raw = await readFile(file);
			const key = hashKey("html", raw);
			const cached = await readCache(key);
			if (cached) {
				mainCacheHits++;
				mainBefore += raw.length;
				mainAfter += cached.length;
				await writeFile(file, cached);
				return;
			}
			workFiles.push(file);
			const src = raw.toString("utf8");
			for (const m of src.matchAll(SCRIPT_RE)) {
				if (isInlineJsScript(m[2], m[3])) uniqueScripts.add(m[3]);
			}
			for (const m of src.matchAll(STYLE_RE)) {
				if (m[2] && m[2].trim()) uniqueStyles.add(m[2]);
			}
		}),
	);

	const jsMap = new Map();
	const cssMap = new Map();

	if (uniqueScripts.size > 0 || uniqueStyles.size > 0) {
		const hmtRequire = createRequire(
			createRequire(import.meta.url).resolve("html-minifier-terser"),
		);
		let terser = null;
		let CleanCSS = null;
		try {
			terser = hmtRequire("terser");
		} catch {}
		try {
			CleanCSS = hmtRequire("clean-css");
		} catch {}

		if (terser && uniqueScripts.size > 0) {
			await Promise.all(
				[...uniqueScripts].map(async (code) => {
					const key = hashKey("js", Buffer.from(code, "utf8"));
					const cached = await readCache(key);
					if (cached) {
						jsMap.set(code, cached.toString("utf8"));
						return;
					}
					try {
						const res = await terser.minify(code, { compress: true, mangle: true });
						const out = res.code ?? code;
						const best = out.length < code.length ? out : code;
						jsMap.set(code, best);
						await writeCache(key, Buffer.from(best, "utf8"));
					} catch {
						jsMap.set(code, code);
					}
				}),
			);
		}

		if (CleanCSS && uniqueStyles.size > 0) {
			const cleanCss = new CleanCSS();
			await Promise.all(
				[...uniqueStyles].map(async (css) => {
					const key = hashKey("css", Buffer.from(css, "utf8"));
					const cached = await readCache(key);
					if (cached) {
						cssMap.set(css, cached.toString("utf8"));
						return;
					}
					const out = cleanCss.minify(css).styles || css;
					const best = out.length < css.length ? out : css;
					cssMap.set(css, best);
					await writeCache(key, Buffer.from(best, "utf8"));
				}),
			);
		}
	}

	const cpuCount = os.availableParallelism ? os.availableParallelism() : os.cpus().length;
	const workerCount = workFiles.length > 0 ? Math.min(Math.max(1, cpuCount), 16, workFiles.length) : 0;
	const buckets = Array.from({ length: workerCount }, () => []);
	workFiles.forEach((file, i) => buckets[i % workerCount].push(file));

	const selfFile = fileURLToPath(import.meta.url);
	const results = await Promise.all(
		buckets
			.filter((b) => b.length > 0)
			.map(
				(chunk) =>
					new Promise((resolve, reject) => {
						const worker = new Worker(selfFile, {
							workerData: { files: chunk, jsMap, cssMap },
						});
						worker.once("message", resolve);
						worker.once("error", reject);
						worker.once("exit", (code) => {
							if (code !== 0) reject(new Error(`optimize-dist worker exited with code ${code}`));
						});
					}),
			),
	);

	let before = mainBefore;
	let after = mainAfter;
	let images = 0;
	let cacheHits = mainCacheHits;
	for (const r of results) {
		before += r.before;
		after += r.after;
		images += r.images;
		cacheHits += r.cacheHits;
	}

	// Run after cache restoration so cached and newly built pages use the same sprite.
	await shareIcons(
		files.filter((file) => file.endsWith(".html")),
		ROOT,
		process.env.SITE_BASE || process.env.BASE_PATH || "/",
	);

	console.log(
		`optimize-dist: ${before} -> ${after} bytes (-${before - after}, ${images} images re-encoded, ${cacheHits}/${files.length} cached, ${workerCount} workers). dist now ${await dirSize(ROOT)} bytes.`,
	);
}
