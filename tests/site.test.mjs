import { expectedContactPage } from '../scripts/netlify-form.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(path, 'utf8');
const pages = readdirSync('.').filter(path => path.endsWith('.html'));
const scripts = html => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
const sitemap = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
const canonical = html => html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1];
const active = pages.filter(path => path !== 'calculator.html' && !/<meta[^>]*name="robots"[^>]*noindex/.test(read(path)));
const redirectRows = read('_redirects').split('\n')
  .filter(line => line.trim() && !line.startsWith('#')).map(line => line.trim().split(/\s+/));
const redirects = new Map(redirectRows.filter(row => row[0].startsWith('/')).map(row => [row[0], row]));

test('sitemap contains each indexable canonical exactly once', () => {
  assert.equal(active.length, 57);
  assert.equal(new Set(sitemap).size, sitemap.length);
  assert.deepEqual([...sitemap].sort(), active.map(path => canonical(read(path))).sort());
  for (const path of active) {
    const html = read(path);
    assert.equal([...html.matchAll(/rel="canonical"/g)].length, 1, path);
    assert.equal(canonical(html), 'https://cretecreationsllc.com' + (path === 'index.html' ? '/' : '/' + path.replace(/\.html$/, '')), path);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, path);
    assert.equal(html.match(/property="og:url" content="([^"]+)"/)?.[1], canonical(html), path);
  }
  assert.match(read('robots.txt'), /Allow: \//);
  assert.doesNotMatch(read('robots.txt'), /Disallow:\s*\//);
  assert.doesNotMatch(read('_headers'), /X-Robots-Tag:\s*noindex/i);
});

test('gallery sitemap lists each project photo once and excludes decorative images', () => {
  const xml = read('sitemap.xml');
  assert.ok(xml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
  const gallery = xml.split('<url>').find(row => row.startsWith('<loc>https://cretecreationsllc.com/gallery</loc>'));
  const listed = [...gallery.matchAll(/<image:loc>(.*?)<\/image:loc>/g)].map(m => m[1]);
  const photos = [...read('gallery.html').matchAll(/class="g-thumb"><a href="([^"]+)"/g)].map(m => m[1]);
  assert.ok(photos.length);
  const files = new Set(readdirSync('.'));
  for (const photo of photos) assert.ok(files.has(photo.slice(1)), photo);
  assert.deepEqual(listed.sort(), [...new Set(photos)].map(path => 'https://cretecreationsllc.com' + path).sort());
});

test('local planning pages have links from multiple indexable pages', () => {
  const sources = active.map(path => [path, read(path)]);
  for (const slug of ['blog-epoxy-garage-use', 'blog-epoxy-floor-longevity', 'epoxy-floors-near-me', 'epoxy-floors-springfield-mo', 'epoxy-garage-floor-cost-joplin',
    'four-state-epoxy-contractor', 'garage-floor-coating-joplin-mo']) {
    const inbound = sources.filter(([path, html]) => path !== slug + '.html' && html.includes('href="/' + slug + '"'));
    assert.ok(inbound.length >= 2, slug);
  }
});

test('existing HTML aliases permanently redirect without shadowing, chains or loops', () => {
  for (const path of pages) {
    const rule = redirects.get('/' + path);
    assert.ok(rule, path);
    assert.equal(rule[2], '301!', path);
    assert.equal(rule[1], canonical(read(path)).replace('https://cretecreationsllc.com', ''), path);
    assert.ok(!redirects.has(rule[1]), path + ' creates a chain');
  }
  for (const [from, to] of [
    ['/index', '/'],
    ['/calculator', '/contact'], ['/metallic-epoxy-joplin', '/metallic-epoxy'],
    ['/driveway-overlay-joplin', '/driveways'], ['/epoxy-floors-grand-lake-ok', '/grove'],
    ['/epoxy-floors-fayetteville-ar', '/fayetteville'], ['/epoxy-floors-rogers-ar', '/rogers-ar']
  ]) {
    assert.equal(redirects.get(from)?.[1], to);
    assert.equal(redirects.get(from)?.[2], '301!');
  }
});

test('internal page links go directly to canonical pages', () => {
  const paths = new Set(sitemap.map(url => url.replace('https://cretecreationsllc.com', '')));
  const inbound = new Set();
  for (const path of active) {
    const html = read(path);
    for (const match of html.matchAll(/<a\b[^>]*href=["']([^"']+)["']/g)) {
      const url = match[1].split(/[?#]/)[0];
      if (!url.startsWith('/') || url.startsWith('//')) continue;
      // Gallery links open original image files; they are checked as assets.
      if (/\.(?:jpe?g|png|webp|css)$/i.test(url)) continue;
      assert.ok(paths.has(url), path + ' links to ' + url);
      inbound.add(url);
    }
    assert.doesNotMatch(html, /<a\b[^>]*href="\/contact"[^>]*>[^<]*417[^<]*<\/a>/, path);
  }
  for (const path of paths) assert.ok(inbound.has(path), 'No incoming link: ' + path);
  assert.match(read('index.html'), /href="\/gallery"[^>]*>View Our Work<\/a>/);
});

test('page assets and image dialogs resolve identically on slash variants', () => {
  for (const path of active) {
    const html = read(path);
    const url = canonical(html);
    const slashUrl = url.endsWith('/') ? url : url + '/';
    const assets = [...html.matchAll(/(['"])(\/?[\w-]+\.(?:jpe?g|png|webp|css))\1/g)];
    assert.ok(assets.length, path + ' has no asset references to verify');
    for (const [, , asset] of assets) {
      assert.equal(new URL(asset, slashUrl).href, new URL(asset, url).href,
        path + ': ' + asset + ' breaks on the trailing-slash URL');
      assert.ok(asset.startsWith('/'), path + ': ' + asset + ' must resolve from the site root');
    }
    assert.doesNotMatch(html, /<link[^>]*rel="icon"[^>]*type="image\/jpeg"/, path);
  }
  const cssHeaders = read('_headers').split(/\/\*\.css\r?\n/)[1];
  assert.match(cssHeaders, /Cache-Control:.*max-age=0.*must-revalidate/);
  assert.doesNotMatch(cssHeaders, /immutable/);
});

test('closing a color preview restores scrolling using the close button, backdrop or Escape', () => {
  const html = read('colors.html');
  const elements = {};
  const classes = new Set();
  const listeners = {};
  const document = {
    body: { style: { overflow: '' } },
    getElementById(id) {
      return elements[id] ||= { classList: {
        add: name => classes.add(name), remove: name => classes.delete(name),
        contains: name => classes.has(name)
      } };
    },
    addEventListener: (event, handler) => { listeners[event] = handler; }
  };
  const sandbox = { document };
  const source = scripts(html).find(([, , body]) => body.includes('function openColorModal'))[2];
  vm.runInNewContext(source, sandbox);
  const buttonAction = html.match(/<button class="lb-close"[^>]*onclick="([^"]+)"/)[1];
  for (const close of [
    () => vm.runInNewContext(buttonAction, sandbox),
    () => sandbox.closeLB({ target: elements.lb }),
    () => listeners.keydown({ key: 'Escape' })
  ]) {
    sandbox.openColorModal('Safari', '/example.jpg', 'Sample');
    assert.equal(document.body.style.overflow, 'hidden');
    assert.ok(classes.has('open'));
    assert.equal(elements['lb-img'].alt, 'Safari epoxy flake color sample');
    close();
    assert.equal(document.body.style.overflow, '');
    assert.ok(!classes.has('open'));
  }
});

test('metadata, structured data and scripts remain valid', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const path of pages) {
    const html = read(path);
    for (const [, attrs, body] of scripts(html)) {
      if (attrs.includes('ld+json')) JSON.parse(body);
      else new vm.Script(body, { filename: path });
    }
    if (!active.includes(path)) continue;
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
    const description = html.match(/name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && !titles.has(title), path + ' duplicate/missing title');
    assert.ok(description && !descriptions.has(description), path + ' duplicate/missing description');
    titles.add(title);
    descriptions.add(description);
    assert.doesNotMatch(title, /(?:,\s*|:\s*|â€”\s*)\|/, path + ' truncated title');
    assert.doesNotMatch(html, /ballpark|under 60 seconds|under a minute|Price Revealed After|Price Free Quote/i, path);
  }
  const business = JSON.parse(scripts(read('index.html')).find(([, attrs]) => attrs.includes('ld+json'))[2]);
  assert.equal(business.name, 'Crete Creations LLC');
  assert.equal(business.telephone, '+14174837082');
  assert.equal(business.aggregateRating, undefined);
  assert.equal(business.review, undefined);
  assert.deepEqual(business.areaServed.map(area => area.name), ['Missouri', 'Kansas', 'Oklahoma', 'Arkansas']);
});

const cases = [
  { name: 'contact', path: 'contact.html', marker: 'var _formLoadTime', handler: 'handleForm', button: 'formBtn', status: 'quoteStatus', required: ['firstName', 'lastName', 'phone', 'email', 'service', 'city'], honeypot: 'hp_website' },
  { name: 'homepage quick quote', path: 'index.html', marker: 'async function handleForm', handler: 'handleForm', button: 'formBtn', status: 'quickQuoteStatus', required: ['hpPhone', 'hpService'] },
  { name: 'homepage hero', path: 'index.html', marker: 'var _hfLoad', handler: 'submitHeroForm', button: 'hf_btn', status: 'heroQuoteStatus', required: ['hf_name', 'hf_phone', 'hf_email', 'hf_zip', 'hf_service'], honeypot: 'hp_hf' },
  { name: 'locations', path: 'locations.html', marker: 'async function handleLocForm', handler: 'handleLocForm', button: 'locBtn', status: 'locationQuoteStatus', required: ['locPhone'] }
];
const values = {
  firstName: 'Ava', lastName: 'Customer', phone: '(417) 555-0199', email: 'ava@example.com',
  city: 'Joplin 64801', service: 'Epoxy Garage Floor', sqft: '300-500 sq ft', message: 'Test project details',
  hpFirstName: 'Ava', hpLastName: 'Customer', hpPhone: '(417) 555-0199', hpService: 'Epoxy Garage Floor', hpCity: 'Joplin 64801',
  hf_name: 'Ava Customer', hf_phone: '(417) 555-0199', hf_email: 'ava@example.com', hf_zip: '64801', hf_service: 'Epoxy Garage Floor', hf_message: 'Test project details',
  locName: 'Ava Customer', locPhone: '(417) 555-0199', locCity: 'Joplin 64801', locService: 'Epoxy Garage Floor',
  hp_website: '', hp_hf: ''
};

function setup(config, mode = 'ok') {
  const html = read(config.path);
  const elements = {};
  for (const [, tag, attrs] of html.matchAll(/<(input|select|textarea|button|p)\b([^>]*)>/g)) {
    const id = attrs.match(/\bid="([^"]+)"/)?.[1];
    if (!id) continue;
    elements[id] = {
      value: values[id] ?? '', textContent: '', style: {}, disabled: false,
      checkValidity() {
        if (/\brequired\b/.test(attrs) && !this.value.trim()) return false;
        return !/type="email"/.test(attrs) || !this.value || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.value);
      }
    };
  }
  let now = 1000;
  let currentMode = mode;
  const requests = [];
  const sandbox = {
    Date: { now: () => now },
    URLSearchParams,
    FormData: class extends URLSearchParams {
      constructor(form) {
        super();
        for (const [, attrs] of form.matchAll(/<(?:input|select|textarea)\b([^>]*)>/g)) {
          const name = attrs.match(/\bname="([^"]+)"/)?.[1];
          const id = attrs.match(/\bid="([^"]+)"/)?.[1];
          if (name) this.append(name, elements[id]?.value ?? attrs.match(/\bvalue="([^"]*)"/)?.[1] ?? '');
        }
      }
    },
    document: { getElementById: id => {
      assert.ok(elements[id], config.name + ' missing element ' + id);
      return elements[id];
    }},
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (currentMode === 'network') throw new Error('Offline');
      if (typeof currentMode === 'function') return currentMode();
      return { ok: currentMode === 'ok', status: currentMode === 'ok' ? 200 : Number(currentMode) };
    }
  };
  const body = scripts(html).find(([, attrs, source]) => !attrs.includes('ld+json') && source.includes(config.marker))?.[2];
  assert.ok(body, config.name + ' handler script missing');
  vm.runInNewContext(body, sandbox);
  const form = [...html.matchAll(/<form\b[\s\S]*?<\/form>/g)]
    .find(([tag]) => tag.includes('onsubmit="' + config.handler + '(event)"'))?.[0];
  assert.ok(form, config.name + ' missing form');
  now = 5000;
  return {
    elements, requests,
    invoke: () => sandbox[config.handler]({ currentTarget: form, preventDefault() {} }),
    clock: time => { now = time; },
    mode: value => { currentMode = value; }
  };
}

