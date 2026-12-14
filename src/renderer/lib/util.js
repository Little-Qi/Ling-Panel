(function (global) {
  const dateFormat = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return Number.isFinite(d.getTime()) ? dateFormat.format(d) : '';
  }

  function formatDay(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  function formatDuration(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function dueLabel(ts) {
    if (!ts) return '无截止';
    const now = Date.now();
    const diff = ts - now;
    if (diff < 0) {
      const minutes = Math.max(1, Math.floor(-diff / 60000));
      if (minutes < 60) return `逾期 ${minutes} 分钟`;
      if (minutes < 1440) return `逾期 ${Math.floor(minutes / 60)} 小时`;
      return `逾期 ${Math.floor(minutes / 1440)} 天`;
    }
    if (diff < 3600e3) return `${Math.round(diff / 60e3)} 分钟后`;
    if (diff < 86400e3) return `${Math.round(diff / 3600e3)} 小时后`;
    return formatDay(ts);
  }

  function isOverdue(ts) {
    return ts && ts < Date.now();
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  /** 长文本默认缩略，可点「展开/收起」 */
  function expandableText(full, opts = {}) {
    const text = String(full || '');
    const limit = opts.limit || 120;
    const collapsedClass = opts.class || 'expandable-text';
    const short = text.length > limit ? text.slice(0, limit).replace(/\s+$/, '') + '…' : text;
    const isLong = text.length > limit;
    let open = false;
    const body = el('div', {
      class: collapsedClass,
      text: isLong && !open ? short : text,
    });
    if (!isLong) return body;
    const toggle = el('button', {
      class: 'btn sm ghost expandable-toggle',
      text: '展开',
      onclick: (e) => {
        e.stopPropagation();
        open = !open;
        body.textContent = open ? text : short;
        body.classList.toggle('is-open', open);
        toggle.textContent = open ? '收起' : '展开';
      },
    });
    return el('div', { class: 'expandable-wrap' }, [body, toggle]);
  }

  /** 展平 children（含 .map() 产生的嵌套数组），避免 appendChild(Array) 报错 */
  function flattenChildren(children, out = []) {
    if (children == null || children === false) return out;
    if (Array.isArray(children)) {
      for (const c of children) flattenChildren(c, out);
      return out;
    }
    out.push(children);
    return out;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === 'hidden') {
        node.hidden = !!v;
      } else if (k === 'checked') {
        // 布尔属性必须走 property；setAttribute('checked', false) 仍会勾选
        node.checked = !!v;
      } else if (k === 'disabled' || k === 'selected' || k === 'multiple' || k === 'readOnly' || k === 'required') {
        node[k] = !!v;
      } else if (k === 'value') {
        node.value = v == null ? '' : String(v);
      } else if (v !== undefined && v !== null) {
        node.setAttribute(k, v);
      }
    }
    for (const child of flattenChildren(children)) {
      if (child == null) continue;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  /**
   * 绑定输入焦点 → 主进程 IME 安全模式
   * 解决 issues #4 / #9：输入法候选词被置顶面板遮挡
   */
  function bindImeSafe(root) {
    if (!root || !window.ling) return;
    const selector = 'input, textarea, [contenteditable="true"]';
    root.addEventListener(
      'focusin',
      (e) => {
        if (e.target && e.target.matches && e.target.matches(selector)) {
          window.ling.panel.inputFocus();
        }
      },
      true
    );
    root.addEventListener(
      'focusout',
      (e) => {
        if (e.target && e.target.matches && e.target.matches(selector)) {
          // 延迟，避免输入法窗口短暂 focus 切换导致误恢复
          setTimeout(() => {
            const active = document.activeElement;
            if (!active || !active.matches || !active.matches(selector)) {
              window.ling.panel.inputBlur();
            }
          }, 120);
        }
      },
      true
    );
  }

  function pager(page, pageCount, change) {
    return el('div', { class: 'row' }, [
      el('button', { class: 'btn sm', text: '上一页', disabled: page === 0, onclick: () => change(page - 1) }),
      el('span', { class: 'muted', text: (page + 1) + ' / ' + pageCount }),
      el('button', { class: 'btn sm', text: '下一页', disabled: page + 1 >= pageCount, onclick: () => change(page + 1) }),
    ]);
  }
  const paths = {
    home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    todo: 'M20 11v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h9M8 11l4 4 9-11',
    notes: 'M6 3h12a2 2 0 0 1 2 2v10l-6 6H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm8 18v-6h6M8 8h8m-8 4h4',
    links: 'm10 14 4-4m-5 0 5-5a4 4 0 0 1 6 6l-3 3m-2 0-5 5a4 4 0 0 1-6-6l3-3',
    pomodoro: 'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM10 2h4m-2 4V2m6 6 2-2m-8 8 3-4',
    papers: 'M3 4v16m4-16v16m4-13v13m4-15 6 14-3 1-6-14z',
    ailog: 'M4 18v3l5-3h9a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v9q0 2 1 3ZM8 9h8m-8 4h4',
    shots: 'M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm-3 12 5-5 5 5 3-3 5 5M15 9h.01',
    insights: 'M4 20v-6m5 6V5m6 15V9m5 11V3',
    settings: 'M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10M13 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm5 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    clip: 'M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M8 3h8v4H8Zm0 9h8m-8 4h5',
    moon: 'M20.8 14.3A9 9 0 0 1 9.7 3.2 9 9 0 1 0 20.8 14.3Z',
    collapse: 'm6 14 6-6 6 6',
    next: 'm9 6 6 6-6 6',
    plus: 'M5 12h14M12 5v14',
    enter: 'M20 5v10H4m5-5-5 5 5 5',
    play: 'M7 4v16l13-8Z',
    remove: 'm6 6 12 12M6 18 18 6',
    external: 'M6 18 18 6M7 6h11v11',
  };

  function icon(name) {
    return el('span', {
      class: 'glyph', 'aria-hidden': 'true',
      html: `<svg viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`,
    });
  }

  global.LingUtil = { formatTime, formatDay, formatDuration, dueLabel, isOverdue, uid, debounce, el, icon, flattenChildren, expandableText, bindImeSafe, pager };
})(typeof window !== 'undefined' ? window : globalThis);
