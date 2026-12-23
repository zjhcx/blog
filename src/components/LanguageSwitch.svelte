<script lang="ts">
import Icon from "@iconify/svelte";
import "@/utils/iconify-offline";
import { onMount } from "svelte";
import {
	DEFAULT_LOCALE,
	getLocaleFromPath,
	localizePathname,
	type SupportedLanguage,
	supportedLanguages,
} from "@/i18n/locales";

export interface LanguageOption {
	code: SupportedLanguage;
	label: string;
	href: string;
}

export let currentLang: SupportedLanguage = DEFAULT_LOCALE;
export let label = "语言";
export let options: LanguageOption[] = supportedLanguages.map((item) => ({
	code: item.code,
	label: item.label,
	href: item.urlPrefix ? `/${item.urlPrefix}/` : "/",
}));

let mounted = false;

function syncOptionsWithLocation() {
	if (typeof window === "undefined") return;
	const { pathname, search, hash } = window.location;
	currentLang = getLocaleFromPath(pathname);
	options = supportedLanguages.map((item) => ({
		code: item.code,
		label: item.label,
		href: `${localizePathname(pathname, item.code)}${search}${hash}`,
	}));
}

onMount(() => {
	mounted = true;
	syncOptionsWithLocation();

	const handlePointerDown = (event: PointerEvent) => {
		const target = event.target;
		if (!(target instanceof Node)) return;
		const wrapper = document.querySelector("#language-switch-wrapper");
		if (!wrapper?.contains(target)) {
			hidePanel();
		}
	};

	let swupHookBound = false;
	const bindSwup = () => {
		if (swupHookBound || !window.swup?.hooks) return;
		swupHookBound = true;
		window.swup.hooks.on("page:view", syncOptionsWithLocation);
	};
	if (window.swup?.hooks) {
		bindSwup();
	} else {
		document.addEventListener("swup:enable", bindSwup, { once: true });
	}

	window.addEventListener("popstate", syncOptionsWithLocation);
	document.addEventListener("pointerdown", handlePointerDown);
	return () => {
		document.removeEventListener("swup:enable", bindSwup);
		if (swupHookBound) {
			window.swup?.hooks?.off?.("page:view", syncOptionsWithLocation);
		}
		window.removeEventListener("popstate", syncOptionsWithLocation);
		document.removeEventListener("pointerdown", handlePointerDown);
	};
});

function getPanel(): Element | null {
	return document.querySelector("#language-panel");
}

function hidePanel() {
	const panel = getPanel();
	panel?.classList.add("float-panel-closed");
}

function togglePanel() {
	syncOptionsWithLocation();
	const panel = getPanel();
	if (!panel) return;
	panel.classList.toggle("float-panel-closed");
}
</script>

<div id="language-switch-wrapper" class="relative z-50" role="menu" tabindex="-1">
	<button
		aria-label={label}
		role="menuitem"
		class="relative btn-plain scale-animation rounded-xl h-11 w-11 active:scale-90"
		id="language-switch"
		onclick={togglePanel}
	>
		<Icon icon="material-symbols:translate-rounded" class="text-[1.25rem]"></Icon>
	</button>

	{#if mounted}
	<div
		id="language-panel"
		class="absolute transition float-panel-closed top-11 -right-2 pt-5"
	>
		<div class="card-base float-panel p-2 min-w-36">
			{#each options as item}
				<a
					href={item.href}
					data-no-swup
					class="flex transition whitespace-nowrap items-center !justify-start w-full btn-plain scale-animation rounded-xl h-9 px-3 font-medium active:scale-95 mb-0.5"
					class:current-theme-btn={currentLang === item.code}
					onclick={hidePanel}
				>
					<span class="w-5 mr-2 text-[var(--primary)]">
						{#if currentLang === item.code}
							<Icon icon="material-symbols:check-rounded" class="text-[1.1rem]"></Icon>
						{/if}
					</span>
					{item.label}
				</a>
			{/each}
		</div>
	</div>
	{/if}
</div>
