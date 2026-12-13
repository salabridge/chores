<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './WeekDayPicker.stories.svelte';
	import WeekDayPicker from './WeekDayPicker.svelte';

	const counts = {
		'2026-10-05': 1,
		'2026-10-06': 1,
		'2026-10-07': 2,
		'2026-10-08': 1,
		'2026-10-09': 4,
		'2026-10-10': 1,
	};

	const { Story } = defineMeta({
		title: 'Week/WeekDayPicker',
		component: WeekDayPicker,
		tags: ['autodocs'],
		args: { weekStart: '2026-10-05', today: '2026-10-09', selected: '2026-10-09', counts },
	});
</script>

<Story name="Today selected">
	{#snippet template(args)}
		<div class="w-[338px]"><WeekDayPicker {...args} /></div>
	{/snippet}
</Story>

<Story name="Another day selected" args={{ selected: '2026-10-07' }}>
	{#snippet template(args)}
		<div class="w-[338px]"><WeekDayPicker {...args} /></div>
	{/snippet}
</Story>

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={visualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
