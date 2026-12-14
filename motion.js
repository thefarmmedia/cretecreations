(function(){
  'use strict';

  // January 1 at midnight in Joplin, Missouri (Central Standard Time).
  var offerEnds = Date.parse('2027-01-01T00:00:00-06:00');
  var topbar = document.querySelector('.topbar');
  if(!topbar || Date.now() >= offerEnds) return;

  var styles = document.createElement('style');
  styles.textContent = `
    .flake-promo {
      display: flex;
      align-items: center;
      background: #000;
      border-bottom: 1px solid #333;
      color: #fff;
      font: 600 1rem/1.35 var(--fb, sans-serif);
    }
    .flake-promo__viewport {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      container-type: inline-size;
    }
    .flake-promo__track {
      display: flex;
      width: max-content;
      animation: flake-promo-scroll 18s linear infinite;
    }
    .flake-promo__message {
      flex: none;
      min-width: 100cqw;
      padding: .55rem 1.5rem;
      text-align: center;
      white-space: nowrap;
    }
    .flake-promo__phone {
      white-space: nowrap;
      text-decoration: underline;
      text-underline-offset: .15em;
    }
    .flake-promo__toggle {
      flex: none;
      align-self: stretch;
      min-width: 4.5rem;
      min-height: 44px;
      border: 0;
      border-left: 1px solid rgba(255,255,255,.45);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: .875rem;
      cursor: pointer;
    }
    .flake-promo__toggle:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -4px;
    }
    @keyframes flake-promo-scroll {
      to { transform: translateX(-50%); }
    }
    .flake-promo.is-paused .flake-promo__track,
    .flake-promo:has(.flake-promo__phone:focus-visible) .flake-promo__track {
      display: block;
      width: auto;
      animation: none;
    }
    .flake-promo.is-paused .flake-promo__message,
    .flake-promo:has(.flake-promo__phone:focus-visible) .flake-promo__message { white-space: normal; }
    .flake-promo.is-paused .flake-promo__message[aria-hidden="true"],
    .flake-promo:has(.flake-promo__phone:focus-visible) .flake-promo__message[aria-hidden="true"] { display: none; }
    @media (prefers-reduced-motion: reduce) {
      .flake-promo .flake-promo__track {
        display: block;
        width: auto;
        animation: none;
      }
      .flake-promo .flake-promo__message { white-space: normal; }
      .flake-promo__message[aria-hidden="true"], .flake-promo__toggle { display: none; }
    }
  `;

  var banner = document.createElement('aside');
  banner.className = 'flake-promo';
  banner.setAttribute('aria-label', 'Flake floor installation offer');
  banner.innerHTML = `
    <div class="flake-promo__viewport">
      <div class="flake-promo__track">
        <p class="flake-promo__message"></p>
        <p class="flake-promo__message" aria-hidden="true"></p>
      </div>
    </div>
    <button class="flake-promo__toggle" type="button" aria-label="Pause scrolling offer">Pause</button>
  `;
  var message = `
    <span aria-hidden="true">🎄</span> Save 10% on all flake floor installations booked by December 31, 2026.
    To receive the discount, you must call <a class="flake-promo__phone" href="tel:+14174837082">(417) 483-7082</a>. <span aria-hidden="true">❄️</span>
  `;
  var messages = banner.querySelectorAll('.flake-promo__message');
  messages.forEach(function(item){ item.innerHTML = message; });
  messages[1].querySelector('.flake-promo__phone').tabIndex = -1;

  var toggle = banner.querySelector('.flake-promo__toggle');
  toggle.addEventListener('click', function(){
    var paused = banner.classList.toggle('is-paused');
    toggle.textContent = paused ? 'Resume' : 'Pause';
    toggle.setAttribute('aria-label', paused ? 'Resume scrolling offer' : 'Pause scrolling offer');
  });

  document.head.append(styles);
  topbar.before(banner);
})();

