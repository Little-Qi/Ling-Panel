(function () {
  const views = {
    home: () => window.HomeView,
    todo: () => window.TodoView,
    notes: () => window.NotesView,
    links: () => window.LinksView,
    pomodoro: () => window.PomodoroView,
    papers: () => window.PapersView,
    ailog: () => window.AiLogView,
    shots: () => window.ShotsView,
    insights: () => window.InsightsView,
    settings: () => window.SettingsView,
  };

  // 仅首页、剪贴板联动和运行中的计时器需要随窗口一起启动。
  async function loadView(tab) {
    if (!views[tab]() && document.head) {
      const script = document.createElement('script');
      script.src = 'views/' + tab + '.js';
      await new Promise((resolve, reject) => {
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          reject(new Error('无法载入页面 ' + tab));
        };
        document.head.appendChild(script);
      });
    }
    return views[tab]();
  }

  function createFallbackApi() {
    const mem = {
      settings: { theme: 'aurora', defaultTab: 'home', dock: 'top-center' },
      todos: [],
      notes: [],
      links: [],
      workflows: [
        { id: 'today', name: '今天', color: '#6C8CFF' },
        { id: 'doing', name: '进行中', color: '#F5A524' },
        { id: 'waiting', name: '待反馈', color: '#14B8A6' },
        { id: 'done', name: '已完成', color: '#22C55E' },
      ],
      pomodoro: { focusMin: 25, breakMin: 5, longBreakMin: 15, cyclesBeforeLong: 4, history: [] },
      clips: [],
      clipInbox: [],
    };
    const listeners = {};
    const panelState = (state, tab) => Promise.all(
      (listeners['panel:state'] || []).map((handler) => handler({ state, tab }))
    );
    const store = { getSection: (key) => mem[key], save: (patch) => Object.assign(mem, patch) };
    return {
      __fallback: true,
      clip: {
        process: async (ids, action) => WorkspaceLists.applyInboxAction(store, ids, action),
        summary: async () => WorkspaceLists.clipSummary(store),
      },
      home: { overview: async () => WorkspaceLists.homeOverview(store) },
      store: {
        get: async (k) => mem[k] || mem.settings,
        set: async (k, v) => {
          mem[k] = k === 'settings' ? { ...mem[k], ...v } : v;
          return mem[k];
        },
        all: async () => mem,
        reset: async () => mem,
        paths: async () => ({
          dataDir: '(fallback)',
          workspaceFile: '(fallback)',
          userData: '(fallback)',
          usingEnv: false,
        }),
        openDataDir: async () => true,
        exportWorkspace: async () => ({ ok: false, error: 'fallback' }),
        importWorkspace: async () => ({ ok: false, error: 'fallback' }),
      },
      panel: {
        expand: (tab) => panelState('expanded', tab || 'home'),
        collapse: () => panelState('compact'),
        toggle: () => panelState(App.mode === 'expanded' ? 'compact' : 'expanded', 'home'),
        state: async () => App.mode,
        inputFocus: async () => {},
        inputBlur: async () => {},
        moveBy: async () => {},
        dragEnd: async () => ({ ok: true, dock: 'float-center' }),
        saveBounds: async () => {},
        listDisplays: async () => [],
      },
      todo: {
        list: async () => mem.todos,
        board: async (pages, expandDone) => WorkspaceLists.groupPages(mem.todos, 'status', pages, expandDone, 12),
        openCount: async () => mem.todos.filter((t) => t.status !== 'done').length,
        clearDone: async () => { mem.todos = mem.todos.filter((t) => t.status !== 'done'); return true; },
        create: async (p) => {
          const item = { id: 't' + Date.now(), status: 'today', dueAt: Date.now() + 3600e3, ...p };
          mem.todos.unshift(item);
          return item;
        },
        update: async (id, patch) => {
          mem.todos = mem.todos.map((t) => (t.id === id ? { ...t, ...patch } : t));
          return mem.todos.find((t) => t.id === id);
        },
        remove: async (id) => {
          mem.todos = mem.todos.filter((t) => t.id !== id);
          return true;
        },
        workflows: async () => mem.workflows,
        setWorkflows: async (w) => (mem.workflows = w),
      },
      note: {
        list: async () => mem.notes,
        page: async (opts) => WorkspaceLists.notePage(mem.notes, opts),
        get: async (id) => mem.notes.find((n) => n.id === id),
        create: async (p) => {
          const item = { id: 'n' + Date.now(), updatedAt: Date.now(), ...p };
          mem.notes.unshift(item);
          return item;
        },
        update: async (id, patch) => {
          mem.notes = mem.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n));
          return mem.notes.find((n) => n.id === id);
        },
        remove: async (id) => {
          mem.notes = mem.notes.filter((n) => n.id !== id);
          return true;
        },
        openExternal: async () => ({ ok: false, error: 'demo 模式不支持外部编辑器' }),
      },
      link: {
        list: async () => mem.links,
        groups: async (pages) => WorkspaceLists.groupPages(mem.links, 'group', pages),
        create: async (p) => {
          const item = { id: 'l' + Date.now(), group: '默认', title: p.title || p.url, ...p };
          mem.links.unshift(item);
          return item;
        },
        update: async () => null,
        remove: async (id) => {
          mem.links = mem.links.filter((l) => l.id !== id);
          return true;
        },
      },
      pomodoro: {
        get: async () => mem.pomodoro,
        save: async (d) => (mem.pomodoro = d),
      },
      paper: {
        info: async () => ({ root: 'D:\\paper', downloads: 'Downloads', topics: [], venues: [] }),
        scan: async () => ({ ok: true, items: [], nonPapers: [], skippedCount: 0, skippedIgnoredCount: 0 }),
        archive: async () => ({ ok: false, error: 'fallback' }),
        archiveMany: async () => [],
        list: async () => [],
        rescanSummary: async () => ({}),
        open: async () => true,
        ignore: async () => ({ ok: true, ignored: [] }),
        ignoreMany: async () => ({ ok: true, ignored: [] }),
        unignore: async () => ({ ok: true, ignored: [] }),
        listIgnored: async () => [],
        pdfHints: async () => ({}),
      },
      shot: {
        info: async () => ({ dir: '', defaultDir: '', count: 0 }),
        list: async () => [],
        scan: async () => ({ ok: false, error: 'demo 模式不支持扫描', items: [] }),
        ingest: async () => ({ ok: true, added: 0, shots: [] }),
        remove: async () => ({ ok: false, error: 'demo 模式' }),
        clear: async () => ({ ok: true, shots: [] }),
        open: async () => false,
        reveal: async () => false,
        dataUrl: async () => '',
        copy: async () => ({ ok: false, error: 'demo 模式' }),
        toNoteAsset: async () => ({ ok: false, error: 'demo 模式' }),
      },
      ai: {
        sessions: async () => [],
        createSession: async (t) => ({ id: 's1', title: t || 'LLM chat' }),
        renameSession: async () => null,
        removeSession: async () => true,
        items: async () => [],
        reorder: async () => true,
        add: async () => ({ ok: true }),
        remove: async () => true,
        update: async () => null,
        suggestRole: async () => 'q',
        clipboardText: async () => '',
        detectPaperRef: async () => ({ isPaperRef: false }),
      },
      app: {
        notify: async (p) => console.log('[notify]', p),
        version: async () => '0.2.0-fallback',
        clipboardWrite: async () => false,
        detectEditor: async () => ({ ok: false, path: '', source: 'none', candidates: [] }),
      },
      activity: {
        summary: async () => ({ date: '', workMs: 0, readChars: 0, topApp: '', apps: {} }),
        insights: async () => ({ date: '', workMs: 0, workMin: 0, readChars: 0, hours: [], apps: [], days: [] }),
        addRead: async () => ({}),
        addWrite: async () => ({}),
        addTyped: async () => ({}),
        flushTypedKeys: async () => ({}),
      },
      events: {
        on: (channel, handler) => {
          listeners[channel] = listeners[channel] || [];
          listeners[channel].push(handler);
          return () => {
            listeners[channel] = (listeners[channel] || []).filter((h) => h !== handler);
          };
        },
      },
    };
  }

  const App = {
    mode: 'compact',
    currentTab: 'home',
    bootError: null,
    ready: false,

    async boot() {
      if (!window.ling || !window.ling.store) {
        window.ling = createFallbackApi();
        this.bootError = 'preload unavailable, demo mode';
      }

      this.bindChrome();
      this.bindEvents();
      LingUtil.bindImeSafe(document.getElementById('app'));

      const params = new URLSearchParams(location.search);
      const mode = params.get('mode') || 'compact';
      this.mode = mode === 'expanded' ? 'expanded' : 'compact';
      document.body.dataset.mode = this.mode;

      try {
        const [settings, nativeMode] = await Promise.all([
          window.ling.store.get('settings'),
          !window.ling.__fallback && window.ling.panel.state(),
        ]);
        this.settings = settings;
        this.applyTheme(settings && settings.theme);
        this.applyInsightsTab(!settings || settings.showInsights !== false);
        const dock = (settings && settings.dock) || 'top-center';
        this.applyOrient(dock === 'left-edge' || dock === 'right-edge');
        const initial = this.pendingPanelState || {
          state: nativeMode || this.mode, tab: params.get('tab') || settings?.defaultTab,
        };
        this.ready = true;
        this.pendingPanelState = null;
        if (initial.state === 'expanded') {
          await this.showExpanded(initial.tab || 'home');
        } else {
          this.showCompact();
        }
      } catch (err) {
        this.bootError = String(err && err.message);
        await this.showExpanded('home');
      }

      this.ready = true;
      await this.refreshBadge();
      this.startCapsuleLife();
    },

    startCapsuleLife() {
      if (this._lifeTimer) clearInterval(this._lifeTimer);
      // 收起态每隔一段时间轻轻换一句，保持新鲜感
      this._lifeTimer = setInterval(() => {
        if (this.mode === 'compact' && document.body.dataset.edgeHidden !== 'true') this.updateCompactSummary();
      }, 75000);
      this.bindTypingStats();
    },

    /** 应用内键入字数：按实际插入的文本计（不含粘贴） */
    bindTypingStats() {
      if (this._typingBound) return;
      this._typingBound = true;
      let pending = 0;
      let flushTimer = null;

      const flush = () => {
        if (pending <= 0) return;
        const n = pending;
        pending = 0;
        try {
          const p = window.ling && window.ling.activity && window.ling.activity.addTyped(n);
          Promise.resolve(p).catch(() => {
            // 失败则退回待写，避免静默丢统计
            pending += n;
          });
        } catch (_) {
          pending += n;
        }
      };
      const schedule = () => {
        if (flushTimer) clearTimeout(flushTimer);
        flushTimer = setTimeout(flush, 600);
      };
      const bump = (n) => {
        const k = Number(n) || 0;
        if (k <= 0) return;
        pending += k;
        schedule();
      };

      const isField = (t) =>
        !!(t && t.matches && t.matches('input, textarea, [contenteditable="true"]'));

      // 以「这次插入了什么」计，避开 IME 组合过程中的假增量
      document.addEventListener(
        'beforeinput',
        (e) => {
          if (!isField(e.target)) return;
          if (e.isComposing) return;
          const type = e.inputType || '';
          if (type === 'insertFromPaste' || type === 'insertFromDrop' || type === 'insertFromPasteAsQuotation') {
            return;
          }
          if (type === 'insertLineBreak' || type === 'insertParagraph') {
            bump(1);
            return;
          }
          if (type === 'insertText') {
            const data = e.data != null ? String(e.data) : '';
            if (data) bump(data.length);
            return;
          }
          // 输入法组合过程不计，由 compositionend 一次上屏统计
          if (type === 'insertCompositionText') return;
          if (!type && e.data) bump(String(e.data).length);
        },
        true
      );

      // 中文等输入法：上屏时一次记 composition 结果
      document.addEventListener(
        'compositionend',
        (e) => {
          if (!isField(e.target)) return;
          const data = e.data != null ? String(e.data) : '';
          if (data) bump(data.length);
        },
        true
      );

      // 兜底：beforeinput 不可用时用 value 增量
      const lens = new WeakMap();
      document.addEventListener(
        'input',
        (e) => {
          const t = e.target;
          if (!isField(t)) return;
          if (e.isComposing) return;
          if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') return;
          // 有 beforeinput 时已计，这里只在完全没有 beforeinput 覆盖时用
          if (window.__lingHasBeforeInput) return;
          const text = 'value' in t ? String(t.value || '') : String(t.textContent || '');
          const prev = lens.get(t) || 0;
          const delta = text.length - prev;
          lens.set(t, text.length);
          if (delta > 0) bump(delta);
        },
        true
      );

      // 标记支持 beforeinput
      try {
        const probe = document.createElement('input');
        if ('onbeforeinput' in probe) window.__lingHasBeforeInput = true;
      } catch (_) {}
    },

    applyTheme(theme) {
      document.body.dataset.theme = theme || 'aurora';
    },

    applyInsightsTab(show) {
      const tab = document.getElementById('tabInsights');
      if (tab) tab.hidden = show === false;
    },

    async syncInsightsTab() {
      try {
        const settings = (await window.ling.store.get('settings')) || {};
        this.applyInsightsTab(settings.showInsights !== false);
      } catch (_) {
        this.applyInsightsTab(true);
      }
    },

    applyOrient(vertical) {
      document.body.dataset.orient = vertical ? 'vertical' : 'horizontal';
    },

    async updateCompactSummary(openCount) {
      const label = document.getElementById('capsuleLabel');
      const sub = document.getElementById('capsuleSub');
      const life = globalThis.CapsuleLife;
      let open = 0;
      const settings = this.settings || {};
      let stats = null;
      try {
        open = openCount ?? await window.ling.todo.openCount();
      } catch (_) {}
      try {
        if (life && settings.capsuleAlive !== false) stats = await window.ling.activity.summary();
      } catch (_) {}

      this.applyMood(life ? life.timeBucket() : 'day');

      if (!life || settings.capsuleAlive === false) {
        if (label) label.textContent = 'LING';
        if (sub) sub.textContent = open > 0 ? `待办 ${open}` : '点击展开';
        return;
      }

      if (!this._lifeBag) this._lifeBag = {};
      const celebrate = open === 0 && this._hadOpenTodos === true;
      this._hadOpenTodos = open > 0;

      const line = life.pickLine({
        now: new Date(),
        stats,
        openTodos: open,
        celebrate,
        idle: stats && stats.workMs === 0 && open === 0,
        seedBag: this._lifeBag,
        // 约 20% 诗句可在设置关掉
        poemEnabled: settings.capsulePoem !== false,
      });

      // 关闭诗句时过滤 poem 类，重选软/数据
      let text = line.text;
      if (settings.capsulePoem === false && line.kind === 'poem') {
        text = life.replaceTokens(
          (life.SoftLines[line.mood] || life.SoftLines.day)[
            Math.floor(Math.random() * (life.SoftLines[line.mood] || life.SoftLines.day).length)
          ],
          { ...stats, openTodos: open }
        );
      }

      if (label) label.textContent = line.kind === 'celebrate' ? '妥了' : 'LING';
      if (sub) {
        sub.classList.remove('capsule-sub-enter');
        sub.textContent = text;
        sub.classList.add('capsule-sub-enter');
      }
    },

    applyMood(mood) {
      const m = (globalThis.CapsuleLife && globalThis.CapsuleLife.Moods[mood]) || null;
      document.body.dataset.mood = mood || 'day';
      const breathe = (m && m.breathe) || '2.4s';
      document.documentElement.style.setProperty('--capsule-breathe', breathe);
    },

    /**
     * 收起时清理 body 级浮层。
     * 剪贴板全量管理器 / 分层归档弹层都挂在 document.body 上，
     * 不在 #expanded 里，因此 showCompact() 藏不住它们：
     * 窗口缩到胶囊尺寸后它们只是被裁出可视区，DOM 与状态都还在，
     * 重新展开时会「原地复活」。必须在收起时显式关掉。
     */
    closeBodyOverlays() {
      try {
        if (window.ClipManager && window.ClipManager.close) window.ClipManager.close();
      } catch (_) {}
      try {
        if (this._clipToastTimer) {
          clearTimeout(this._clipToastTimer);
          this._clipToastTimer = null;
        }
        const toast = document.getElementById('clipToast');
        if (toast) toast.remove();
      } catch (_) {}
    },

    showCompact() {
      this._navigation = (this._navigation || 0) + 1;
      this.mode = 'compact';
      document.body.dataset.edgeHidden = 'false';
      document.body.dataset.mode = 'compact';
      this.closeBodyOverlays();
      document.querySelector('.shot-picker-overlay')?.remove();
      this.releaseView(this.currentTab);
      const c = document.getElementById('compact');
      const e = document.getElementById('expanded');
      if (c) {
        c.hidden = false;
        c.style.display = 'flex';
      }
      if (e) {
        e.hidden = true;
        e.style.display = 'none';
      }
    },

    async showExpanded(tab) {
      this.mode = 'expanded';
      document.body.dataset.mode = 'expanded';
      const c = document.getElementById('compact');
      const e = document.getElementById('expanded');
      if (c) {
        c.hidden = true;
        c.style.display = 'none';
      }
      if (e) {
        e.hidden = false;
        e.style.display = 'grid';
      }
      await this.go(tab || this.currentTab || 'home');
    },

    releaseView(tab) {
      const root = document.getElementById('view-' + tab);
      if (!root) return;
      // 只释放可重建的内容。表单和未提交的输入由各自视图持有。
      views[tab]?.()?.release?.(root);
      if (tab === 'shots' || tab === 'insights') root.innerHTML = '';
    },

    async go(tab, arg) {
      if (!Object.hasOwn(views, tab)) tab = 'home';
      const version = this._navigation = (this._navigation || 0) + 1;
      const prev = this._goLock || Promise.resolve();
      const task = prev.catch(() => {}).then(async () => {
        if (version !== this._navigation) return;
        const root = document.getElementById('view-' + tab);
        if (!root) return;
        try {
          const view = await loadView(tab);
          if (!view || version !== this._navigation) return;
          const changed = this.currentTab !== tab;
          if (changed) this.releaseView(this.currentTab);
          this.currentTab = tab;
          const title = document.getElementById('pageTitle');
          const date = document.getElementById('pageDate');
          if (date) date.hidden = tab !== 'home';
          document.querySelectorAll('.tab').forEach((btn) => {
            const active = btn.dataset.tab === tab;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-current', active ? 'page' : 'false');
            if (active && title) title.textContent = tab === 'home' ? '工作台' : btn.title;
          });
          document.querySelectorAll('.view').forEach((node) => {
            node.hidden = node !== root;
          });
          const content = document.getElementById('content');
          if (content && changed) content.scrollTop = 0;
          await view.render(root, arg);
          if (version !== this._navigation && this.mode === 'compact') this.releaseView(tab);
        } catch (error) {
          if (version !== this._navigation) return;
          if (this.currentTab !== tab) {
            window.ling.app.notify({ title: '页面加载失败', message: error.message });
            return;
          }
          root.innerHTML = '';
          root.appendChild(LingUtil.el('div', { class: 'empty', text: '页面加载失败：' + error.message }));
        }
      });
      this._goLock = task;
      return task;
    },

    async refreshCurrent() {
      await this.go(this.currentTab);
      await this.refreshBadge();
    },

    refreshAfterClipboard() {
      return this.mode === 'expanded' ? this.refreshCurrent() : this.refreshBadge();
    },

    async refreshBadge() {
      try {
        const open = await window.ling.todo.openCount();
        const badge = document.getElementById('capsuleBadge');
        if (badge) {
          badge.hidden = open <= 0;
          badge.textContent = String(open > 99 ? '99+' : open);
        }
        if (this.mode === 'compact') await this.updateCompactSummary(open);
      } catch (_) {}
    },

    expandFromUi(tab) {
      return window.ling.panel.expand(tab || this.currentTab || 'home');
    },

    collapseFromUi() {
      return window.ling.panel.collapse();
    },

    bindChrome() {
      let dragging = false;
      let sx = 0;
      let sy = 0;
      let moved = false;
      let downOnCapsule = false;

      const capsule = document.getElementById('capsule');
      capsule?.addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
        },
        true
      );

      capsule?.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        downOnCapsule = true;
        dragging = true;
        moved = false;
        sx = e.screenX;
        sy = e.screenY;
        document.body.classList.add('is-dragging');
        e.preventDefault();
      });

      window.addEventListener('mousemove', (e) => {
        if (!dragging || !downOnCapsule || this.mode !== 'compact') return;
        const dx = e.screenX - sx;
        const dy = e.screenY - sy;
        if (Math.abs(dx) + Math.abs(dy) > 4) {
          moved = true;
          sx = e.screenX;
          sy = e.screenY;
          try {
            window.ling.panel.moveBy(dx, dy);
          } catch (_) {}
        }
      });

      window.addEventListener('mouseup', async () => {
        if (!dragging) return;
        const wasMoved = moved;
        dragging = false;
        downOnCapsule = false;
        moved = false;
        document.body.classList.remove('is-dragging');
        if (!wasMoved) {
          this.expandFromUi(this.currentTab || 'home');
          return;
        }
        try {
          if (window.ling.panel.dragEnd) {
            const res = await window.ling.panel.dragEnd();
            if (res && res.ok && res.dock) {
              this.applyOrient(res.dock === 'left-edge' || res.dock === 'right-edge');
            }
            await this.updateCompactSummary();
          }
        } catch (_) {}
      });

      document.getElementById('btnCollapse')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.collapseFromUi();
      });
      document.getElementById('btnCollapse')?.appendChild(LingUtil.icon('collapse'));
      document.getElementById('btnTheme')?.appendChild(LingUtil.icon('moon'));

      document.getElementById('btnTheme')?.addEventListener('click', async () => {
        try {
          const order = ['aurora', 'dawn', 'mint'];
          const settings = this.settings || {};
          const idx = order.indexOf(settings.theme || 'aurora');
          const next = order[(idx + 1) % order.length];
          this.settings = await window.ling.store.set('settings', { theme: next });
          this.applyTheme(next);
          if (this.currentTab === 'settings') await this.go('settings');
        } catch (_) {}
      });

      document.querySelectorAll('.tab').forEach((btn) => {
        btn.title = btn.textContent;
        btn.setAttribute('aria-label', btn.title);
        btn.textContent = '';
        btn.append(LingUtil.icon(btn.dataset.tab), LingUtil.el('span', { text: btn.title }));
        btn.addEventListener('click', () => this.go(btn.dataset.tab));
      });

      const topbar = document.querySelector('.topbar');
      let tbDrag = false;
      let tbMoved = false;
      let tbx = 0;
      let tby = 0;
      topbar?.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        if (e.target.closest('button, input, select, textarea, .tabs')) return;
        tbDrag = true;
        tbMoved = false;
        tbx = e.screenX;
        tby = e.screenY;
      });
      window.addEventListener('mousemove', (e) => {
        if (!tbDrag || this.mode !== 'expanded') return;
        const dx = e.screenX - tbx;
        const dy = e.screenY - tby;
        if (Math.abs(dx) + Math.abs(dy) > 2) tbMoved = true;
        tbx = e.screenX;
        tby = e.screenY;
        try {
          window.ling.panel.moveBy(dx, dy);
        } catch (_) {}
      });
      window.addEventListener('mouseup', async () => {
        if (!tbDrag) return;
        tbDrag = false;
        if (!tbMoved) return;
        try {
          if (window.ling.panel.dragEnd) await window.ling.panel.dragEnd();
        } catch (_) {}
      });
    },

    /** 剪贴板变化时的分层归档（展开态叠加 UI；收起态靠系统通知按钮） */
    async showClipboardToast(payload) {
      if (!payload || !payload.text) return;
      // 收起态不画应用内弹层，但系统通知已弹出；点通知正文会 expand + 再进本函数
      if (this.mode !== 'expanded') return;
      let host = document.getElementById('clipToast');
      if (!host) {
        host = LingUtil.el('div', { id: 'clipToast', class: 'clip-toast' });
        document.body.appendChild(host);
      }
      host.innerHTML = '';
      const text = String(payload.text || '');
      const previewShort = text.replace(/\s+/g, ' ').trim().slice(0, 80);
      const trimmed = text.trim();
      const isUrl = /^https?:\/\/\S+$/i.test(trimmed) || /^www\.\S+$/i.test(trimmed);
      const isPaperRef = !!(payload.paperRef && payload.paperRef.isPaperRef);

      async function finish(msg) {
        host.remove();
        if (window.AiLogView && window.AiLogView.clearPending) window.AiLogView.clearPending();
        try {
          await window.ling.app.notify({ title: '剪贴板已归档', message: msg });
        } catch (_) {}
        await App.refreshAfterClipboard();
      }

      async function archive(action, message) {
        const n = await window.ling.clip.process([payload.inboxId], action);
        await finish(n ? message : '这条内容已处理');
      }

      /** 二级：仅当用户选择「AI 会话」时才进入，再标 Q/A */
      async function openAiLayer() {
        const body = host.querySelector('.clip-toast-body');
        if (!body) return;
        body.innerHTML = '';
        let sessions = [];
        try {
          sessions = await window.ling.ai.sessions();
        } catch (_) {}
        let sid = (sessions[0] && sessions[0].id) || '';
        if (window.AiLogView && window.AiLogView.getSessionId) {
          const cur = window.AiLogView.getSessionId();
          if (cur) sid = cur;
        }
        let role = 'q';
        try {
          if (sid) role = (await window.ling.ai.suggestRole(sid)) || 'q';
        } catch (_) {}

        const sel = LingUtil.el(
          'select',
          { class: 'select', style: 'width:150px' },
          sessions.length
            ? sessions.map((s) =>
                LingUtil.el('option', {
                  value: s.id,
                  text: s.title,
                  selected: s.id === sid ? 'selected' : null,
                })
              )
            : [LingUtil.el('option', { value: '', text: '新会话' })]
        );
        sel.addEventListener('change', (e) => {
          sid = e.target.value;
        });

        async function saveAsAi(r) {
          try {
            let sessionId = sid;
            if (!sessionId) {
              const created = await window.ling.ai.createSession(
                trimmed.replace(/\s+/g, ' ').slice(0, 40) || '新会话'
              );
              sessionId = created.id;
            }
            await window.ling.ai.add({
              sessionId,
              role: r,
              content: text,
              source: 'clipboard',
              autoTitle: true,
            });
            await finish('已存入 AI 会话（' + (r === 'q' ? 'Q 提问' : 'A 回答') + '）');
          } catch (err) {
            console.error('ai archive failed', err);
          }
        }

        body.append(
          LingUtil.el('div', { class: 'clip-toast-sub', text: '记入 AI 会话' }),
          LingUtil.el('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap;align-items:center' }, [
            LingUtil.el('span', { class: 'muted', text: '会话' }),
            sel,
            LingUtil.el('button', {
              class: 'btn sm' + (role === 'q' ? ' primary' : ''),
              text: 'Q 提问',
              onclick: () => saveAsAi('q'),
            }),
            LingUtil.el('button', {
              class: 'btn sm' + (role === 'a' ? ' primary' : ''),
              text: 'A 回答',
              onclick: () => saveAsAi('a'),
            }),
            LingUtil.el('button', {
              class: 'btn sm ghost',
              text: '返回',
              onclick: () => showL1(),
            }),
          ])
        );
      }

      function showL1() {
        const body = host.querySelector('.clip-toast-body');
        if (!body) return;
        body.innerHTML = '';
        const dests = [
          ['clip', '片段', () => archive('clip', '已存入片段库'), true],
          ['note', '笔记', () => archive('note', '已存入笔记'), false],
        ];
        if (isUrl) dests.push(['link', '链接', () => archive('link', '已收藏链接'), false]);
        dests.push(['todo', '待办', () => archive('todo', '已存为待办'), false]);
        dests.push(['ai', 'AI 会话', openAiLayer, false]);
        dests.push(['ignore', '忽略', () => host.remove(), false]);

        body.appendChild(
          LingUtil.el('div', { class: 'clip-toast-sub', text: '归入哪里？（不必进 AI）' })
        );
        body.appendChild(
          LingUtil.el(
            'div',
            { class: 'row', style: 'gap:6px;flex-wrap:wrap;align-items:center' },
            dests.map(([id, label, fn, primary]) =>
              LingUtil.el('button', {
                class: 'btn sm' + (primary ? ' primary' : id === 'ignore' ? ' ghost' : ''),
                text: label,
                onclick: fn,
              })
            )
          )
        );
        if (isPaperRef) {
          body.appendChild(
            LingUtil.el('div', {
              class: 'muted',
              style: 'margin-top:4px;font-size:12px',
              text:
                '识别到论文引用 ' +
                (payload.paperRef.arxivId || payload.paperRef.doi || '') +
                '，也可直接存片段',
            })
          );
        }
      }

      host.append(
        LingUtil.el('div', { class: 'clip-toast-title', text: '剪贴板分层归档' }),
        LingUtil.expandableText(text.trim() || previewShort, {
          limit: 80,
          class: 'clip-toast-preview expandable-text',
        }),
        LingUtil.el('div', { class: 'clip-toast-body' })
      );
      showL1();
      clearTimeout(this._clipToastTimer);
      this._clipToastTimer = setTimeout(() => {
        if (host && host.isConnected) host.remove();
      }, 15000);
    },

    bindEvents() {
      const on = (channel, handler) => {
        if (window.ling && window.ling.events && window.ling.events.on) {
          window.ling.events.on(channel, handler);
        }
      };

      on('panel:state', async (payload) => {
        if (!payload) return;
        if (!this.ready) {
          this.pendingPanelState = payload;
          return;
        }
        if (payload.state === 'expanded') {
          await this.showExpanded(payload.tab || this.currentTab);
        } else if (payload.state === 'compact') {
          this.showCompact();
        }
        if (this.mode === 'compact') await this.refreshBadge();
      });

      on('settings:updated', (settings) => {
        this.settings = settings;
        this.applyTheme(settings && settings.theme);
        this.applyInsightsTab(!settings || settings.showInsights !== false);
        const dock = (settings && settings.dock) || 'top-center';
        this.applyOrient(dock === 'left-edge' || dock === 'right-edge');
      });

      on('panel:edge', ({ hidden }) => {
        document.body.dataset.edgeHidden = String(hidden);
      });

      on('panel:orient', (payload) => {
        this.applyOrient(!!(payload && payload.vertical));
      });

      on('notify:ai', async () => {
        await this.refreshBadge();
      });

      on('clipboard:changed', (payload) => {
        try {
          if (window.AiLogView && window.AiLogView.setPending) {
            window.AiLogView.setPending(payload);
          }
          // 收起态：不弹应用内层（系统通知已有）；展开态：叠加分层 UI
          if (this.mode === 'expanded') {
            this.showClipboardToast(payload);
            if (this.currentTab === 'home') window.HomeView?.refreshInbox();
          }
        } catch (_) {}
      });

      on('clipboard:archived', async () => {
        try {
          await this.refreshAfterClipboard();
        } catch (_) {}
      });

      // 外部编辑器（灵墨）改动了导出的 .md，主进程已回写笔记 → 刷新当前页
      on('note:external-changed', async () => {
        try {
          if (this.mode === 'expanded' && this.currentTab === 'notes') {
            await this.refreshCurrent();
          }
        } catch (_) {}
      });

      window.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        // 剪贴板全量管理器是模态浮层：Esc 先只关它，不该连带收起整个面板
        try {
          if (window.ClipManager && window.ClipManager.isOpen && window.ClipManager.isOpen()) return;
        } catch (_) {}
        if (this.mode === 'expanded') {
          const active = document.activeElement;
          if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
            active.blur();
            return;
          }
          this.collapseFromUi();
        }
      });

    },
  };

  window.App = App;
  document.addEventListener('DOMContentLoaded', () => {
    App.boot().catch((err) => {
      console.error('boot failed', err);
      App.showExpanded('home');
    });
  });
})();
