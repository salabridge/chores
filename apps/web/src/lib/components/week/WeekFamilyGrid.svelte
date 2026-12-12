<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { avatarTextColor } from '#lib/avatar-color.js';
	import {
		type ChoresWeek,
		dayHeading,
		familyRows,
		familyStatusClass,
		familyStatusText,
		rowCounts,
		type WeekChore,
		weekDates,
		weekTitle,
	} from '#lib/chores-week.js';
	import { choreHref as defaultChoreHref } from '#lib/today.js';

	/**
	 * The desktop Chore week's Whole family grid (SB-106): a table with one row
	 * per member (in list order, each with how many they've done) and a
	 * column per day, so screen readers announce the member and day for each
	 * chore. Any day chores get a column at the start when there are any, and
	 * chores nobody has go in a final Unassigned row.
	 */
	interface Props extends HTMLAttributes<HTMLDivElement> {
		week: ChoresWeek;
		viewerId: string;
		choreHref?: (choreId: string) => string;
	}

	let { week, viewerId, choreHref = defaultChoreHref, class: className, ...rest }: Props = $props();

	const dates = $derived(weekDates(week.weekStart));
	const rows = $derived(familyRows(week));
	const showAnyDay = $derived(week.chores.some((c) => c.anyDay));
</script>

{#snippet cell(chores: WeekChore[])}
	{#if chores.length === 0}
		<span class="block px-4 text-[14px] text-text-secondary" aria-hidden="true">—</span>
		<span class="sr-only">No chores scheduled</span>
	{:else}
		<ul class="flex flex-col gap-8">
			{#each chores as chore (chore.key)}
				<li class="flex flex-col">
					<a
						href={choreHref(chore.choreId)}
						data-testid="family-chore"
						data-forecast={chore.forecast || undefined}
						class={[
							'flex min-w-0 flex-col gap-4 rounded-[8px] border px-8 py-6 transition-colors hover:border-border-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-orange',
							chore.forecast && 'border-dashed',
							!chore.done && chore.shared && chore.date <= week.today && chore.endDate >= week.today
								? 'border-border-blue/60 bg-surface-accent-blue-subtle'
								: 'border-border-subtle bg-background-base',
						]}
					>
						<span class="font-display text-[13px] leading-[1.3] font-semibold break-words text-text-primary"
							>{chore.title}</span
						>
						<span
							class={['text-[11px] font-semibold', familyStatusClass(chore, viewerId, week.today)]}
							data-testid="family-status">{familyStatusText(chore, viewerId, week.today)}</span
						>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<div {...rest} class={['overflow-x-auto border-t border-border-subtle', className]} data-testid="week-family">
	<table class="w-full min-w-[1040px] table-fixed border-collapse text-left">
		<caption class="sr-only">Chores for {weekTitle(week.weekStart).range}, by household member</caption>
		<colgroup>
			<col class="w-[152px]" />
			{#if showAnyDay}<col class="w-[150px]" />{/if}
			{#each dates as date (date)}<col />{/each}
		</colgroup>
		<thead>
			<tr class="border-b border-border-subtle">
				<th
					scope="col"
					class="sticky left-0 z-10 bg-surface-default px-16 py-12 font-display text-[13px] font-semibold text-text-secondary"
				>
					Family member
				</th>
				{#if showAnyDay}
					<th scope="col" class="border-l border-border-subtle px-10 py-12 font-display text-[12px] font-semibold text-text-secondary">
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
							'border-l border-border-subtle px-10 py-12 font-display',
							isToday && 'bg-surface-accent-orange-subtle',
						]}
					>
						<span class="flex items-center justify-between gap-6">
							<span
								aria-hidden="true"
								class={['text-[12px] font-semibold', isToday ? 'text-text-orange' : 'text-text-secondary']}
								>{heading.weekday}</span
							>
							{#if isToday}
								<span
									aria-hidden="true"
									class="rounded-[8px] bg-background-base px-6 py-2 text-[10px] font-semibold text-text-orange"
									>Today</span
								>
							{/if}
						</span>
						<span
							aria-hidden="true"
							class={['block text-[22px] leading-tight font-bold', isToday ? 'text-text-orange' : 'text-text-primary']}
							>{heading.day}</span
						>
						<span class="sr-only">{heading.long}{isToday ? ', today' : ''}</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.member?.id ?? 'unassigned')}
				{@const counts = rowCounts(row)}
				{@const color = avatarTextColor(row.member?.avatarColor)}
				<tr class="border-b border-border-subtle align-top last:border-b-0" data-testid="family-row">
					<th scope="row" class="sticky left-0 z-10 bg-surface-default px-16 py-12 text-left">
						<span class="flex flex-col gap-4">
							{#if row.member}
								<span
									class={['font-display text-[18px] font-bold break-words', color.class]}
									style={color.style}
									data-testid="member-name">{row.member.name}</span
								>
							{:else}
								<span class="font-display text-[16px] font-bold text-text-secondary" data-testid="member-name"
									>Unassigned</span
								>
							{/if}
							<span class="text-[12px] font-normal text-text-secondary" data-testid="member-progress">
								{counts.total === 0 ? 'Nothing this week' : `${counts.done} of ${counts.total} done`}
							</span>
						</span>
					</th>
					{#if showAnyDay}
						<td class="border-l border-border-subtle p-8">{@render cell(row.anyDay)}</td>
					{/if}
					{#each row.days as chores, i (dates[i])}
						<td
							class={[
								'border-l border-border-subtle p-8',
								dates[i] === week.today && 'bg-surface-accent-orange-subtle',
							]}>{@render cell(chores)}</td
						>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
