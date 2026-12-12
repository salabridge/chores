<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { VisualTestGrid, visualTestParameters } from '#lib/visual-test/index.js';
	import * as thisFile from './ChoreTypeTag.stories.svelte';
	import ChoreTypeTag from './ChoreTypeTag.svelte';

	const { Story } = defineMeta({
		title: 'Week/ChoreTypeTag',
		component: ChoreTypeTag,
		tags: ['autodocs'],
		args: { shared: false },
	});
</script>

<Story name="Personal" />

<Story name="Shared" args={{ shared: true }} />

<Story
	name="Visual test"
	tags={['visual-test', '!autodocs']}
	parameters={visualTestParameters}
>
	{#snippet template(_args, context)}
		<VisualTestGrid stories={thisFile} theme={context.globals.theme} />
	{/snippet}
</Story>
