<script lang="ts">
	import { regenerateCalendarLink } from '#lib/calendar.remote.js';
	import FormAlert from '#lib/components/auth/FormAlert.svelte';
	import SecondaryButton from '#lib/components/ui/SecondaryButton.svelte';

	let {
		url,
		members = [],
		confirm = (message: string) => window.confirm(message),
		copyText = (text: string) => navigator.clipboard.writeText(text),
	}: {
		/** The household's calendar subscription link. */
		url: string;
		/** Each person's own calendar link (SB-105), in Members order. */
		members?: { id: string; name: string; url: string }[];
		/** Asks before regenerating; injectable so tests and stories needn't open a dialog. */
		confirm?: (message: string) => boolean;
		/** Puts the link on the clipboard; injectable for the same reason. */
		copyText?: (text: string) => Promise<void>;
	} = $props();

	// Regenerated links come back from the form; until then they're the loaded ones.
	const current = $derived(regenerateCalendarLink.result?.url ?? url);
	const memberLinks = $derived(
		regenerateCalendarLink.result?.members ?? members,
	);

	/** Which link was copied last (`household` or a member id), and whether it worked. */
	let copied = $state<{ link: string; ok: boolean } | null>(null);
	async function copy(link: string, text: string) {
		try {
			await copyText(text);
			copied = { link, ok: true };
		} catch {
			// Clipboard access can be refused; the link is selectable.
			copied = { link, ok: false };
		}
	}
</script>

{#snippet copyStatus(link: string)}
	<div role="status" class="contents">
		{#if copied?.link === link}
			{#if copied.ok}
				<FormAlert tone="status" issues={[{ message: 'Link copied.' }]} />
			{:else}
				<FormAlert issues={[{ message: 'Couldn’t copy. Select the link and copy it instead.' }]} />
			{/if}
		{/if}
	</div>
{/snippet}

<section class="flex flex-col gap-16">
	<div class="flex flex-col gap-4">
		<h2 class="text-[16px] font-bold">Calendar</h2>
		<p class="text-[14px] text-text-secondary">
			Subscribe to the household's chores in Google Calendar, Thunderbird,
			Notion Calendar or any app that can add a calendar from a link. Each chore
			shows its name and who has it.
		</p>
	</div>

	<div class="flex flex-col gap-6">
		<label for="calendar-link" class="text-[14px] font-semibold text-text-secondary">
			Calendar link
		</label>
		<input
			id="calendar-link"
			type="text"
			readonly
			value={current}
			onfocus={(event) => event.currentTarget.select()}
			class="h-[48px] w-full min-w-0 rounded-xl border border-border-orange bg-surface-default px-16 text-[14px] text-text-primary"
		/>
	</div>

	{@render copyStatus('household')}
	<FormAlert issues={regenerateCalendarLink.fields.issues()} />
	{#if regenerateCalendarLink.result?.url}
		<FormAlert
			tone="status"
			issues={[
				{ message: 'New links made. Add them to your calendars again.' },
			]}
		/>
	{/if}

	<div class="flex flex-wrap gap-12">
		<SecondaryButton onclick={() => copy('household', current)}>
			Copy link
		</SecondaryButton>
		<form
			{...regenerateCalendarLink.enhance(async ({ submit }) => {
				if (
					!confirm(
						'Make a new calendar link? The current link and every person’s link will stop updating, so anyone using them has to add the new ones.',
					)
				)
					return;
				copied = null;
				await submit();
			})}
		>
			<SecondaryButton
				type="submit"
				variant="tinted"
				tone="red"
				pending={regenerateCalendarLink.pending > 0}
			>
				Make a new link
			</SecondaryButton>
		</form>
	</div>

	{#if memberLinks.length > 0}
		<div class="flex flex-col gap-12">
			<div class="flex flex-col gap-4">
				<h3 class="text-[14px] font-bold">One calendar per person</h3>
				<p class="text-[14px] text-text-secondary">
					Google Calendar shows every chore in a calendar in the same colour. Add
					each person's link as its own calendar to give everyone a colour. Each
					one has only the chores that person has.
				</p>
			</div>
			<ul class="flex flex-col gap-12">
				{#each memberLinks as member (member.id)}
					<li class="flex flex-col gap-6">
						<label
							for="calendar-link-{member.id}"
							class="text-[14px] font-semibold text-text-secondary"
						>
							{member.name}
						</label>
						<div class="flex items-center gap-8">
							<input
								id="calendar-link-{member.id}"
								type="text"
								readonly
								value={member.url}
								onfocus={(event) => event.currentTarget.select()}
								class="h-[40px] w-full min-w-0 rounded-xl border border-border-subtle bg-surface-default px-12 text-[13px] text-text-primary"
							/>
							<SecondaryButton
								aria-label="Copy {member.name}'s link"
								onclick={() => copy(member.id, member.url)}
							>
								Copy
							</SecondaryButton>
						</div>
						{@render copyStatus(member.id)}
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	<p class="text-[13px] text-text-secondary">
		Anyone with the household link can see all its chores, and anyone with a
		person's link can see that person's, so only share them with people who
		should. Calendar apps refresh on their own schedule, so changes can take a
		few hours to appear.
	</p>
</section>
