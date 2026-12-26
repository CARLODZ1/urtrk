/* إشعارات الحلقات الجديدة: كنرسلو المسلسلات المتابَعة (قائمتي + متابعة المشاهدة) للفاحص الأصلي EpisodeWorker */
(() => {
  const N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Notify;
  if (!N) return;
  let sent = '', busy = false;
  async function sync() {
    if (busy) return; busy = true;
    try {
      const seen = new Set();
      const series = [...store.get('fav', []), ...store.get('trcw', [])]
        .filter((x) => x && String(x.id).startsWith('tr:') && !/movies(%2F|\/)/i.test(x.id) && !seen.has(x.id) && seen.add(x.id))
        .slice(0, 30).map((x) => ({ id: x.id, name: x.name, poster: x.poster || '' }));
      const data = { series, bases: await trBases(), enabled: store.get('notifyOn', true) };
      const key = JSON.stringify([series.map((x) => x.id), data.enabled]);
      if (key !== sent) { await N.sync(data); sent = key; }
    } catch {} finally { busy = false; }
  }
  sync();
  setInterval(sync, 5000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); else { sent = ''; sync(); } });
})();
