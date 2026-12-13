<script lang="ts">
	import { addDays } from '@chore/db/recurrence';
	import {
		type ChoresWeek,
		choresOn,
		initialDay,
		latestWeekStart,
		scopedWeek,
		TODAY_PATH,
		type WeekScope,
		weekDates,
		weekHref,
		weekMonday,
		weekProgress,
		weekTitle,
	} from '#lib/chores-week.js';
	import { choreHref as defaultChoreHref } from '#lib/today.js';
	import Callout from '../ui/Callout.svelte';
	import PrimaryButton from '../ui/PrimaryButton.svelte';
	import SecondaryButton from '../ui/SecondaryButton.svelte';
	import SegmentedLinks from '../ui/SegmentedLinks.svelte';
	import ChoreTypeTag from './ChoreTypeTag.svelte';
	import WeekDayGrid from './WeekDayGrid.svelte';
	import WeekDayList from './WeekDayList.svelte';
	import WeekDayPicker from './WeekDayPicker.svelte';
	import WeekFamilyDay from './WeekFamilyDay.svelte';
	import WeekFamilyGrid from './WeekFamilyGrid.svelte';
	import WeekProgressCard from './WeekProgressCard.svelte';

	/**
	 * The Chore week (SB-106): the Today tab's Week view. My chores shows the
	 * viewer's week, Whole family everyone's. From lg it's the desktop mock:
	 * seven day columns, or a member-by-day table for the family. Below lg it's
	 * the phone mock: a day strip, then the picked day's chores. The week and
	 * scope are in the URL; while another week loads, this one stays on screen.
	 */
	interface Props {
		/** The week to show; null when it failed to load. */
		week: ChoresWeek | null;
		/** My chores or Whole family. */
		weekScope: WeekScope;
		/** The member looking: "My chores" and "My Turn" are theirs. */
		viewerId: string;
		/** A different week or scope is loading. */
		loading?: boolean;
		/** The week failed to load. */
		error?: boolean;
		onretry?: () => void;
		/** Where the Today tab lives (stories pass `#` links). */
		basePath?: string;
		choreHref?: (choreId: string) => string;
		/** Offered on an empty week to someone who can add chores (a parent). */
		createHref?: string | null;
	}

	let {
		week,
		weekScope: scope,
		viewerId,
		loading = false,
		error = false,
		onretry,
		basePath = TODAY_PATH,
		choreHref = defaultChoreHref,
		createHref = null,
	}: Props = $props();

	const shown = $derived(week ? scopedWeek(week, scope, viewerId) : null);
	const progress = $derived(
		shown ? weekProgress(shown.chores, scope === 'mine' ? viewerId : undefined) : null,
	);
	const thisWeek = $derived(week ? weekMonday(week.today) : null);
	const title = $derived(week ? weekTitle(week.weekStart) : null);
	// The week param only when it isn't the current week, so links stay short.
	const weekParam = $derived(week && week.weekStart !== thisWeek ? week.weekStart : null);

	const viewOptions = $derived([
		{ href: basePath, label: 'Today' },
		{ href: weekHref(null, scope, basePath), label: 'Week', current: true },
	]);
	const scopeOptions = $derived([
		{ href: weekHref(weekParam, 'mine', basePath), label: 'My chores', current: scope === 'mine' },
		{
			href: weekHref(weekParam, 'family', basePath),
			label: 'Whole family',
			current: scope === 'family',
		},
	]);

	// The phone's picked day, reset to today (or Monday) when the week changes.
	let picked = $state<{ weekStart: string; day: string } | null>(null);
	const selectedDay = $derived(
		week && picked?.weekStart === week.weekStart ? picked.day : week ? initialDay(week) : '',
	);
	const counts = $derived(
		shown
			? Object.fromEntries(
					weekDates(shown.weekStart).map((d) => [d, choresOn(shown, d).length]),
				)
			: {},
	);
</script>

