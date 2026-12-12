<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { fn } from 'storybook/test';
	import {
		responsiveVisualTestParameters,
		VisualTestGrid,
	} from '#lib/visual-test/index.js';
	import * as thisFile from './ChoreWeekScreen.stories.svelte';
	import ChoreWeekScreen from './ChoreWeekScreen.svelte';
	import { emptyWeek, fullWeek, mockWeek, nextWeek, VIEWER } from './fixtures.ts';

	const { Story } = defineMeta({
		title: 'Week/ChoreWeekScreen',
		component: ChoreWeekScreen,
		tags: ['autodocs'],
		parameters: { layout: 'fullscreen' },
		argTypes: { weekScope: { control: 'inline-radio', options: ['mine', 'family'] } },
		args: {
			week: mockWeek,
			weekScope: 'mine',
			viewerId: VIEWER,
			basePath: '#today',
			choreHref: () => '#',
			onretry: fn(),
		},
	});
</script>

<Story name="My chores" />

<Story name="Whole family" args={{ weekScope: 'family' }} />

<Story name="Whole family with Any day and Unassigned" args={{ weekScope: 'family', week: fullWeek }} />

<Story name="Next week" args={{ week: nextWeek }} />

<Story name="Empty week" args={{ week: emptyWeek, createHref: '#new' }} />

<Story name="Loading another week" args={{ loading: true }} />

<Story name="Failed to load" args={{ week: null, error: true }} />

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={responsiveVisualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
