import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";
import { fetchWithTimeout } from "../src/utils/request-utils.ts";

async function withServer(handler, run) {
	const server = http.createServer(handler);
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	try {
		await run(`http://127.0.0.1:${server.address().port}`);
	} finally {
		server.closeAllConnections();
		await new Promise((resolve) => server.close(resolve));
	}
}

test("deadline covers a body that stalls after headers", async () => {
	await withServer(
		(_req, res) => {
			res.writeHead(200);
			res.write("partial");
		},
		async (url) => {
			await assert.rejects(fetchWithTimeout(url, {}, 80), /timed out/);
		},
	);
});

test("limits actual streamed bytes without Content-Length", async () => {
	await withServer(
		(_req, res) => {
			res.write("1234");
			res.end("5678");
		},
		async (url) => {
			await assert.rejects(
				fetchWithTimeout(url, {}, 1000, 7),
				/exceeds 7 bytes/,
			);
		},
	);
});

test("preserves status, headers, and JSON consumption", async () => {
	await withServer(
		(_req, res) => {
			res.writeHead(201, {
				"Content-Type": "application/json",
				"X-Test": "kept",
			});
			res.end('{"ok":true}');
		},
		async (url) => {
			const response = await fetchWithTimeout(url);
			assert.equal(response.status, 201);
			assert.equal(response.headers.get("x-test"), "kept");
			assert.deepEqual(await response.json(), { ok: true });
		},
	);
});

test("supports no-content responses", async () => {
	await withServer(
		(_req, res) => {
			res.writeHead(204);
			res.end();
		},
		async (url) => {
			assert.equal((await fetchWithTimeout(url)).status, 204);
		},
	);
});

test("caller cancellation still aborts stalled body consumption", async () => {
	await withServer(
		(_req, res) => {
			res.writeHead(200);
			res.write("partial");
		},
		async (url) => {
			const controller = new AbortController();
			const timer = setTimeout(() => controller.abort(), 60);
			try {
				await assert.rejects(
					fetchWithTimeout(url, { signal: controller.signal }, 2000),
					{ name: "AbortError" },
				);
			} finally {
				clearTimeout(timer);
			}
		},
	);
});

test("rejects invalid resource limits", async () => {
	await assert.rejects(fetchWithTimeout("http://localhost", {}, 0), RangeError);
	await assert.rejects(
		fetchWithTimeout("http://localhost", {}, 100, -1),
		RangeError,
	);
});