{#snippet chevron(direction: 'left' | 'right')}
	<svg
		class="size-[16px]"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		><path d={direction === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} /></svg
	>
{/snippet}

<div class="flex flex-col gap-20 px-20 pt-20 pb-24 lg:gap-24 lg:p-0" aria-busy={loading}>
	<div class="flex flex-col gap-12 lg:flex-row lg:items-center lg:justify-between lg:gap-24">
		<div class="flex items-center justify-between gap-12">
			<div class="flex flex-col gap-4">
				<p class="hidden text-[11px] font-bold tracking-[0.04em] text-text-orange uppercase lg:block">
					Chores
				</p>
				<h1 class="font-display text-[30px] font-semibold text-text-primary lg:text-[40px]">
					Chore week
				</h1>
				<p class="hidden text-[14px] text-text-secondary lg:block">
					See what’s done and what’s coming up this week.
				</p>
			</div>
			<SegmentedLinks label="View" options={viewOptions} class="shrink-0 lg:hidden" />
		</div>
		<div class="flex items-center gap-16">
			<SegmentedLinks
				label="Whose chores"
				options={scopeOptions}
				width="fill"
				noscroll
				class="w-full lg:w-auto"
			/>
			<div class="hidden shrink-0 lg:block">
				<SegmentedLinks label="View" options={viewOptions} />
			</div>
		</div>
	</div>

	{#if error || !shown || !progress || !title || !thisWeek}
		<Callout tone="warning" title="This week couldn’t be loaded" role="alert" data-testid="week-error">
			<div class="flex flex-col items-start gap-12">
				<p>Check your connection and try again.</p>
				<SecondaryButton variant="tinted" tone="amber" onclick={() => onretry?.()}>Try again</SecondaryButton>
			</div>
		</Callout>
	{:else}
		<WeekProgressCard weekScope={scope} done={progress.done} total={progress.total} points={progress.points} />

		{#if shown.chores.length === 0}
			<Callout tone="info" title="No chores this week" data-testid="week-empty">
				<div class="flex flex-col items-start gap-12">
					<p>
						{scope === 'mine'
							? 'You have nothing scheduled between these dates.'
							: 'Nobody has anything scheduled between these dates.'}
					</p>
					{#if createHref}
						<PrimaryButton href={createHref}>Create a chore</PrimaryButton>
					{/if}
				</div>
			</Callout>
		{/if}

		<section
			aria-labelledby="week-range"
			class={[
				'overflow-hidden rounded-[16px] border border-border-subtle bg-surface-default transition-opacity',
				loading && 'opacity-60',
			]}
			data-testid="week-calendar"
		>
			<div class="flex items-start justify-between gap-12 p-16 lg:items-center lg:py-14">
				<div class="flex flex-col gap-2">
					<h2 id="week-range" class="font-display text-[24px] leading-tight font-bold text-text-primary">
						{title.range}<span class="sr-only">, {week?.weekStart.slice(0, 4)}</span>
					</h2>
					<p class="text-[12px] text-text-secondary">
						Week {title.number}
						{#if loading}<span role="status"> · Loading…</span>{/if}
					</p>
				</div>
				<div class="flex items-center gap-16">
					<div class="hidden items-center gap-16 lg:flex">
						<ChoreTypeTag shared={false} class="font-normal! text-text-secondary!" />
						<ChoreTypeTag shared class="font-normal! text-text-secondary!" />
					</div>
					<nav aria-label="Week" class="flex items-center gap-8">
						{#if shown.weekStart !== thisWeek}
							<SecondaryButton href={weekHref(null, scope, basePath)} data-sveltekit-noscroll class="px-12! py-6! text-[13px]!"
								>This week</SecondaryButton
							>
						{/if}
						<SecondaryButton
							variant="icon"
							href={weekHref(addDays(shown.weekStart, -7), scope, basePath)}
							aria-label="Previous week"
							data-sveltekit-noscroll
							class="size-[38px]!">{@render chevron('left')}</SecondaryButton
						>
						{#if shown.weekStart < latestWeekStart(shown.today)}
							<SecondaryButton
								variant="icon"
								href={weekHref(addDays(shown.weekStart, 7), scope, basePath)}
								aria-label="Next week"
								data-sveltekit-noscroll
								class="size-[38px]!">{@render chevron('right')}</SecondaryButton
							>
						{/if}
					</nav>
				</div>
			</div>

			<WeekDayPicker
				class="px-12 pb-12 lg:hidden"
				weekStart={shown.weekStart}
				today={shown.today}
				{counts}
				bind:selected={() => selectedDay, (day) => (picked = { weekStart: shown.weekStart, day })}
			/>

			{#if scope === 'mine'}
				<WeekDayGrid class="hidden lg:flex" week={shown} {viewerId} {choreHref} />
			{:else}
				<WeekFamilyGrid class="hidden lg:block" week={shown} {viewerId} {choreHref} />
			{/if}
		</section>

		{#if scope === 'mine'}
			<WeekDayList class="lg:hidden" week={shown} {viewerId} day={selectedDay} {choreHref} />
		{:else}
			<WeekFamilyDay class="lg:hidden" week={shown} {viewerId} day={selectedDay} {choreHref} />
			<p class="hidden justify-end text-[12px] text-text-secondary lg:flex">
				<span aria-hidden="true">—&nbsp;</span>No chores scheduled
			</p>
		{/if}
	{/if}
</div>
