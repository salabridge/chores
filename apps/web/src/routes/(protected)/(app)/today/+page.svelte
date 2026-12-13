<script lang="ts">
	import TodayScreen from '#lib/components/today/TodayScreen.svelte';
	import ChoreWeekScreen from '#lib/components/week/ChoreWeekScreen.svelte';
	import { favourActions } from '#lib/favour-client.js';
	import { invalidateAll } from '$app/navigation';
	import { navigating } from '$app/state';

	let { data } = $props();

	// Moving between weeks or scopes keeps the current week on screen, dimmed,
	// until the next one arrives.
	const loadingWeek = $derived(
		navigating.to?.url.pathname === '/today' &&
			navigating.to.url.searchParams.get('view') === 'week',
	);
</script>

<svelte:head><title>{data.view === 'week' ? 'Chore week' : 'Today'} · ChoreLoop</title></svelte:head>

{#if data.view === 'week' && data.viewerId}
	<ChoreWeekScreen
		week={data.week}
		weekScope={data.scope}
		viewerId={data.viewerId}
		error={data.weekError}
		loading={loadingWeek}
		onretry={() => invalidateAll()}
		createHref={data.isParent ? '/chores/new' : null}
	/>
{:else if data.view === 'today' && data.today}
	<TodayScreen data={data.today} favours={data.favours} {favourActions} />
{:else}
	<div class="flex flex-col gap-8 p-24">
		<h1 class="font-display text-[24px] font-bold text-text-primary">
			{data.view === 'week' ? 'Chore week' : 'Today'}
		</h1>
		<p class="text-[14px] text-text-secondary">
			You aren't part of a household yet. Once you create or join one, your
			chores will show up here.
		</p>
	</div>
{/if}
