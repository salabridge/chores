<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import {
		anyDayChores,
		type ChoresWeek,
		choresOn,
		dayHeading,
		weekDates,
	} from '#lib/chores-week.js';
	import { choreHref as defaultChoreHref } from '#lib/today.js';
	import WeekChoreCard from './WeekChoreCard.svelte';

	/**
	 * The desktop Chore week's My chores grid (SB-106): seven day columns,
	 * Monday first, each with its heading and the viewer's chores. Today's
	 * column is tinted and labelled. Chores with no single due day sit once in
	 * an Any day row above the columns.
	 */
	interface Props extends HTMLAttributes<HTMLDivElement> {
		/** The week, already narrowed to the viewer's chores. */
		week: ChoresWeek;
		viewerId: string;
		choreHref?: (choreId: string) => string;
	}

	let { week, viewerId, choreHref = defaultChoreHref, class: className, ...rest }: Props = $props();

	const dates = $derived(weekDates(week.weekStart));
	const anyDay = $derived(anyDayChores(week));
	const idPrefix = $props.id();
</script>

<div {...rest} class={['flex flex-col', className]} data-testid="week-day-grid">
	{#if anyDay.length > 0}
		<section
			aria-labelledby="{idPrefix}-any"
			class="flex flex-col gap-10 border-t border-border-subtle p-12"
			data-testid="any-day"
		>
			<h3 id="{idPrefix}-any" class="font-display text-[12px] font-semibold text-text-secondary">
				Any day this week
			</h3>
			<ul class="grid grid-cols-4 gap-10 xl:grid-cols-6">
				{#each anyDay as chore (chore.key)}
					<li class="flex flex-col">
						<WeekChoreCard
							{chore}
							{viewerId}
							today={week.today}
							names={week.names}
							href={choreHref(chore.choreId)}
						/>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	<div class="grid min-h-[480px] grid-cols-7 border-t border-border-subtle">
		{#each dates as date (date)}
			{@const heading = dayHeading(date)}
			{@const isToday = date === week.today}
			{@const chores = choresOn(week, date)}
			<section
				aria-labelledby="{idPrefix}-{date}"
				data-testid="week-day"
				data-today={isToday || undefined}
				class={[
					'flex min-w-0 flex-col gap-10 border-l border-border-subtle px-10 pt-12 pb-16 first:border-l-0',
					isToday && 'bg-surface-accent-orange-subtle shadow-[inset_0_0_0_1px_var(--color-border-orange)]',
				]}
			>
				<h3 id="{idPrefix}-{date}" class="flex flex-col gap-4 px-2 font-display">
					<span class="flex min-h-[22px] items-center justify-between gap-6">
						<span
							aria-hidden="true"
							class={['text-[12px] font-semibold', isToday ? 'text-text-orange' : 'text-text-secondary']}
							>{heading.weekday}</span
						>
						{#if isToday}
							<span
								aria-hidden="true"
								class="rounded-[8px] bg-background-base px-8 py-4 text-[10px] font-semibold text-text-orange"
								>Today</span
							>
						{/if}
					</span>
					<span
						aria-hidden="true"
						class={['text-[24px] leading-none font-bold', isToday ? 'text-text-orange' : 'text-text-primary']}
						>{heading.day}</span
					>
					<span class="sr-only">{heading.long}{isToday ? ', today' : ''}</span>
				</h3>
				{#if chores.length === 0}
					<p class="px-2 pt-6 text-[12px] text-text-secondary">No chores scheduled</p>
				{:else}
					<ul class="flex flex-col gap-10">
						{#each chores as chore (chore.key)}
							<li class="flex flex-col">
								<WeekChoreCard
									{chore}
									{viewerId}
									today={week.today}
									names={week.names}
									href={choreHref(chore.choreId)}
								/>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		{/each}
	</div>
</div>
