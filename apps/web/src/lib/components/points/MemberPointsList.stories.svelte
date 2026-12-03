<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import { totalsFixture } from './fixtures.ts';
	import * as thisFile from './MemberPointsList.stories.svelte';
	import MemberPointsList from './MemberPointsList.svelte';

	const { Story } = defineMeta({
		title: 'Points/MemberPointsList',
		component: MemberPointsList,
		tags: ['autodocs'],
		args: { members: totalsFixture, memberHref: () => '#' },
	});
</script>

<Story name="Empty" args={{ members: [] }} />
<Story name="Single member" args={{ members: totalsFixture.slice(-1) }} />
<Story name="Busy household" args={{ selected: 'mia' }} />

<Story name="Visual test" tags={['visual-test', '!autodocs']} parameters={visualTestParameters}>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
