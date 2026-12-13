<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import {
		anyDayChores,
		type ChoresWeek,
		choresOn,
		dayHeading,
	} from '#lib/chores-week.js';
	import { plural } from '#lib/overview.js';
	import { choreHref as defaultChoreHref } from '#lib/today.js';
	import WeekChoreCard from './WeekChoreCard.svelte';

	/**
	 * The phone Chore week's My chores list (SB-106): the picked day's chores,
	 * then the week's Any day chores.
	 */
	interface Props extends HTMLAttributes<HTMLElement> {
		/** The week, already narrowed to the viewer's chores. */
		week: ChoresWeek;
		viewerId: string;
		/** The picked day. */
		day: string;
		choreHref?: (choreId: string) => string;
	}

	let { week, viewerId, day, choreHref = defaultChoreHref, class: className, ...rest }: Props = $props();

	const chores = $derived(choresOn(week, day));
	const anyDay = $derived(anyDayChores(week));
	const heading = $derived(dayHeading(day));
	const done = $derived(chores.filter((c) => c.done).length);
	const id = $props.id();
</script>

{#snippet list(items: typeof chores)}
	<ul class="flex flex-col gap-10">
		{#each items as chore (chore.key)}
			<li class="flex flex-col">
				<WeekChoreCard
					{chore}
					{viewerId}
					today={week.today}
					names={week.names}
					href={choreHref(chore.choreId)}
					layout="row"
				/>
			</li>
		{/each}
	</ul>
{/snippet}

<section {...rest} aria-labelledby={id} class={['flex flex-col gap-12', className]} data-testid="week-day-list">
	<div class="flex items-start justify-between gap-12">
		<div class="flex flex-col gap-2">
			<h2 {id} class="font-display text-[22px] font-bold text-text-primary">{heading.medium}</h2>
			<p class="text-[12px] text-text-secondary" data-testid="day-summary">
				{chores.length === 0 ? 'No chores' : `${plural(chores.length, 'chore')} · ${done} completed`}
			</p>
		</div>
		{#if day === week.today}
			<span class="rounded-[8px] bg-surface-accent-orange-subtle px-8 py-4 text-[11px] font-semibold text-text-orange"
				>Today</span
			>
		{/if}
	</div>
	{#if chores.length === 0}
		<p class="rounded-[12px] border border-border-subtle bg-surface-default p-14 text-[13px] text-text-secondary">
			No chores scheduled
		</p>
	{:else}
		{@render list(chores)}
	{/if}
	{#if anyDay.length > 0}
		<h3 class="pt-8 font-display text-[15px] font-semibold text-text-primary" data-testid="any-day">
			Any day this week
		</h3>
		{@render list(anyDay)}
	{/if}
</section>
