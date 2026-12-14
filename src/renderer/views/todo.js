(function () {
  const { el } = LingUtil;

  async function renderTodo(root) {
    const workflows = await window.ling.todo.workflows();

    const draft = root.querySelector('#todoQuick')?.value || '';
    const status = root.querySelector('#todoStatus')?.value;
    const due = root.querySelector('#todoDue')?.value;
    root.innerHTML = '';
    root.className = 'view ime-safe';

    // 快捷条：回车即存，默认今晚 23:30
    const quick = el('input', {
      class: 'input',
      placeholder: '快速记一条待办，回车添加…',
      id: 'todoQuick', value: draft,
    });
    const quickBar = el('div', { class: 'quick-bar' }, [
      LingUtil.icon('plus'), quick,
      el('button', { class: 'btn primary', text: '添加', onclick: addFromQuick }),
    ]);

    const toolbar = el('div', { class: 'toolbar', style: 'margin-bottom:8px' });
    const statusSel = el(
      'select',
      { class: 'select', id: 'todoStatus', 'aria-label': '初始状态', style: 'width:110px' },
      workflows.map((w) => el('option', { value: w.id, text: w.name }))
    );
    const dueInput = el('input', {
      class: 'input',
      type: 'datetime-local', id: 'todoDue', 'aria-label': '截止时间',
      style: 'width:180px',
    });
    (function setDefaultDue() {
      const d = new Date();
      d.setHours(23, 30, 0, 0);
      const pad = (n) => String(n).padStart(2, '0');
      dueInput.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    })();

    if (workflows.some((wf) => wf.id === status)) statusSel.value = status;
    if (draft && due != null) dueInput.value = due;
    toolbar.append(
      el('span', { class: 'muted', text: '状态' }),
      statusSel,
      el('span', { class: 'muted', text: '截止' }),
      dueInput,
      el('span', { class: 'spacer' })
    );

    let saving = false;
    async function addFromQuick() {
      if (saving) return;
      const title = quick.value.trim();
      if (!title) {
        quick.focus();
        return;
      }
      let dueAt = null;
      if (dueInput.value) dueAt = new Date(dueInput.value).getTime();
      saving = true;
      try {
        await window.ling.todo.create({ title, status: statusSel.value, dueAt });
        if (quick.value.trim() === title) quick.value = '';
        pages[statusSel.value] = 0;
        await refreshBoard();
        if (App.currentTab === 'todo') quick.focus();
      } catch (error) {
        window.ling.app.notify({ title: '添加失败', message: error.message });
      } finally {
        saving = false;
      }
    }

    quick.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !e.repeat) addFromQuick();
    });

    const board = el('div', { class: 'board' });
    // 已完成默认只露出最近几条，避免越积越长
    let showAllDone = false;
    const DONE_PREVIEW = 6;

    const pages = Object.create(null);
    let request = 0;
    async function refreshBoard() {
      await Promise.all([renderBoard(), App.refreshBadge()]);
    }
    async function renderBoard() {
      const version = ++request;
      const groups = await window.ling.todo.board(pages, showAllDone);
      if (version !== request) return;
      const positions = Array.from(board.querySelectorAll('.list'), (list) => list.scrollTop);
      board.innerHTML = '';
      for (const wf of workflows) {
        const isDoneCol = wf.id === 'done';
        const group = groups.find((g) => g.name === wf.id);
        const colTodos = group?.items || [];
        const total = group?.total || 0;

        const header = el('h4', {}, [
          el('span', { class: 'dot', style: `background:${wf.color}` }),
          el('span', { text: wf.name }),
          el('span', { class: 'muted', text: String(total) }),
        ]);

        if (isDoneCol && total > 0) {
          const clearBtn = el('button', {
            class: 'btn sm ghost',
            title: '清空所有已完成',
            text: '清空',
            onclick: async () => {
              if (!confirm(`清空 ${total} 条已完成？`)) return;
              await window.ling.todo.clearDone();
              await refreshBoard();
            },
          });
          header.appendChild(el('span', { class: 'spacer' }));
          header.appendChild(clearBtn);
        }

        const col = el('div', { class: 'board-col' }, [header]);
        const list = el('div', { class: 'list' });
        if (!colTodos.length) {
          list.appendChild(el('div', { class: 'empty', style: 'padding:14px 8px', text: '空' }));
        }

        for (const t of colTodos) {
          const done = t.status === 'done';
          // 已完成不再提示逾期
          const overdue = !done && LingUtil.isOverdue(t.dueAt);
          const sub = done
            ? [t.note ? t.note : '', `${LingUtil.formatTime(t.updatedAt || t.createdAt)} 完成`]
                .filter(Boolean)
                .join(' · ')
            : LingUtil.dueLabel(t.dueAt) + (t.note ? ` · ${t.note}` : '');

          async function changeStatus(status) {
            await window.ling.todo.update(t.id, { status });
            await refreshBoard();
          }
          const move = el('select', {
            class: 'task-move', 'aria-label': '移动待办 ' + t.title, title: '移动到其他状态',
            onchange: (e) => changeStatus(e.target.value),
          }, workflows.map((w) => el('option', { text: w.name, value: w.id, selected: w.id === t.status })));
          list.appendChild(el('div', { class: 'item' + (done ? ' done' : '') }, [
            el('input', {
              type: 'checkbox', checked: done, 'aria-label': '切换完成状态 ' + t.title,
              onchange: (e) => changeStatus(e.target.checked ? 'done' : 'today'),
            }),
            el('div', { class: 'task-copy' }, [
              el('div', { class: 'item-title', text: t.title }),
              el('div', { class: 'row' }, [
                el('span', { class: 'item-sub truncate' + (overdue ? ' overdue' : ''), title: sub, text: sub }),
                move,
              ]),
            ]),
            el('button', {
              class: 'task-remove', title: '删除待办', 'aria-label': '删除 ' + t.title,
              onclick: async () => {
                await window.ling.todo.remove(t.id);
                await refreshBoard();
              },
            }, [LingUtil.icon('remove')]),
          ]));
        }

        if (isDoneCol && total > DONE_PREVIEW) {
          list.appendChild(
            el('button', {
              class: 'btn sm ghost',
              style: 'width:100%;margin-top:6px',
              text: showAllDone ? '收起' : `查看全部 ${total} 条`,
              onclick: () => {
                showAllDone = !showAllDone;
                pages[wf.id] = 0;
                renderBoard();
              },
            })
          );
        }

        if (group?.pageCount > 1 && (!isDoneCol || showAllDone)) {
          list.appendChild(LingUtil.pager(group.page, group.pageCount, (page) => {
            pages[wf.id] = page;
            return renderBoard();
          }));
        }
        col.appendChild(list);
        board.appendChild(col);
        list.scrollTop = positions[workflows.indexOf(wf)] || 0;
      }
    }

    root.append(quickBar, toolbar, board);
    await renderBoard();
  }

  window.TodoView = {
    render: renderTodo,
    release(root) {
      const board = root.querySelector('.board');
      if (board) board.innerHTML = '';
      board?.remove();
    },
  };
})();
