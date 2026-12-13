<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './WeekFamily.stories.svelte';
	import WeekFamily from './WeekFamily.svelte';
	import { assignedWeek, fullWeek } from './weekFixtures.ts';

	const { Story } = defineMeta({
		title: 'Chores/WeekFamily',
		component: WeekFamily,
		tags: ['autodocs'],
		parameters: { layout: 'padded' },
		args: { week: fullWeek, basePath: '#chores' },
	});
</script>

<Story name="With Unassigned and Any day" />

<Story name="Everyone assigned" args={{ week: assignedWeek }} />

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={visualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
