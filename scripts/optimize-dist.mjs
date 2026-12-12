// Parallel post-build optimizer with worker_threads, esbuild inline minification,
// and content-addressed disk caching.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

const CACHE_VERSION = "v2";
const CACHE_DIR = path.resolve("node_modules/.cache/optimize-dist", CACHE_VERSION);
const ROOT = path.resolve("dist");
const SKIP_DIRS = new Set(["pagefind", "music", "vendor"]);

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

if (!isMainThread) {
	const { createRequire } = await import("node:module");
	const { minify } = await import("html-minifier-terser");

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

	const jsMemo = new Map();
	const cssMemo = new Map();
	const cleanCssInstance = CleanCSS ? new CleanCSS() : null;

	const minifyJS = terser
		? async (text, inline) => {
				if (!text || !text.trim()) return text;
				const key = `${inline ? "i" : "b"}:${text}`;
				if (jsMemo.has(key)) return jsMemo.get(key);
				try {
					const code = inline ? `function _(){${text}}` : text;
					const res = await terser.minify(code, { compress: true, mangle: true });
					const out = res.code ?? text;
					const result = inline
						? out.replace(/^function _\(\)\{([\s\S]*)\}$/, "$1")
						: out;
					jsMemo.set(key, result);
					return result;
				} catch {
					jsMemo.set(key, text);
					return text;
				}
			}
		: { compress: true, mangle: true };

	const minifyCSS = cleanCssInstance
		? (text, type) => {
				if (!text || !text.trim()) return text;
				const key = `${type || ""}:${text}`;
				if (cssMemo.has(key)) return cssMemo.get(key);
				try {
					const isInline = type === "inline";
					const input = isInline ? `a{${text}}` : text;
					const out = cleanCssInstance.minify(input).styles || text;
					const result = isInline
						? out.replace(/^a\{([\s\S]*)\}$/, "$1")
						: out;
					cssMemo.set(key, result);
					return result;
				} catch {
					cssMemo.set(key, text);
					return text;
				}
			}
		: true;

	let sharpMod = null;
	const getSharp = async () => {
		if (!sharpMod) sharpMod = (await import("sharp")).default;
		return sharpMod;
	};

	const htmlOptions = {
		collapseWhitespace: true,
		conservativeCollapse: true,
		collapseBooleanAttributes: true,
		decodeEntities: true,
		minifyCSS,
		minifyJS,
		removeComments: true,
		ignoreCustomComments: [/^\s*pagefind/],
		removeRedundantAttributes: true,
		removeScriptTypeAttributes: false,
		removeStyleLinkTypeAttributes: true,
		sortAttributes: true,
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
				const src = raw.toString("utf8");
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

	const cpuCount = os.availableParallelism ? os.availableParallelism() : os.cpus().length;
	const workerCount = Math.min(Math.max(1, cpuCount), 16, files.length || 1);
	const buckets = Array.from({ length: workerCount }, () => []);
	files.forEach((file, i) => buckets[i % workerCount].push(file));

	const selfFile = fileURLToPath(import.meta.url);
	const results = await Promise.all(
		buckets
			.filter((b) => b.length > 0)
			.map(
				(chunk) =>
					new Promise((resolve, reject) => {
						const worker = new Worker(selfFile, { workerData: { files: chunk } });
						worker.once("message", resolve);
						worker.once("error", reject);
						worker.once("exit", (code) => {
							if (code !== 0) reject(new Error(`optimize-dist worker exited with code ${code}`));
						});
					}),
			),
	);

	let before = 0;
	let after = 0;
	let images = 0;
	let cacheHits = 0;
	for (const r of results) {
		before += r.before;
		after += r.after;
		images += r.images;
		cacheHits += r.cacheHits;
	}

	console.log(
		`optimize-dist: ${before} -> ${after} bytes (-${before - after}, ${images} images re-encoded, ${cacheHits}/${files.length} cached, ${workerCount} workers). dist now ${await dirSize(ROOT)} bytes.`,
	);
}
