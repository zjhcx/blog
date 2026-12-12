const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_MAX_RESPONSE_BYTES = 5 * 1024 * 1024;

/** Fetch a bounded, buffered response. The deadline includes consuming its body. */
export async function fetchWithTimeout(
	input: string | URL | globalThis.Request,
	init: RequestInit = {},
	timeoutMs = DEFAULT_TIMEOUT_MS,
	maxResponseBytes = DEFAULT_MAX_RESPONSE_BYTES,
): Promise<Response> {
	if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
		throw new RangeError("timeoutMs must be positive and finite");
	}
	if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes <= 0) {
		throw new RangeError("maxResponseBytes must be a positive safe integer");
	}
	const controller = new AbortController();
	const callerSignal =
		init.signal ?? (input instanceof Request ? input.signal : undefined);
	const abortFromCaller = () => controller.abort(callerSignal?.reason);
	if (callerSignal?.aborted) abortFromCaller();
	else callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
	let timedOut = false;
	const timeoutId = setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, timeoutMs);

	try {
		const response = await fetch(input, {
			...init,
			signal: controller.signal,
		});
		if (!response.body) return response;
		const reader = response.body.getReader();
		const chunks: Uint8Array[] = [];
		let size = 0;
		try {
			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				size += value.byteLength;
				if (size > maxResponseBytes) {
					controller.abort();
					throw new Error(`Response exceeds ${maxResponseBytes} bytes`);
				}
				chunks.push(value);
			}
		} finally {
			reader.releaseLock();
		}
		const body = new Uint8Array(size);
		let offset = 0;
		for (const chunk of chunks) {
			body.set(chunk, offset);
			offset += chunk.byteLength;
		}
		// Fetch has already decompressed the body; do not retain wire-size metadata.
		const headers = new Headers(response.headers);
		headers.delete("content-encoding");
		headers.set("content-length", String(size));
		return new Response(body, {
			status: response.status,
			statusText: response.statusText,
			headers,
		});
	} catch (error) {
		if (timedOut) throw new Error(`Request timed out after ${timeoutMs}ms`);
		throw error;
	} finally {
		clearTimeout(timeoutId);
		callerSignal?.removeEventListener("abort", abortFromCaller);
	}
}
