<script lang="ts">
	import { url } from "@/utils/url-utils";
	import { language, translate } from "@/i18n/client";
	import I18nKey from "@/i18n/i18nKey";
	import type { WalineInstance } from "../../public/vendor/waline/waline";
	import { onMount } from "svelte";

	export let serverURL = "";
	export let path = "";
	export let capApiEndpoint = "";
	export let capWidgetUrl = "";
	export let capFloating = false;
	export let capFloatingPosition: "top" | "bottom" = "top";
	export let capFloatingOffset = 8;

	type CapWidgetElement = HTMLElement & {
		token?: string;
		solve?: () => Promise<{ success?: boolean; token?: string }>;
	};

	let container: HTMLDivElement | null = null;
	let waline: WalineInstance | null = null;
	let mounted = false;
	let syncQueue = Promise.resolve();
	let walineModulePromise: Promise<typeof import("../../public/vendor/waline/waline")> | null = null;

	let retryTimer: ReturnType<typeof setTimeout> | undefined;
	let retryCount = 0;
	let status: "loading" | "ready" | "error" = "loading";

	let floatingObserver: MutationObserver | null = null;
	let floatingCleanups: Array<() => void> = [];
	let floatingWidgetSeq = 0;
	const boundFloatingButtons = new WeakSet<HTMLButtonElement>();

	function loadWalineStyle(): Promise<void> {
		const existing = document.getElementById("waline-style") as HTMLLinkElement | null;
		if (existing?.sheet) return Promise.resolve();

		return new Promise((resolve, reject) => {
			const link = existing ?? document.createElement("link");
			const cleanup = () => {
				clearTimeout(timeout);
				link.removeEventListener("load", onLoad);
				link.removeEventListener("error", onError);
			};
			const onLoad = () => {
				cleanup();
				resolve();
			};
			const onError = () => {
				cleanup();
				link.remove();
				reject(new Error("Failed to load Waline styles"));
			};
			const timeout = setTimeout(onError, 15000);
			link.addEventListener("load", onLoad, { once: true });
			link.addEventListener("error", onError, { once: true });
			if (!existing) {
				link.id = "waline-style";
				link.rel = "stylesheet";
				link.href = url("/vendor/waline/waline.css");
				document.head.appendChild(link);
			}
		});
	}

	function resolveWalineLanguage(lang: string): string {
		switch (lang) {
			case "zh_CN":
				return "zh-CN";
			case "zh_TW":
				return "zh-TW";
			case "ja":
				return "jp";
			case "es":
				return "es";
			case "vi":
				return "vi";
			default:
				return "en";
		}
	}

	async function syncWaline(): Promise<void> {
		if (!mounted || !container?.isConnected) return;

		const normalizedServerURL = serverURL.trim();
		if (!normalizedServerURL) {
			waline?.destroy();
			waline = null;
			status = "ready";
			return;
		}

		const options = {
			serverURL: normalizedServerURL,
			path,
			lang: resolveWalineLanguage($language),
			dark: "html.dark",
			imageUploader: "s3" as const,
			capApiEndpoint: capApiEndpoint.trim(),
			capWidgetUrl: capWidgetUrl.trim().startsWith("/")
				? url(capWidgetUrl.trim())
				: capWidgetUrl.trim(),
		};

		if (!waline) {
			walineModulePromise ??= Promise.all([
				import(/* @vite-ignore */ new URL(url("/vendor/waline/waline.js"), window.location.origin).href) as Promise<typeof import("../../public/vendor/waline/waline")>,
				loadWalineStyle(),
			]).then(([module]) => module);
			const { init } = await walineModulePromise;
			if (!mounted || !container?.isConnected) return;

			waline = init({
				el: container,
				...options,
			});
			status = "ready";
			return;
		}

		waline.update(options);
	}

	function queueWalineSync(): void {
		if (!waline) status = "loading";
		syncQueue = syncQueue.then(syncWaline).then(() => {
			retryCount = 0;
		}).catch((error) => {
			walineModulePromise = null;
			if (!mounted) return;
			console.error("Failed to initialize Waline", error);
			if (retryCount < 3 && retryTimer === undefined) {
				retryTimer = setTimeout(() => {
					retryTimer = undefined;
					queueWalineSync();
				}, 1000 * 2 ** retryCount++);
			} else if (retryTimer === undefined) {
				status = "error";
			}
		});
	}

	function teardownFloatingObserver(): void {
		floatingObserver?.disconnect();
		floatingObserver = null;
		for (const cleanup of floatingCleanups) cleanup();
		floatingCleanups = [];
	}

	function bindFloatingWidgets(): void {
		if (!container || !capFloating || !capApiEndpoint.trim()) return;

		for (const footer of container.querySelectorAll<HTMLElement>(".wl-footer")) {
			const widget = footer.querySelector<CapWidgetElement>("cap-widget");
			const button = footer.querySelector<HTMLButtonElement>("button.primary.wl-btn");
			if (!widget || !button || boundFloatingButtons.has(button)) continue;

			boundFloatingButtons.add(button);
			if (!widget.id) widget.id = `cap-floating-widget-${++floatingWidgetSeq}`;

			const position = capFloatingPosition === "bottom" ? "bottom" : "top";
			const offset = Number.isFinite(capFloatingOffset) ? Math.max(0, capFloatingOffset) : 8;
			button.setAttribute("data-cap-floating", `#${widget.id}`);
			button.setAttribute("data-cap-floating-position", position);
			button.setAttribute("data-cap-floating-offset", String(offset));
			widget.style.display = "none";

			let bypassNextClick = false;
			let awaitingSolve = false;
			let open = false;
			let showTimer: ReturnType<typeof setTimeout> | undefined;
			let hideFadeTimer: ReturnType<typeof setTimeout> | undefined;
			let hideDoneTimer: ReturnType<typeof setTimeout> | undefined;
			let clickTimer: ReturnType<typeof setTimeout> | undefined;

			const clearTimers = () => {
				clearTimeout(showTimer);
				clearTimeout(hideFadeTimer);
				clearTimeout(hideDoneTimer);
				clearTimeout(clickTimer);
			};

			const hideWidget = (delay = 0) => {
				clearTimeout(showTimer);
				clearTimeout(hideFadeTimer);
				clearTimeout(hideDoneTimer);
				hideFadeTimer = setTimeout(() => {
					widget.style.transform = "scale(0.98)";
					widget.style.opacity = "0";
					widget.style.marginTop = "-4px";
				}, delay);
				hideDoneTimer = setTimeout(() => {
					widget.style.display = "none";
					open = false;
				}, delay + 200);
			};

			const positionWidget = () => {
				clearTimeout(showTimer);
				clearTimeout(hideFadeTimer);
				clearTimeout(hideDoneTimer);
				Object.assign(widget.style, {
					display: "block",
					position: "absolute",
					zIndex: "99999",
					opacity: "0",
					transform: "scale(0.98)",
					marginTop: "-4px",
					boxShadow: "rgba(0, 0, 0, 0.05) 0px 6px 24px 0px",
					borderRadius: "14px",
					transition: "opacity 0.15s, margin-top 0.2s, transform 0.2s",
				});
				open = true;

				const btnRect = button.getBoundingClientRect();
				const parentRect = (
					(widget.offsetParent as HTMLElement | null) ?? document.documentElement
				).getBoundingClientRect();
				const idealLeft = btnRect.left + (btnRect.width - widget.offsetWidth) / 2;
				const clampedLeft = Math.max(2, Math.min(idealLeft, window.innerWidth - widget.offsetWidth));
				widget.style.left = `${clampedLeft - parentRect.left}px`;

				if (position === "top") {
					const clampedTop = Math.max(0, btnRect.top - widget.offsetHeight - offset);
					widget.style.top = `${clampedTop - parentRect.top}px`;
				} else {
					const clampedTop = Math.min(
						btnRect.bottom + offset,
						window.innerHeight - widget.offsetHeight,
					);
					widget.style.top = `${clampedTop - parentRect.top}px`;
				}

				showTimer = setTimeout(() => {
					widget.style.transform = "scale(1)";
					widget.style.opacity = "1";
					widget.style.marginTop = "0";
				}, 5);
			};

			const onSolve = (event: Event) => {
				awaitingSolve = false;
				const token = (event as CustomEvent<{ token?: string }>).detail?.token;
				if (token) {
					button.setAttribute("data-cap-token", token);
					button.setAttribute("data-cap-progress", "done");
				}
				hideWidget(500);
				clearTimeout(clickTimer);
				clickTimer = setTimeout(() => {
					bypassNextClick = true;
					button.click();
				}, 500);
			};

			const onError = () => {
				awaitingSolve = false;
			};

			const onButtonClick = (event: MouseEvent) => {
				if (bypassNextClick) {
					bypassNextClick = false;
					return;
				}
				if (widget.token) return;

				event.stopImmediatePropagation();
				event.preventDefault();
				positionWidget();
				widget.solve?.().catch(() => {});

				if (awaitingSolve) return;
				awaitingSolve = true;
				widget.addEventListener("solve", onSolve, { once: true });
			};

			const onPointerDown = (event: PointerEvent) => {
				if (!open) return;
				const target = event.target as Node | null;
				if (target && !widget.contains(target) && !button.contains(target)) {
					hideWidget(0);
				}
			};

			const onKeyDown = (event: KeyboardEvent) => {
				if (open && event.key === "Escape") hideWidget(0);
			};

			button.addEventListener("click", onButtonClick, true);
			widget.addEventListener("error", onError);
			document.addEventListener("pointerdown", onPointerDown);
			document.addEventListener("keydown", onKeyDown);

			floatingCleanups.push(() => {
				clearTimers();
				button.removeEventListener("click", onButtonClick, true);
				widget.removeEventListener("solve", onSolve);
				widget.removeEventListener("error", onError);
				document.removeEventListener("pointerdown", onPointerDown);
				document.removeEventListener("keydown", onKeyDown);
			});
		}
	}

	function syncFloatingObserver(): void {
		if (!mounted || !container || !capFloating || !capApiEndpoint.trim()) {
			teardownFloatingObserver();
			return;
		}
		if (!floatingObserver) {
			floatingObserver = new MutationObserver(() => bindFloatingWidgets());
			floatingObserver.observe(container, { childList: true, subtree: true });
		}
		bindFloatingWidgets();
	}

	function retry(): void {
		retryCount = 0;
		queueWalineSync();
	}

	onMount(() => {
		mounted = true;
		queueWalineSync();
		syncFloatingObserver();

		return () => {
			mounted = false;
			clearTimeout(retryTimer);
			teardownFloatingObserver();
			waline?.destroy();
			waline = null;
		};
	});

	$: {
		serverURL;
		path;
		capApiEndpoint;
		capWidgetUrl;
		capFloating;
		capFloatingPosition;
		capFloatingOffset;
		$language;
		queueWalineSync();
		syncFloatingObserver();
	}
</script>

{#if status !== "ready"}
	<div class="flex items-center justify-center gap-3 py-10 text-50" role="status" aria-live="polite">
		{#if status === "loading"}
			<span class="h-5 w-5 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" aria-hidden="true"></span>
			<span>{translate(I18nKey.commentsLoading, $language)}</span>
		{:else}
			<button type="button" class="btn-plain rounded-lg px-4 py-2" on:click={retry}>
				{translate(I18nKey.commentsLoadFailed, $language)}
			</button>
		{/if}
	</div>
{/if}
<div bind:this={container} class="waline-root"></div>
