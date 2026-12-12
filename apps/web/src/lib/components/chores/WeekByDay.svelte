<script lang="ts">
	import {
		anyDayChores,
		type ChoresWeek,
		choresOn,
		dayHeading,
		weekDates,
	} from '#lib/chores-week.js';
	import WeekChoreCard from './WeekChoreCard.svelte';

	/**
	 * The week as seven day columns (SB-106), with Any day chores in a row
	 * above them. Below `md` the days stack (Any day, then Monday to Sunday)
	 * and today's section is scrolled into view.
	 */
	interface Props {
		week: ChoresWeek;
		basePath?: string;
	}

	let { week, basePath = '/chores' }: Props = $props();

	const id = $props.id();
	const dates = $derived(weekDates(week.weekStart));
	const anyDay = $derived(anyDayChores(week));

	let days = $state<HTMLElement | null>(null);

	// Stacked, today can be far down the page; side by side, it's in view.
	$effect(() => {
		void week.weekStart;
		const today = days?.querySelector<HTMLElement>('[data-today="true"]');
		if (today && window.matchMedia('(max-width: 47.99rem)').matches) {
			today.scrollIntoView({ block: 'start' });
		}
	});
</script>

<div class="flex flex-col gap-12" data-testid="week-by-day">
	{#if anyDay.length > 0}
		<section
			aria-labelledby={`${id}-any`}
			data-testid="any-day"
			class="flex flex-col gap-8 rounded-[12px] border border-border-subtle bg-surface-default p-12"
		>
			<h3 id={`${id}-any`} class="font-display text-[13px] font-bold text-text-primary">
				Any day
			</h3>
			<ul class="grid gap-8 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
				{#each anyDay as chore (chore.key)}
					<li class="flex flex-col"><WeekChoreCard {chore} members={week.members} names={week.names} {basePath} /></li>
				{/each}
			</ul>
		</section>
	{/if}

	<div bind:this={days} class="flex flex-col gap-12 md:grid md:grid-cols-7 md:gap-8">
		{#each dates as date (date)}
			{@const heading = dayHeading(date)}
			{@const isToday = date === week.today}
			{@const chores = choresOn(week, date)}
			<section
				aria-labelledby={`${id}-${date}`}
				data-testid="week-day"
				data-today={isToday || undefined}
				class={[
					'flex min-w-0 scroll-mt-16 flex-col gap-8 rounded-[12px] p-10',
					isToday
						? 'border-2 border-border-orange bg-surface-accent-orange-subtle'
						: 'border border-border-subtle bg-background-base',
				]}
			>
				<h3
					id={`${id}-${date}`}
					class="flex flex-wrap items-baseline gap-6 font-display text-text-primary"
				>
					<span aria-hidden="true" class="text-[12px] font-semibold text-text-secondary"
						>{heading.short}</span
					>
					<span aria-hidden="true" class="text-[16px] font-bold">{heading.day}</span>
					<span class="sr-only">{heading.long}</span>
					{#if isToday}
						<span
							class="rounded-full bg-accent-orange px-6 py-2 text-[10px] font-bold text-text-default"
							>Today</span
						>
					{/if}
				</h3>
				{#if chores.length > 0}
					<ul class="flex flex-col gap-8">
						{#each chores as chore (chore.key)}
							<li class="flex flex-col">
								<WeekChoreCard {chore} members={week.members} names={week.names} {basePath} />
							</li>
						{/each}
					</ul>
				{:else}
					<p class="text-[12px] text-text-secondary">Nothing due</p>
				{/if}
			</section>
		{/each}
	</div>
</div>
