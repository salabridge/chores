<script lang="ts">
	import { anchorDateBounds, localDate } from '@chore/db/recurrence';

	interface Props {
		value?: number | null;
		anchorDate?: string | null;
		disabled?: boolean;
		today?: string;
	}

	let {
		value = $bindable(),
		anchorDate = $bindable(),
		disabled = false,
		today = localDate('UTC'),
	}: Props = $props();
	const id = $props.id();
	const bounds = $derived(anchorDateBounds(today));
</script>

<fieldset class="flex flex-col gap-12 text-[13px] text-text-primary" {disabled}>
	<legend class="mb-8 font-semibold">Repeat every</legend>
	<div class="flex items-center gap-8">
		<button
			type="button"
			aria-label="Fewer weeks"
			class="rounded-[10px] border border-border-subtle px-12 py-8 disabled:opacity-40"
			disabled={disabled || (value ?? 2) <= 1}
			onclick={() => (value = Math.max(1, (value ?? 2) - 1))}
		>−</button>
		<label for={id} class="sr-only">Number of weeks</label>
		<input
			{id}
			class="w-[64px] rounded-[10px] border border-border-subtle bg-surface-default px-8 py-8 text-center"
			type="number"
			min="1"
			max="52"
			bind:value
		/>
		<span>weeks</span>
		<button
			type="button"
			aria-label="More weeks"
			class="rounded-[10px] border border-border-subtle px-12 py-8 disabled:opacity-40"
			disabled={disabled || (value ?? 2) >= 52}
			onclick={() => (value = Math.min(52, (value ?? 2) + 1))}
		>+</button>
	</div>
	<label class="flex flex-col items-start gap-8 font-semibold">
		Starting the week of
		<input
			class="rounded-[10px] border border-border-subtle bg-surface-default px-12 py-8 font-normal"
			type="date"
			min={bounds.min}
			max={bounds.max}
			bind:value={anchorDate}
		/>
	</label>
	<p class="text-text-secondary">One completion per window, starting Monday of the chosen week.</p>
</fieldset>
