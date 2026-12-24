// The changes to Orca's interface: a script ahead of it that fits it to a VS Code panel, and the agents'
// permission settings, which Orca's browser version neither reads from its server nor saves there.
import { createHash } from 'node:crypto'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PORT = 'assets/orca-sidebar-port.js'

// Orca's code is minified, so these fit one release only. When a new release no longer matches, the build stops here.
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

/** Fits the untouched interface in `web`, and returns the names of the files it added. */
export function fitInterface(web) {
  const page = join(web, 'web-index.html')
  let html = readFileSync(page, 'utf8')
  const entry = /src="\.\/(assets\/web-[\w-]+\.js)"/.exec(html)?.[1]
  if (!entry) throw new Error('Could not find the start of the interface')
  const script = PERMISSIONS.reduce((text, [from, to]) => replaceOnce(text, from, to), readFileSync(join(web, entry), 'utf8'))

  copyFileSync(new URL('../media/port.js', import.meta.url), join(web, PORT))
  writeFileSync(join(web, entry), script)
  // Orca lets browsers keep these files for a year, so a changed file needs a new address.
  const address = (file) => `./${file}?v=${createHash('sha256').update(readFileSync(join(web, file))).digest('hex').slice(0, 12)}`
  html = replaceOnce(html, `./${entry}`, address(entry))
  html = replaceOnce(html, '<head>', `<head>\n    <script src="${address(PORT)}"></script>`)
  writeFileSync(page, html)
  return [PORT]
}
