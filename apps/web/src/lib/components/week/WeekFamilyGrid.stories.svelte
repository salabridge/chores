<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import { fullWeek, mockWeek, VIEWER } from './fixtures.ts';
	import * as thisFile from './WeekFamilyGrid.stories.svelte';
	import WeekFamilyGrid from './WeekFamilyGrid.svelte';

	const { Story } = defineMeta({
		title: 'Week/WeekFamilyGrid',
		component: WeekFamilyGrid,
		tags: ['autodocs'],
		parameters: { layout: 'padded' },
		args: { week: mockWeek, viewerId: VIEWER, choreHref: () => '#' },
	});
</script>

<Story name="Family week">
	{#snippet template(args)}
		<div class="w-[1302px] rounded-[16px] border border-border-subtle bg-surface-default">
			<WeekFamilyGrid {...args} />
		</div>
	{/snippet}
</Story>

<Story name="With Any day and Unassigned" args={{ week: fullWeek }}>
	{#snippet template(args)}
		<div class="w-[1302px] rounded-[16px] border border-border-subtle bg-surface-default">
			<WeekFamilyGrid {...args} />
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
