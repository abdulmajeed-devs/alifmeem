// Progressive enhancement: search suggestions, "Use my location", next-prayer countdown.
// Every page works without this script.
(() => {
  // --- Search suggestions (any search box on the page) ---
  document.querySelectorAll('form.search').forEach((form) => {
    const input = form.querySelector('input');
    const list = form.querySelector('.suggest');
    let timer, ctrl, items = [], active = -1;
    const close = () => { list.hidden = true; active = -1; };
    const render = (places) => {
      items = places.map((p) => {
        const a = document.createElement('a');
        a.href = p.url;
        const name = document.createElement('span');
        name.textContent = p.name;
        const meta = document.createElement('span');
        meta.className = 'muted';
        meta.textContent = p.city ? p.province : `near ${p.near ?? p.province}`;
        a.append(name, meta);
        const li = document.createElement('li');
        li.append(a);
        return li;
      });
      list.replaceChildren(...items);
      list.hidden = items.length === 0;
      active = -1;
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) return close();
      timer = setTimeout(async () => {
        ctrl?.abort();
        ctrl = new AbortController();
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
          render(await res.json());
        } catch { /* aborted or offline */ }
      }, 180);
    });
    input.addEventListener('keydown', (e) => {
      if (list.hidden || !items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((li, i) => li.firstChild.classList.toggle('active', i === active));
      } else if (e.key === 'Enter' && active >= 0) {
        e.preventDefault();
        location.href = items[active].firstChild.href;
      } else if (e.key === 'Escape') close();
    });
    document.addEventListener('click', (e) => { if (!form.contains(e.target)) close(); });
  });

  // --- Use my location: nearest of ~149k places, then its city page with local times ---
  document.querySelectorAll('[data-locate]').forEach((btn) => {
    const label = btn.innerHTML;
    btn.addEventListener('click', () => {
      if (!navigator.geolocation) { btn.textContent = 'Location not supported'; return; }
      btn.disabled = true;
      btn.textContent = 'Finding your location…';
      navigator.geolocation.getCurrentPosition(async (pos) => {
        try {
          const lat = pos.coords.latitude.toFixed(3);
          const lon = pos.coords.longitude.toFixed(3);
          const res = await fetch(`/api/nearest?lat=${lat}&lon=${lon}`);
          const data = await res.json();
          if (res.ok) { location.href = data.url; return; }
          btn.textContent = data.error || 'No place found nearby';
        } catch { btn.textContent = 'Could not reach the server'; }
        btn.disabled = false;
      }, (err) => {
        btn.disabled = false;
        btn.textContent = err.code === 1 ? 'Location permission denied' : 'Could not get location';
        setTimeout(() => { btn.innerHTML = label; }, 3500);
      }, { timeout: 12000, maximumAge: 600000 });
    });
  });

  const pkNow = () => new Date(Date.now() + 5 * 3600 * 1000); // Pakistan has no DST
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-static');
  // Swap a number and let it roll in (the .roll keyframe); unchanged values stay still.
  const roll = (el, value) => {
    const v = String(value);
    const old = el.firstChild?.nodeType === 3 ? el.firstChild.nodeValue : el.textContent;
    if (old === v) return;
    el.textContent = v;
    if (calm || !old) return;
    const ghost = document.createElement('span');
    ghost.className = 'roll-out'; ghost.setAttribute('aria-hidden', 'true'); ghost.textContent = old;
    el.append(ghost);
    ghost.addEventListener('animationend', () => ghost.remove(), { once: true });
    el.classList.remove('roll'); void el.offsetWidth; el.classList.add('roll');
  };
  const pkMinutes = () => { const d = pkNow(); return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60; };
  const friday = () => pkNow().getUTCDay() === 5;
  const fmt12 = (m) => { const h = Math.floor(m / 60) % 24, mm = Math.round(m % 60); return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

  // --- Soft light that follows the cursor on the homepage hero (mouse/trackpad only) ---
  const lit = document.querySelector('.masthead.has-hero');
  if (lit && matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let frame = 0;
    lit.addEventListener('pointermove', (e) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = lit.getBoundingClientRect();
        lit.style.setProperty('--mx', `${e.clientX - r.left}px`);
        lit.style.setProperty('--my', `${e.clientY - r.top}px`);
        lit.classList.add('lit');
      });
    });
    lit.addEventListener('pointerleave', () => lit.classList.remove('lit'));
  }

  // --- Live Pakistan time in the hero ---
  const clock = document.querySelector('[data-pk-clock]');
  if (clock) {
    const draw = () => {
      const d = pkNow(); const h = d.getUTCHours();
      clock.textContent = `${((h + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
    };
    draw();
    setInterval(draw, 15000);
  }

  // --- Next prayer marked on each city card ---
  const NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const cards = document.querySelectorAll('.city-card[data-times]');
  if (cards.length) {
    const mark = () => {
      const today = pkNow().toISOString().slice(0, 10);
      const mins = pkMinutes();
      cards.forEach((card) => {
        const cells = card.querySelectorAll('.mini-times > div');
        const badge = card.querySelector('.city-card-next');
        const track = card.querySelector('.day-track');
        cells.forEach((c) => c.classList.remove('is-next'));
        if (card.dataset.date && card.dataset.date !== today) { badge.hidden = true; track?.removeAttribute('style'); return; }
        const t = JSON.parse(card.dataset.times);
        const i = t.findIndex((x) => x > mins);
        if (track) {
          // The track runs from the Fajr column to the Isha column; each gap between prayers is a quarter of it.
          const pos = i === -1 ? 4 : i === 0 ? 0 : i - 1 + (mins - t[i - 1]) / (t[i] - t[i - 1]);
          track.style.setProperty('--p', `${(pos * 25).toFixed(2)}%`);
        }
        if (i === -1) { badge.textContent = 'Fajr tomorrow'; badge.hidden = false; return; } // after Isha
        cells[i]?.classList.add('is-next');
        const left = Math.ceil(t[i] - mins);
        const name = i === 1 && friday() ? "Jumu'ah" : NAMES[i];
        badge.textContent = `${name} in ${left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`}`;
        badge.hidden = false;
      });
    };
    mark();
    setInterval(mark, 30000);
  }

  // --- Lists rise in as they arrive; the Qibla needle swings to its bearing ---
  // Only items still below the fold are hidden, and only by this script, so a failed script hides nothing.
  if (!calm && 'IntersectionObserver' in window) {
    const below = (el) => el.getBoundingClientRect().top > innerHeight;
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        io.unobserve(el);
        if (el.classList.contains('compass-turn')) {
          el.classList.replace('swing-pre', 'swing-in');
          return;
        }
        el.style.animationDelay = `${Math.min(n++, 5) * 60}ms`;
        el.classList.replace('reveal-pre', 'reveal-in');
        el.addEventListener('animationend', () => { el.classList.remove('reveal-in'); el.style.animationDelay = ''; }, { once: true });
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.city-card > .card, .surah-card, .dua-index li, .event, .ramadan-band, .ref-cards > li').forEach((el) => {
      if (below(el)) { el.classList.add('reveal-pre'); io.observe(el); }
    });
    document.querySelectorAll('.compass-turn').forEach((el) => {
      if (below(el)) { el.classList.add('swing-pre'); io.observe(el); }
    });
  }

  // --- FAQ: answers grow open and fold shut (closing is quicker); instant with reduced motion ---
  if (!calm) {
    document.querySelectorAll('.faq-item').forEach((d) => {
      const panel = d.querySelector('.faq-a');
      const summary = d.querySelector('summary');
      if (!panel || !panel.animate) return;
      let running = null;
      summary.addEventListener('click', (e) => {
        e.preventDefault();
        // Start any reversal from what is on screen now, not from fully open or fully shut.
        const from = running ? { h: panel.getBoundingClientRect().height, o: Number(getComputedStyle(panel).opacity) } : null;
        running?.cancel();
        if (d.open && !d.classList.contains('closing')) {
          d.classList.add('closing');
          const anim = panel.animate([{ height: `${from ? from.h : panel.offsetHeight}px`, opacity: from ? from.o : 1 }, { height: '0px', opacity: 0 }],
            { duration: 220, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' });
          running = anim;
          anim.onfinish = () => { d.open = false; d.classList.remove('closing'); anim.cancel(); if (running === anim) running = null; };
        } else {
          d.classList.remove('closing');
          d.open = true;
          const anim = panel.animate([{ height: `${from ? from.h : 0}px`, opacity: from ? from.o : 0 }, { height: `${panel.offsetHeight}px`, opacity: 1 }],
            { duration: 340, easing: 'cubic-bezier(.16, 1, .3, 1)' });
          running = anim;
          anim.onfinish = () => { if (running === anim) running = null; };
        }
      });
    });
  }

  // --- Next prayer countdown for this place (hours and minutes roll; seconds tick) ---
  const np = document.getElementById('next-prayer');
  if (np) {
    const d = JSON.parse(np.dataset.next);
    const [y, mo, da] = d.date.split('-').map(Number);
    const dayStart = Date.UTC(y, mo - 1, da) - 5 * 3600 * 1000; // midnight in Pakistan, as UTC ms
    const q = (s) => np.querySelector(s);
    const units = { hours: q('[data-n="hours"]'), min: q('[data-n="min"]'), sec: q('[data-n="sec"]') };
    const label = (n) => (n === 'Dhuhr' && d.friday ? "Jumu'ah" : n);
    let shown = '';
    const tick = () => {
      setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
      const nowMin = (Date.now() - dayStart) / 60000; // minutes since this page's midnight
      let target = null, then = null;
      const i = d.times.findIndex(([, t]) => t > nowMin);
      if (i !== -1) { target = d.times[i]; then = d.times[i + 1] ?? (d.tomorrowFajr != null ? ['Fajr', d.tomorrowFajr + 1440, true] : null); }
      else if (d.tomorrowFajr != null && nowMin < d.tomorrowFajr + 1440) target = ['Fajr', d.tomorrowFajr + 1440, true];
      if (!target) { // the page is from an earlier day
        np.querySelector('[data-n-name]').textContent = 'Reload for today';
        np.querySelector('[data-n-at]').textContent = ''; np.querySelector('[data-n-then]').textContent = '';
        Object.values(units).forEach((u) => { u.textContent = '--'; });
        return;
      }
      const key = `${target[0]}|${target[1]}|${nowMin < 1440}`;
      if (key !== shown) {
        shown = key;
        const tomorrow = target[1] >= 1440 && nowMin < 1440; // after midnight that Fajr is today
        np.querySelector('[data-n-name]').textContent = label(target[0]);
        np.querySelector('[data-n-at]').textContent = `${tomorrow ? 'tomorrow ' : ''}at ${fmt12(target[1] % 1440)}`;
        np.querySelector('[data-n-then]').textContent = then && !tomorrow ? `Then ${label(then[0])} at ${fmt12(then[1] % 1440)}${then[2] ? ' tomorrow' : ''}` : '\u00a0';
        np.querySelector('[data-n-status]').textContent = `Next prayer: ${label(target[0])} ${tomorrow ? 'tomorrow ' : ''}at ${fmt12(target[1] % 1440)}`;
      }
      const s = Math.max(0, Math.round(target[1] * 60 - nowMin * 60));
      roll(units.hours, String(Math.floor(s / 3600)).padStart(2, '0'));
      roll(units.min, String(Math.floor((s % 3600) / 60)).padStart(2, '0'));
      units.sec.textContent = String(s % 60).padStart(2, '0');
    };
    tick();
  }

  // --- Homepage A–Z: a letter loads its cities without leaving the page ---
  const azBar = document.querySelector('[data-az]');
  const azList = document.querySelector('[data-az-list]');
  if (azBar && azList) {
    const got = new Map();
    let want = azBar.querySelector('a[aria-current]')?.dataset.letter;
    const draw = (data) => {
      const head = document.createElement('p'); head.className = 'az-head';
      const strong = document.createElement('strong'); strong.textContent = data.letter;
      head.append(strong, ` · ${data.count} ${data.count === 1 ? 'city' : 'cities'}`);
      const ul = document.createElement('ul'); ul.className = 'name-list';
      data.cities.forEach((c) => {
        const li = document.createElement('li'); const a = document.createElement('a');
        a.href = c.url; a.textContent = c.name;
        if (c.note) { const m = document.createElement('span'); m.className = 'muted'; m.textContent = ` · ${c.note}`; a.append(m); }
        li.append(a); ul.append(li);
      });
      azList.replaceChildren(head, ul);
      azList.classList.remove('az-in'); void azList.offsetWidth; azList.classList.add('az-in');
    };
    const load = async (L) => {
      want = L;
      azBar.querySelectorAll('a[data-letter]').forEach((a) => {
        if (a.dataset.letter === L) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      if (!got.has(L)) {
        azList.classList.add('is-loading'); azList.setAttribute('aria-busy', 'true');
        try {
          const res = await fetch(`/api/cities?letter=${L.toLowerCase()}`);
          if (!res.ok) throw new Error(String(res.status));
          got.set(L, await res.json());
        } catch {
          if (want !== L) return;
          azList.classList.remove('is-loading'); azList.removeAttribute('aria-busy');
          const p = document.createElement('p'); p.className = 'az-error';
          const retry = document.createElement('button'); retry.type = 'button'; retry.textContent = 'Try again';
          retry.addEventListener('click', () => load(L));
          p.append(`Could not load cities starting with ${L}.`, retry);
          azList.replaceChildren(p);
          return;
        }
      }
      if (want !== L) return; // a later letter was picked while this one loaded
      azList.classList.remove('is-loading'); azList.removeAttribute('aria-busy');
      draw(got.get(L));
    };
    azBar.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-letter]');
      if (!a) return;
      e.preventDefault();
      if (a.dataset.letter !== want || !azList.querySelector('.name-list')) load(a.dataset.letter);
    });
  }

  // --- Islamic event countdown: before -> counting; during -> live message; after -> passed ---
  document.querySelectorAll('[data-event-timer]').forEach((el) => {
    const t = JSON.parse(el.dataset.eventTimer);
    const label = el.querySelector('[data-e-label]');
    const clock = el.querySelector('.ramadan-clock');
    const status = el.querySelector('[data-e-status]');
    const u = { days: el.querySelector('[data-e="days"]'), hours: el.querySelector('[data-e="hours"]'), min: el.querySelector('[data-e="min"]'), sec: el.querySelector('[data-e="sec"]') };
    let stage = '';
    const tick = () => {
      setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
      const now = Date.now();
      const s = now < t.start ? 'before' : now < t.end ? 'live' : 'passed';
      if (s !== stage) {
        stage = s;
        el.dataset.stage = s;
        label.textContent = s === 'before' ? t.label : s === 'live' ? t.live : t.passed;
        clock.hidden = s !== 'before';
        status.textContent = label.textContent;
      }
      if (s !== 'before') return;
      const left = Math.floor((t.start - now) / 1000);
      roll(u.days, Math.floor(left / 86400));
      roll(u.hours, String(Math.floor((left % 86400) / 3600)).padStart(2, '0'));
      roll(u.min, String(Math.floor((left % 3600) / 60)).padStart(2, '0'));
      u.sec.textContent = String(left % 60).padStart(2, '0');
    };
    tick();
  });

  // --- Hadith hub: filter the cards as you type (the form still submits without the script) ---
  const hf = document.querySelector('[data-hadith-filter]');
  if (hf) {
    const input = hf.querySelector('input');
    const count = document.querySelector('[data-hadith-count]');
    const cards = [...document.querySelectorAll('[data-search]')];
    const run = () => {
      const typed = input.value.trim();
      const terms = typed.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      cards.forEach((li) => { const ok = terms.every((t) => li.dataset.search.includes(t)); li.hidden = !ok; if (ok) n++; });
      document.querySelectorAll('main .section').forEach((sec) => {
        const lis = sec.querySelectorAll('[data-search]');
        if (lis.length) sec.hidden = ![...lis].some((li) => !li.hidden);
      });
      count.textContent = terms.length ? `${n} of ${cards.length} hadith match “${typed}”` : '';
    };
    input.addEventListener('input', run);
    hf.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  }

  // --- Quran search on the Ayats page: results appear as you type ---
  const qs = document.querySelector('[data-quran-search]');
  const qr = document.querySelector('[data-quran-results]');
  if (qs && qr) {
    const input = qs.querySelector('input');
    let timer, ctrl;
    const marked = (text, terms) => {
      if (!terms.length) return [document.createTextNode(text)];
      const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
      return text.split(re).map((part, i) => {
        if (i % 2 === 0) return document.createTextNode(part);
        const m = document.createElement('mark'); m.textContent = part; return m;
      });
    };
    const render = (d) => {
      const wrap = document.createElement('div'); wrap.className = 'quran-hits';
      const head = document.createElement('p'); head.className = 'ref-count';
      head.textContent = d.total
        ? `${d.any ? `No ayah has all of “${d.q}”, so here are ${d.total} with any of the words` : `${d.total} ${d.total === 1 ? 'ayah' : 'ayahs'} found for “${d.q}”`}${d.total > d.results.length ? `, showing the best ${d.results.length}` : ''}`
        : `No ayahs found for “${d.q}”. Try another word or a reference such as 2:255.`;
      const ol = document.createElement('ol'); ol.className = 'quran-hit-list';
      d.results.forEach((h) => {
        const li = document.createElement('li'); li.className = 'quran-hit';
        const a = document.createElement('a'); a.className = 'quran-hit-ref'; a.href = `/surah/${h.slug}#ayah-${h.n}`; a.textContent = `${h.ref} · Surah ${h.name}`;
        const ar = document.createElement('p'); ar.className = 'quran-hit-ar'; ar.lang = 'ar'; ar.dir = 'rtl'; ar.textContent = h.ar;
        const en = document.createElement('p'); en.className = 'quran-hit-en'; en.append(...marked(h.en, d.arabic ? [] : d.terms));
        li.append(a, ar, en); ol.append(li);
      });
      wrap.append(head, ol);
      qr.replaceChildren(wrap);
    };
    const go = (q) => {
      ctrl?.abort(); ctrl = new AbortController();
      fetch(`/api/quran-search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json()).then(render).catch(() => { /* aborted or offline: the form still works */ });
      history.replaceState(null, '', `/ayat?q=${encodeURIComponent(q)}`);
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) { qr.replaceChildren(); history.replaceState(null, '', '/ayat'); return; }
      timer = setTimeout(() => go(q), 250);
    });
    qs.addEventListener('submit', (e) => { e.preventDefault(); const q = input.value.trim(); if (q.length >= 2) go(q); });
  }

  // --- Print timetable ---
  document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));

  // Date converter: only the chosen direction's fields are sent, so the URL stays short.
  document.querySelectorAll('form.convert').forEach((form) => {
    const sync = () => {
      const dir = form.querySelector('input[name="dir"]:checked')?.value;
      form.querySelectorAll('[data-dir]').forEach((f) => { f.disabled = f.dataset.dir !== dir; });
    };
    form.addEventListener('change', (e) => { if (e.target.name === 'dir') sync(); });
    sync();
  });

  // --- Ramadan countdown ---
  // Uses absolute timestamps from the server, recomputed from the clock every second,
  // so it stays correct in cached pages, background tabs and after the computer sleeps.
  // Stages: before Ramadan -> "Ramadan begins in"; during Ramadan -> next Sehri/Iftar; after -> Eid.
  const rEl = document.querySelector('[data-ramadan]');
  if (rEl) {
    const r = JSON.parse(rEl.dataset.ramadan);
    const $ = (sel) => rEl.querySelector(sel);
    const label = $('[data-r-label]');
    const note = $('[data-r-note]');
    const clock = $('[data-r-clock]');
    const units = { days: $('[data-r="days"]'), hours: $('[data-r="hours"]'), min: $('[data-r="min"]'), sec: $('[data-r="sec"]') };
    const pad = (n) => String(n).padStart(2, '0');
    const pkTime = (ms) => {
      const d = new Date(ms + 5 * 3600 * 1000);
      const h = d.getUTCHours();
      return `${((h + 11) % 12) + 1}:${pad(d.getUTCMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
    };
    const originalNote = note.textContent;
    let lastStage = '';
    let counting = false;
    const countUp = (el, to) => {
      counting = true;
      const start = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - start) / 900);
        el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step); else counting = false;
      };
      requestAnimationFrame(step);
    };
    let first = true;
    const show = (ms) => {
      const s = Math.max(0, Math.floor(ms / 1000));
      const days = Math.floor(s / 86400);
      if (first && !calm && days > 1) countUp(units.days, days);
      else if (!counting) roll(units.days, days);
      first = false;
      roll(units.hours, pad(Math.floor((s % 86400) / 3600)));
      roll(units.min, pad(Math.floor((s % 3600) / 60)));
      units.sec.textContent = pad(s % 60);
    };
    const tick = () => {
      // Schedule the next tick first, so an unexpected error can never stop the timer.
      setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
      const now = Date.now();
      let stage, target, text, info;
      if (now < r.begin) {
        stage = 'before'; target = r.begin; text = 'Ramadan begins in'; info = originalNote;
      } else {
        const i = r.days.findIndex(([, iftar]) => now < iftar);
        if (i === -1) {
          stage = 'eid';
        } else if (now < r.days[i][0]) {
          stage = `sehri-${i}`; target = r.days[i][0];
          text = i === 0 ? 'Ramadan Mubarak! First Sehri ends in' : `Ramadan day ${i + 1} · Sehri ends in`;
          info = `Sehri ends ${pkTime(r.days[i][0])} · Iftar ${pkTime(r.days[i][1])}`;
        } else {
          stage = `iftar-${i}`; target = r.days[i][1];
          text = `Ramadan day ${i + 1} · Iftar in`;
          info = `Iftar at ${pkTime(r.days[i][1])}` + (r.days[i + 1] ? ` · Tomorrow's Sehri ends ${pkTime(r.days[i + 1][0])}` : ' · Last fast of Ramadan');
        }
      }
      if (stage !== lastStage) {
        lastStage = stage;
        rEl.dataset.stage = stage.split('-')[0];
        if (stage === 'eid') {
          label.textContent = 'Eid Mubarak!';
          note.textContent = 'Ramadan has ended. The countdown to next Ramadan starts tomorrow.';
          clock.hidden = true;
        } else {
          label.textContent = text;
          note.textContent = info;
          clock.hidden = false;
        }
      }
      if (stage !== 'eid') show(target - now);
    };
    tick();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastStage = ''; } });
  }

  // --- Next prayer countdown (times are minutes since midnight, Pakistan time) ---
  const card = document.getElementById('today');
  if (card) {
    const all = JSON.parse(card.dataset.times);
    const times = all.filter(([n]) => n !== 'Sunrise');
    const at = Object.fromEntries(all);
    const arc = card.querySelector('.day-arc');
    const g = arc && JSON.parse(arc.dataset.arc);
    const ax = (t) => g.padX + ((t - g.t0) / (g.t1 - g.t0)) * (g.W - 2 * g.padX);
    const ay = (t) => {
      const a = Math.cos((2 * Math.PI * (t - g.dhuhr)) / 1440) - g.c0;
      return a >= 0 ? g.horizon - (a / g.max) * (g.horizon - g.top) : g.horizon + (-a / g.minAbs) * g.below;
    };
    const dots = arc ? [...arc.querySelectorAll('.arc-dot')] : [];
    const tick = () => {
      if (pkNow().toISOString().slice(0, 10) !== card.dataset.date) { arc?.classList.remove('is-live'); return; }
      const mins = pkMinutes();
      const up = times.find(([, t]) => t > mins);
      card.querySelectorAll('tr.current').forEach((r) => r.classList.remove('current'));
      if (up) card.querySelector(`tr[data-name="${up[0]}"]`)?.classList.add('current');
      if (arc) {
        const t = Math.min(Math.max(mins, g.t0), g.t1);
        arc.querySelector('#arc-clip rect').setAttribute('width', ax(t).toFixed(1));
        arc.querySelector('.arc-sun').setAttribute('transform', `translate(${ax(t).toFixed(1)} ${ay(t).toFixed(1)})`);
        dots.forEach((d) => {
          const isNext = !!up && d.dataset.name === up[0];
          d.classList.toggle('is-past', at[d.dataset.name] <= mins);
          d.classList.toggle('is-next', isNext);
          d.setAttribute('r', isNext ? '6' : '4');
        });
        if (seen) arc.classList.add('is-live');
      }
    };
    // The arc draws from Fajr to now the first time it is on screen (at once with reduced motion).
    let seen = calm || !('IntersectionObserver' in window);
    if (arc && !seen) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect(); seen = true; tick();
      }, { threshold: 0.4 });
      io.observe(arc);
    }
    tick();
    setInterval(tick, 30000);
    // Hovering a row lights its point on the arc, and the other way round.
    const pair = (name, on) => {
      card.querySelector(`tr[data-name="${name}"]`)?.classList.toggle('is-hover', on);
      dots.find((d) => d.dataset.name === name)?.classList.toggle('is-hover', on);
    };
    card.querySelectorAll('tr[data-name]').forEach((r) => {
      r.addEventListener('pointerenter', () => pair(r.dataset.name, true));
      r.addEventListener('pointerleave', () => pair(r.dataset.name, false));
    });
    dots.forEach((d) => {
      d.addEventListener('pointerenter', () => pair(d.dataset.name, true));
      d.addEventListener('pointerleave', () => pair(d.dataset.name, false));
    });
  }
})();
