<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import { fullWeek, mockWeek, VIEWER } from './fixtures.ts';
	import * as thisFile from './WeekFamilyDay.stories.svelte';
	import WeekFamilyDay from './WeekFamilyDay.svelte';

	const { Story } = defineMeta({
		title: 'Week/WeekFamilyDay',
		component: WeekFamilyDay,
		tags: ['autodocs'],
		args: { week: mockWeek, viewerId: VIEWER, day: '2026-10-09', choreHref: () => '#' },
	});
</script>

<Story name="Today">
	{#snippet template(args)}
		<div class="w-[362px]"><WeekFamilyDay {...args} /></div>
	{/snippet}
</Story>

<Story name="With Unassigned" args={{ week: fullWeek, day: '2026-10-06' }}>
	{#snippet template(args)}
		<div class="w-[362px]"><WeekFamilyDay {...args} /></div>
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
