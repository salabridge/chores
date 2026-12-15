<script lang="ts">
	import {
		dateRangeLabel,
		myStatusText,
		otherTurnText,
		STATUS_TEXT_CLASS,
		type WeekChore,
		weekChoreDue,
		weekChoreStatus,
	} from '#lib/chores-week.js';
	import ChoreTypeTag from './ChoreTypeTag.svelte';

	/**
	 * One of the viewer's chores on the Chore week (SB-106). `layout="tile"` is
	 * the desktop day column's card (type, title, status, details stacked);
	 * `layout="row"` is the phone day list's (title and type, then status and
	 * details). Open chores are tinted by type and done ones are plain; the
	 * status is always spelled out, so neither relies on colour.
	 */
	interface Props {
		chore: WeekChore;
		viewerId: string;
		today: string;
		/** Display names by member id, removed members included. */
		names: Record<string, string>;
		href: string;
		layout?: 'tile' | 'row';
	}

	let { chore, viewerId, today, names, href, layout = 'tile' }: Props = $props();

	const status = $derived(weekChoreStatus(chore, viewerId, today));
	const statusText = $derived(myStatusText(chore, viewerId, today));
	const details = $derived.by(() => {
		if (chore.done) {
			const by = chore.doneById && chore.doneById !== viewerId ? names[chore.doneById] : null;
			return by ? `By ${by}` : null;
		}
		const parts = [`${chore.points} pts`];
		const turn = otherTurnText(chore, viewerId, names);
		if (turn) parts.unshift(turn);
		const due = weekChoreDue(chore);
		if (due) parts.push(due);
		if (chore.anyDay) parts.push(dateRangeLabel(chore.date, chore.endDate, { year: false }));
		return parts.join(' · ');
	});
</script>

{#snippet statusLine()}
	<span
		class={['inline-flex items-center gap-4 text-[12px] font-semibold', STATUS_TEXT_CLASS[status]]}
		data-testid="chore-status"
	>
		{#if status === 'done'}
			<svg
				class="size-[12px] shrink-0"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="3"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
				data-icon="check"><path d="M20 6 9 17l-5-5" /></svg
			>
		{/if}
		{statusText}
	</span>
{/snippet}

<a
	{href}
	data-testid="week-chore"
	data-status={status}
	data-forecast={chore.forecast || undefined}
	class={[
		'flex min-w-0 rounded-[10px] border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-orange',
		layout === 'tile' ? 'flex-col gap-6 p-10' : 'flex-col gap-6 px-14 py-12',
		chore.forecast && 'border-dashed',
		chore.done
			? 'border-border-subtle bg-surface-default hover:border-border-muted'
			: chore.shared
				? 'border-border-blue/50 bg-surface-accent-blue-subtle hover:border-border-blue'
				: 'border-border-orange/50 bg-surface-accent-orange-subtle hover:border-border-orange',
	]}
>
	{#if layout === 'tile'}
		<ChoreTypeTag shared={chore.shared} />
		<span
			class="font-display text-[14px] leading-[1.3] font-semibold break-words text-text-primary"
			data-testid="week-chore-title">{chore.title}</span
		>
		{@render statusLine()}
		{#if details}
			<span class="text-[11px] text-text-secondary" data-testid="chore-details">{details}</span>
		{/if}
	{:else}
		<span class="flex items-start justify-between gap-12">
			<span
				class="min-w-0 font-display text-[15px] font-semibold break-words text-text-primary"
				data-testid="week-chore-title">{chore.title}</span
			>
			<ChoreTypeTag shared={chore.shared} class="mt-[3px]" />
		</span>
		<span class="flex items-center justify-between gap-12">
			{@render statusLine()}
			{#if details}
				<span class="text-right text-[12px] text-text-secondary" data-testid="chore-details"
					>{details}</span
				>
			{/if}
		</span>
	{/if}
</a>
