(function () {
  const { el, icon, expandableText, dueLabel, isOverdue } = LingUtil;
  const dateLabel = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  const timeLabel = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  let ui;
  let inboxVersion = 0;

  function heading(name, title, open, detail) {
    return el('h2', {}, [
      el('button', { class: 'section-link', onclick: open }, [icon(name), title]),
      detail,
      el('button', { class: 'more', title: '查看全部' + title, onclick: open }, [icon('next')]),
    ]);
  }

  function quickEntry(type, label) {
    const todo = type === 'Todo';
    const input = el('input', { id: 'homeQuick' + type, placeholder: label, 'aria-label': label });
    let saving = false;
    async function submit() {
      const value = input.value;
      const text = value.trim();
      if (!text || saving) return;
      saving = true;
      try {
        if (todo) await window.ling.todo.create({ title: text, status: 'today' });
        else await window.ling.note.create({ title: text.slice(0, 24), content: text });
        if (input.value === value) input.value = '';
        if (App.currentTab === 'home') await App.refreshCurrent();
        else await App.refreshBadge();
      } catch (error) {
        window.ling.app.notify({ title: '保存失败', message: error.message });
      } finally {
        saving = false;
      }
    }
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !e.repeat) submit();
    });
    return el('div', { class: 'quick-bar' }, [
      icon('plus'), input, el('button', { title: label + ' (Enter)', onclick: submit }, [icon('enter')]),
    ]);
  }

  function createHome(root) {
    const count = el('span', { class: 'task-count' });
    const tasks = el('div', { class: 'dashboard-list' });
    const notes = el('div', { class: 'dashboard-list' });
    const clips = el('div', { class: 'inbox-preview' });
    const inbox = el('span', { class: 'section-meta' });
    const links = el('div', { class: 'shortcuts' });
    const time = el('strong', { class: 'focus-time' });
    const action = el('span');
    const total = el('span', { class: 'focus-total' });
    const openClips = () => window.ClipManager.open({ tab: 'inbox' });
    root.innerHTML = '';
    root.appendChild(el('div', { class: 'dashboard' }, [
      el('section', { class: 'widget tasks-widget' }, [
        heading('todo', '待办清单', () => App.go('todo'), count), tasks, quickEntry('Todo', '添加今日待办'),
      ]),
      el('section', { class: 'widget focus-widget' }, [
        heading('pomodoro', '番茄钟', () => App.go('pomodoro')),
        el('div', { class: 'focus-body' }, [time, total]),
        el('button', {
          class: 'start-focus',
          onclick: async () => {
            const running = window.__lingPomodoro?.timer.running;
            await App.go('pomodoro');
            if (!running && App.currentTab === 'pomodoro') window.__lingPomodoro?.start();
          },
        }, [icon('play'), action]),
      ]),
      el('section', { class: 'widget notes-widget' }, [
        heading('notes', '最近笔记', () => App.go('notes')), notes, quickEntry('Note', '快速记一笔'),
      ]),
      el('section', { class: 'widget clips-widget' }, [
        heading('clip', '剪贴板', openClips, inbox), clips,
      ]),
      el('section', { class: 'widget links-widget' }, [
        el('button', { class: 'section-link', onclick: () => App.go('links') }, [icon('links'), '常用链接']),
        links,
        el('button', { class: 'more', title: '管理链接', onclick: () => App.go('links') }, [icon('next')]),
      ]),
    ]));
    return { root, tasks, notes, clips, inbox, links, count, time, action, total };
  }

  function paintInbox({ inbox, inboxCount, clipCount }) {
    ui.inbox.textContent = inboxCount + ' 条待处理';
    ui.clips.innerHTML = '';
    const clip = inbox[0];
    if (!clip) {
      ui.clips.append(
        el('div', { class: 'home-empty', text: '暂时没有待整理的内容' }),
        el('button', {
          class: 'btn sm', text: '查看收藏片段 · ' + clipCount,
          onclick: () => window.ClipManager.open({ tab: 'clips' }),
        })
      );
      return;
    }
    let busy = false;
    async function archive(action) {
      if (busy) return;
      busy = true;
      try {
        await window.ling.clip.process([clip.id], action);
        if (action === 'note' && App.currentTab === 'home') await App.refreshCurrent();
        else await refreshInbox();
      } catch (error) {
        window.ling.app.notify({ title: '处理失败', message: error.message });
      } finally {
        busy = false;
      }
    }
    ui.clips.append(
      el('div', { class: 'clip-excerpt' }, [expandableText(clip.content, { limit: 46 })]),
      el('div', { class: 'clip-actions' }, [
        el('button', { class: 'btn sm', text: '复制', onclick: async (e) => {
          const button = e.currentTarget;
          button.textContent = await window.ClipManager.copyText(clip.content) ? '已复制' : '失败';
        } }),
        el('button', { class: 'btn sm', text: '存片段', onclick: () => archive('clip') }),
        el('button', { class: 'btn sm', text: '转笔记', onclick: () => archive('note') }),
        el('button', { class: 'btn sm ghost', text: '丢弃', onclick: () => archive('drop') }),
      ])
    );
  }

  async function refreshInbox() {
    if (!ui) return;
    const version = ++inboxVersion;
    const summary = await window.ling.clip.summary();
    if (version === inboxVersion) paintInbox(summary);
  }

  function updateTimer() {
    if (!ui) return;
    const timer = window.__lingPomodoro?.timer;
    const rest = timer && timer.mode !== 'focus';
    const ms = timer?.running ? timer.endAt - Date.now()
      : rest || timer?.paused ? timer.remainMs : ui.focusMin * 60000;
    const secs = Math.max(0, Math.ceil(ms / 1000));
    const text = String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0');
    const action = timer?.running ? '查看计时' : timer?.paused ? '继续计时' : rest ? '开始休息' : '开始专注';
    if (ui.time.textContent !== text) ui.time.textContent = text;
    if (ui.action.textContent !== action) ui.action.textContent = action;
  }

  function taskRow(task) {
    const check = el('input', { type: 'checkbox', 'aria-label': '完成 ' + task.title });
    check.addEventListener('change', async () => {
      check.disabled = true;
      try {
        await window.ling.todo.update(task.id, { status: 'done' });
        if (App.currentTab === 'home') await App.refreshCurrent();
        else await App.refreshBadge();
      } catch (error) {
        check.checked = false;
        window.ling.app.notify({ title: '更新失败', message: error.message });
      } finally {
        check.disabled = false;
      }
    });
    return el('div', { class: 'dashboard-row' }, [
      check,
      el('button', { class: 'truncate', text: task.title, title: task.title, onclick: () => App.go('todo') }),
      !!task.dueAt && el('span', { class: isOverdue(task.dueAt) ? 'late' : 'section-meta', text: dueLabel(task.dueAt) }),
    ]);
  }

  async function render(root) {
    const version = ++inboxVersion;
    const data = await window.ling.home.overview();
    const clipboard = data.clipboard || await window.ling.clip.summary();
    if (!ui || ui.root !== root || !root.querySelector('.quick-bar')) ui = createHome(root);
    const date = document.getElementById('pageDate');
    const today = new Date();
    if (date) date.textContent = dateLabel.format(today).replace('星期', ' · 星期');
    ui.focusMin = data.pomodoro?.focusMin || 25;
    ui.total.textContent = '今日已专注 ' + (data.pomodoro?.todayDone || 0) + ' 次';
    updateTimer();
    ui.count.textContent = String(data.openCount);
    ui.count.title = data.overdueCount + ' 项已逾期';
    ui.tasks.innerHTML = '';
    ui.notes.innerHTML = '';
    ui.links.innerHTML = '';
    if (!data.due.length) ui.tasks.appendChild(el('div', { class: 'home-empty', text: '待办已清空' }));
    for (const task of data.due) ui.tasks.appendChild(taskRow(task));
    if (!data.notes.length) ui.notes.appendChild(el('div', { class: 'home-empty', text: '在下方输入想法，回车保存' }));
    for (const note of data.notes) {
      const date = new Date(note.updatedAt || 0);
      const stamp = date.toDateString() === today.toDateString() ? timeLabel.format(date)
        : (date.getMonth() + 1) + '/' + date.getDate();
      ui.notes.appendChild(el('button', { class: 'dashboard-row', title: note.title, onclick: () => App.go('notes', note.id) }, [
        icon('notes'), el('span', { class: 'truncate', text: note.title || '无标题笔记' }),
        el('span', { class: 'section-meta', text: note.updatedAt ? stamp : '' }),
      ]));
    }
    for (const link of data.links) {
      ui.links.appendChild(el('button', {
        title: link.url, onclick: () => window.open(link.url, '_blank'),
      }, [el('span', { class: 'truncate', text: link.title || link.url }), icon('external')]));
    }
    if (!data.links.length) ui.links.appendChild(el('button', { onclick: () => App.go('links') }, [icon('plus'), '收藏链接']));
    if (version === inboxVersion) paintInbox(clipboard);
  }

  window.HomeView = { render, refreshInbox, updateTimer };
})();
