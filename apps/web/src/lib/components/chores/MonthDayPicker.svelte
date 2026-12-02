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
	<select
		{id}
		class="rounded-[10px] border border-border-subtle bg-surface-default px-12 py-8"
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
	<p id={`${id}-hint`} class="text-text-secondary">
		In shorter months, the due date is the last day. It can still be done any day that month.
	</p>
</div>
