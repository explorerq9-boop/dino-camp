// 安装 Playwright 和 Chrome 后运行 node tests/camp.cjs
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(resolve(__dirname, '../index.html')).href;

// 只读取随机生成的位置，挖掘和拼接都用实际的鼠标或触屏操作。
async function place(page, k, drag = false) {
  const { from, to } = await page.evaluate(i => {
    const p = BD.pieces[i], r = BD.cv.getBoundingClientRect();
    return {
      from: [r.left + p.x + BD.pw * p.s / 2, r.top + p.y + BD.oh * p.s / 2],
      to: [r.left + p.tx + BD.pw / 2, r.top + p.ty + BD.oh / 2]
    };
  }, k);
  if (drag) {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 8 });
    await page.mouse.up();
  } else {
    await page.touchscreen.tap(...from);
    await page.touchscreen.tap(...to);
  }
  assert.ok(await page.evaluate(i => BD.pieces[i].placed, k), '未能拼好第 ' + (k + 1) + ' 块');
}

async function run(browser, storage) {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  if (storage === '损坏') {
    await page.addInitScript(() => localStorage.setItem('dinocamp_v1', '{'));
  } else if (storage === '禁用') {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Blocked', 'SecurityError'); }
    }));
  }
  await page.goto(url);
  assert.deepEqual(errors, []);
  await page.locator('#moreGames').tap();
  assert.deepEqual(await page.locator('.gameLink').evaluateAll(list=>list.map(a=>a.getAttribute('href'))),
    ['grow-offline.html','fossil.html','puzzle-offline.html','emotions.html','chores.html','playground.html']);
  await page.locator('#gamesBack').tap();
  await page.locator('#goBtn').tap();
  await page.locator('.site').first().tap();
  const cells = page.locator('#grid .cell');
  assert.equal(await cells.count(), 54);
  assert.ok(await cells.evaluateAll(list => list.every(cell => {
    const { left, top, right, width, height } = cell.getBoundingClientRect();
    return left >= 0 && right <= innerWidth &&
      cell.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  })), '小屏上有无法触及的石块');
  const bones = await page.evaluate(() => DG.cells.flatMap((cell, i) => cell.bone ? [i] : []));
  assert.equal(bones.length, 6);
  await cells.nth(bones[0]).tap();
  if (storage === '正常') {
    await page.reload();
    await page.locator('.site').first().tap();
    assert.deepEqual(await page.evaluate(()=>[DG.taps,DG.bones]), [1,1]);
    assert.deepEqual(await page.evaluate(()=>DG.cells.flatMap((c,i)=>c.bone?[i]:[])), bones);
  }
  for (const i of bones.slice(1)) await cells.nth(i).tap();
  await page.locator('#toBuild').tap();
  await page.waitForFunction(() => BD.pieces?.length === 6);
  const start = await page.evaluate(()=>[BD.pieces[0].x,BD.pieces[0].y]);
  const box = await page.locator('#buildCv').boundingBox();
  await page.mouse.move(box.x + start[0]+8, box.y + start[1]+8);
  await page.mouse.down();
  await page.mouse.move(1,1,{steps:5});
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(()=>[BD.pieces[0].x,BD.pieces[0].y]), start);
  await place(page, 0, true);
  await place(page, 1);
  if (storage === '正常') {
    const order=await page.evaluate(()=>BD.trip.order);
    await page.reload();
    await page.locator('.site').first().tap();
    assert.deepEqual(await page.evaluate(()=>BD.trip.order),order);
  }
  await page.setViewportSize({ width: 667, height: 375 });
  await page.waitForFunction(() => BD.cw > 375 && BD.cv.getBoundingClientRect().bottom <= innerHeight + 1);
  assert.deepEqual(await page.evaluate(() => BD.pieces.map(p => p.placed)), [true, true, false, false, false, false]);
  for (let i = 2; i < 6; i++) await place(page, i);
  await page.locator('#sendPark').tap();
  await page.waitForFunction(()=>PK.w===innerWidth&&PK.h>0);
  const progress = () => page.evaluate(() => ({ found: ST.found, pts: ST.pts, digs: ST.digs }));
  const completed = { found: ['trex'], pts: 25, digs: 1 };
  assert.deepEqual(await progress(), completed);
  if (storage === '正常') {
    await page.reload();
    assert.deepEqual(await progress(), completed);
    assert.equal(await page.evaluate(() => PK.dinos[0].sp.id), 'trex');
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log('通过：存档' + storage);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const mode of ['正常', '损坏', '禁用']) await run(browser, mode);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
