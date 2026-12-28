// Runs inside the exported page, so it is plain JavaScript with no dependencies.
// Every target is an element id written by the compiler; nothing is evaluated.
export const SITE_RUNTIME = String.raw`(function () {
  var doc = document, root = doc.documentElement;
  var pages = Array.prototype.slice.call(doc.querySelectorAll('[data-route]'));
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var words = JSON.parse(doc.getElementById('site-words').textContent);
  var observer = null, timers = [];

  function byId(id) { return id ? doc.getElementById(id) : null; }
  function currentPage() { return doc.querySelector('[data-route]:not([hidden])'); }

  function reveal(el) {
    el.classList.remove('is-hidden');
    if (!el.dataset.motion || reduced) { el.classList.remove('is-waiting'); return; }
    el.classList.remove('is-waiting');
    el.classList.add('is-entering');
    el.addEventListener('animationend', function done(event) {
      if (event.target !== el) return;
      el.classList.remove('is-entering');
      el.removeEventListener('animationend', done);
    });
  }

  function preparePage(page) {
    timers.forEach(clearTimeout);
    timers = [];
    if (observer) observer.disconnect();
    observer = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        reveal(entry.target);
      });
    }, { threshold: 0.12 }) : null;
    page.querySelectorAll('[data-appear]').forEach(function (el) {
      var trigger = el.dataset.appear;
      if (trigger === 'event') { el.classList.add('is-hidden'); return; }
      el.classList.add('is-waiting');
      if (trigger === 'scroll' && observer) observer.observe(el);
      else timers.push(setTimeout(function () { reveal(el); }, trigger === 'delay' ? Number(el.dataset.delay) : 0));
    });
  }

  function route() {
    var wanted = location.hash.slice(1) || '/';
    var page = pages.find(function (candidate) { return candidate.dataset.route === wanted; }) || pages[0];
    pages.forEach(function (candidate) { candidate.hidden = candidate !== page; });
    doc.title = page.dataset.title;
    var about = doc.querySelector('meta[name=description]');
    if (about) about.content = page.dataset.description;
    doc.querySelectorAll('.menu-open').forEach(function (el) { setMenu(el, false); });
    scrollTo(0, 0);
    preparePage(page);
    dispatchEvent(new CustomEvent('site:route', { detail: page.dataset.route }));
  }

  function toast(message, tone) {
    var box = doc.getElementById('site-toast');
    box.textContent = message;
    box.dataset.tone = tone || 'ok';
    box.classList.add('is-shown');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { box.classList.remove('is-shown'); }, 3600);
  }

  function setMenu(nav, open) {
    nav.classList.toggle('menu-open', open);
    var button = nav.querySelector('.menu-button');
    if (button) button.setAttribute('aria-expanded', String(open));
  }

  function ripple(el, event) {
    if (reduced) return;
    var box = el.getBoundingClientRect(), dot = doc.createElement('span');
    var size = Math.max(box.width, box.height) * 2;
    dot.className = 'ripple';
    dot.style.width = dot.style.height = size + 'px';
    dot.style.left = (event.clientX ? event.clientX - box.left : box.width / 2) - size / 2 + 'px';
    dot.style.top = (event.clientY ? event.clientY - box.top : box.height / 2) - size / 2 + 'px';
    var clip = doc.createElement('span');
    clip.className = 'ripple-clip';
    clip.appendChild(dot);
    el.appendChild(clip);
    setTimeout(function () { clip.remove(); }, 600);
  }

  function feedback(el, event) {
    var effect = el.dataset.effect;
    if (effect === 'ripple') ripple(el, event);
    else if (effect && !reduced) {
      el.classList.remove('fx-' + effect);
      void el.offsetWidth;
      el.classList.add('fx-' + effect);
    }
  }

  function toggle(target, trigger) {
    var open = target.classList.contains('is-hidden');
    if (open) reveal(target); else target.classList.add('is-hidden');
    trigger.setAttribute('aria-expanded', String(open));
  }

  function fieldMessage(field) {
    var value = field.value.trim();
    if (field.required && !value) return words.required;
    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return words.email;
    return '';
  }

  function submit(button) {
    if (button.getAttribute('aria-busy') === 'true') return;
    var fields = Array.prototype.slice.call(currentPage().querySelectorAll('input, textarea')), firstBad = null;
    fields.forEach(function (field) {
      var message = fieldMessage(field), note = byId(field.getAttribute('aria-describedby'));
      field.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (note) note.textContent = message ? field.dataset.error || message : '';
      if (message && !firstBad) firstBad = field;
    });
    if (firstBad) { firstBad.focus(); return; }
    button.setAttribute('aria-busy', 'true');
    setTimeout(function () {
      button.removeAttribute('aria-busy');
      fields.forEach(function (field) { field.value = ''; });
      toast(words.sent);
    }, 900);
  }

  // scrollIntoView would aim at where an entrance animation holds the element, not where it ends up.
  function scrollToElement(target) {
    var header = currentPage().querySelector('.is-sticky'), top = 0;
    for (var el = target; el; el = el.offsetParent) top += el.offsetTop;
    var room = header && header !== target ? header.offsetHeight + 24 : 24;
    scrollTo({ top: Math.max(0, top - room), behavior: reduced ? 'auto' : 'smooth' });
  }

  function act(el) {
    var target = byId(el.dataset.to);
    switch (el.dataset.act) {
      // An address that is not a route is the file of another page.
      case 'route': if (el.dataset.href.charAt(0) === '/') location.hash = '#' + el.dataset.href; else location.href = el.dataset.href; break;
      case 'modal': if (target && !target.open) target.showModal(); break;
      case 'toggle': if (target) toggle(target, el); else el.setAttribute('aria-pressed', String(el.getAttribute('aria-pressed') !== 'true')); break;
      case 'submit': submit(el); break;
      case 'scroll': if (target) scrollToElement(target); break;
      case 'link': window.open(el.dataset.href, '_blank', 'noopener,noreferrer'); break;
      case 'menu': setMenu(el.closest('.c-navbar'), el.getAttribute('aria-expanded') !== 'true'); break;
      case 'close': el.closest('dialog').close(); break;
    }
    if (el.id) doc.querySelectorAll('[data-reveal-by~="' + el.id + '"].is-hidden').forEach(reveal);
  }

  doc.addEventListener('click', function (event) {
    if (event.target.nodeName === 'DIALOG') { event.target.close(); return; }
    var el = event.target.closest('[data-act], [data-effect], [data-reveals]');
    if (!el) return;
    if (el.nodeName === 'A' && (event.metaKey || event.ctrlKey || event.shiftKey)) return;
    if (el.nodeName === 'A') event.preventDefault();
    feedback(el, event);
    act(el);
  });
  doc.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target.getAttribute('role') !== 'button' || event.target.nodeName === 'BUTTON') return;
    event.preventDefault();
    event.target.click();
  });
  doc.addEventListener('input', function (event) {
    if (event.target.getAttribute('aria-invalid') !== 'true') return;
    event.target.setAttribute('aria-invalid', 'false');
    var note = byId(event.target.getAttribute('aria-describedby'));
    if (note) note.textContent = '';
  });
  addEventListener('hashchange', route);
  root.classList.add('has-js');
  route();
})();`;

// Added only to the copy shown in the editor. Lets the editor show the current
// route and change it, since the sandboxed frame has an opaque origin.
export const PREVIEW_BRIDGE = String.raw`(function () {
  function report(route) { parent.postMessage({ type: 'intentora:route', route: route }, '*'); }
  addEventListener('site:route', function (event) { report(event.detail); });
  addEventListener('message', function (event) {
    if (event.source !== parent || !event.data || event.data.type !== 'intentora:go') return;
    location.hash = '#' + event.data.route;
  });
  var open = document.querySelector('[data-route]:not([hidden])');
  if (open) report(open.dataset.route);
})();`;
