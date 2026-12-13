<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	/**
	 * "● Personal" or "● Shared" (SB-106): the Chore week's legend and the tag
	 * on each card. The word is always there, so the type isn't colour alone.
	 */
	interface Props extends HTMLAttributes<HTMLSpanElement> {
		shared: boolean;
	}

	let { shared, class: className, ...rest }: Props = $props();
</script>

<span
	{...rest}
	data-testid="chore-type"
	class={[
		'inline-flex items-center gap-6 text-[11px] font-semibold whitespace-nowrap',
		shared ? 'text-text-blue' : 'text-text-orange',
		className,
	]}
>
	<span
		class={['size-[6px] shrink-0 rounded-full', shared ? 'bg-accent-blue' : 'bg-accent-orange']}
		aria-hidden="true"
	></span>
	{shared ? 'Shared' : 'Personal'}
</span>
