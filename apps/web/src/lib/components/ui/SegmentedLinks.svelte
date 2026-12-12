<script lang="ts" module>
	export interface SegmentedLink {
		href: string;
		label: string;
		/** The option currently shown. */
		current?: boolean;
	}
</script>

<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	/**
	 * A segmented control made of links, so the choice lives in the URL (the
	 * Today tab's Today / Week switch, the Chore week's My chores / Whole
	 * family). The current option is marked with `aria-current` and its
	 * own fill, not colour alone.
	 */
	interface Props extends HTMLAttributes<HTMLElement> {
		/** Names the group for screen readers. */
		label: string;
		options: SegmentedLink[];
		/** `fill` stretches the options across the full width (the phone scope bar). */
		width?: 'fit' | 'fill';
		/** Keep the scroll position when switching (the scope and week links). */
		noscroll?: boolean;
	}

	let {
		label,
		options,
		width = 'fit',
		noscroll = false,
		class: className,
		...rest
	}: Props = $props();
</script>

<nav
	{...rest}
	aria-label={label}
	class={[
		'rounded-[12px] border border-border-subtle bg-surface-default p-4',
		width === 'fill' ? 'flex' : 'inline-flex',
		className,
	]}
>
	<ul class={['flex gap-4', width === 'fill' && 'w-full']}>
		{#each options as option (option.href)}
			<li class={[width === 'fill' && 'flex-1']}>
				<a
					href={option.href}
					aria-current={option.current ? 'page' : undefined}
					data-sveltekit-noscroll={noscroll || undefined}
					class={[
						'flex items-center justify-center rounded-[8px] px-12 py-6 font-display text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-orange',
						width === 'fill' && 'w-full py-8 text-[14px]',
						option.current
							? 'bg-surface-accent-orange-subtle text-text-orange'
							: 'text-text-secondary hover:text-text-primary',
					]}>{option.label}</a
				>
			</li>
		{/each}
	</ul>
</nav>
