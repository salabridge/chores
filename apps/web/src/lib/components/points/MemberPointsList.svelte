<script lang="ts">
	import MemberAvatar from '#lib/components/ui/MemberAvatar.svelte';
	import PointsPill from '#lib/components/ui/PointsPill.svelte';
	import SurfaceCard from '#lib/components/ui/SurfaceCard.svelte';
	import type { MemberPointsTotal } from '#lib/household-points.js';

	let {
		members,
		selected = null,
		memberHref,
	}: {
		members: MemberPointsTotal[];
		selected?: string | null;
		memberHref: (id: string) => string;
	} = $props();
</script>

<SurfaceCard title="Member balances" subtitle="Earned from chores in the selected period.">
	{#if members.length === 0}
		<p class="text-[14px] text-text-secondary">No household members to show.</p>
	{:else}
		<ul class="flex flex-col gap-8">
			{#each members as member (member.id)}
				<li>
					<a
						href={memberHref(member.id)}
						aria-current={selected === member.id ? 'true' : undefined}
						class={[
							'flex items-center gap-12 rounded-[12px] border p-12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-orange',
							selected === member.id
								? 'border-border-orange bg-surface-accent-orange-subtle'
								: 'border-border-subtle hover:bg-background-base',
						]}
					>
						<MemberAvatar name={member.displayName} tone={member.avatarColor} initial={member.avatarInitial} aria-hidden="true" />
						<div class="flex min-w-0 flex-1 flex-col gap-2">
							<span class="break-words font-display text-[15px] font-semibold text-text-primary">{member.displayName}</span>
							<span class="text-[13px] text-text-secondary">{member.earned} pts earned</span>
						</div>
						<div class="flex shrink-0 flex-col items-end gap-2 text-[11px] text-text-secondary">
							<span>Balance</span>
							<PointsPill points={member.balance} />
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</SurfaceCard>
