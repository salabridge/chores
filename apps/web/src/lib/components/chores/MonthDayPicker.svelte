<script lang="ts">
	interface Props {
		value?: number | null;
		disabled?: boolean;
	}

	let { value = $bindable(), disabled = false }: Props = $props();
	const id = $props.id();
</script>

<div class="flex flex-col items-start gap-8 text-[13px] text-text-primary">
	<label for={id} class="font-semibold">Due on</label>
	<div class="relative">
		<select
			{id}
			class="rounded-[10px] border border-border-subtle appearance-none bg-surface-default py-8 pl-12 pr-40"
			{disabled}
			value={value ?? ''}
			aria-describedby={`${id}-hint`}
			onchange={(event) => (value = event.currentTarget.value === '' ? null : Number(event.currentTarget.value))}
		>
			<option value="">Any day of the month</option>
			{#each Array.from({ length: 31 }, (_, i) => i + 1) as day (day)}
				<option value={day}>Day {day}</option>
			{/each}
		</select>
		<svg class="pointer-events-none absolute right-12 top-1/2 size-16 -translate-y-1/2 text-text-secondary" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</div>
	<p id={`${id}-hint`} class="text-text-secondary">
		In shorter months, the due date is the last day. It can still be done any day that month.
	</p>
</div>
