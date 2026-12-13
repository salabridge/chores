<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { myWeekChores } from '#lib/chores-week.js';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import { carAnyDay, mockWeek, VIEWER } from './fixtures.ts';
	import * as thisFile from './WeekDayGrid.stories.svelte';
	import WeekDayGrid from './WeekDayGrid.svelte';

	const mine = { ...mockWeek, chores: myWeekChores(mockWeek, VIEWER) };

	const { Story } = defineMeta({
		title: 'Week/WeekDayGrid',
		component: WeekDayGrid,
		tags: ['autodocs'],
		parameters: { layout: 'padded' },
		args: { week: mine, viewerId: VIEWER, choreHref: () => '#' },
	});
</script>

<Story name="Leo’s week">
	{#snippet template(args)}
		<div class="w-[1310px] rounded-[16px] border border-border-subtle bg-surface-default">
			<WeekDayGrid {...args} />
		</div>
	{/snippet}
</Story>

<Story
	name="With an Any day chore"
	args={{ week: { ...mine, chores: [...mine.chores, { ...carAnyDay, assigneeId: VIEWER }] } }}
>
	{#snippet template(args)}
		<div class="w-[1310px] rounded-[16px] border border-border-subtle bg-surface-default">
			<WeekDayGrid {...args} />
		</div>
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
