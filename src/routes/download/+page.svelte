<script>
	import { onMount } from 'svelte';
	// `latest` and `changelog` come from the condotta-releases GitHub repo (see +page.server.js).
	let { data } = $props();
	const latest = $derived(data.latest);
	const changelog = $derived(data.changelog);

	// The page is built ahead of time, so it can't know who is visiting: it lists every download, then the browser
	// works out the visitor's computer and puts the matching download(s) first. Phones and tablets get a note instead.
	let os = $state(null); // 'windows' | 'mac' | 'linux' | 'mobile' | null (not known yet / couldn't tell)
	let appleChip = $state(null); // true / false when the browser says (Chrome and Edge do), else null

	onMount(async () => {
		const ua = navigator.userAgent;
		const platform = navigator.userAgentData?.platform || navigator.platform || '';
		if (/Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)) os = 'mobile';
		else if (/Win/i.test(platform)) os = 'windows';
		else if (/Mac/i.test(platform)) os = 'mac';
		else if (/Linux|X11/i.test(platform)) os = 'linux';
		if (os === 'mac' && navigator.userAgentData?.getHighEntropyValues) {
			try {
				const { architecture } = await navigator.userAgentData.getHighEntropyValues(['architecture']);
				if (architecture) appleChip = architecture === 'arm';
			} catch {
				// Safari and Firefox don't say; Apple-chip Macs are the usual case, so that one is shown first.
			}
		}
	});

	const yours = $derived.by(() => {
		const mine = latest.downloads.filter((d) => d.os === os);
		// On a Mac whose chip we know, show only that one as the main button.
		if (os === 'mac' && appleChip !== null) return mine.filter((d) => d.id === (appleChip ? 'mac-arm64' : 'mac-x64'));
		return mine;
	});
	const osName = { windows: 'Windows', mac: 'Mac', linux: 'Linux' };
</script>

<svelte:head>
	<title>Condotta – Download</title>
	<meta name="description" content="Download the latest version of Condotta." />
</svelte:head>

<h1>Download</h1>
<p class="lead">Get the latest version of Condotta - free to start.</p>

