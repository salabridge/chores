/** Shared radio and checkbox chip appearance. */
export function choiceChipClasses(selected: boolean) {
	return [
		'cursor-pointer rounded-[10px] px-12 py-8 font-display text-[13px] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-orange has-disabled:cursor-not-allowed has-disabled:opacity-60',
		selected
			? 'border-2 border-border-orange bg-surface-accent-orange-subtle px-[11px] py-[7px] text-text-orange'
			: 'border border-border-subtle bg-surface-default text-text-secondary',
	];
}
