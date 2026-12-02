<script lang="ts">
	import { WEEKDAYS } from '#lib/weekdays.js';
	import { choiceChipClasses } from '../ui/choice-chip-classes.ts';

	interface Props {
		/** Monday is bit 0; Sunday is bit 6. */
		value?: number | null;
		disabled?: boolean;
	}

	let { value = $bindable(), disabled = false }: Props = $props();
</script>

<fieldset class="flex flex-col gap-8" {disabled}>
	<legend class="mb-8 text-[13px] font-semibold text-text-primary">Repeat on</legend>
	<div class="flex flex-wrap gap-8">
		{#each WEEKDAYS as day (day.value)}
			{@const bit = 1 << (day.value - 1)}
			<label
				class={choiceChipClasses(((value ?? 0) & bit) !== 0)}
			>
				<input
					class="sr-only"
					type="checkbox"
					checked={((value ?? 0) & bit) !== 0}
					onchange={() => (value = (value ?? 0) ^ bit)}
				/>
				{day.short}
			</label>
		{/each}
	</div>
</fieldset>
