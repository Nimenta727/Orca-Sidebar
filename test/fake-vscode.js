'use strict'
// The part of the VS Code API the extension uses, recording what it asks for.
const path = require('path')
class Emitter {
  constructor() { this.listeners = new Set(); this.event = (f) => (this.listeners.add(f), { dispose: () => this.listeners.delete(f) }) }
  fire(v) { for (const f of this.listeners) f(v) }
}
class Uri {
  constructor(scheme, p) { this.scheme = scheme; this.path = p; this.fsPath = scheme === 'file' ? path.resolve(p) : p }
  static file(p) { return new Uri('file', p) }
  static from({ scheme, path: p }) { return new Uri(scheme, p) }
  static joinPath(u, ...parts) { return new Uri(u.scheme, path.join(u.path, ...parts)) }
  toString() { return `${this.scheme}:${this.path}` }
}
class Range { constructor(a, b, c, d) { this.start = { line: a, character: b }; this.end = { line: c, character: d } } }
const none = () => ({ dispose() {} })

function fakeVscode(folder) {
  const calls = []
  const registered = new Map()
  const providers = new Map()
  const config = { followChanges: true }
  const vs = {
    calls, registered, providers, version: '1.107.0', Uri, Range, EventEmitter: Emitter,
    Disposable: class { constructor(f) { this.dispose = f } }, ThemeColor: class { constructor(id) { this.id = id } }, ThemeIcon: class { constructor(id) { this.id = id } }, TreeItem: class { constructor(label) { this.label = label } },
    RelativePattern: class {}, TabInputWebview: class {},
    FileType: { File: 1 }, FileSystemError: { NoPermissions: () => new Error('no') }, ConfigurationTarget: { Global: 1 }, TextEditorRevealType: {}, StatusBarAlignment: { Right: 2 }, TreeItemCollapsibleState: { Expanded: 2 }, ColorThemeKind: { Light: 1, Dark: 2, HighContrast: 3, HighContrastLight: 4 }, ViewColumn: { Active: -1 },
    env: { language: 'zh-cn', openExternal: async (u) => calls.push(['external', u]) },
    extensions: { getExtension: () => undefined },
    commands: {
      registerCommand: (n, f) => (registered.set(n, f), none()),
      executeCommand: async (...a) => {
        calls.push(a)
        if (a[0] === 'vscode.diff') vs.window.visibleTextEditors = [{ document: { uri: a[2] }, revealRange: (r) => calls.push(['reveal', r.start.line]), setDecorations: (_d, r) => calls.push(['decorate', r.length]) }]
      }
    },
    workspace: {
      workspaceFolders: folder ? [{ uri: Uri.file(folder) }] : undefined,
      getConfiguration: () => ({ get: (k) => config[k], update: async (k, v) => (config[k] = v) }),
      registerFileSystemProvider: (_s, p) => ((vs.files = p), none()),
      createFileSystemWatcher: () => ({ onDidChange: none, onDidCreate: none, onDidDelete: none, dispose() {} }),
      onDidChangeWorkspaceFolders: none, onDidSaveTextDocument: none
    },
    window: {
      visibleTextEditors: [], activeColorTheme: { kind: 2 }, tabGroups: { all: [] },
      createOutputChannel: () => ({ appendLine: (t) => calls.push(['log', t]), show() {}, dispose() {} }),
      createTextEditorDecorationType: none, createStatusBarItem: () => (vs.status = { show() { this.visible = true }, hide() { this.visible = false }, dispose() {} }),
      registerWebviewViewProvider: (id, p) => (providers.set(id, p), none()), registerTreeDataProvider: (_i, p) => ((vs.tree = p), none()), onDidChangeActiveColorTheme: none,
      setStatusBarMessage() {}, showErrorMessage: async (t) => calls.push(['error', t]), showInformationMessage: async (t) => calls.push(['info', t]), showWarningMessage: async (t, _o, yes) => (calls.push(['confirm', t]), yes)
    }
  }
  /** Opens the panel; returns what its page would hold and a way to answer as the page. */
  vs.openPanel = () => {
    const received = new Emitter()
    const sent = []
    const webview = { options: {}, html: '', postMessage: (m) => sent.push(m), onDidReceiveMessage: received.event }
    providers.get('orcaSidebar.main').resolveWebviewView({ webview, onDidDispose: none })
    return { webview, sent, send: (m) => received.fire(m) }
  }
  return vs
}

/** Loads the extension with the stand-in in place of VS Code. */
function activate(vs, extensionPath) {
  const Module = require('module')
  const original = Module._load
  Module._load = function (name, ...rest) { return name === 'vscode' ? vs : original.call(this, name, ...rest) }
  try {
    delete require.cache[require.resolve('../extension.js')]
    const subscriptions = []
    require('../extension.js').activate({ subscriptions, extensionPath, extensionUri: Uri.file(extensionPath) })
    return () => subscriptions.forEach((s) => s && s.dispose && s.dispose())
  } finally {
    Module._load = original
  }
}
module.exports = { fakeVscode, activate }
