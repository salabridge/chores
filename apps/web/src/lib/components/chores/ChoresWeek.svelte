<script lang="ts">
	import { addDays } from '@chore/db/recurrence';
	import type { Snippet } from 'svelte';
	import {
		type ChoresWeek,
		parseWeekLayout,
		type WeekLayout,
		weekHref,
		weekMonday,
		weekRangeLabel,
	} from '#lib/chores-week.js';
	import Callout from '../ui/Callout.svelte';
	import ChoiceChips from '../ui/ChoiceChips.svelte';
	import PrimaryButton from '../ui/PrimaryButton.svelte';
	import SecondaryButton from '../ui/SecondaryButton.svelte';
	import WeekByDay from './WeekByDay.svelte';
	import WeekFamily from './WeekFamily.svelte';

	/**
	 * The Chores page's Week view (SB-106): the layout control, week
	 * navigation, and the By day or Family calendar. Week links are plain
	 * links (`?view=week&week=…`), so the week is in the URL; while the next
	 * week loads, the current one stays on screen.
	 */
	interface Props {
		/** The week to show; null when it failed to load. */
		week: ChoresWeek | null;
		/** By day or Family. Bindable. */
		layout?: WeekLayout;
		/** A different week is loading. */
		loading?: boolean;
		/** The week failed to load. */
		error?: boolean;
		onretry?: () => void;
		basePath?: string;
		createHref?: string;
		/** Rendered first in the toolbar: the List / Week control. */
		viewControl?: Snippet;
	}

	let {
		week,
		layout = $bindable('day'),
		loading = false,
		error = false,
		onretry,
		basePath = '/chores',
		createHref = '/chores/new',
		viewControl,
	}: Props = $props();

	const layoutOptions = [
		{ value: 'day', label: 'By day' },
		{ value: 'family', label: 'Family' },
	];

	const thisWeek = $derived(week ? weekMonday(week.today) : null);
</script>

<div class="flex flex-col gap-24" aria-busy={loading}>
	<div class="flex flex-wrap items-center gap-x-24 gap-y-12">
		{@render viewControl?.()}
		<div class="flex flex-wrap items-center gap-12">
			<span class="text-[13px] font-semibold text-text-secondary">Layout</span>
			<ChoiceChips
				label="Layout"
				options={layoutOptions}
				bind:value={() => layout, (v) => (layout = parseWeekLayout(v))}
			/>
		</div>
	</div>

	{#if error}
		<Callout tone="warning" title="This week couldn’t be loaded" role="alert" data-testid="week-error">
			<div class="flex flex-col items-start gap-12">
				<p>Check your connection and try again.</p>
				<SecondaryButton variant="tinted" tone="amber" onclick={() => onretry?.()}
					>Try again</SecondaryButton
				>
			</div>
		</Callout>
	{:else if week && thisWeek}
		<div class="flex flex-wrap items-center justify-between gap-12">
			<div class="flex items-center gap-12">
				<h2 class="font-display text-[18px] font-bold text-text-primary" data-testid="week-range">
					{weekRangeLabel(week.weekStart)}
				</h2>
				{#if loading}
					<span role="status" class="text-[12px] text-text-secondary">Loading…</span>
				{/if}
			</div>
			<nav aria-label="Week" class="flex items-center gap-8">
				<SecondaryButton
					variant="icon"
					href={weekHref(addDays(week.weekStart, -7), basePath)}
					aria-label="Previous week"
				>
					<svg
						class="size-[16px]"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg
					>
				</SecondaryButton>
				<SecondaryButton
					href={weekHref(thisWeek, basePath)}
					aria-current={week.weekStart === thisWeek ? 'date' : undefined}>This week</SecondaryButton
				>
				<SecondaryButton
					variant="icon"
					href={weekHref(addDays(week.weekStart, 7), basePath)}
					aria-label="Next week"
				>
					<svg
						class="size-[16px]"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg
					>
				</SecondaryButton>
			</nav>
		</div>

		<div class={['transition-opacity', loading && 'opacity-60']}>
			{#if week.chores.length === 0}
				<Callout tone="info" title="No chores this week" data-testid="week-empty">
					<div class="flex flex-col items-start gap-12">
						<p>Nothing is due between these dates.</p>
						<PrimaryButton href={createHref}>Create a chore</PrimaryButton>
					</div>
				</Callout>
			{:else if layout === 'family'}
				<WeekFamily {week} {basePath} />
			{:else}
				<WeekByDay {week} {basePath} />
			{/if}
		</div>
	{/if}
</div>
