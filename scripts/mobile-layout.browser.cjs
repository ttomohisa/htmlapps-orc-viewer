'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const config=JSON.parse(fs.readFileSync('app.config.json','utf8')),slug=config.slug;
const evidence=path.resolve('test-results/mobile-layout');
async function settle(p){await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}

async function checkFileControls(page, language, width) {
  const phone = width <= 620;
  const ja = language === 'ja';
  const focused = selector => page.evaluate(s => document.activeElement.matches(s), selector);
  const copy = page.locator('#copySchemaButton');
  const select = page.locator('#fileSelect');
  const close = page.locator('#closeFileButton');
  const fixture = path.join(__dirname, 'fixtures/orc/TestOrcFile.test1.orc');
  const name = 'observations'.repeat(18) + '.orc';

  await page.setInputFiles('#fileInput', {name, mimeType: 'application/octet-stream', buffer: fs.readFileSync(fixture)});
  await page.locator('#copySchemaButton:enabled').waitFor({state: 'attached'});
  assert.equal(await select.isVisible(), phone);
  assert.equal(await close.isVisible(), phone);
  assert.equal(await page.locator('#fileTabs').isVisible(), !phone);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await page.locator('#activeFileSubtitle').evaluate(el => el.scrollWidth <= el.clientWidth), 'full file name wraps');
  for (const [selector, label] of [
    ['#fileManager', ja ? '開いているファイル' : 'Open files'],
    ['#fileSelect', ja ? '開いているファイル' : 'Open files'],
    ['#closeFileButton', ja ? '選択中のファイルを閉じる' : 'Close selected file'],
    ['#pageJump', ja ? 'ページ番号' : 'Page number'],
    ['#pageFields .view-switch', ja ? 'スキーマの表示形式' : 'Schema view'],
    ['#pageData .view-switch', ja ? 'データの表示形式' : 'View mode'],
    ['#mobileBottomBar', ja ? 'セクション' : 'Sections'],
  ]) assert.equal(await page.getAttribute(selector, 'aria-label'), label, selector);

  await page.focus('#addFilesButton');
  for (const id of ['metadata', 'blocks', 'statistics']) {
    await page.keyboard.press('Tab');
    assert.ok(await focused('#' + id + 'Wrap'), id + ' is a Tab stop');
    assert.equal(await page.getAttribute('#' + id + 'Wrap', 'aria-labelledby'), id + 'Heading');
  }
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.querySelector('#statisticsWrap').scrollTop > 0);

  await page.setInputFiles('#fileInput', {name: 'broken.orc', mimeType: 'application/octet-stream', buffer: Buffer.from('not an orc file')});
  await page.locator('#statusBanner.error').waitFor();
  assert.ok(await copy.isDisabled());
  await copy.dispatchEvent('click');
  assert.equal(await page.textContent('#appToastMessage'), ja ? 'コピーできませんでした。' : 'Could not copy.');

  if (phone) {
    await select.selectOption({index: 0});
    assert.ok(await copy.isEnabled());
    await select.selectOption({index: 1});
    assert.ok(await copy.isDisabled());
    await select.focus();
    await page.keyboard.press('Tab');
    assert.ok(await focused('#closeFileButton'));
    await page.keyboard.press('Enter');
    assert.ok(await focused('#fileSelect'));
    assert.equal(await select.locator('option:checked').textContent(), name);
    assert.ok(await copy.isEnabled());
    await close.click();
  } else {
    await page.locator('.file-tab-name').last().focus();
    for (let i = 0; i < 2; i++) {
      assert.ok(await focused('.file-tab-name'));
      await page.keyboard.press('Tab');
      assert.ok(await focused('.file-tab-close'));
      await page.keyboard.press('Enter');
    }
  }
  assert.ok(await focused('#chooseButton'));
  assert.ok(await copy.isDisabled());

  await page.setInputFiles('#fileInput', path.join(__dirname, 'fixtures/orc/spatial-time.orc'));
  await page.locator('#downloadCsvButton:enabled').waitFor({state: 'attached'});
  const stats = page.locator('#statisticsWrap tbody tr').first().locator('td').last();
  for (const inJapanese of [ja, !ja]) {
    assert.equal(await stats.textContent(), inJapanese ? 'values 2 · nullあり' : 'values 2 · nulls');
    assert.equal(await select.getAttribute('aria-label'), inJapanese ? '開いているファイル' : 'Open files');
    await page.click('#languageButton');
  }
  if (phone) await page.click('[data-mobile-target="data"]');
  const cells = page.locator('#dataTableWrap tbody tr').first().locator('td.data-cell');
  for (const [i, type] of ['geometry', 'geography', 'timestamp_instant', 'timestamp'].entries()) {
    await cells.nth(i).click();
    assert.equal(await page.textContent('#cellType'), type);
    await page.keyboard.press('Escape');
  }
}

