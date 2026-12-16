/* Local production preview or Vite. All API calls intercepted. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.UI_TEST_URL || 'http://127.0.0.1:5173';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Local test only');
const errors = [];
let passed = 0;
function check(value, name) {
  assert.ok(value, name);
  console.log('PASS', name);
  passed++;
}
async function home(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/v1/**', (r) => r.abort());
  await page.goto(base);
  await page.locator('.hero-editorial').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  const motion = await page.evaluate(async () => {
    const $ = (s) => document.querySelector(s);
    const rect = (s) => $(s).getBoundingClientRect();
    const top = rect('h1').top,
      heights = [],
      times = [],
      steps = [];
    let collisions = 0,
      invisible = 0,
      drift = 0;
    const d = document.documentElement;
    const sample = () => {
      heights.push(d.scrollHeight);
      times.push(performance.now());
      drift = Math.max(drift, Math.abs(rect('h1').top + scrollY - top));
      const state = $('[role="tab"][aria-selected=true]').id;
      if (state !== steps.at(-1)) steps.push(state);
      for (const [a, b] of [
        ['.hero-editorial h1', '.note-question'],
        ['.note-concept', '.note-saved'],
        ['.hero-actions', '.note-saved'],
        ['.demo-tabs', '.demo-window'],
      ]) {
        const x = rect(a),
          y = rect(b);
        if (
          Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 &&
          Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1
        )
          collisions++;
      }
      for (const el of document.querySelectorAll(
        'main h1,main h2,.demo-window,.feature-bento,.warm-final-cta',
      )) {
        const r = el.getBoundingClientRect(),
          style = getComputedStyle(el);
        if (
          r.top < innerHeight &&
          r.bottom > 0 &&
          (Number(style.opacity) === 0 || style.visibility === 'hidden')
        )
          invisible++;
      }
    };
    const frame = () => new Promise(requestAnimationFrame);
    const start = d.scrollHeight - innerHeight;
    for (let i = 0; i <= 180; i++) {
      window.scrollTo({ top: start * (1 - Math.abs(90 - i) / 90), behavior: 'instant' });
      await frame();
      sample();
    }
    await frame();
    await frame();
    const deltas = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b);
    return {
      width: innerWidth,
      steps,
      collisions,
      invisible,
      drift,
      delta: Math.max(...heights) - Math.min(...heights),
      back: scrollY,
      medianMs: deltas[90],
      p95Ms: deltas[171],
      longFrames: deltas.filter((t) => t > 33.4).length,
      overflow: d.scrollWidth - innerWidth,
    };
  });
  console.log(JSON.stringify(motion));
  check(
    !motion.overflow && !motion.delta && !motion.back && motion.drift < 1,
    width + ' stable scroll geometry',
  );
  check(!motion.collisions && !motion.invisible, width + ' visible content and non-overlapping controls');
  if (width === 1440)
    check(motion.steps.map((x) => x.at(-1)).join('') === '0123210', 'Pinned sequence in both directions');
  if (width < 960) {
    const menu = page.getByRole('button', { name: 'Открыть меню' });
    await menu.click();
    await page.keyboard.press('Tab');
    check(
      await page.locator('#landing-nav a:first-child:focus').count(),
      width + ' keyboard enters navigation',
    );
    await page.keyboard.press('Escape');
    check(
      await menu.evaluate((e) => document.activeElement === e && e.getAttribute('aria-expanded') === 'false'),
      width + ' Escape closes navigation',
    );
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(200);
  check(
    await page.evaluate(() => !document.querySelector('[data-pinned]') && !document.getAnimations().length),
    width + ' reduced motion',
  );
  await page.locator('#mode-tab-0').focus();
  await page.keyboard.press('End');
  await page.locator('#mode-tab-3[aria-selected=true]:focus').waitFor();
  await page.getByRole('tabpanel').getByText('Что больше: ½ или ¼?').waitFor();
  check(
    (await page.locator('#mode-tab-3[aria-selected=true]:focus').count()) &&
      (await page.getByRole('tabpanel').getByText('Что больше: ½ или ¼?').isVisible()),
    width + ' End selects last example',
  );
  await page.keyboard.press('Home');
  await page.locator('#mode-tab-0[aria-selected=true]:focus').waitFor();
  check(
    await page.locator('#mode-tab-0[aria-selected=true]:focus').count(),
    width + ' Home selects first example',
  );
  await page.locator('.warm-final-cta a').click();
  await page.locator('form h1').waitFor();
  await page.locator('form h1:focus').waitFor();
  check(
    await page.evaluate(() => document.activeElement.tagName === 'H1' && scrollY === 0),
    width + ' focus after navigation',
  );
  await page.close();
}

async function storageAndAdmin(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  );
  const user = {
    id: 'one',
    firstName: 'QA',
    lastName: 'Admin',
    role: 'ADMIN',
    isActive: true,
    email: 'qa@example.test',
  };
  const requests = [];
  let authorized = false;
  await page.route('**/api/v1/**', (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      params = url.searchParams;
    let data = [];
    if (url.pathname.endsWith('/auth/login')) data = { user, accessToken: 'temporary-test-token' };
    if (req.headers().authorization === 'Bearer temporary-test-token') authorized = true;
    if (url.pathname.endsWith('/companion/dashboard'))
      data = {
        date: '2026-12-16',
        timezone: 'Asia/Almaty',
        hasGroup: false,
        schedule: [],
        nextLesson: null,
        tasks: [],
        conversations: [],
        progress: { streak: 0, topicsStudied: 0, quizAccuracy: null, completedQuizzes: 0, weakTopics: [] },
        activity: [],
      };
    if (url.pathname.endsWith('/admin/dashboard')) data = { userCount: 101 };
    if (url.pathname.endsWith('/admin/users')) {
      requests.push(url.search);
      const search = params.get('search'),
        pageNo = params.get('page');
      const name = search ? 'Found' : pageNo === '2' ? 'Second' : 'First';
      data = {
        users: [{ ...user, id: name, role: 'TEACHER', firstName: name }],
        pagination: { pages: search ? 1 : 2, total: search ? 1 : 101 },
      };
    }
    return route.fulfill({ json: { success: true, data } });
  });
  await page.goto(base);
  await page.locator('.theme-switch').click();
  check(
    (await page.locator('html').getAttribute('data-theme')) === 'dark',
    'Theme without persistent storage',
  );
  await page.locator('.warm-nav-login').click();
  await page.getByLabel('Email').fill('qa@example.test');
  await page.getByLabel('Пароль').fill('test-password');
  await page.getByRole('button', { name: 'Войти' }).click();
  await page.waitForURL('**/dashboard');
  await page.locator('a[href="/admin"]').click();
  await page.getByText('First Admin', { exact: true }).waitFor();
  check(
    authorized && requests.length === 1 && requests[0].includes('limit=5'),
    'Temporary auth and bounded dashboard query',
  );
  const button = (name) => page.getByRole('button', { name, exact: true });
  await button('Пользователи').click();
  await button('Далее').click();
  await page.getByText('Second Admin', { exact: true }).waitFor();
  check(requests.at(-1).includes('page=2'), 'Admin pagination');
  await page.getByRole('searchbox').fill('Found');
  await page.getByText('Found Admin', { exact: true }).waitFor();
  check(
    requests.at(-1).includes('page=1') && requests.at(-1).includes('search=Found'),
    'Search resets to first page',
  );
  await button('Группы').click();
  await page.locator('option', { hasText: 'Second Admin' }).waitFor({ state: 'attached' });
  check(requests.at(-1).includes('role=TEACHER'), 'Assignment includes teachers beyond page one');
  await button('Выйти').click();
  await page.waitForURL('**/login');
  check(await page.locator('form').isVisible(), 'Logout with blocked storage');
  await page.close();
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const size of [
      [375, 812],
      [768, 1024],
      [1440, 900],
    ])
      await home(browser, ...size);
    await storageAndAdmin(browser);
    check(!errors.length, 'Browser errors: ' + errors.join(', '));
    console.log(passed + ' checks passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
