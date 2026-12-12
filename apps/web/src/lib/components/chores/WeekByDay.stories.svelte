<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './WeekByDay.stories.svelte';
	import WeekByDay from './WeekByDay.svelte';
	import { assignedWeek, fullWeek } from './weekFixtures.ts';

	const { Story } = defineMeta({
		title: 'Chores/WeekByDay',
		component: WeekByDay,
		tags: ['autodocs'],
		parameters: { layout: 'padded' },
		args: { week: fullWeek, basePath: '#chores' },
	});
</script>

<Story name="With Any day chores" />

<Story name="No Any day chores" args={{ week: assignedWeek }} />

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={visualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
