<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './WeekIntervalPicker.stories.svelte';
	import WeekIntervalPicker from './WeekIntervalPicker.svelte';

	const { Story } = defineMeta({
		title: 'Chores/WeekIntervalPicker',
		component: WeekIntervalPicker,
		tags: ['autodocs'],
		args: { value: 2, anchorDate: '2026-12-02', today: '2026-12-02' },
	});
</script>

<Story name="Default" />

<Story name="Disabled" args={{ disabled: true }} />

<Story name="Visual test" tags={['visual-test', '!autodocs']} parameters={visualTestParameters}>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