(async()=>{fs.mkdirSync(evidence,{recursive:true});const browser=await chromium.launch();try{const cases=[];for(const language of ['ja','en'])for(const [width,height]of [[1360,900],[621,568],[620,568],[320,568],[393,252]])cases.push({file:'dist/index.html',language,width,height});cases.push({file:'dist/index.self-extract.html',language:'en',width:360,height:640},{file:slug+'.html',language:'ja',width:1360,height:900});for(const {file,language,width,height}of cases){const context=await browser.newContext({viewport:{width,height},locale:language,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],requests=[],label=`${file} ${language} ${width}x${height}`;page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});try{await page.goto(pathToFileURL(path.resolve(file)).href);await page.locator('#helpButton').waitFor();if(await page.locator('html').getAttribute('lang')!==language)await page.locator('#languageButton').click();await page.locator('#languageButton').click();await page.locator('#languageButton').click();assert.equal(await page.locator('html').getAttribute('lang'),language);const expectedVersion = require('../app.config.json').version;
  assert.equal(await page.locator('header #versionBadge, header .version-badge, .app-header .version').count(), 0);
  const appFooter = page.locator('[data-bk-footer]');
  assert.ok((await appFooter.textContent()).includes('v' + expectedVersion));
  assert.equal(await page.locator('[data-bk-about] [data-bk-info]').getAttribute('data-version'), expectedVersion);
  assert.ok((await appFooter.textContent()).includes('MIT License'));
  for(const w of [821,820,621,620,width]){await page.setViewportSize({width:w,height});await settle(page);assert.equal(await page.locator('[data-bk-footer]').isVisible(),page.viewportSize().width > 820,label+': footer');}assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': width');const nav=page.locator('.mobile-bottom-bar');assert.equal(await nav.isVisible(),false,label+': original empty-state nav hidden');await nav.evaluate(el=>el.classList.add('show'));assert.equal(await nav.isVisible(),width<=620,label+': CSS-only loaded nav visibility');if(width<=620){const r=await nav.boundingBox();assert.ok(r&&r.x>=-1&&r.x+r.width<=width+1&&r.y>=-1&&r.y+r.height<=height+1,label+': functional nav bounds');}await nav.evaluate(el=>el.classList.remove('show'));const badge=page.locator('.local-badge');assert.equal((await badge.textContent()).trim(),language==='ja'?'完全ローカル処理':'Fully local processing');if(await badge.isVisible())assert.ok(await badge.evaluate(el=>{const b=el.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(el.querySelector('span'));return b.left>=0&&b.right<=innerWidth&&el.scrollWidth<=el.clientWidth+1&&[...r.getClientRects()].every(t=>t.left>=b.left-1&&t.right<=b.right+1&&t.top>=b.top-1&&t.bottom<=b.bottom+1);}),label+': canonical badge fits');await page.locator('#helpButton').focus();await page.keyboard.press('Enter');const body=page.locator('#helpDialog > .dialog-body');assert.ok(await body.evaluate(el=>el.lastElementChild.matches('[data-bk-about]')));
  const last=page.locator('[data-bk-about] > summary [data-bk-'+language+']');
  await last.scrollIntoViewIfNeeded(); await settle(page);
  const fits=await last.evaluate(el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n,last;while(n=w.nextNode())if(n.textContent.trim())last=n;const range=document.createRange();range.setStart(last,last.textContent.trimEnd().length-1);range.setEnd(last,last.textContent.trimEnd().length);const r=range.getBoundingClientRect();let top=0,bottom=innerHeight;for(let p=el.parentElement;p;p=p.parentElement)if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)){const b=p.getBoundingClientRect();top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);}return r.top>=top-1&&r.bottom<=bottom+1;});assert.ok(fits,label+': final visible Help text');for(const selector of ['#helpDialog .dialog-header','#helpTitle','#closeHelpButton']){const r=await page.locator(selector).boundingBox();assert.ok(r&&r.x>=-1&&r.x+r.width<=width+1&&r.y>=-1&&r.y+r.height<=height+1,label+': chrome '+selector);}if(file==='dist/index.html'&&[1360,320].includes(width)){await settle(page);await page.screenshot({path:path.join(evidence,`${language}-${width}.png`)});}const box=await page.locator('#helpDialog').boundingBox(),point=[[1,1],[width-1,1],[1,height-1],[width-1,height-1]].find(([x,y])=>x<box.x||x>box.x+box.width||y<box.y||y>box.y+box.height);assert.ok(point);const before=await page.evaluate(()=>scrollY);await page.mouse.move(...point);await page.mouse.wheel(0,400);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>scrollY),before,label+': background lock');await page.keyboard.press('Escape');assert.equal(await page.locator('#helpDialog').isVisible(),false);await page.locator('#helpButton').click();await page.locator('#closeHelpButton').click();assert.equal(await page.locator('#helpDialog').isVisible(),false);await page.locator('#helpButton').click();await page.mouse.click(...point);assert.equal(await page.locator('#helpDialog').isVisible(),false,label+': backdrop dismissal');
  await checkFileControls(page, language, width);
  assert.deepEqual(errors,[],label+': errors');assert.deepEqual(requests,[],label+': network');console.log('PASS '+label);}catch(e){await page.screenshot({path:path.join(evidence,'failure.png')}).catch(()=>{});throw Error(label+': '+e.message,{cause:e});}finally{await context.close();}}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