for (const config of cases) {
  test(config.name + ': successful requests preserve project fields and block repeat sends', async () => {
    const env = setup(config);
    await env.invoke();
    assert.equal(env.requests.length, 1);
    assert.equal(env.requests[0].options.method, 'POST');
    assert.equal(env.requests[0].url, '/');
    assert.equal(env.requests[0].options.headers['Content-Type'], 'application/x-www-form-urlencoded');
    const payload = Object.fromEntries(new URLSearchParams(env.requests[0].options.body));
    assert.equal(payload['form-name'], 'estimate-request');
    assert.equal(payload.service, 'Epoxy Garage Floor');
    assert.equal(payload.phone.replace(/\D/g, ''), '4175550199');
    assert.ok(payload.city === 'Joplin 64801' || payload.zip === '64801');
    if (config.name === 'contact') {
      assert.equal(payload.sq_ft, '300-500 sq ft');
      assert.equal(payload.message, 'Test project details');
      assert.equal(payload.email, 'ava@example.com');
    }
    assert.equal(env.elements[config.button].disabled, true);
    assert.equal(env.elements[config.button].textContent, 'Request Sent');
    assert.match(env.elements[config.status].textContent, /request was sent/i);
    await env.invoke();
    assert.equal(env.requests.length, 1);
  });

  for (const failure of ['400', '500', 'network']) {
    test(config.name + ': ' + failure + ' failures do not report success and permit retry', async () => {
      const env = setup(config, failure);
      await env.invoke();
      assert.equal(env.requests.length, 1);
      assert.equal(env.elements[config.button].disabled, false);
      assert.doesNotMatch(env.elements[config.button].textContent, /sent|submitted/i);
      assert.match(env.elements[config.status].textContent, /could not send.*417.*483-7082/i);
      assert.equal(env.elements[config.required[0]].value, values[config.required[0]]);
      env.mode('ok');
      await env.invoke();
      assert.equal(env.requests.length, 2);
      assert.equal(env.elements[config.button].textContent, 'Request Sent');
    });
  }

  for (const id of config.required) {
    test(config.name + ': missing ' + id + ' never sends', async () => {
      const env = setup(config);
      env.elements[id].value = '   ';
      await env.invoke();
      assert.equal(env.requests.length, 0);
      assert.equal(env.elements[config.button].disabled, false);
      assert.doesNotMatch(env.elements[config.status].textContent, /request was sent/i);
    });
  }

  test(config.name + ': pending request is not reported as sent or duplicated', async () => {
    let resolve;
    const pending = new Promise(done => { resolve = done; });
    const env = setup(config, () => pending);
    const sending = env.invoke();
    await env.invoke();
    assert.equal(env.requests.length, 1);
    assert.equal(env.elements[config.button].textContent, 'Sending...');
    resolve({ ok: true, status: 200 });
    await sending;
    assert.equal(env.elements[config.button].textContent, 'Request Sent');
  });

  if (config.honeypot) {
    test(config.name + ': fast submits stay unsent and can be retried', async () => {
      const env = setup(config);
      env.clock(1500);
      await env.invoke();
      assert.equal(env.requests.length, 0);
      assert.equal(env.elements[config.button].disabled, false);
      assert.match(env.elements[config.status].textContent, /wait a moment/i);
      env.clock(5000);
      await env.invoke();
      assert.equal(env.requests.length, 1);
    });
    test(config.name + ': honeypot submissions never claim success', async () => {
      const env = setup(config);
      env.elements[config.honeypot].value = 'bot';
      await env.invoke();
      assert.equal(env.requests.length, 0);
      assert.doesNotMatch(env.elements[config.button].textContent, /sent|submitted/i);
      assert.doesNotMatch(env.elements[config.status].textContent, /request was sent/i);
    });
    test(config.name + ': invalid email never sends', async () => {
      const env = setup(config);
      env.elements[config.name === 'contact' ? 'email' : 'hf_email'].value = 'invalid-email';
      await env.invoke();
      assert.equal(env.requests.length, 0);
    });
  }
}

