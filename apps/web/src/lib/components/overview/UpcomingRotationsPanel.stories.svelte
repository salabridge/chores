<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { handoffText } from '#lib/overview.js';
	import {
		responsiveVisualTestParameters,
		VisualTestGrid,
	} from '#lib/visual-test/index.js';
	import { upcomingRotations } from './fixtures.ts';
	import * as thisFile from './UpcomingRotationsPanel.stories.svelte';
	import UpcomingRotationsPanel from './UpcomingRotationsPanel.svelte';

	const { Story } = defineMeta({
		title: 'Overview/UpcomingRotationsPanel',
		component: UpcomingRotationsPanel,
		tags: ['autodocs'],
		args: { rotations: upcomingRotations, loopHref: '#' },
	});
</script>

<Story name="Default" />

<Story name="Nothing due today" args={{ rotations: upcomingRotations.slice(2) }} />

<Story name="No rotations" args={{ rotations: [] }} />

<Story
	name="Frequency change in effect"
	args={{
		rotations: (['daily', 'weekends'] as const).map((frequency, index) => ({
			...upcomingRotations[index],
			dueToday: false,
			handoff: handoffText({
				today: '2026-12-02',
				frequency,
				frequencyHistory: [{ frequency: 'weekly', until: '2026-11-01' }],
				dueToday: false,
				doneToday: frequency === 'daily',
				dueTime: null,
				dueLabel: null,
			}),
		})),
	}}
/>

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={responsiveVisualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
