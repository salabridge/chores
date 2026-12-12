<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { fn } from 'storybook/test';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './ChoresWeek.stories.svelte';
	import ChoresWeek from './ChoresWeek.svelte';
	import { emptyWeek, fullWeek } from './weekFixtures.ts';

	const { Story } = defineMeta({
		title: 'Chores/ChoresWeek',
		component: ChoresWeek,
		tags: ['autodocs'],
		parameters: { layout: 'padded' },
		argTypes: {
			layout: { control: 'inline-radio', options: ['day', 'family'] },
		},
		args: {
			week: fullWeek,
			layout: 'day',
			loading: false,
			error: false,
			basePath: '#chores',
			createHref: '#create',
			onretry: fn(),
		},
	});
</script>

<Story name="By day" />

<Story name="Family" args={{ layout: 'family' }} />

<Story name="Another week" args={{ week: { ...fullWeek, weekStart: '2026-12-28' } }} />

<Story name="Loading the next week" args={{ loading: true }} />

<Story name="Empty" args={{ week: emptyWeek }} />

<Story name="Failed to load" args={{ week: null, error: true }} />

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={visualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
