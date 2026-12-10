// Runs at BUILD time only (the site is prerendered), so visitors' browsers never call GitHub.
// To pick up a new release, the site just needs rebuilding: see .github/workflows/deploy.yml.
const REPO = 'AshFrancisDev/condotta-releases';

export const prerender = true;

/**
 * A release's notes as HTML, rendered (and sanitised) by GitHub itself, so they look as they do on the release page.
 * Headings are moved down three levels (## becomes h5) so they sit below each release's own <h3> title.
 */
function toNotesHtml(bodyHtml) {
	const html = (bodyHtml ?? '').trim();
	if (!html) return '<p>No release notes provided.</p>';
	return html.replace(/<(\/?)h([1-6])\b/g, (_, slash, level) => `<${slash}h${Math.min(Number(level) + 3, 6)}`);
}

// What each download is, and how to spot its file in a release (names come from build settings in condotta-app's
// package.json: Condotta-Setup-<v>.exe, Condotta-<v>-mac-arm64.dmg, Condotta-<v>-mac-x64.dmg, Condotta-<v>-linux-amd64.deb, Condotta-<v>-linux-x86_64.AppImage).
const PLATFORMS = [
	{ id: 'windows', os: 'windows', label: 'Windows', detail: 'Windows 10 or later', match: (n) => n.endsWith('.exe') },
	{ id: 'mac-arm64', os: 'mac', label: 'Mac with Apple chip', detail: 'M1 or later · macOS 12 or later', match: (n) => n.endsWith('-arm64.dmg') },
	{ id: 'mac-x64', os: 'mac', label: 'Mac with Intel processor', detail: 'macOS 12 or later', match: (n) => n.endsWith('-x64.dmg') },
	{ id: 'linux-deb', os: 'linux', label: 'Linux (.deb)', detail: 'Debian, Ubuntu, Chromebook · 64-bit (x86_64)', match: (n) => n.endsWith('.deb') },
	{ id: 'linux', os: 'linux', label: 'Linux (AppImage)', detail: '64-bit (x86_64) · updates itself', match: (n) => n.endsWith('.appimage') }
];

function formatSize(bytes) {
	return bytes ? `${(bytes / 1024 / 1024).toFixed(0)} MB` : '';
}

export async function load({ fetch }) {
	const url = `https://api.github.com/repos/${REPO}/releases?per_page=30`;
	// The "html" media type makes GitHub include each release's notes as rendered HTML (body_html).
	const headers = { Accept: 'application/vnd.github.html+json' };

	// The deploy workflow passes a token to avoid GitHub's low anonymous rate limit.
	let res = await fetch(url, {
		headers: process.env.GITHUB_TOKEN
			? { ...headers, Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
			: headers
	});
	// The repo is public, so if a token is set but rejected (e.g. a stale one in your shell),
	// just retry without it.
	if (res.status === 401) res = await fetch(url, { headers });

	// Failing the build here is deliberate: the previous good version of the site stays live.
	if (!res.ok) throw new Error(`Could not load releases from ${REPO}: ${res.status}`);

	const releases = (await res.json()).filter((r) => !r.draft && !r.prerelease);
	if (!releases.length) throw new Error(`No published releases found in ${REPO}`);

	// Newest first, in case the API order ever changes.
	releases.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
	const newest = releases[0];
	// One download per platform. The Windows installer is required (it has always been there); the Mac and Linux
	// files come from the "Build Mac and Linux" workflow in condotta-app and are listed only when the release has them.
	const find = (test) => newest.assets.find((a) => test(a.name.toLowerCase()));
	const downloads = PLATFORMS.map((p) => ({ ...p, asset: find(p.match) }))
		.filter((p) => p.asset)
		.map(({ match, asset, ...p }) => ({ ...p, url: asset.browser_download_url, size: formatSize(asset.size) }));
	if (!downloads.some((d) => d.id === 'windows')) throw new Error(`Release ${newest.tag_name} has no .exe installer`);

	return {
		latest: {
			version: newest.tag_name.replace(/^v/, ''),
			date: newest.published_at.slice(0, 10),
			downloads
		},
		changelog: releases.map((r) => ({
			version: r.tag_name.replace(/^v/, ''),
			date: r.published_at.slice(0, 10),
			notes: toNotesHtml(r.body_html)
		}))
	};
}
