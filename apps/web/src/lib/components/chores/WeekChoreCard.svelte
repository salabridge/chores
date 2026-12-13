<script lang="ts">
	import {
		dateRangeLabel,
		type WeekChore,
		type WeekMember,
		weekChoreDue,
	} from '#lib/chores-week.js';
	import MemberAvatar from '../ui/MemberAvatar.svelte';
	import PointsPill from '../ui/PointsPill.svelte';

	/**
	 * One chore on the week view (SB-106). The whole card links to the chore's
	 * edit page. Forecast and done states are spelled out in text ("Likely:",
	 * "Done by"), with the dashed border and muted style only as extra cues.
	 */
	interface Props {
		chore: WeekChore;
		/** Current members, for avatars. */
		members: WeekMember[];
		/** Display names by member id, removed members included. */
		names: Record<string, string>;
		/** Where chores live; the card links to `{basePath}/{id}/edit`. */
		basePath?: string;
	}

	let { chore, members, names, basePath = '/chores' }: Props = $props();

	const nameOf = (id: string | null) =>
		id ? (names[id] ?? members.find((m) => m.id === id)?.name ?? 'Someone') : null;

	const assignee = $derived(
		chore.assigneeId ? members.find((m) => m.id === chore.assigneeId) : undefined,
	);
	const assigneeName = $derived(nameOf(chore.assigneeId));
	const assigneeText = $derived(
		assigneeName === null
			? 'No one assigned'
			: chore.forecast
				? `Likely: ${assigneeName}`
				: assigneeName,
	);
	const doneBy = $derived(nameOf(chore.doneById));
	const due = $derived(weekChoreDue(chore));
</script>

<a
	href={`${basePath}/${chore.choreId}/edit`}
	data-testid="week-chore"
	data-done={chore.done}
	data-forecast={chore.forecast}
	class={[
		'flex min-w-0 flex-col gap-6 rounded-[10px] border p-10 text-left transition-colors hover:border-border-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-orange',
		chore.done
			? 'border-border-subtle bg-background-base'
			: chore.forecast
				? 'border-dashed border-border-subtle bg-surface-default'
				: 'border-border-subtle bg-surface-default',
	]}
>
	<span class="flex items-start gap-6">
		{#if chore.done}
			<svg
				class="mt-[2px] size-[14px] shrink-0 text-text-green"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="3"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
				data-icon="check"
			>
				<path d="M20 6 9 17l-5-5" />
			</svg>
		{/if}
		<span
			data-testid="week-chore-title"
			class={[
				'min-w-0 font-display text-[13px] font-semibold break-words',
				chore.done ? 'text-text-secondary line-through' : 'text-text-primary',
			]}>{chore.title}</span
		>
	</span>

	<span class="flex flex-wrap items-center gap-x-6 gap-y-4 text-[12px] text-text-secondary">
		{#if chore.anyDay}
			<span data-testid="date-range">{dateRangeLabel(chore.date, chore.endDate, { year: false })}</span>
		{/if}
		{#if due}<span data-testid="due">{due}</span>{/if}
		<PointsPill points={chore.points} />
	</span>

	<span
		class={[
			'flex min-w-0 items-center gap-6 text-[12px]',
			chore.forecast ? 'text-text-secondary italic' : 'text-text-primary',
		]}
		data-testid="assignee"
	>
		{#if assigneeName !== null}
			<MemberAvatar
				name={assigneeName}
				initial={assignee?.avatarInitial}
				tone={assignee?.avatarColor}
				size="sm"
				aria-hidden="true"
				class="size-[20px]! text-[10px]!"
			/>
		{/if}
		<span class={['truncate', assigneeName === null && 'text-text-secondary']}
			>{assigneeText}</span
		>
	</span>

	{#if chore.done}
		<span class="text-[12px] font-semibold text-text-green" data-testid="done-by"
			>{doneBy ? `Done by ${doneBy}` : 'Done'}</span
		>
	{/if}
</a>