(function(){
  'use strict';

  /* ── Respect prefers-reduced-motion ─────────────────────────────────── */
  if(window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;

  /* ── Elements to animate (never inside .hero) ───────────────────────── */
  var TARGETS = [
    '.why-card','.feat','.ben',
    '.rev-card','.blog-card','.svc-card',
    '.proc-card','.img-wrap','.sb-card',
    '.info-box','.ba-item','.page-text > p',
    '.page-text > h2','.page-text > h3','.page-text > ul'
  ].join(',');

  document.querySelectorAll(TARGETS).forEach(function(el){
    if(el.closest('.hero') || el.hasAttribute('data-m')) return;
    el.setAttribute('data-m','');
  });

  /* ── Stagger children in common grids ───────────────────────────────── */
  var GRIDS = '.why-grid,.svc-grid,.proc-grid,.feats,.ben-list,.rev-grid,.blog-grid,.three-col,.four-col,.ba-grid';
  document.querySelectorAll(GRIDS).forEach(function(grid){
    Array.from(grid.children).forEach(function(child,i){
      if(i > 0 && i < 6 && !child.hasAttribute('data-delay')){
        child.setAttribute('data-delay', String(i));
      }
    });
  });

  /* ── two-col: left side from left, right side from right ────────────── */
  document.querySelectorAll('.two-col').forEach(function(col){
    var kids = Array.from(col.children);
    if(kids[0] && !kids[0].hasAttribute('data-m')) kids[0].setAttribute('data-m','left');
    if(kids[1] && !kids[1].hasAttribute('data-m')) kids[1].setAttribute('data-m','right');
  });

  /* ── IntersectionObserver for scroll animations ──────────────────────── */
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(e.isIntersecting){ e.target.classList.add('m-in'); io.unobserve(e.target); }
    });
  },{threshold:0.08, rootMargin:'0px 0px -32px 0px'});

  document.querySelectorAll('[data-m]').forEach(function(el){ io.observe(el); });

  /* ── Stat counter animation ──────────────────────────────────────────── */
  var sio = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(!e.isIntersecting) return;
      sio.unobserve(e.target);
      var n = e.target.querySelector('.stat-n');
      if(!n || n._done) return;
      n._done = true;
      var orig = n.textContent;
      var num  = parseFloat(orig);
      if(isNaN(num)) return;
      var sfx  = orig.replace(/[0-9.]/g,'');
      var dur  = 1800;
      var t0   = performance.now();
      (function tick(ts){
        var p    = Math.min((ts - t0) / dur, 1);
        var ease = 1 - Math.pow(1 - p, 3);
        n.textContent = Math.round(num * ease) + sfx;
        if(p < 1) requestAnimationFrame(tick);
      })(t0);
    });
  },{threshold:0.5});

  document.querySelectorAll('.stat').forEach(function(el){ sio.observe(el); });

})();

// Both navigation templates use the same keyboard and dismissal behavior.
(function () {
  const nav = document.querySelector('nav');
  const toggle = nav?.querySelector('.hamburger');
  const menu = nav?.querySelector('#mob, #guide-menu');
  if (!toggle || !menu) return;
  const guide = menu.id === 'guide-menu';
  const compact = matchMedia('(max-width: 1100px)');
  toggle.setAttribute('aria-controls', menu.id);
  toggle.setAttribute('aria-expanded', 'false');
  function closeMenu() {
    menu.classList.remove('open');
    toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.addEventListener('click', () => {
    if (guide) menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(menu.classList.contains('open')));
  });
  compact.addEventListener('change', closeMenu);
  document.addEventListener('click', e => {
    if (!nav.contains(e.target) || e.target.closest('nav a')) closeMenu();
  });
  const buttons = [...nav.querySelectorAll('.nav-links > li > button')];
  for (const button of buttons) {
    const li = button.parentElement;
    li.addEventListener('pointerenter', () => li.classList.remove('closed'));
    button.addEventListener('focus', () => li.classList.remove('closed'));
    button.addEventListener('click', () => {
      if (guide && compact.matches) {
        const expand = button.getAttribute('aria-expanded') !== 'true';
        buttons.forEach(b => b.setAttribute('aria-expanded', String(b === button && expand)));
      } else li.classList.remove('closed');
    });
  }
  nav.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (menu.classList.contains('open')) {
      closeMenu();
      toggle.focus();
    } else {
      const li = e.target.closest('.nav-links > li');
      li?.querySelector('button')?.focus();
      li?.classList.add('closed');
    }
  });
})();

(function () {
  const modal = document.querySelector('#lb');
  if (!modal) return;
  let opener;
  for (const card of document.querySelectorAll('.swatch-card')) {
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
    });
    card.addEventListener('click', () => {
      opener = card;
      modal.querySelector('.lb-close').focus();
    });
  }
  modal.addEventListener('keydown', e => { if (e.key === 'Tab') e.preventDefault(); });
  new MutationObserver(() => {
    if (!modal.classList.contains('open')) opener?.focus({preventScroll:true});
  }).observe(modal, {attributes:true, attributeFilter:['class']});
})();
