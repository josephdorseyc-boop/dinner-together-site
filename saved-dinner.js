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

// A guest can work from an independent copy. Only an explicit share sends a link.
(() => {
  const zh = document.documentElement.lang === 'zh-Hant';
  const t = (en, traditional) => zh ? traditional : en;
  const make = (tag, text = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const valid = () => fields.every(f => f.validity.valid) && validPlan(planValues());
  const planHash = () => '#plan=' + encodeURIComponent(JSON.stringify(planValues()));
  function linkedPlan() {
    if (!location.hash.startsWith('#plan=') || location.hash.length > 2500) return false;
    try { return validPlan(JSON.parse(decodeURIComponent(location.hash.slice(6)))); }
    catch { return false; }
  }

  // Move the existing store link to the shared schedule. Never append the plan to it.
  const hero = document.querySelector('h1');
  const oldTitle = Array.from(hero.childNodes);
  const app = document.querySelector('a.cta');
  const home = document.createComment('Store link');
  app.before(home);
  const guest = make('div');
  const hint = make('p', t('Change the serving time to adjust your own copy. For live timing as you cook, try one dinner free in the app.',
    '更改開飯時間，就能調整自己的副本。想在烹調時調整進度？英文版 App 第一餐免費。'));
  hint.className = 'note';
  hint.style.marginBottom = '.6rem';
  guest.append(hint);
  guest.style.marginBottom = '1rem';
  list.after(guest);
  let shared = false;
  function recipient(on) {
    shared = on;
    guest.hidden = !on;
    if (on) {
      hero.textContent = t('Your shared dinner plan', '分享給你的晚餐時間表');
      guest.append(app);
    } else if (guest.contains(app)) {
      hero.replaceChildren(...oldTitle);
      home.after(app);
    }
  }
  const isShared = () => new URLSearchParams(location.search).get('src') === 'shared' && linkedPlan();
  recipient(isShared());

  // Preserve a shared link across locales. Edited or private data needs consent
  // before it becomes part of a URL, even a local fragment.
  const lang = document.querySelector('header a[lang]');
  const initial = JSON.stringify(planValues());
  if (lang) lang.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!shared && !linkedPlan() && JSON.stringify(planValues()) === initial) return;
    event.preventDefault();
    if (!valid()) {
      controls.querySelector(':invalid')?.reportValidity();
      return;
    }
    const url = new URL(lang.href);
    url.hash = planHash();
    if (url.hash !== location.hash && !confirm(t(
      'Include all three dish names and times in the language switch link? The link will appear in browser history.',
      '要把三道菜的名稱和時間放進切換語言的連結嗎？這個連結會出現在瀏覽紀錄中。'))) return;
    if (shared) url.searchParams.set('src', 'shared');
    location.assign(url);
  });

  const helper = make('details');
  helper.style.marginBottom = '.85rem';
  const summary = make('summary', t('Ask someone to make a dish', '請人幫忙做一道菜'));
  summary.style.cssText = 'cursor:pointer;color:var(--tomato);padding:.65rem 0;font-weight:650';
  const choice = make('select');
  choice.setAttribute('aria-label', t('Dish to request', '請人幫忙的菜色'));
  choice.style.cssText = 'font:inherit;width:100%;min-width:0;min-height:44px;color:inherit;background:white;border:1px solid #ab9f8d;border-radius:.5rem';
  const preview = make('p');
  preview.className = 'note';
  preview.style.cssText = 'overflow-wrap:anywhere;padding:.85rem;background:var(--cream);border-radius:.6rem;font-weight:600;color:var(--ink);margin-top:.6rem';
  const disclosure = make('p', t('The link includes all three dishes, durations and times. Anyone with the link can open a copy.',
    '連結包含三道菜的名稱、所需時間和開飯時間。任何收到連結的人都能開啟副本。'));
  disclosure.id = 'requestInfo';
  disclosure.className = 'note';
  disclosure.style.marginTop = '.6rem';
  const send = make('button', navigator.share ? t('Share request and plan', '分享邀請和時間表') : t('Copy request and plan link', '複製邀請和時間表連結'));
  send.type = 'button';
  send.setAttribute('aria-describedby', disclosure.id);
  send.style.cssText = 'margin-top:.5rem;min-height:44px';
  const result = make('p');
  result.setAttribute('role', 'status');
  result.className = 'note';
  const fallback = make('textarea');
  fallback.readOnly = true;
  fallback.rows = 4;
  fallback.style.width = '100%';
  fallback.setAttribute('aria-label', t('Request and plan link', '邀請和時間表連結'));
  helper.append(summary, choice, preview, disclosure, send, result, fallback);
  helper.id = 'take-a-dish';
  guest.after(helper);
  const printStyle = make('style', '@media print { #take-a-dish { display:none } }');
  document.head.append(printStyle);
  // A fixed campaign name only. Never copy the incoming URL or meal into the store URL.
  if (new URLSearchParams(location.search).get('src') === 'dishFB' && !location.hash.startsWith('#plan=')) {
    helper.open = true;
    for (const link of document.querySelectorAll('a.cta[href^="https://apps.apple.com/"]')) {
      const destination = new URL(link.href);
      destination.searchParams.set('ct', 'dishFB');
      link.href = destination.href;
    }
  }

  // Keep private plans out of links until the host opts in.
  if (!zh && /\/(?:index\.html)?$/.test(location.pathname)) {
    const invite = make('a', 'Make a dinner invitation for guests ↗');
    invite.href = 'guests.html';
    invite.target = '_blank';
    invite.rel = 'noopener noreferrer';
    invite.style.cssText = 'display:block;margin-bottom:.75rem;font-weight:600';
    invite.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (!valid()) { controls.querySelector(':invalid')?.reportValidity(); return; }
      if (!confirm('Open a draft invitation in a new tab with the three dish names and serving time? The link may appear in browser history. Check the date before sharing.')) return;
      const draft = [serve.value, fields[1].value, fields[3].value, fields[5].value];
      const url = new URL('guests.html', location.href);
      url.hash = 'draft=' + encodeURIComponent(JSON.stringify(draft));
      window.open(url.href, '_blank', 'noopener,noreferrer');
    });
    helper.after(invite);
  }

  let generation = 0;
  function update() {
    generation++;
    result.textContent = fallback.value = preview.textContent = '';
    fallback.hidden = true;
    const selected = choice.value;
    choice.replaceChildren();
    helper.hidden = !valid();
    if (helper.hidden) return;
    const end = serve.valueAsNumber / 60000;
    for (const i of [1, 3, 5]) {
      const name = fields[i].value.trim() || t('Dish ' + (i+1)/2, '菜色 ' + (i+1)/2);
      const start = clock(end - fields[i+1].valueAsNumber);
      const item = make('option', name + ' · ' + start);
      item.value = String(i);
      item.selected = selected === item.value;
      choice.append(item);
    }
    const i = Number(choice.value);
    const name = fields[i].value.trim() || t('dish ' + (i+1)/2, '菜色 ' + (i+1)/2);
    const start = clock(end - fields[i+1].valueAsNumber);
    preview.textContent = t('Could you make ' + name + '? Start at ' + start + ' so we can eat at ' + clock(end) + '.',
      '可以幫忙做「' + name + '」嗎？' + start + ' 開始準備，' + clock(end) + ' 開飯。');
  }
  send.onclick = async () => {
    update();
    if (helper.hidden) return;
    const token = generation;
    const url = new URL(location.href);
    url.search = '';
    url.searchParams.set('src', 'shared');
    url.hash = planHash();
    const text = preview.textContent;
    try {
      if (navigator.share) {
        await navigator.share({title:'Dinner, Together', text, url:url.href});
      } else {
        await navigator.clipboard.writeText(text + '\n' + url.href);
        if (token === generation) result.textContent = t('Request and link copied.', '已複製邀請和連結。');
      }
    } catch (err) {
      if (err.name === 'AbortError' || token !== generation) return;
      result.textContent = t('Select and copy the request below.', '請選取並複製下方的邀請。');
      fallback.value = text + '\n' + url.href;
      fallback.hidden = false;
      fallback.select();
    }
  };
  choice.addEventListener('change', update);
  controls.addEventListener('input', update);
  window.addEventListener('hashchange', () => { recipient(isShared()); update(); });
  document.getElementById('openDinner').addEventListener('click', () => {
    if (!document.getElementById('nextDinner').hidden) { recipient(false); update(); }
  });
  update();
})();
