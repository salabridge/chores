<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import ProgressBar from '../ui/ProgressBar.svelte';

	/**
	 * The Chore week's progress card (SB-106). My chores shows "Weekly
	 * progress" with the points the viewer earned; Whole family shows
	 * "Household progress" with how many are left. Below lg the bar sits under
	 * the text; from lg it's one row with the bar in the middle.
	 */
	interface Props extends HTMLAttributes<HTMLElement> {
		/** My chores or Whole family. */
		weekScope: 'mine' | 'family';
		done: number;
		total: number;
		/** Points earned (My chores). */
		points?: number;
	}

	let { weekScope: scope, done, total, points = 0, class: className, ...rest }: Props = $props();

	const headingId = $props.id();
	const percent = $derived(total > 0 ? Math.round((done / total) * 100) : 0);
	const heading = $derived(scope === 'mine' ? 'Weekly progress' : 'Household progress');
	const summary = $derived(
		total === 0
			? 'Nothing scheduled this week'
			: scope === 'mine'
				? `${done} of ${total} chores completed`
				: `${done} of ${total} chores done`,
	);
	const remaining = $derived(total - done);
</script>

<section
	{...rest}
	aria-labelledby={headingId}
	data-testid="week-progress"
	class={[
		'grid grid-cols-[1fr_auto] items-center gap-x-12 gap-y-12 rounded-[16px] border border-border-subtle bg-surface-default px-16 py-16 lg:grid-cols-[1fr_minmax(0,312px)_1fr] lg:gap-24 lg:px-20 lg:py-16',
		className,
	]}
>
	<div class="flex min-w-0 flex-col gap-4">
		<h2 id={headingId} class="font-display text-[15px] font-semibold text-text-primary lg:text-[18px]">
			{heading}
		</h2>
		<p class="text-[12px] text-text-secondary lg:text-[13px]" data-testid="progress-summary">{summary}</p>
	</div>

	<div class="col-span-2 row-start-2 flex flex-col gap-8 lg:col-span-1 lg:col-start-2 lg:row-start-1">
		<p class="hidden text-[12px] font-semibold text-text-orange lg:block">
			{percent}% completed
		</p>
		<ProgressBar
			value={done}
			max={Math.max(total, 1)}
			variant="orange"
			aria-label={scope === 'mine' ? 'Your chores completed this week' : 'Household chores completed this week'}
		/>
	</div>

	<div class="flex flex-col items-end gap-2 text-right lg:col-start-3">
		{#if scope === 'mine'}
			<p class="font-display text-[13px] font-semibold text-text-orange lg:text-[22px]" data-testid="progress-points">
				{points} pts<span class="lg:hidden">&nbsp;earned</span>
			</p>
			<p class="hidden text-[11px] text-text-secondary lg:block">Earned this week</p>
		{:else}
			<p class="font-display text-[13px] font-semibold text-text-orange lg:hidden">
				{percent}% complete
			</p>
			<p
				class="hidden rounded-[8px] bg-surface-accent-orange-subtle px-8 py-4 text-[11px] font-semibold text-text-orange lg:block"
				data-testid="progress-remaining"
			>
				{remaining} remaining
			</p>
		{/if}
	</div>
</section>
