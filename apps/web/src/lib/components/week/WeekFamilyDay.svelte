<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { avatarTextColor } from '#lib/avatar-color.js';
	import {
		type ChoresWeek,
		dayHeading,
		familyRows,
		familyStatusClass,
		familyStatusText,
		weekDates,
	} from '#lib/chores-week.js';
	import { plural } from '#lib/overview.js';
	import { choreHref as defaultChoreHref } from '#lib/today.js';

	/**
	 * The phone Chore week's Whole family list (SB-106): the picked day, one
	 * card per member with their chores and each one's status. Members with
	 * nothing that day still get a card. Any day chores are listed under
	 * their person, marked "Any day".
	 */
	interface Props extends HTMLAttributes<HTMLElement> {
		week: ChoresWeek;
		viewerId: string;
		/** The picked day. */
		day: string;
		choreHref?: (choreId: string) => string;
	}

	let { week, viewerId, day, choreHref = defaultChoreHref, class: className, ...rest }: Props = $props();

	const dayIndex = $derived(weekDates(week.weekStart).indexOf(day));
	const groups = $derived(
		familyRows(week)
			.map((row) => ({
				member: row.member,
				chores: [...(row.days[dayIndex] ?? []), ...row.anyDay],
			}))
			.filter((g) => g.member !== null || g.chores.length > 0),
	);
	const dayChores = $derived(groups.flatMap((g) => g.chores).filter((c) => !c.anyDay));
	const done = $derived(dayChores.filter((c) => c.done).length);
	const heading = $derived(dayHeading(day));
	const id = $props.id();
</script>

<section {...rest} aria-labelledby={id} class={['flex flex-col gap-12', className]} data-testid="week-family-day">
	<div class="flex items-start justify-between gap-12">
		<div class="flex flex-col gap-2">
			<h2 {id} class="font-display text-[22px] font-bold text-text-primary">{heading.medium}</h2>
			<p class="text-[12px] text-text-secondary" data-testid="day-summary">
				{dayChores.length === 0 ? 'No chores' : `${plural(dayChores.length, 'chore')} · ${done} completed`}
			</p>
		</div>
		{#if day === week.today}
			<span class="rounded-[8px] bg-surface-accent-orange-subtle px-8 py-4 text-[11px] font-semibold text-text-orange"
				>Today</span
			>
		{/if}
	</div>
	<ul class="flex flex-col gap-12">
		{#each groups as group (group.member?.id ?? 'unassigned')}
			{@const color = avatarTextColor(group.member?.avatarColor)}
			{@const groupId = `${id}-${group.member?.id ?? 'unassigned'}`}
			<li>
				<section
					aria-labelledby={groupId}
					class="overflow-hidden rounded-[12px] border border-border-subtle bg-surface-default"
					data-testid="family-group"
				>
					<div class="flex items-center justify-between gap-12 px-14 py-10">
						<h3
							id={groupId}
							class={['font-display text-[17px] font-bold', group.member ? color.class : 'text-text-secondary']}
							style={group.member ? color.style : undefined}
						>
							{group.member?.name ?? 'Unassigned'}
						</h3>
						<p class="text-[12px] text-text-secondary">
							{group.chores.length === 0 ? 'No chores scheduled' : plural(group.chores.length, 'chore')}
						</p>
					</div>
					{#if group.chores.length > 0}
						<ul>
							{#each group.chores as chore (chore.key)}
								<li class="border-t border-border-subtle">
									<a
										href={choreHref(chore.choreId)}
										data-testid="family-chore"
										class="flex items-center justify-between gap-12 px-14 py-10 transition-colors hover:bg-background-base focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-orange"
									>
										<span class="min-w-0 font-display text-[14px] font-semibold break-words text-text-primary"
											>{chore.title}</span
										>
										<span
											class={['shrink-0 text-right text-[12px] font-semibold', familyStatusClass(chore, viewerId, week.today)]}
											data-testid="family-status"
											>{chore.anyDay ? 'Any day · ' : ''}{familyStatusText(chore, viewerId, week.today)}</span
										>
									</a>
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			</li>
		{/each}
	</ul>
</section>
