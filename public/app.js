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
  const pkMinutes = () => { const d = pkNow(); return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60; };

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
        cells.forEach((c) => c.classList.remove('is-next'));
        if (card.dataset.date && card.dataset.date !== today) { badge.hidden = true; return; }
        const i = JSON.parse(card.dataset.times).findIndex((t) => t > mins);
        if (i === -1) { badge.textContent = 'Fajr tomorrow'; badge.hidden = false; return; } // after Isha
        cells[i]?.classList.add('is-next');
        badge.textContent = `${NAMES[i]} next`;
        badge.hidden = false;
      });
    };
    mark();
    setInterval(mark, 30000);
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
  const rEl = document.getElementById('ramadan');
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
    const show = (ms) => {
      const s = Math.max(0, Math.floor(ms / 1000));
      units.days.textContent = Math.floor(s / 86400);
      units.hours.textContent = pad(Math.floor((s % 86400) / 3600));
      units.min.textContent = pad(Math.floor((s % 3600) / 60));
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
  const next = document.getElementById('next');
  if (card && next) {
    const times = JSON.parse(card.dataset.times).filter(([n]) => n !== 'Sunrise');
    const tick = () => {
      const now = new Date(Date.now() + 5 * 3600 * 1000);
      if (now.toISOString().slice(0, 10) !== card.dataset.date) { next.hidden = true; return; }
      const mins = now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60;
      const up = times.find(([, t]) => t > mins);
      card.querySelectorAll('tr.current').forEach((r) => r.classList.remove('current'));
      if (!up) { next.hidden = true; return; }
      const left = Math.ceil(up[1] - mins);
      next.textContent = `Next: ${up[0]} in ${Math.floor(left / 60)}h ${left % 60}m`;
      next.hidden = false;
      card.querySelector(`tr[data-name="${up[0]}"]`)?.classList.add('current');
    };
    tick();
    setInterval(tick, 30000);
  }
})();