test('all quote forms expose accessible status messages and native submit behavior', () => {
  for (const config of cases) {
    const html = read(config.path);
    assert.ok(new RegExp('<p[^>]*id="' + config.status + '"[^>]*role="status"[^>]*aria-live="polite"').test(html), config.name);
  }
  const home = read('index.html');
  assert.match(home, /<form method="POST" action="\/" class="hero-form-card" onsubmit="submitHeroForm\(event\)">/);
  assert.match(home, /id="hf_btn" type="submit"/);
  for (const id of cases[2].required) {
    assert.ok(new RegExp('<(?:input|select)\\b[^>]*id="' + id + '"[^>]*\\brequired\\b').test(home), id);
  }
});

test('Netlify rewrites only the registered contact form opening tag', () => {
  const source = read('contact.html');
  const expected = expectedContactPage(source);
  const tag = source.match(/<form name="estimate-request"[^>]+>/)[0];
  const style = tag.match(/style="([^"]+)"/)[1];
  assert.equal(expected, source.replace(tag,
    `<form action='/' id='quoteForm' method='POST' name='estimate-request' onsubmit='handleForm(event)' style='${style}'>`));
  assert.match(expected, /<input type="hidden" name="form-name" value="estimate-request">/);
  assert.throws(() => expectedContactPage(source.replace('data-netlify="true"', '')), /registration has changed/);
  assert.throws(() => expectedContactPage(source.replace('action="/"', 'action="/wrong"')), /registration has changed/);
});

test('every public page includes the responsive layout and a mobile navigation target', () => {
  for (const file of active) {
    const html = read(file);
    assert.match(html, /href="\/motion\.css"/, file);
    assert.match(html, /src="\/motion\.js"/, file);
    const nav = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.match(nav, /<button class="hamburger"[^>]*aria-label="Menu"/, file);
    assert.match(nav, /id="(?:mob|guide-menu)"/, file);
    assert.doesNotMatch(html, /<a href="(\/contact|tel:[^"]+)"[^>]*>[^<]*<\/a>\s*<a href="\1"/, file);
  }
});

test('contact page quote links scroll to the form and color choices support keyboard focus', () => {
  const contact = read('contact.html');
  assert.match(contact, /<form [^>]*id="quoteForm"/);
  assert.match(contact, /href="#quoteForm" class="mob-cta-quote"/);
  const choices = [...read('colors.html').matchAll(/<div class="swatch-card"[^>]+>/g)];
  assert.ok(choices.length);
  for (const [tag] of choices) assert.match(tag, /role="button" tabindex="0" aria-haspopup="dialog"/);
});