<section class="download">
	<div>
		<h2>Condotta {latest.version}</h2>
		<p class="meta">Released {latest.date}</p>
		{#if os === 'mobile'}
			<p class="note">Condotta is a desktop app for Windows, Mac and Linux. Open this page on your computer to download it.</p>
		{:else if yours.length}
			<p class="note">For your {osName[os]}:</p>
		{/if}
	</div>
	{#if yours.length}
		<div class="mine">
			{#each yours as d}
				<a class="button" href={d.url} download>Download for {d.label}</a>
				<span class="meta">{d.detail}{d.size ? ` · ${d.size}` : ''}</span>
			{/each}
		</div>
	{/if}
</section>

{#if os === 'mac' && appleChip === null}
	<p class="help">
		Not sure which Mac you have? Choose the Apple menu &gt; <b>About This Mac</b>. If it says <b>Chip</b> (Apple M1, M2…),
		choose Apple chip; if it says <b>Processor</b> (Intel), choose Intel.
	</p>
{/if}

<h2 class="all-title">{yours.length ? 'All downloads' : 'Choose your download'}</h2>
<ul class="all">
	{#each latest.downloads as d}
		<li>
			<div>
				<strong>{d.label}</strong>
				<span class="meta">{d.detail}{d.size ? ` · ${d.size}` : ''}</span>
			</div>
			<a href={d.url} download>Download</a>
		</li>
	{/each}
</ul>

{#if latest.downloads.some((d) => d.os === 'mac') && (os === 'mac' || os === null)}
	<div class="install">
		<h3>Opening Condotta on a Mac for the first time</h3>
		<p>
			Open the downloaded file and drag Condotta into <b>Applications</b>. Condotta for Mac isn't signed with an Apple
			developer certificate yet, so the first time you open it macOS says it can't check it. To open it:
		</p>
		<ol>
			<li>Try to open Condotta once, then close the message.</li>
			<li>Go to <b>System Settings &gt; Privacy &amp; Security</b>, scroll down and click <b>Open Anyway</b> next to Condotta.</li>
			<li>On older versions of macOS you can instead right-click (or Control-click) Condotta in Applications and choose <b>Open</b>.</li>
		</ol>
		<p>You only need to do this once. To update later, download the new version here and drag it into Applications again; your data is kept.</p>
	</div>
{/if}

{#if latest.downloads.some((d) => d.os === 'linux') && (os === 'linux' || os === null)}
	<div class="install">
		<h3>Running Condotta on Linux</h3>
		{#if latest.downloads.some((d) => d.id === 'linux-deb')}
			<p>
				<b>Chromebook, Debian or Ubuntu:</b> download the <b>.deb</b>, then double-click it in your file manager (on a Chromebook,
				in the Files app) and choose Install, or run <code>sudo apt install ./Condotta-*.deb</code> in the Linux terminal.
				To update later, download the new .deb the same way; your data is kept.
			</p>
		{/if}
		<p>
			<b>AppImage:</b> the whole app in one file. Make it runnable (right-click &gt; Properties &gt; <b>Allow executing as a
			program</b>, or <code>chmod +x Condotta-*.AppImage</code>), then double-click it. It needs <code>libfuse2</code>
			installed (a Chromebook's Linux environment usually can't run AppImages: use the .deb). An AppImage updates itself.
		</p>
	</div>
{/if}

<h2 class="changelog-title">Changelog</h2>
<div class="changelog">
	{#each changelog as release}
		<article>
			<h3>
				v{release.version}
				<time datetime={release.date}>{release.date}</time>
			</h3>
			<!-- Rendered by GitHub from the release's markdown at build time (see +page.server.js). -->
			<div class="notes">{@html release.notes}</div>
		</article>
	{/each}
</div>

<style>
	.lead {
		font-size: 1.2rem;
		color: var(--muted);
	}
	.download {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1.5rem;
		margin-top: 2rem;
		padding: 2rem;
		background: var(--surface);
		border: 2px solid var(--accent);
		border-radius: 0.75rem;
	}
	.download h2 {
		margin: 0;
	}
	.meta {
		margin: 0.25rem 0 0;
		color: var(--muted);
	}
	.note {
		margin: 0.75rem 0 0;
	}
	.mine {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.35rem;
	}
	.mine .meta {
		margin-bottom: 0.5rem;
		font-size: 0.9rem;
	}
	.help {
		margin-top: 1rem;
		color: var(--muted);
	}
	.all-title {
		margin-top: 2.5rem;
	}
	.all {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.all li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.85rem 0;
		border-bottom: 1px solid var(--border);
	}
	.all .meta {
		display: block;
		font-size: 0.9rem;
	}
	.install {
		margin-top: 1.5rem;
		padding: 1.25rem 1.5rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 0.75rem;
	}
	.install h3 {
		margin-top: 0;
	}
	.changelog-title {
		margin-top: 3rem;
	}
	article {
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 0.75rem;
		padding: 1.25rem 1.5rem;
		margin-bottom: 1rem;
	}
	article h3 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.75rem;
		margin: 0 0 0.5rem;
	}
	time {
		font-size: 0.9rem;
		font-weight: 400;
		color: var(--muted);
	}
	/* The notes HTML isn't part of this component's markup, so its styles need :global(). */
	.notes :global(:first-child) {
		margin-top: 0;
	}
	.notes :global(:last-child) {
		margin-bottom: 0;
	}
	.notes :global(p) {
		margin: 0 0 0.75rem;
		line-height: 1.6;
	}
	.notes :global(:is(h4, h5, h6)) {
		margin: 1.25rem 0 0.5rem;
		font-size: 1.05rem;
	}
	.notes :global(:is(ul, ol)) {
		margin: 0 0 0.75rem;
		padding-left: 1.25rem;
	}
	.notes :global(li + li) {
		margin-top: 0.25rem;
	}
	.notes :global(code) {
		font-size: 0.9em;
		padding: 0.1em 0.35em;
		background: var(--border);
		border-radius: 0.25rem;
	}
	.notes :global(pre) {
		overflow-x: auto;
		padding: 0.75rem 1rem;
		background: var(--border);
		border-radius: 0.5rem;
	}
	.notes :global(pre code) {
		padding: 0;
		background: none;
	}
	.notes :global(img) {
		max-width: 100%;
		height: auto;
	}
	.notes :global(blockquote) {
		margin: 0 0 0.75rem;
		padding-left: 1rem;
		border-left: 3px solid var(--border);
		color: var(--muted);
	}
</style>
