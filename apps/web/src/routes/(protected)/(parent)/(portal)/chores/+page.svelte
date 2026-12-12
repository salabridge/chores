<script lang="ts">
	import { isHttpError } from '@sveltejs/kit';
	import {
		archiveChore,
		deleteChore,
		restoreChore,
	} from '#lib/chore-archive.remote.js';
	import {
		type ChoresGrouping,
		GROUPING_COOKIE,
	} from '#lib/chores-list.js';
	import {
		type ChoresView,
		LAYOUT_COOKIE,
		parseChoresView,
		VIEW_COOKIE,
		type WeekLayout,
	} from '#lib/chores-week.js';
	import ChoresList from '#lib/components/chores/ChoresList.svelte';
	import ChoresWeek from '#lib/components/chores/ChoresWeek.svelte';
	import WorkspaceHeader from '#lib/components/shell/WorkspaceHeader.svelte';
	import ChoiceChips from '#lib/components/ui/ChoiceChips.svelte';
	import PrimaryButton from '#lib/components/ui/PrimaryButton.svelte';
	import SecondaryButton from '#lib/components/ui/SecondaryButton.svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { navigating, page } from '$app/state';

	let { data } = $props();

	// svelte-ignore state_referenced_locally
	let grouping = $state<ChoresGrouping>(data.grouping);
	// svelte-ignore state_referenced_locally
	let layout = $state<WeekLayout>(data.layout);
	// Follows the page, but switches straight away while the other view loads.
	let view = $derived<ChoresView>(data.view);
	let showArchived = $state(false);
	let busyId = $state<string | null>(null);
	let error = $state<string | null>(null);

	// The choice is per device and not data, so it's a plain cookie the load
	// reads on the next request; failing to write it only loses the memory.
	function remember(name: string, value: string) {
		try {
			// biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API isn't available in every browser
			document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
		} catch {
			// Cookies blocked: the choice just won't be remembered.
		}
	}

	$effect(() => remember(GROUPING_COOKIE, grouping));
	$effect(() => remember(LAYOUT_COOKIE, layout));

	const viewOptions = [
		{ value: 'list', label: 'List' },
		{ value: 'week', label: 'Week' },
	];

	// Only an explicit choice is remembered, not a shared link's view. The
	// view goes in the URL so the load knows which data to read.
	function chooseView(next: ChoresView) {
		view = next;
		remember(VIEW_COOKIE, next);
		const url = new URL(page.url);
		url.searchParams.set('view', next);
		if (next === 'list') url.searchParams.delete('week');
		goto(url, { noScroll: true, keepFocus: true });
	}

	const weekLoading = $derived(
		data.view === 'week' &&
			navigating.to?.url.pathname === page.url.pathname &&
			navigating.to.url.searchParams.get('view') !== 'list',
	);

	// Remote errors carry the server's message (e.g. the 409 "archive it
	// instead"); anything else gets a generic one.
	async function run(
		choreId: string,
		action: (input: { choreId: string }) => Promise<unknown>,
		fallback: string,
	) {
		busyId = choreId;
		error = null;
		try {
			await action({ choreId });
			await invalidateAll();
		} catch (e) {
			error = isHttpError(e) && e.body.message ? e.body.message : fallback;
		} finally {
			busyId = null;
		}
	}
</script>

<svelte:head><title>Chores · ChoreLoop</title></svelte:head>

<WorkspaceHeader
	title="Chores"
	subtitle="Every chore in the household, by rotation or by person. Edit, duplicate or archive them here."
>
	{#snippet actions()}
		<SecondaryButton href="/rotations">Rotation Builder</SecondaryButton>
		<PrimaryButton size="sm" href="/chores/new">Create & Assign</PrimaryButton>
	{/snippet}
</WorkspaceHeader>

{#snippet viewControl()}
	<div class="flex flex-wrap items-center gap-12">
		<span class="text-[13px] font-semibold text-text-secondary">View</span>
		<ChoiceChips
			label="View"
			options={viewOptions}
			bind:value={() => view, (v) => chooseView(parseChoresView(v))}
		/>
	</div>
{/snippet}

{#if data.view === 'week'}
	<ChoresWeek
		week={data.week}
		error={data.weekError}
		loading={weekLoading}
		bind:layout
		onretry={() => invalidateAll()}
		{viewControl}
	/>
{:else}
<ChoresList
	{viewControl}
	chores={data.chores}
	members={data.members}
	bind:grouping
	bind:showArchived
	{busyId}
	{error}
	onarchive={(id) => run(id, archiveChore, 'Could not archive this chore. Try again.')}
	onrestore={(id) => run(id, restoreChore, 'Could not restore this chore. Try again.')}
	ondelete={(id) => run(id, deleteChore, 'Could not delete this chore. Try again.')}
/>
{/if}
