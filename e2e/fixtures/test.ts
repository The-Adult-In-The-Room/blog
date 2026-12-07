import AxeBuilder from "@axe-core/playwright";
import { CDPServer } from "@lightpanda/browser";
import { test as base, chromium } from "@playwright/test";
import { FeedsPage } from "../pages/FeedsPage";
import { HomePage } from "../pages/HomePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { PostPage } from "../pages/PostPage";
import { TagsPage } from "../pages/TagsPage";

export * from "@playwright/test";

export const test = base.extend<{
	feedsPage: FeedsPage;
	homePage: HomePage;
	makeAxeBuilder: () => AxeBuilder;
	notFoundPage: NotFoundPage;
	postPage: PostPage;
	tagsPage: TagsPage;
}>({
	browser: async (
		// biome-ignore lint/correctness/noEmptyPattern: Playwright fixture signature requires object destructuring.
		{},
		use,
	) => {
		// One Lightpanda CDP server per worker, on a free port. CDPServer.launch
		// waits for readiness and close() stops the process.
		//
		// Axe accessibility scans return large result payloads via CDP; raise the
		// default 1 MB websocket message limit so the browser connection stays open.
		const CDP_MAX_MESSAGE_SIZE = 16 * 1024 * 1024;
		const server = await CDPServer.launch({
			args: ["--cdp-max-message-size", String(CDP_MAX_MESSAGE_SIZE)],
		});
		try {
			const browser = await chromium.connectOverCDP(server.wsEndpoint);
			await use(browser);
			await browser.close();
		} finally {
			await server.close();
		}
	},
	context: async ({ context }, use) => {
		// Exclude all e2e runs from Umami analytics.
		// https://docs.umami.is/docs/exclude-my-own-visits
		await context.addInitScript(() => {
			localStorage.setItem("umami.disabled", "1");
		});
		await use(context);
	},
	feedsPage: async ({ request }, use) => {
		await use(new FeedsPage(request));
	},
	homePage: async ({ page }, use) => {
		await use(new HomePage(page));
	},
	makeAxeBuilder: async ({ page }, use) => {
		const makeAxeBuilder = () =>
			new AxeBuilder({ page })
				.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
				// Lightpanda does not support the new-window technique axe uses
				// for cross-origin frames. Legacy mode keeps scans in-page.
				.setLegacyMode();
		await use(makeAxeBuilder);
	},
	notFoundPage: async ({ page }, use) => {
		await use(new NotFoundPage(page));
	},
	postPage: async ({ page }, use) => {
		await use(new PostPage(page));
	},
	tagsPage: async ({ page }, use) => {
		await use(new TagsPage(page));
	},
});
