// Register and render with the same store, without the online API loader.
import Icon, { addCollection } from "@iconify/svelte/dist/OfflineIcon.svelte";
import collections from "virtual:iconify-offline";

for (const collection of collections) {
	addCollection(collection);
}

export default Icon;
