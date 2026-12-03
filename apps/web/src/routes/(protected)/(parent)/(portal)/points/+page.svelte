<script lang="ts">
	import MemberPointsList from '#lib/components/points/MemberPointsList.svelte';
	import PointsActivityFeed from '#lib/components/points/PointsActivityFeed.svelte';
	import WorkspaceHeader from '#lib/components/shell/WorkspaceHeader.svelte';
	import SecondaryButton from '#lib/components/ui/SecondaryButton.svelte';
	import { POINTS_WINDOWS, pointsHref } from '#lib/household-points.js';

	let { data } = $props();
</script>

<svelte:head><title>Points · ChoreLoop</title></svelte:head>

<WorkspaceHeader title="Points" subtitle="See what everyone has earned, spent and received." />

<div class="flex flex-wrap items-end justify-between gap-16 rounded-[16px] border border-border-subtle bg-surface-default px-16 py-12">
	<nav aria-label="Points history period" class="flex flex-col gap-4">
		<span class="text-[12px] font-semibold text-text-secondary">Period</span>
		<ul class="flex flex-wrap gap-4 rounded-[12px] bg-background-base p-4">
			{#each POINTS_WINDOWS as window (window.value)}
				<li>
					<a
						href={pointsHref(window.value, data.memberId)}
						aria-current={data.window === window.value ? 'true' : undefined}
						class={[
							'block whitespace-nowrap rounded-[8px] px-12 py-8 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-border-orange',
							data.window === window.value
								? 'bg-surface-accent-orange-subtle text-text-orange'
								: 'text-text-secondary hover:bg-surface-default',
						]}
					>{window.label}</a>
				</li>
			{/each}
		</ul>
	</nav>
	{#key data.memberId}
		<form method="GET" action="/points" class="flex w-full flex-wrap items-end gap-8 sm:w-auto">
			<input type="hidden" name="days" value={data.window} />
			<label class="flex min-w-0 flex-1 flex-col gap-4 text-[12px] font-semibold text-text-secondary">
				Member
				<select name="member" value={data.memberId ?? ''} class="min-w-0 rounded-[10px] border border-border-subtle bg-surface-default px-12 py-8 text-[14px] text-text-primary focus-visible:outline-2 focus-visible:outline-border-orange sm:w-[180px]">
					<option value="">All members</option>
					{#if data.memberId && !data.totals.some((member) => member.id === data.memberId)}
						<option value={data.memberId}>{data.days[0]?.entries[0]?.activity.member.displayName ?? 'Selected member'}</option>
					{/if}
					{#each data.totals as member (member.id)}
						<option value={member.id}>{member.displayName}</option>
					{/each}
				</select>
			</label>
			<SecondaryButton type="submit">Apply</SecondaryButton>
		</form>
	{/key}
</div>

<div class="grid items-start gap-16 xl:grid-cols-[minmax(280px,1fr)_minmax(0,2fr)]">
	<MemberPointsList members={data.totals} selected={data.memberId} memberHref={(id) => pointsHref(data.window, id)} />
	<PointsActivityFeed
		days={data.days}
		olderHref={data.next ? pointsHref(data.window, data.memberId, data.next) : undefined}
		newestHref={data.before ? pointsHref(data.window, data.memberId) : undefined}
	/>
</div>
