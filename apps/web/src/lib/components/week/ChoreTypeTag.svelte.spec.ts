import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ChoreTypeTag from './ChoreTypeTag.svelte';

describe('ChoreTypeTag.svelte', () => {
	it('names the chore type in words', async () => {
		render(ChoreTypeTag, { shared: false });
		await expect.element(page.getByText('Personal')).toBeVisible();
	});

	it('shows Shared for a rotation', async () => {
		render(ChoreTypeTag, { shared: true });
		await expect.element(page.getByText('Shared')).toBeVisible();
	});
});
