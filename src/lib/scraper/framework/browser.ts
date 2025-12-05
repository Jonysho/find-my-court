import { chromium, Browser as PlaywrightBrowser, Page } from "playwright";

export class Browser {
    private static instance: Browser;
    private browser: PlaywrightBrowser | null = null;

    private constructor() { }

    public static getInstance(): Browser {
        if (!Browser.instance) {
            Browser.instance = new Browser();
        }
        return Browser.instance;
    }

    async getBrowser(): Promise<PlaywrightBrowser> {
        if (!this.browser) {
            this.browser = await chromium.launch({
                headless: true, // Set to false for debugging
            });
        }
        return this.browser;
    }

    async newPage(): Promise<Page> {
        const browser = await this.getBrowser();
        return browser.newPage();
    }

    async close() {
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
        }
    }
}
