// Loaded after each planner. A single, explicit save works across the three pages.
// Never auto-fill a visitor's fields, change a shared link or send a plan to Apple.
(() => {
  const find = id => document.getElementById(id);
  const save = find('saveDinner'), open = find('openDinner'), forget = find('forgetDinner');
  const status = find('dinnerStatus'), next = find('nextDinner');
  const key = 'dinner-together-site:plan:v1';
  const zh = document.documentElement.lang === 'zh-Hant';
  const say = (en, chinese) => zh ? chinese : en;
  const valid = () => fields.every(input => input.validity.valid);
  const current = () => JSON.stringify(planValues());
  let saved, lastRead, dirty = false;
  const unavailable = say('Couldn’t use browser storage. Keep a copy with the share link instead.',
                          '無法使用瀏覽器儲存空間，請改用分享連結保留時間表。');
  function refresh() {
    const same = saved && valid() && current() === saved;
    save.disabled = !valid() || !!same;
    save.textContent = same ? say('Saved in this browser', '已儲存於此瀏覽器') :
      saved ? say('Replace saved dinner', '取代已儲存的晚餐') : say('Save for next time', '儲存供下次使用');
    open.hidden = forget.hidden = !saved;
  }
  function read() {
    saved = null;
    try {
      const raw = localStorage.getItem(key);
      lastRead = raw;
      if (raw && raw.length <= 1500) {
        const plan = JSON.parse(raw);
        if (validPlan(plan)) saved = raw;
      }
    } catch { /* Storage may be blocked or contain invalid data. Keep planning available. */ }
    refresh();
  }
  function unchanged(expected) {
    if (localStorage.getItem(key) === expected) return true;
    read();
    status.textContent = say('Saved dinner changed in another tab. Check before trying again.',
                             '已儲存的晚餐在其他分頁有變更，請確認後再試。');
    return false;
  }
  save.onclick = () => {
    if (!valid()) return;
    const value = current();
    if (!validPlan(planValues())) {
      status.textContent = say('Check the dish names and times before saving.', '請先確認菜名和時間。');
      return;
    }
    try {
      const expected = lastRead;
      if (!unchanged(expected)) return;
      if (saved && !confirm(say('Replace the dinner saved in this browser?', '要取代這個瀏覽器裡已儲存的晚餐嗎？'))) return;
      if (!unchanged(expected)) return;
      localStorage.setItem(key, value);
      lastRead = saved = value;
      dirty = false;
      refresh();
      status.textContent = say('Saved. Choose “Open saved dinner” here next time.', '已儲存。下次回來時，點選「開啟已儲存的晚餐」。');
    } catch { status.textContent = unavailable; }
  };
  open.onclick = () => {
    read();
    if (!saved) { status.textContent = say('Saved dinner unavailable.', '無法開啟已儲存的晚餐。'); return; }
    if (dirty && saved !== current() && !confirm(say('Discard your edits and open the saved dinner?', '要放棄目前的修改並開啟已儲存的晚餐嗎？'))) return;
    const plan = JSON.parse(saved);
    fields.forEach((input,i) => input.value = plan[i]);
    if (find('demoNote')) find('demoNote').hidden = true;
    dirty = false;
    render();
    refresh();
    next.hidden = false;
    status.textContent = say('Opened. Adjust the serving time to move all three starts.', '已開啟。更改開飯時間即可調整三道菜的開始時間。');
    find('openDinner').scrollIntoView({block:'start'});
    serve.focus({preventScroll:true});
  };
  forget.onclick = () => {
    try {
      const expected = lastRead;
      if (!unchanged(expected) || !saved || !confirm(say('Remove the saved copy? The schedule on this page will stay.', '要刪除已儲存的副本嗎？本頁的時間表會保留。'))) return;
      if (!unchanged(expected)) return;
      localStorage.removeItem(key);
      lastRead = saved = null;
      next.hidden = true;
      refresh();
      status.textContent = say('Removed the saved copy. The current schedule is unchanged.', '已刪除副本。目前的時間表沒有改變。');
    } catch { status.textContent = unavailable; }
  };
  controls.addEventListener('input', () => { dirty = true; status.textContent = ''; refresh(); });
  window.addEventListener('hashchange', () => { next.hidden = true; status.textContent = ''; refresh(); });
  window.addEventListener('pageshow', read);
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    status.textContent = say('The saved dinner changed in another tab.', '其他分頁已變更儲存的晚餐。');
    read();
  });
  read();
  find('keepDinner').hidden = false;
})();
