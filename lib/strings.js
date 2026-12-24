'use strict'
const zh = {
  signIn: '登录', signInWith: '选择要登录的 Agent', signInHint: '在终端和浏览器里完成登录后，点 Orca 面板标题栏的“重新加载”。',
  starting: '正在启动 Orca…', startingHint: '首次启动需要十几秒。', failed: 'Orca 没有启动成功', retry: '重试', log: '查看日志', stoppedTitle: 'Orca 已停止', start: '启动 Orca',
  before: '改动前', now: '现在', all: '全部更改', none: '还没有更改', working: '工作中', changes: 'Orca 更改', statusTip: 'Orca 的 Agent 改动了 {0} 个文件，点击查看全部',
  e_busy: 'Agent 还在这里工作，等它完成后再操作。', e_no_runtime: '插件安装包不完整，缺少 Orca 运行文件。请重新安装与你的系统对应的 .vsix。', e_start_failed: 'Orca 没有启动成功：{0}', e_offline: 'Orca 没有在运行。',
  q_undo: '把 {0} 个文件恢复到 Agent 改动之前？之后对它们的修改（包括你自己的）都会丢失。', q_undo_one: '把 {0} 恢复到 Agent 改动之前？之后对它的修改（包括你自己的）都会丢失。', undo: '撤销',
  q_stop: '停止 Orca？正在运行的 Agent 和终端都会结束。', stop: '停止', followOn: '实时跟随：开', followOff: '实时跟随：关',
  editing: '{0} 正在改 {1}', editingHere: '{0} 正在改', marksOn: '代码内标注：开', marksOff: '代码内标注：关',
  was: '原：{1}', wasMany: '原 {0} 行：{1}', deleted: '已删除 {0} 行：{1}', beforeEdit: '改动前的代码', deletedTitle: '已删除 {0} 行', fullDiff: '查看完整对比',
  simpleOn: 'Orca 精简界面：开。文件、搜索和 Git 交给 VS Code。', simpleOff: 'Orca 精简界面：关。显示 Orca 的全部功能。',
  accept: '接受', acceptAll: '全部接受（{0} 处）', undoAll: '全部撤销（{0} 处）', e_moved: '这处改动刚刚变了，请看一下新的内容再操作。', e_unsaved: '{0} 有未保存的修改，请先保存再撤销。'
}
const en = {
  signIn: 'Sign in', signInWith: 'Agent to sign in to', signInHint: 'Finish in the terminal and your browser, then click Reload in the Orca panel title.',
  starting: 'Starting Orca…', startingHint: 'The first start takes a little longer.', failed: 'Orca did not start', retry: 'Try again', log: 'Show log', stoppedTitle: 'Orca is stopped', start: 'Start Orca',
  before: 'before', now: 'now', all: 'All changes', none: 'No changes yet', working: 'working', changes: 'Orca changes', statusTip: 'Orca\'s agents changed {0} files. Click to see them all',
  e_busy: 'An agent is still working here. Try again when it is done.', e_no_runtime: 'This package has no Orca runtime. Install the .vsix made for your system.', e_start_failed: 'Orca did not start: {0}', e_offline: 'Orca is not running.',
  q_undo: 'Put {0} files back as they were before the agent\'s changes? Later edits to them, yours included, are lost.', q_undo_one: 'Put {0} back as it was before the agent\'s changes? Later edits to it, yours included, are lost.', undo: 'Undo',
  q_stop: 'Stop Orca? Running agents and terminals end.', stop: 'Stop', followOn: 'Live follow: on', followOff: 'Live follow: off',
  editing: '{0} is editing {1}', editingHere: '{0} is editing', marksOn: 'Marks in code: on', marksOff: 'Marks in code: off',
  was: 'was: {1}', wasMany: 'was {0} lines: {1}', deleted: '{0} deleted: {1}', beforeEdit: 'Code before the change', deletedTitle: 'Deleted lines: {0}', fullDiff: 'Open full diff',
  simpleOn: 'Simple Orca view: on. Files, search and Git are left to VS Code.', simpleOff: 'Simple Orca view: off. Everything in Orca is shown.',
  accept: 'Accept', acceptAll: 'Accept all {0}', undoAll: 'Undo all {0}', e_moved: 'This change has just moved on. Look at it again first.', e_unsaved: '{0} has unsaved edits. Save it before undoing.'
}
exports.stringsFor = (language) => (/^zh/i.test(language || '') ? zh : en)
exports.format = (text, ...values) => text.replace(/\{(\d)\}/g, (_, i) => String(values[i]))
