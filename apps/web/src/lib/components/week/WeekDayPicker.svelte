<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { dayHeading, weekDates } from '#lib/chores-week.js';
	import { plural } from '#lib/overview.js';

	/**
	 * The phone Chore week's day strip (SB-106): Mon to Sun with a dot under
	 * each day that has chores. Picking a day shows it below; the selected
	 * day is pressed and outlined, and today is orange.
	 */
	interface Props extends Omit<HTMLAttributes<HTMLFieldSetElement>, 'onselect'> {
		weekStart: string;
		today: string;
		/** The selected day. Bindable. */
		selected: string;
		/** How many chores each date has. */
		counts: Record<string, number>;
	}

	let {
		weekStart,
		today,
		selected = $bindable(),
		counts,
		class: className,
		...rest
	}: Props = $props();

	const dates = $derived(weekDates(weekStart));
</script>

<fieldset {...rest} class={['grid grid-cols-7 gap-4', className]}>
	<legend class="sr-only">Day</legend>
	{#each dates as date (date)}
		{@const heading = dayHeading(date)}
		{@const count = counts[date] ?? 0}
		{@const isSelected = date === selected}
		{@const isToday = date === today}
		<button
			type="button"
			aria-pressed={isSelected}
			aria-label="{heading.long}{isToday ? ', today' : ''}: {count ? plural(count, 'chore') : 'no chores'}"
			data-testid="day-option"
			onclick={() => (selected = date)}
			class={[
				'flex flex-col items-center gap-4 rounded-[10px] border py-8 font-display transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-orange',
				isSelected
					? 'border-border-orange bg-surface-accent-orange-subtle'
					: 'border-transparent hover:border-border-subtle',
				isToday || isSelected ? 'text-text-orange' : 'text-text-primary',
			]}
		>
			<span
				class={['text-[11px] font-semibold', !(isToday || isSelected) && 'text-text-secondary']}
				aria-hidden="true">{heading.short}</span
			>
			<span class="text-[20px] leading-none font-bold" aria-hidden="true">{heading.day}</span>
			<span
				class={[
					'size-[4px] rounded-full',
					count === 0 ? 'bg-transparent' : isSelected || isToday ? 'bg-accent-orange' : 'bg-border-muted',
				]}
				aria-hidden="true"
			></span>
		</button>
	{/each}
</fieldset>
