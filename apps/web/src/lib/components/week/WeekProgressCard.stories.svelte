<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import {
		responsiveVisualTestParameters,
		VisualTestGrid,
	} from '#lib/visual-test/index.js';
	import * as thisFile from './WeekProgressCard.stories.svelte';
	import WeekProgressCard from './WeekProgressCard.svelte';

	const { Story } = defineMeta({
		title: 'Week/WeekProgressCard',
		component: WeekProgressCard,
		tags: ['autodocs'],
		argTypes: { weekScope: { control: 'inline-radio', options: ['mine', 'family'] } },
		args: { weekScope: 'mine', done: 6, total: 10, points: 85 },
	});
</script>

<Story name="My chores" />

<Story name="Whole family" args={{ weekScope: 'family', done: 22, total: 32 }} />

<Story name="Nothing scheduled" args={{ done: 0, total: 0, points: 0 }} />

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={responsiveVisualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
