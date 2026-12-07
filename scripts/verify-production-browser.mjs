// Dependency-free Chrome/CDP regression check. Analytics and form endpoints are
// intercepted: this never submits an enquiry or sends a conversion to Meta.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('@next/env').loadEnvConfig(process.cwd());
const expectedPixel = process.env.NEXT_PUBLIC_META_PIXEL_ID;
const leadOnly = process.env.AUDIT_LEAD_ONLY === 'true';
assert(expectedPixel && process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === 'true', 'enabled analytics and a configured Pixel are required');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = await mkdtemp(path.join(tmpdir(), 'advart-browser-audit-'));
const probe = http.createServer();
await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
const base = `http://127.0.0.1:${port}`;
// Serve the production static export with the same extensionless page lookup as nginx.
const root = path.resolve('out');
const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, base).pathname);
    const target = path.resolve(root, '.' + pathname);
    if (target !== root && !target.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const candidates = pathname === '/' ? [path.join(root, 'index.html')] : [target, target + '.html'];
    for (const file of candidates) {
      try {
        const body = await readFile(file);
        const types = { '.html': 'text/html', '.txt': 'text/plain', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
        res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
        res.end(body); return;
      } catch {}
    }
    res.writeHead(404).end();
  } catch { res.writeHead(500).end(); }
});
await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
const contactEndpoint = new URL('/api/v1/contact-enquiries', process.env.NEXT_PUBLIC_TASKS_API_URL || 'https://tasks.advartit.in').href;
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let debugPort;
  for (let i = 0; i < 100; i++) {
    try { debugPort = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; if ((await fetch(base)).ok) break; } catch {}
    await pause(200);
  }
  assert(debugPort, 'headless Chrome starts');
  const pages = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let seq = 0;
  const pending = new Map(), handlers = new Map();
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id); pending.delete(message.id);
      if (message.error) task?.reject(Error(message.error.message)); else task?.resolve(message.result);
    } else handlers.get(message.method)?.(message.params);
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert(!result.exceptionDetails, result.exceptionDetails?.exception?.description || result.exceptionDetails?.text || 'browser evaluation');
    return result.result.value;
  };
  const until = async expression => {
    for (let i = 0; i < 300; i++) { if (await evaluate(expression)) return; await pause(100); }
    throw Error(`Timed out: ${expression}`);
  };
  const requests = [], errors = [], interceptErrors = [];
  let submissions = 0, success = true;
  const sdk = `(() => { const q = window.fbq; let id; const call = (...args) => { if(args[0] === 'init') id=args[1]; if(args[0] === 'track' || args[0] === 'trackCustom') { const image = new Image(); image.src='https://www.facebook.com/tr/?id='+id+'&ev='+encodeURIComponent(args[1]); } }; q.callMethod=call; q.queue.splice(0).forEach(a=>call(...a)); })();`;
  handlers.set('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text));
  handlers.set('Fetch.requestPaused', async event => {
    try {
      const url = new URL(event.request.url);
      const fulfill = (body, contentType = 'application/javascript', responseCode = 200) => send('Fetch.fulfillRequest', { requestId: event.requestId, responseCode, responseHeaders: [{ name: 'Content-Type', value: contentType }, { name: 'Access-Control-Allow-Origin', value: base }, { name: 'Access-Control-Allow-Headers', value: 'content-type' }], body: Buffer.from(body).toString('base64') });
      if (url.href === contactEndpoint && event.request.method === 'OPTIONS') {
        await fulfill('', 'text/plain', 204);
      } else if (url.href === contactEndpoint) {
        submissions++; await pause(250); await fulfill(JSON.stringify({ success }), 'application/json', success ? 200 : 502);
      } else if (url.hostname === 'connect.facebook.net') {
        requests.push({ provider: 'meta-script' });
        if (leadOnly) await pause(18000); // exercise a successful submission beyond the old 15s cutoff
        await fulfill(sdk);
      }
      else if (url.hostname === 'www.facebook.com') {
        assert.equal(url.searchParams.get('id'), expectedPixel, 'browser request uses configured Pixel');
        requests.push({ provider: 'meta', event: url.searchParams.get('ev') }); await fulfill('', 'image/gif');
      } else if (url.origin !== base) { await fulfill(''); }
      else await send('Fetch.continueRequest', { requestId: event.requestId });
    } catch (error) { interceptErrors.push(error.message); }
  });
  await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/London' });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.alert=()=>{}; window.__audit={lcp:0,cls:0}; new PerformanceObserver(l=>{ for(const e of l.getEntries())window.__audit.lcp=e.startTime; }).observe({type:'largest-contentful-paint',buffered:true}); new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__audit.cls+=e.value;}).observe({type:'layout-shift',buffered:true});` });
  // Hydration is the readiness signal; throttled media downloads need not finish.
  const navigate = async route => {
    await send('Page.navigate', { url: base + route });
    await until(`(() => { const button = document.querySelector('[aria-controls="privacy-choices"]'); return button && Object.keys(button).some(key => key.startsWith('__reactProps$') && typeof button[key]?.onClick === 'function'); })()`);
    await pause(500);
  };
  const count = event => requests.filter(r => r.event === event).length;
  await navigate('/contactus?fbclid=IwZX_fixture&utm_source=facebook&utm_campaign=audit_2026');
  assert.equal(requests.length, 0, 'no Meta network before consent');
  await evaluate(`document.querySelectorAll('#privacy-choices input')[1].click(); [...document.querySelectorAll('#privacy-choices button')].find(b=>b.textContent==='Save choices').click()`);
  await until(`!!window.fbq`);
  if (!leadOnly) await until(`!!window.fbq?.callMethod`);
  const fill = `(() => { const form=document.querySelector('form'); for(const [name,value] of Object.entries({firstName:'Browser fixture',email:'fixture@example.invalid',phone:'0000000000',business:'Fixture',message:'Fixture'})){const input=form.elements.namedItem(name);if(input)input.value=value;} const reason=form.elements.namedItem('reason');reason.value=[...reason.options].find(o=>o.value)?.value; return form; })()`;
  await evaluate(`document.querySelector('form').requestSubmit()`); await pause(300);
  assert.equal(submissions, 0, 'browser validation prevents blank submission');
  await evaluate(`{ const form=${fill}; form.requestSubmit(); form.requestSubmit(); }`);
  await pause(800);
  assert.equal(submissions, 1, 'repeat clicks produce one request');
  if (leadOnly) assert.equal(count('Lead'), 0, 'Lead stays pending while SDK is delayed');
  await until(`!!window.fbq?.callMethod`); await pause(300);
  assert.equal(count('PageView'), 1, 'one paid landing PageView');
  assert.equal(requests.filter(r => r.provider === 'meta-script').length, 1);
  assert.equal(count('Lead'), 1, 'confirmed response produces one Lead request');
  success = false;
  await evaluate(`{ const form=${fill}; form.requestSubmit(); }`); await pause(800);
  assert.equal(submissions, 2); assert.equal(count('Lead'), 1, 'failed response produces no Lead');
  success = true;
  await evaluate(`{ const form=${fill}; form.elements.namedItem('reason').value='dot_demo'; form.requestSubmit(); form.requestSubmit(); }`);
  await pause(800);
  assert.equal(submissions, 3); assert.equal(count('Lead'), 2, 'confirmed demo produces exactly one additional Lead');
  await evaluate(`window.__documentMarker=true; document.querySelector('a[href="/aboutus"]').click()`);
  await until(`location.pathname === '/aboutus'`); await pause(800);
  assert.equal(await evaluate('window.__documentMarker'), true, 'App Router navigation preserves document');
  assert.equal(count('PageView'), 2, 'SPA navigation produces one PageView');
  await send('Page.reload'); await pause(1500);
  assert.equal(count('Lead'), 2, 'refresh never replays Lead');
  await evaluate(`document.querySelector('[aria-controls="privacy-choices"]').click()`);
  await until(`!!document.querySelector('#privacy-choices')`);
  await evaluate(`[...document.querySelectorAll('#privacy-choices button')].find(b=>b.textContent==='Reject optional').click()`);
  const before = count('PageView');
  await evaluate(`document.querySelector('a[href="/contactus"]').click()`); await pause(800);
  assert.equal(count('PageView'), before, 'withdrawal prevents subsequent views');
  for (const reason of ['branding', 'dot_demo']) {
    await evaluate(`{ const form=${fill}; form.elements.namedItem('reason').value=${JSON.stringify(reason)}; form.requestSubmit(); }`);
    await pause(800);
  }
  assert.equal(submissions, 5, 'both enquiry and demo still submit after marketing consent is withdrawn');
  assert.equal(count('Lead'), 2, 'no Lead after consent withdrawal');
  assert.deepEqual(interceptErrors, []); assert.deepEqual(errors, []);
  console.log('PASS browser: consent, paid landing, configured Pixel requests (fixture SDK), validation, success, failure, repeat clicks, SPA, refresh, withdrawal');
  if (leadOnly) console.log('PASS Lead reliability: 18-second SDK delay, enquiry + demo, consent-independent submissions');
  if (!leadOnly) {
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 });
  for (const route of ['/', '/contactus', '/dot', '/advartgen']) {
    await send('Network.clearBrowserCache'); await navigate(route); await pause(5000);
    const metrics = await evaluate(`({route:location.pathname,...window.__audit,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,ttfb:performance.getEntriesByType('navigation')[0]?.responseStart,overflow:document.documentElement.scrollWidth>innerWidth,jsBytes:performance.getEntriesByType('resource').filter(r=>r.initiatorType==='script').reduce((n,r)=>n+r.encodedBodySize,0)})`);
    console.log('MOBILE_LAB', JSON.stringify(metrics));
    const screenshot = await send('Page.captureScreenshot', { format: 'png' });
    const output = path.join(process.cwd(), '.next-dev', 'audit-screenshots');
    await mkdir(output, { recursive: true });
    await writeFile(path.join(output, `${route === '/' ? 'home' : route.slice(1)}.png`), Buffer.from(screenshot.data, 'base64'));
  }
  assert.deepEqual(interceptErrors, [], 'request interception and Pixel ID checks');
  assert.deepEqual(errors, [], 'no browser runtime exceptions');
  await evaluate(`document.querySelector('[aria-controls="privacy-choices"]').click()`);
  await until(`!!document.querySelector('#privacy-choices')`);
  assert(await evaluate(`document.querySelector('#privacy-choices').getBoundingClientRect().top >= 0`), 'mobile consent choices fit in viewport');
  const consentScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(process.cwd(), '.next-dev', 'audit-screenshots', 'consent.png'), Buffer.from(consentScreenshot.data, 'base64'));
  console.log('PASS browser runtime exceptions: 0');

  }
} finally {
  socket?.close(); chrome.kill(); server.close(); server.closeAllConnections();
  await pause(500);
  if (path.dirname(path.resolve(profile)) === path.resolve(tmpdir()) && path.basename(profile).startsWith('advart-browser-audit-')) {
    await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}
