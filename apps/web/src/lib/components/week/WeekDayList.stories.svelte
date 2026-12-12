<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { myWeekChores } from '#lib/chores-week.js';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import { mockWeek, VIEWER } from './fixtures.ts';
	import * as thisFile from './WeekDayList.stories.svelte';
	import WeekDayList from './WeekDayList.svelte';

	const { Story } = defineMeta({
		title: 'Week/WeekDayList',
		component: WeekDayList,
		tags: ['autodocs'],
		args: {
			week: { ...mockWeek, chores: myWeekChores(mockWeek, VIEWER) },
			viewerId: VIEWER,
			day: '2026-10-09',
			choreHref: () => '#',
		},
	});
</script>

<Story name="Today">
	{#snippet template(args)}
		<div class="w-[362px]"><WeekDayList {...args} /></div>
	{/snippet}
</Story>

<Story name="Empty day" args={{ day: '2026-10-11' }}>
	{#snippet template(args)}
		<div class="w-[362px]"><WeekDayList {...args} /></div>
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
