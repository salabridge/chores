<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './WeekChoreCard.stories.svelte';
	import WeekChoreCard from './WeekChoreCard.svelte';
	import {
		bedFavour,
		bins,
		dishesForecast,
		dishesNobody,
		lawn,
		walkDog,
		weekMembers,
	} from './weekFixtures.ts';

	const { Story } = defineMeta({
		title: 'Chores/WeekChoreCard',
		component: WeekChoreCard,
		tags: ['autodocs'],
		parameters: { layout: 'padded' },
		args: {
			chore: walkDog,
			members: weekMembers,
			names: { leo: 'Leo', mia: 'Mia', dad: 'Dad', mom: 'Mom' },
			basePath: '#chores',
		},
	});
</script>

<Story name="Timed" />

<Story name="Due label" args={{ chore: bins }} />

<Story name="Forecast turn" args={{ chore: dishesForecast }} />

<Story name="No one assigned" args={{ chore: dishesNobody }} />

<Story name="Done as a favour" args={{ chore: bedFavour }} />

<Story name="Any day" args={{ chore: lawn }} />

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={visualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
