const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const extensionPath = path.join(__dirname, 'dist');
const screenshotPath = path.join('C:', 'Users', 'a.haurylau', '.gemini', 'antigravity', 'brain', '7d46f148-f21d-4575-b88a-f2ff9c839402', 'ui_verification.png');

(async () => {
    console.log('Launching browser...');
    const browser = await puppeteer.launch({
        headless: false, // Extension testing requires headful mode
        args: [
            `--disable-extensions-except=${extensionPath}`,
            `--load-extension=${extensionPath}`
        ]
    });

    console.log('Browser launched, opening pages to populate tabs...');
    const page1 = await browser.newPage();
    await page1.goto('https://example.com');
    await new Promise(r => setTimeout(r, 1000));

    const page2 = await browser.newPage();
    await page2.goto('https://example.org');
    await new Promise(r => setTimeout(r, 1000));

    // Try to find the extension background target to get its ID
    const targets = browser.targets();
    const extensionTarget = targets.find(target => target.type() === 'service_worker' && target.url().includes('chrome-extension://'));

    if (!extensionTarget) {
        console.error('Extension service worker not found');
        await browser.close();
        process.exit(1);
    }

    // Extract the extension ID from the background page URL
    const extensionUrl = extensionTarget.url();
    const [, , extensionId] = extensionUrl.split('/');
    console.log(`Extension ID found: ${extensionId}`);

    // Since we cannot easily programmatically open the Side Panel via Puppeteer without simulating exact clicks on the browser UI,
    // we will navigate to the Side Panel HTML file as a full tab. The logic and UI should render equivalently.
    console.log('Opening side panel UI in a new tab...');
    const extensionPage = await browser.newPage();
    await extensionPage.goto(`chrome-extension://${extensionId}/index.html`);

    // Wait for React to render
    await extensionPage.waitForSelector('.app-container', { timeout: 5000 });

    // Give it a moment to load tabs via chrome.tabs APIs
    await new Promise(r => setTimeout(r, 2000));

    // Take screenshot
    console.log(`Taking screenshot: ${screenshotPath}`);
    await extensionPage.screenshot({ path: screenshotPath, fullPage: true });

    console.log('Test complete. Closing browser...');
    await browser.close();

    if (fs.existsSync(screenshotPath)) {
        console.log('Successfully captured UI screenshot!');
    } else {
        console.error('Failed to capture screenshot.');
    }
})();
