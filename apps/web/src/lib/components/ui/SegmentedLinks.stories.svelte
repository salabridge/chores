<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './SegmentedLinks.stories.svelte';
	import SegmentedLinks from './SegmentedLinks.svelte';

	const { Story } = defineMeta({
		title: 'UI/SegmentedLinks',
		component: SegmentedLinks,
		tags: ['autodocs'],
		argTypes: { width: { control: 'inline-radio', options: ['fit', 'fill'] } },
		args: {
			label: 'View',
			options: [
				{ href: '#today', label: 'Today' },
				{ href: '#week', label: 'Week', current: true },
			],
		},
	});
</script>

<Story name="Today / Week" />

<Story
	name="My chores / Whole family"
	args={{
		label: 'Whose chores',
		options: [
			{ href: '#mine', label: 'My chores', current: true },
			{ href: '#family', label: 'Whole family' },
		],
	}}
/>

<Story
	name="Full width"
	args={{
		label: 'Whose chores',
		width: 'fill',
		options: [
			{ href: '#mine', label: 'My chores' },
			{ href: '#family', label: 'Whole family', current: true },
		],
	}}
/>

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={visualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
