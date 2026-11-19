// Small progressive-enhancement script: search suggestions, "use my location",
// and a next-prayer countdown. Pages work without it.
(() => {
  const $ = (s) => document.querySelector(s);

  // --- Search suggestions ---
  const q = $('#q');
  const list = $('#suggest');
  let timer;
  let ctrl;
  q?.addEventListener('input', () => {
    clearTimeout(timer);
    const term = q.value.trim();
    if (term.length < 2) { list.hidden = true; return; }
    timer = setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const places = await res.json();
        list.replaceChildren(...places.map((p) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = p.url;
          a.textContent = p.name;
          const span = document.createElement('span');
          span.textContent = p.provinceName;
          a.append(' ', span);
          li.append(a);
          return li;
        }));
        list.hidden = places.length === 0;
      } catch { /* aborted or offline */ }
    }, 200);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest?.('.search')) list && (list.hidden = true); });

  // --- Use my location ---
  $('#locate')?.addEventListener('click', () => {
    const btn = $('#locate');
    if (!navigator.geolocation) { btn.textContent = 'Location not supported'; return; }
    btn.textContent = 'Locating…';
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude.toFixed(4);
      const lon = pos.coords.longitude.toFixed(4);
      const res = await fetch(`/api/nearest?lat=${lat}&lon=${lon}`);
      if (res.ok) location.href = (await res.json()).url;
      else btn.textContent = 'No place found nearby';
    }, () => { btn.textContent = 'Location blocked'; }, { timeout: 10000 });
  });

  // --- Next prayer countdown (times are minutes since PKT midnight) ---
  const card = $('#today');
  const next = $('#next');
  if (card && next) {
    const times = JSON.parse(card.dataset.times).filter(([n]) => n !== 'Sunrise');
    const tick = () => {
      const now = new Date(Date.now() + 5 * 3600 * 1000); // PKT
      const today = now.toISOString().slice(0, 10);
      if (today !== card.dataset.date) { next.hidden = true; return; }
      const mins = now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60;
      const upcoming = times.find(([, t]) => t > mins);
      document.querySelectorAll('tr.current').forEach((r) => r.classList.remove('current'));
      if (!upcoming) { next.hidden = true; return; }
      const left = Math.ceil(upcoming[1] - mins);
      next.textContent = `Next: ${upcoming[0]} in ${Math.floor(left / 60)}h ${left % 60}m`;
      next.hidden = false;
      document.querySelector(`tr[data-name="${upcoming[0]}"]`)?.classList.add('current');
    };
    tick();
    setInterval(tick, 30000);
  }
})();
