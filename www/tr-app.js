/* التطبيق مسلسلات تركية: كنبدلو دوال المسلسل بمصدر turkish.js */
(() => {
  if (typeof window.CHIP_ICONS === 'undefined') window.CHIP_ICONS = {};
  const isTr = (id) => /^(tr|yt):/.test(String(id));
  async function trOpen(id, wantEp) {
    if (!isTr(id)) return say('هذا العنصر من القائمة القديمة ولم يعد متاحًا.');
    say('جارٍ التحميل…');
    try {
      const m = await trDetails(id);
      $('.wrap').classList.remove('hh'); view.scrollTop = 0;
      view.innerHTML = `<div class="tr-d">
        <div class="top"><img src="${esc(m.poster)}" alt=""></div>
        <div class="in"><h2>${esc(m.name)}</h2><p class="mute">${esc(m.genres)} · ${m.eps.length} حلقة</p>
        <button class="play">▶ شاهد الحلقة الأولى</button>
        <button class="fv"></button>
        <p class="st">${esc(m.synopsis)}</p>
        <div id="out"></div><h3>الحلقات</h3>
        <div class="tr-eps">${m.eps.map((e, i) => `<button data-i="${i}"><img loading="lazy" src="${esc(m.poster)}" alt=""><span>الحلقة ${esc(e.num)}</span><i>▶</i></button>`).join('') || '<p class="mute">لا توجد حلقات.</p>'}</div></div></div>`;
      const fv = view.querySelector('.tr-d .fv');
      const paint = () => (fv.textContent = isFavId(m.id) ? '✓ في قائمتي' : '＋ قائمتي');
      paint(); fv.onclick = () => { toggleFav({ id: m.id, type: 'ar', name: m.name, poster: m.poster }); paint(); };
      view.querySelector('.tr-d .play').onclick = () => { const f = view.querySelector('.tr-eps button'); if (f) f.click(); };
      const btns = [...view.querySelectorAll('.tr-eps button')];
      btns.forEach((b) => b.onclick = async () => {
        btns.forEach((x) => x.classList.toggle('on', x === b));
        const out = $('#out'); out.innerHTML = '<p class="mute">جارٍ البحث عن الخوادم…</p>';
        try {
          store.set('trcw', [{ id: m.id, name: m.name, poster: m.poster, ep: m.eps[b.dataset.i].num }, ...store.get('trcw', []).filter((x) => x.id !== m.id)].slice(0, 12));
          const list = await trStreams(m.eps[b.dataset.i].tr);
          out.innerHTML = list.length ? list.map((s, i) => `<button class="chip" data-s="${i}">${esc(s.name)}</button>`).join('') : '<p class="mute">لم يُعثر على أي خادم.</p>';
          out.querySelectorAll('[data-s]').forEach((x) => x.onclick = () => playWitLink(list[x.dataset.s].url));
          out.scrollIntoView({ block: 'nearest' });
          if (window.waAuto) { window.waAuto = false; const f = out.querySelector('[data-s]'); if (f) f.click(); }
        } catch (e) { out.innerHTML = '<p class="mute">خطأ: ' + esc(errText(e)) + '</p>'; }
      });
      const w = btns.find((b) => String(m.eps[b.dataset.i].num) === String(wantEp)); if (w) w.click();
    } catch (e) { say('خطأ: ' + errText(e)); }
  }
  const ROWS = [['latest', 'آخر الحلقات'], ['series', 'مسلسلات تركية'], ['movies', 'أفلام تركية']];
  const card = (m, x) => `<div class="hc" data-id="${esc(m.id)}" data-ep="${esc(m.ep || '')}"><img loading="lazy" src="${esc(m.poster)}" alt="">${x ? '<button class="hx">✕</button>' : ''}${m.lastEp || m.ep ? `<b>الحلقة ${esc(m.lastEp || m.ep)}</b>` : ''}<span>${esc(m.name)}</span></div>`;
  const bind = (el) => el.querySelectorAll('.hc').forEach((c) => c.onclick = (e) => {
    if (e.target.classList.contains('hx')) { store.set('trcw', store.get('trcw', []).filter((x) => x.id !== c.dataset.id)); c.remove(); return; }
    openAr(c.dataset.id, c.dataset.ep);
  });
  function hero(box, items) {
    let cur = 0;
    const show = (i) => {
      cur = i; const m = items[i];
      box.innerHTML = `<img src="${esc(m.poster)}" alt=""><div class="hb"><h2>${esc(m.name)}</h2><p>${esc(m.genres)}</p>
        <div class="ha"><button class="play">▶ شاهد</button><button class="fv">${isFavId(m.id) ? '✓' : '＋'}<small>قائمتي</small></button><button class="inf">ⓘ<small>التفاصيل</small></button></div>
        <div class="dots">${items.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div></div>`;
      box.querySelector('.play').onclick = box.querySelector('.inf').onclick = () => openAr(m.id);
      box.querySelector('.fv').onclick = () => { toggleFav({ id: m.id, type: 'ar', name: m.name, poster: m.poster }); show(cur); };
    };
    show(0);
    const t = setInterval(() => box.isConnected ? show((cur + 1) % items.length) : clearInterval(t), 8000);
  }
  /* مواعيد البث في تركيا (20:00، UTC+3)، من dizitakvimi.com يوم 26/12/2026. عدّل القائمة كي تتبدل. 0 = الأحد */
  const SCHED = { 1: [['المدينة البعيدة', 'Uzak Şehir', 'Kanal D'], ['', 'Evlilik Güzeldir', 'TRT 1'], ['', 'Altı Üstü İstanbul', 'ATV']],
    2: [['صيف بلا ماء', 'Susuz Yaz', 'Kanal D'], ['محمد: سلطان الفتوحات', 'Mehmed: Fetihler Sultanı', 'TRT 1'], ['', 'Anne Yarısı', 'NOW'], ['', 'Tuzlu Kahve', 'Star TV']],
    3: [['تحت الأرض', 'Yeraltı', 'NOW'], ['', 'Sevdan Bir Ateş', 'Show TV']],
    4: [['', 'Sevdiğim Sensin', 'Star TV'], ['', 'Güneşin Doğduğu Yer', 'Show TV'], ['', 'Güneşli Günler', 'TRT 1'], ['', 'Karakuyu', 'Kanal D']],
    5: [['هذا البحر سوف يفيض', 'Taşacak Bu Deniz', 'TRT 1'], ['شراب التوت', 'Kızılcık Şerbeti', 'Show TV']],
    6: [['ورود وذنوب', 'Güller ve Günahlar', 'Kanal D'], ['جبل القلب', 'Gönül Dağı', 'TRT 1']],
    0: [['المنظمة', 'Teşkilat', 'TRT 1'], ['', 'Daha 17', 'Kanal D'], ['', 'Ömür Usta', 'NOW']] };
  function trSched() {
    $('.wrap').classList.remove('hh'); view.scrollTop = 0;
    const now = new Date(), trNow = new Date(now.getTime() + 3 * 36e5);
    view.innerHTML = '<div class="tsc"><h2>مواعيد الحلقات</h2><p class="mute">البث في تركيا، بتوقيت هاتفك · تتوفر الترجمة لاحقًا · آخر تحديث 26/12/2026</p>' +
      [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const at = new Date(Date.UTC(trNow.getUTCFullYear(), trNow.getUTCMonth(), trNow.getUTCDate() + k, 17));
        const time = at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const day = k === 0 ? 'اليوم' : k === 1 ? 'غدًا' : at.toLocaleDateString('ar-DZ', { weekday: 'long' });
        return `<h3>${day}<small>${at.getDate()}/${at.getMonth() + 1}</small></h3>` + SCHED[at.getUTCDay()].map(([ar, tr, ch]) =>
          `<button data-q="${esc(ar || tr)}" data-tr="${esc(tr)}"><i class="ps"></i><em>${time}</em><span>${esc(ar || tr)}<small>${esc(ar ? tr + ' · ' : '')}${esc(ch)}</small></span></button>`).join('');
      }).join('') + '</div>';
    const btns = [...view.querySelectorAll('.tsc button')];
    (async () => {
      for (const b of btns) {   // وحدة بوحدة باش ما نفوتوش حد الطلبات تاع TVmaze
        if (!b.isConnected) return;
        const info = await tvInfo(b.dataset.tr);
        if (info && info.img) b.querySelector('.ps').style.backgroundImage = `url("${info.img}")`;
      }
    })();
    btns.forEach((b) => b.onclick = async () => {
      const old = b.nextElementSibling;
      if (old && old.classList.contains('tvi')) return old.remove();
      const box = document.createElement('div'); box.className = 'tvi'; box.textContent = 'جارٍ التحميل…'; b.after(box);
      const i = await tvInfo(b.dataset.tr);
      let text = (i && i.sum) || '';
      if (text) text = await window.api.translate(text).catch(() => text) || text;
      box.innerHTML = `${i && (i.rate || i.genres) ? `<small>${i.rate ? '★ ' + esc(i.rate) + ' · ' : ''}${esc(i.genres)}</small>` : ''}<p>${esc(text || 'لا تتوفر معلومات في TVmaze.')}</p><button class="go">ابحث عن الحلقات</button>`;
      box.querySelector('.go').onclick = () => loadCatalog(b.dataset.q);
    });
    view.querySelector('.tsc').insertAdjacentHTML('beforeend', '<p class="mute">المعلومات والبوسترات: TVmaze.com (CC BY-SA)</p>');
  }
  /* معلومات وبوستر من TVmaze (مجاني بلا مفتاح)، مع حفظها في الهاتف */
  async function tvInfo(name) {
    const cache = store.get('tvm2', {});
    if (cache[name]) return cache[name];
    try {
      const r = await window.api.get('https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(name));
      const x = (r || []).map((v) => v.show).find((v) => v.language === 'Turkish');
      if (!x) return null;
      const info = { img: ((x.image && x.image.medium) || '').replace(/^http:/, 'https:'), sum: String(x.summary || '').replace(/<[^>]*>/g, ''), rate: (x.rating && x.rating.average) || '', genres: (x.genres || []).map((g) => ({ Drama: 'دراما', Romance: 'رومانسي', Action: 'حركة', Comedy: 'كوميدي', Crime: 'جريمة', Family: 'عائلي', History: 'تاريخي', Thriller: 'إثارة', War: 'حرب', Mystery: 'غموض', Adventure: 'مغامرة' }[g] || g)).join('، ') };
      store.set('tvm2', { ...store.get('tvm2', {}), [name]: info });
      return info;
    } catch { return null; }
  }
  async function trHome(search) {
    if (!search && AF.sec === 'SCHEDULE') { AF.sec = 'latest'; return trSched(); }
    if (search) return trLoadCatalog(search);
    setNav('nHome'); $('.wrap').classList.add('hh'); view.scrollTop = 0;
    const cw = store.get('trcw', []).filter((x) => !String(x.id).startsWith('yt:'));
    view.innerHTML = `<div class="trh"><div class="th"></div>
      ${cw.length ? `<h3>متابعة المشاهدة</h3><div class="hr">${cw.map((m) => card(m, true)).join('')}</div>` : ''}
      ${ROWS.map(([k, n]) => `<section data-k="${k}"><h3>${n}</h3><div class="hr"><p class="mute">جارٍ التحميل…</p></div></section>`).join('')}</div>`;
    const root = view.querySelector('.trh'); bind(root);
    ROWS.forEach(async ([k]) => {
      const sec = root.querySelector(`[data-k="${k}"]`), row = sec.querySelector('.hr');
      try {
        const list = await trPage(k, 1);
        if (!list.length) return sec.remove();
        row.innerHTML = list.map((m) => card(m)).join(''); bind(row);
        const top = list.filter((m) => m.poster).slice(0, 5);
        if (k === 'series' && top.length && root.isConnected) hero(root.querySelector('.th'), top);
      } catch (e) { row.innerHTML = '<p class="mute">تعذّر التحميل: ' + esc(errText(e)) + '</p>'; }
    });
  }
  const errText = (e) => String((e && e.message) || e);
  if (typeof window.errMsg !== 'function') window.errMsg = errText;
  openAr = navTrack(trOpen, (id) => 'tr:' + id);
  openMeta = (type, id) => openAr(id);
  loadCatalog = navTrack(trHome, (s) => 'trcat:' + (s || ''));
  init = () => loadCatalog();
  openSearch = () => { const q = $('#q'); const v = prompt('ابحث عن مسلسل تركي'); if (v && v.trim()) { if (q) q.value = v; loadCatalog(v.trim()); } };
  init();
})();
