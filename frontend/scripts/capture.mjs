/**
 * Screenshots and a demo recording of the production build, served by
 * `vite preview` with API calls answered from src/demo/demoData.json
 * (no backend needed). `npm run capture` builds first.
 *
 *   npm run capture            # screenshots into screenshots/
 *   npm run capture -- --demo  # also record ../docs/demo.mp4 and ../docs/demo.gif (needs ffmpeg)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { preview } from 'vite';
import { handleApiRequest } from '../src/demo/mockApi.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(resolve(root, 'src/demo/demoData.json'), 'utf8'));
const recordDemo = process.argv.includes('--demo');

const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 };
const API_PORT = '8000';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function corsHeaders() {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    };
}

async function openApp(browser, viewport, baseUrl, colorScheme = 'dark') {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    await page.evaluateOnNewDocument((scheme) => {
        localStorage.setItem('mantine-color-scheme-value', scheme);
    }, colorScheme);
    await page.setRequestInterception(true);
    page.on('request', (req) => {
        const url = new URL(req.url());
        if (url.port !== API_PORT) {
            req.continue();
            return;
        }
        if (req.method() === 'OPTIONS') {
            req.respond({ status: 204, headers: corsHeaders() });
            return;
        }
        const { status, body } = handleApiRequest(data, req.method(), url.pathname + url.search, req.postData());
        // A short delay so loading states look the way they do against the real API.
        setTimeout(() => {
            req.respond({
                status,
                contentType: 'application/json',
                headers: corsHeaders(),
                body: JSON.stringify(body),
            });
        }, 150);
    });
    await page.goto(baseUrl, { waitUntil: 'networkidle0' });
    return page;
}

// Click the first visible element whose text matches exactly.
async function clickText(page, text, selector = 'button, a, label') {
    const handle = await page.waitForFunction(
        (sel, t) =>
            [...document.querySelectorAll(sel)].find(
                (el) => el.textContent.trim() === t && el.offsetParent !== null,
            ),
        {},
        selector,
        text,
    );
    await handle.asElement().click();
}

async function settle(page) {
    await page.waitForNetworkIdle({ idleTime: 300 });
    await sleep(500);
}

async function fillSets(page, sets, delay = 0) {
    const weights = await page.$$('input[aria-label$="weight"]');
    const reps = await page.$$('input[aria-label$="reps"]');
    for (let i = 0; i < sets.length; i++) {
        await weights[i].type(sets[i][0], { delay });
        await reps[i].type(sets[i][1], { delay });
    }
}

async function screenshots(browser, baseUrl) {
    const out = resolve(root, 'screenshots');
    mkdirSync(out, { recursive: true });
    const shot = (page, name) => page.screenshot({ path: resolve(out, name), quality: 85 });

    const phone = await openApp(browser, PHONE, baseUrl);
    await settle(phone);
    await shot(phone, 'dashboard.webp');

    await clickText(phone, 'Log');
    await settle(phone);
    await fillSets(phone, [
        ['155', '8'],
        ['155', '7'],
        ['155', '6'],
    ]);
    await shot(phone, 'log.webp');

    await clickText(phone, 'AI Coach');
    await settle(phone);
    await shot(phone, 'ai_coach.webp');

    await phone.click('button[aria-label="How it works"]');
    await sleep(800);
    await shot(phone, 'explainer.webp');
    await phone.close();

    const desktop = await openApp(browser, DESKTOP, baseUrl);
    await settle(desktop);
    await shot(desktop, 'desktop_dashboard.webp');
    await clickText(desktop, 'AI Coach');
    await settle(desktop);
    await shot(desktop, 'desktop_ai_coach.webp');
    await desktop.close();

    const light = await openApp(browser, DESKTOP, baseUrl, 'light');
    await settle(light);
    await shot(light, 'desktop_dashboard_light.webp');
    await light.close();

    console.log(`screenshots written to ${out}`);
}

// A walkthrough at desktop size: the dashboard, switching lifts, logging a
// workout, the AI coach and the model explainer.
async function demo(browser, baseUrl) {
    const docs = resolve(root, '..', 'docs');
    mkdirSync(docs, { recursive: true });
    const raw = join(mkdtempSync(join(tmpdir(), 'smartlift-demo-')), 'demo.webm');

    const page = await openApp(browser, { width: 1280, height: 800, deviceScaleFactor: 1 }, baseUrl);
    await settle(page);
    const recorder = await page.screencast({ path: raw });
    await sleep(2000);

    await clickText(page, 'Squat');
    await settle(page);
    await sleep(1200);
    await clickText(page, 'Deadlift');
    await settle(page);
    await sleep(1200);

    await clickText(page, 'Log');
    await settle(page);
    await clickText(page, 'Squat');
    await sleep(500);
    await fillSets(
        page,
        [
            ['210', '7'],
            ['210', '6'],
            ['210', '6'],
        ],
        90,
    );
    await sleep(700);
    await clickText(page, 'Log workout');
    await sleep(2400);

    await clickText(page, 'AI Coach');
    await settle(page);
    await sleep(2400);

    await clickText(page, 'How it works');
    await sleep(1200);
    await page.mouse.move(1000, 500);
    for (let i = 0; i < 6; i++) {
        await page.mouse.wheel({ deltaY: 220 });
        await sleep(400);
    }
    await sleep(1200);
    await recorder.stop();
    await page.close();

    const mp4 = resolve(docs, 'demo.mp4');
    const gif = resolve(docs, 'demo.gif');
    const ffmpeg = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
    ffmpeg(['-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-movflags', '+faststart', mp4]);
    ffmpeg([
        '-i',
        raw,
        '-vf',
        'fps=10,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
        gif,
    ]);
    console.log(`demo written to ${mp4} and ${gif}`);
}

const server = await preview({ root, preview: { port: 4173, strictPort: true } });
const baseUrl = 'http://localhost:4173/';
const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
try {
    await screenshots(browser, baseUrl);
    if (recordDemo) await demo(browser, baseUrl);
} finally {
    await browser.close();
    await server.close();
}
