<script lang="ts">
	import MemberAvatar from '#lib/components/ui/MemberAvatar.svelte';
	import PointsPill from '#lib/components/ui/PointsPill.svelte';
	import SecondaryButton from '#lib/components/ui/SecondaryButton.svelte';
	import SurfaceCard from '#lib/components/ui/SurfaceCard.svelte';
	import type { PointsActivityDay } from '#lib/household-points.js';

	let {
		days,
		olderHref,
		newestHref,
	}: {
		days: PointsActivityDay[];
		olderHref?: string;
		newestHref?: string;
	} = $props();
</script>

<SurfaceCard title="Recent activity">
	{#if days.length === 0}
		<p class="rounded-[12px] bg-background-base p-16 text-[14px] text-text-secondary">
			No points activity for these filters.
		</p>
	{:else}
		<div class="flex flex-col gap-16">
			{#each days as day (day.date)}
				<div class="flex flex-col gap-4">
					<h3 class="px-4 text-[13px] font-semibold text-text-secondary">
						<time datetime={day.date}>{day.label}</time>
					</h3>
					<ul class="divide-y divide-border-subtle rounded-[12px] border border-border-subtle">
						{#each day.entries as { activity, title, detail, time } (activity.id)}
							<li class="flex items-start gap-12 p-12">
								<MemberAvatar name={activity.member.displayName} tone={activity.member.avatarColor} initial={activity.member.avatarInitial} size="sm" aria-hidden="true" />
								<div class="flex min-w-0 flex-1 flex-col gap-2 break-words">
									<p class="font-display text-[15px] font-semibold text-text-primary">{title}</p>
									<p class="text-[13px] text-text-secondary">{detail}</p>
									{#if activity.note}
										<p class="text-[13px] text-text-secondary">{activity.note}</p>
									{/if}
								</div>
								<div class="flex shrink-0 flex-col items-end gap-4">
									<PointsPill points={activity.delta} />
									<time datetime={activity.createdAt} class="whitespace-nowrap text-[11px] text-text-secondary">{time}</time>
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	{/if}
	{#if olderHref || newestHref}
		<nav class="flex flex-wrap gap-8" aria-label="Points activity pages">
			{#if newestHref}
				<SecondaryButton href={newestHref}>Back to newest</SecondaryButton>
			{/if}
			{#if olderHref}
				<SecondaryButton href={olderHref}>Older activity</SecondaryButton>
			{/if}
		</nav>
	{/if}
</SurfaceCard>
