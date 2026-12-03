<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { groupPointsActivity } from '#lib/household-points.js';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import { activityFixture, completionFixture } from './fixtures.ts';
	import * as thisFile from './PointsActivityFeed.stories.svelte';
	import PointsActivityFeed from './PointsActivityFeed.svelte';

	const timeZone = 'America/Los_Angeles';

	const { Story } = defineMeta({
		title: 'Points/PointsActivityFeed',
		component: PointsActivityFeed,
		tags: ['autodocs'],
		args: { days: groupPointsActivity(activityFixture, timeZone) },
	});
</script>

<Story name="Empty" args={{ days: [] }} />
<Story name="Single member" args={{ days: groupPointsActivity([completionFixture], timeZone) }} />
<Story name="Busy household" args={{ olderHref: '#' }} />

<Story name="Visual test" tags={['visual-test', '!autodocs']} parameters={visualTestParameters}>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
