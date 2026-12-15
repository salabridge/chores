<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import {
		dishwasherMia,
		dogFri,
		mockWeek,
		recyclingFri,
		roomFri,
		roomMon,
		roomSat,
		toiletFri,
		VIEWER,
	} from './fixtures.ts';
	import * as thisFile from './WeekChoreCard.stories.svelte';
	import WeekChoreCard from './WeekChoreCard.svelte';

	const { Story } = defineMeta({
		title: 'Week/WeekChoreCard',
		component: WeekChoreCard,
		tags: ['autodocs'],
		argTypes: { layout: { control: 'inline-radio', options: ['tile', 'row'] } },
		args: {
			chore: recyclingFri,
			viewerId: VIEWER,
			today: mockWeek.today,
			names: mockWeek.names,
			href: '#',
			layout: 'tile',
		},
	});
</script>

<Story name="Todo">
	{#snippet template(args)}
		<div class="w-[166px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="In progress" args={{ chore: roomFri }}>
	{#snippet template(args)}
		<div class="w-[166px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="My turn" args={{ chore: toiletFri }}>
	{#snippet template(args)}
		<div class="w-[166px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="Someone else's turn" args={{ chore: dishwasherMia }}>
	{#snippet template(args)}
		<div class="w-[166px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="Done by someone else" args={{ chore: dogFri }}>
	{#snippet template(args)}
		<div class="w-[166px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="Completed" args={{ chore: roomMon }}>
	{#snippet template(args)}
		<div class="w-[166px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="Upcoming" args={{ chore: roomSat }}>
	{#snippet template(args)}
		<div class="w-[166px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="Row" args={{ chore: recyclingFri, layout: 'row' }}>
	{#snippet template(args)}
		<div class="w-[362px]"><WeekChoreCard {...args} /></div>
	{/snippet}
</Story>

<Story name="Row, done by someone else" args={{ chore: dogFri, layout: 'row' }}>
	{#snippet template(args)}
		<div class="w-[362px]"><WeekChoreCard {...args} /></div>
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
