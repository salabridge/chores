<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './WeekdayMultiSelect.stories.svelte';
	import WeekdayMultiSelect from './WeekdayMultiSelect.svelte';

	const { Story } = defineMeta({
		title: 'Chores/WeekdayMultiSelect',
		component: WeekdayMultiSelect,
		tags: ['autodocs'],
		args: { value: 21 },
	});
</script>

<Story name="Default" />

<Story name="Disabled" args={{ disabled: true }} />

<Story name="Visual test" tags={['visual-test', '!autodocs']} parameters={visualTestParameters}>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
