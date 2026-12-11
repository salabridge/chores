<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { fn } from 'storybook/test';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './CalendarLinkCard.stories.svelte';
	import CalendarLinkCard from './CalendarLinkCard.svelte';

	// `regenerateCalendarLink` is mocked in .storybook/mocks, so making a new
	// link does nothing. The fixed link keeps the snapshot from changing.
	const { Story } = defineMeta({
		title: 'Profiles/CalendarLinkCard',
		component: CalendarLinkCard,
		tags: ['autodocs'],
		args: {
			url: 'https://chores.example.com/calendar/Zm9vYmFyYmF6cXV4Zm9vYmFyYmF6cXV4Zm9vYmFyYmE.ics',
			members: [],
			confirm: fn(() => true),
			copyText: fn(async () => {}),
		},
	});

	const members = [
		{
			id: 'mom',
			name: 'Mom',
			url: 'https://chores.example.com/calendar/6f1c2a52-6b0e-4f7a-9b51-0d6f3c1e8a01/cXV4Zm9vYmFyYmF6cXV4Zm9vYmFyYmF6cXV4Zm9vYmE.ics',
		},
		{
			id: 'leo',
			name: 'Leo',
			url: 'https://chores.example.com/calendar/2b9e7d10-3c4f-4a8e-8d21-7e5a9f0b6c02/YmF6cXV4Zm9vYmFyYmF6cXV4Zm9vYmFyYmF6cXV4Zm8.ics',
		},
	];
</script>

<Story name="Default">
	{#snippet template(args)}
		<div class="max-w-[360px]"><CalendarLinkCard {...args} /></div>
	{/snippet}
</Story>

<Story name="With a link per person" args={{ members }}>
	{#snippet template(args)}
		<div class="max-w-[360px]"><CalendarLinkCard {...args} /></div>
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
