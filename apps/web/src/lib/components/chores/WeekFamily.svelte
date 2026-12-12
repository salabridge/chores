<script lang="ts">
	import {
		type ChoresWeek,
		dayHeading,
		familyRows,
		type WeekChore,
		weekDates,
		weekRangeLabel,
	} from '#lib/chores-week.js';
	import MemberAvatar from '../ui/MemberAvatar.svelte';
	import WeekChoreCard from './WeekChoreCard.svelte';

	/**
	 * The whole household's week (SB-106): a table with one row per member and
	 * a column per day, so screen readers announce the member and day for each
	 * chore. Any day chores get a column at the start when there are any.
	 * Below `md` it scrolls sideways with the member column pinned.
	 */
	interface Props {
		week: ChoresWeek;
		basePath?: string;
	}

	let { week, basePath = '/chores' }: Props = $props();

	const dates = $derived(weekDates(week.weekStart));
	const rows = $derived(familyRows(week));
	const showAnyDay = $derived(week.chores.some((c) => c.anyDay));
</script>

{#snippet cell(chores: WeekChore[])}
	{#if chores.length > 0}
		<ul class="flex flex-col gap-8">
			{#each chores as chore (chore.key)}
				<li class="flex flex-col">
					<WeekChoreCard {chore} members={week.members} names={week.names} {basePath} />
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<div
	class="overflow-x-auto rounded-[12px] border border-border-subtle bg-surface-default"
	data-testid="week-family"
>
	<table class="w-full min-w-[1040px] table-fixed border-collapse text-left">
		<caption class="sr-only">Chores for {weekRangeLabel(week.weekStart)}, by household member</caption>
		<!-- Fixed widths, so an empty day keeps its share of the row. -->
		<colgroup>
			<col class="w-[136px]" />
			{#if showAnyDay}<col class="w-[160px]" />{/if}
			{#each dates as date (date)}<col />{/each}
		</colgroup>
		<thead>
			<tr class="border-b border-border-subtle">
				<th
					scope="col"
					class="sticky left-0 z-10 bg-surface-default p-10 font-display text-[12px] font-semibold text-text-secondary"
				>
					Member
				</th>
				{#if showAnyDay}
					<th
						scope="col"
						class="p-10 font-display text-[12px] font-semibold text-text-secondary"
					>
						Any day
					</th>
				{/if}
				{#each dates as date (date)}
					{@const heading = dayHeading(date)}
					{@const isToday = date === week.today}
					<th
						scope="col"
						data-today={isToday || undefined}
						class={[
							'p-10 font-display text-text-primary',
							isToday && 'bg-surface-accent-orange-subtle',
						]}
					>
						<span class="flex flex-wrap items-baseline gap-6">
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
						</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.member?.id ?? 'unassigned')}
				<tr class="border-b border-border-subtle align-top last:border-b-0" data-testid="family-row">
					<th
						scope="row"
						class="sticky left-0 z-10 bg-surface-default p-10 text-left font-display text-[13px] font-semibold text-text-primary"
					>
						{#if row.member}
							<span class="flex items-center gap-8">
								<MemberAvatar
									name={row.member.name}
									initial={row.member.avatarInitial}
									tone={row.member.avatarColor}
									size="sm"
									aria-hidden="true"
								/>
								<span class="min-w-0 break-words" data-testid="member-name">{row.member.name}</span>
							</span>
						{:else}
							<span class="text-text-secondary" data-testid="member-name">Unassigned</span>
						{/if}
					</th>
					{#if showAnyDay}
						<td class="p-8">{@render cell(row.anyDay)}</td>
					{/if}
					{#each row.days as chores, i (dates[i])}
						<td class={['p-8', dates[i] === week.today && 'bg-surface-accent-orange-subtle']}
							>{@render cell(chores)}</td
						>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
