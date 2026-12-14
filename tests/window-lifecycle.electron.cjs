// 用独立配置运行真实 Electron 窗口。Windows 下执行 npm run test:window。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { app, BrowserWindow } = require('electron');
const { PanelWindow } = require('../src/main/window-manager');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lingpanel-window-test-'));
process.env.LING_PANEL_USERDATA = profile;
process.env.LING_PANEL_DATA = path.join(profile, 'data');
fs.mkdirSync(process.env.LING_PANEL_DATA);
fs.writeFileSync(path.join(process.env.LING_PANEL_DATA, 'workspace.json'), JSON.stringify({
  settings: { clipboardWatch: false, enableKeyHook: false, edgeAutoHide: true },
  shots: Array.from({ length: 250 }, (_, i) => ({
    id: 's' + i, name: i + '.png', at: 250 - i, path: path.resolve(__dirname, '../assets/ling-panel.png'),
  })),
}));

let panel;
const create = PanelWindow.prototype.create;
PanelWindow.prototype.create = function (options) {
  panel = this;
  return create.call(this, options);
};
require('../main');

async function until(check, message) {
  const deadline = Date.now() + 8000;
  while (!(await check())) {
    assert.ok(Date.now() < deadline, message);
    await delay(40);
  }
}

async function mode(expected) {
  await until(async () => {
    const win = panel?.win;
    if (!win || win.isDestroyed() || !win.isVisible() || win.isMinimized()) return false;
    return panel.state === expected && await win.webContents.executeJavaScript(
      'window.App?.ready && window.App.mode === ' + JSON.stringify(expected)
    );
  }, '无法进入 ' + expected);
  if (process.platform === 'win32') assert.equal(panel.win.isFocusable(), expected === 'expanded');
}

async function checkViews(win) {
  const js = (source) => win.webContents.executeJavaScript(source);
  const go = (tab) => js('App.go(' + JSON.stringify(tab) + ')');
  await until(() => js("!!document.querySelector('#homeQuickTodo')"), '首页没有初始化');
  assert.equal(await js('content.scrollWidth <= content.clientWidth'), true);
  assert.equal(await js('content.scrollHeight <= content.clientHeight'), true);
  await js("homeQuickTodo.value='窗口测试'; homeQuickTodo.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))");
  await until(() => js("document.querySelector('.tasks-widget').innerText.includes('窗口测试')"), '首页添加待办失败');
  await js("document.querySelector('.tasks-widget input[type=checkbox]').click()");
  await until(() => js("document.querySelector('.task-count').textContent==='0'"), '首页勾选待办失败');

  await go('todo');
  await js("todoQuick.value='草稿'; todoStatus.value='doing'; todoDue.value='2027-02-15T19:25'");
  await go('shots');
  assert.equal(await js("!!document.querySelector('.board')"), false);
  await js("const strip = document.querySelector('.shot-strip'); strip.scrollLeft = strip.scrollWidth");
  await until(() => js("!!strip.querySelector('img[alt=\"249.png\"]')"), '未加载最后一张截图');
  assert.equal(await js("strip.querySelectorAll('img').length < 20"), true);
  assert.equal(await js("strip.scrollWidth - strip.clientWidth - strip.scrollLeft < 2"), true);
  await js('strip.scrollLeft = 0');
  await until(() => js("!!strip.querySelector('img[alt=\"0.png\"]')"), '回到首张截图失败');
  await go('todo');
  assert.equal(await js('todoQuick.value'), '草稿');
  assert.equal(await js('todoStatus.value'), 'doing');
  assert.equal(await js('todoDue.value'), '2027-02-15T19:25');
  await go('home');
  await js("document.querySelector('.start-focus').click()");
  await until(() => js("window.__lingPomodoro?.timer.running"), '首页启动番茄钟失败');
  await go('home');
  assert.equal(await js("document.querySelector('.start-focus').innerText"), '查看计时');
  await js('window.__lingPomodoro.reset()');
  console.log('PASS: dashboard, timer, todo drafts and virtualized screenshots');
}

async function run() {
  await mode('expanded');
  const original = panel.win;
  const tray = panel.tray;
  assert.ok(tray);
  assert.equal(panel._edgePoll, null);
  await checkViews(original);
  await original.webContents.executeJavaScript('window.ling.panel.collapse()');
  await mode('compact');
  assert.ok(panel._edgePoll);
  panel.hideToEdge();
  assert.equal(panel.edgeHidden, true);
  tray.emit('click');
  await mode('expanded');
  assert.equal(panel.edgeHidden, false);
  assert.equal(panel._edgePoll, null);

  original.minimize();
  await mode('compact');
  app.emit('second-instance');
  await mode('expanded');
  original.close();
  await mode('compact');
  tray.emit('click');
  await mode('expanded');
  assert.equal(panel.win, original);

  panel.collapse();
  await mode('compact');
  const { workArea } = panel.getPanelDisplay();
  original.setPosition(workArea.x + 5, workArea.y + Math.floor(workArea.height / 2));
  assert.equal(panel.endDrag().dock, 'left-edge');
  assert.deepEqual(original.getSize(), [52, 176]);
  original.setPosition(workArea.x + Math.floor(workArea.width / 2), workArea.y + 4);
  assert.equal(panel.endDrag().dock, 'top-center');
  assert.deepEqual(original.getSize(), [208, 44]);
  console.log('PASS: horizontal and vertical dock sizes');
  original.destroy();
  await until(() => !panel.win, '窗口未销毁');
  await panel.expand('notes');
  await mode('expanded');
  await until(() => panel.win.webContents.executeJavaScript('window.App.currentTab === "notes"'), '托盘目标页丢失');
  assert.equal(panel.tray, tray);
  assert.equal(BrowserWindow.getAllWindows().length, 1);
  app.once('will-quit', () => console.log('PASS: collapse, edge hide, minimize, close, tray, relaunch, recreation and quit'));
  app.quit();
}

const deadline = setTimeout(() => { console.error('窗口生命周期测试超时'); app.exit(1); }, 30000);
app.once('will-quit', () => clearTimeout(deadline));
run().catch((err) => { console.error(err); app.exit(1); });
