<script lang="ts">
import { onMount } from "svelte";
import {
	getLocaleFromPath,
	localizePathname,
	supportedLanguages,
} from "@/i18n/locales";
import Icon from "@/utils/iconify-offline";

let { label }: { label: string } = $props();
let wrapper: HTMLDivElement;
let open = $state(false);
let pathname = $state("");
let suffix = $state("");
const currentLang = $derived(getLocaleFromPath(pathname));

function syncLocation() {
	const { pathname: path, search, hash } = window.location;
	pathname = path;
	suffix = search + hash;
}

function hidePanel() {
	open = false;
}

function togglePanel() {
	if (!open) syncLocation();
	open = !open;
}

onMount(() => {
	syncLocation();
	document.addEventListener("swup:page:view", syncLocation);
	return () => document.removeEventListener("swup:page:view", syncLocation);
});

$effect(() => {
	if (!open) return;
	function handlePointerDown(event: PointerEvent) {
		if (event.target instanceof Node && !wrapper.contains(event.target)) {
			hidePanel();
		}
	}
	document.addEventListener("pointerdown", handlePointerDown);
	return () => document.removeEventListener("pointerdown", handlePointerDown);
});
</script>

<svelte:window onpopstate={syncLocation} onhashchange={syncLocation} />

<div bind:this={wrapper} id="language-switch-wrapper" class="relative z-50" role="menu" tabindex="-1">
	<button
		aria-label={label}
		aria-expanded={open}
		role="menuitem"
		class="relative btn-plain scale-animation rounded-xl h-11 w-11 active:scale-90"
		id="language-switch"
		onclick={togglePanel}
	>
		<Icon icon="material-symbols:translate-rounded" class="text-[1.25rem]"></Icon>
	</button>

	{#if pathname}
	<div
		id="language-panel"
		class="absolute transition top-11 -right-2 pt-5"
		class:float-panel-closed={!open}
		inert={!open}
	>
		<div class="card-base float-panel p-2 min-w-36">
			{#each supportedLanguages as item}
				<a
					href={localizePathname(pathname, item.code) + suffix}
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
