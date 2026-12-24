'use strict'
// The changes to Orca's interface: a script ahead of it that fits it to a VS Code panel, and the agents'
// permission settings, which Orca's browser version neither reads from its server nor saves there.
// This runs on the person's own computer, on the copy they downloaded. The short pieces of Orca's code
// quoted here are under its MIT license, see licenses/ORCA-LICENSE.
const fs = require('fs')
const path = require('path')
const { createHash } = require('crypto')

const PORT = 'assets/orca-sidebar-port.js'
// Orca serves only the files named in here.
const WEB_LIST = '.orca-web-client-files.json'

// Orca's code is minified, so these fit one release only. When a new release no longer matches, the update script stops.
const PERMISSIONS = [
  ['let r=await U(`settings.get`,void 0,15e3),i=t1(e,r.settings),a=F();',
    'let[r,$o]=await Promise.all([U(`settings.get`,void 0,15e3),U(`settings.getAgentLaunch`,void 0,15e3).then(e=>e.settings,()=>null)]),i=t1(e,r.settings),a=F();'],
  ['i.agentSkillSharingEnabled=r.settings.agentSkillSharingEnabled===!0,_1(h1(i))}',
    'i.agentSkillSharingEnabled=r.settings.agentSkillSharingEnabled===!0,$o?.agentChoices?.defaults&&$o.agentChoices.userArgs&&(i.agentLaunchChoices=$o.agentChoices.defaults,i.agentDefaultArgs=$o.agentChoices.userArgs,$o.agentPermission?.overrides&&(i.agentPermissionOverrides=$o.agentPermission.overrides),$o.agentPermission?.default&&(i.agentPermissionDefault=$o.agentPermission.default)),_1(h1(i))}'],
  ['t.defaultWorktreeHostId=mc(t.defaultWorktreeHostId));let r=K();',
    't.defaultWorktreeHostId=mc(t.defaultWorktreeHostId));let r=K();if(n&&(t.agentPermissionDefault||t.agentPermissionOverrides)){let $s=e=>U(`settings.mutateAgentLaunch`,e,15e3),$m={"full-access":`yolo`,auto:`auto`,own:`manual`}[t.agentPermissionDefault];if(t.agentPermissionDefault)await $s($m?{type:`permissions`,mode:$m,syncNativeChat:!0}:{type:`permission`,choice:t.agentPermissionDefault});else{let $a=r.agentPermissionOverrides??{},$b=t.agentPermissionOverrides;for(let e of new Set([...Object.keys($a),...Object.keys($b)]))$a[e]!==$b[e]&&await $s({type:`permission`,agent:e,choice:$b[e]??`default`})}}']
]

function replaceOnce(text, from, to) {
  if (text.split(from).length !== 2) throw new Error(`Orca's interface has changed; not found exactly once: ${from.slice(0, 80)}`)
  return text.replace(from, () => to)
}

const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 12)
const portScript = () => fs.readFileSync(path.join(__dirname, '..', 'media', 'port.js'))

/** Changes whenever this extension would fit the interface differently. */
const fitVersion = () => hash(Buffer.concat([portScript(), fs.readFileSync(__filename)]))

/** The file the interface starts with, named after its content. */
function entryOf(html) {
  const entry = /src="\.\/(assets\/web-[\w-]+\.js)"/.exec(html)
  if (!entry) throw new Error("Could not find the start of Orca's interface")
  return entry[1]
}

/** From the untouched page, its first script and the list of files, what to put in their place. */
function fitInterface(html, script, list) {
  const entry = entryOf(html)
  const files = { [entry]: PERMISSIONS.reduce((text, [from, to]) => replaceOnce(text, from, to), script), [PORT]: portScript() }
  // Orca lets browsers keep these files for a year, so a changed file needs a new address.
  const address = (file) => `./${file}?v=${hash(files[file])}`
  const page = replaceOnce(replaceOnce(html, `./${entry}`, address(entry)), '<head>', `<head>\n    <script src="${address(PORT)}"></script>`)
  return { ...files, 'web-index.html': page, [WEB_LIST]: JSON.stringify([...JSON.parse(list), PORT]) }
}

module.exports = { fitInterface, fitVersion, entryOf, WEB_LIST }
