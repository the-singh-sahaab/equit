const labels = { 'chatgpt.com': 'ChatGPT', 'claude.ai': 'Claude', 'gemini.google.com': 'Gemini' }
const status = document.querySelector('#siteStatus')
const options = document.querySelector('#siteOptions')
document.querySelector('#echoSites').hidden = false
const sites = chrome.runtime.getManifest().optional_host_permissions
for (const origin of sites) {
  const label = document.createElement('label')
  const toggle = document.createElement('input')
  toggle.type = 'checkbox'
  const site = labels[new URL(origin).hostname]
  label.append(toggle, site)
  options.append(label)
  const permission = { origins: [origin] }
  async function refresh() {
    toggle.checked = await chrome.permissions.contains(permission)
  }
  void refresh()
  chrome.permissions.onAdded.addListener(refresh)
  chrome.permissions.onRemoved.addListener(refresh)
  toggle.onchange = async () => {
    const wanted = toggle.checked
    toggle.disabled = true
    try {
      if (wanted) {
        if (!(await chrome.permissions.request(permission))) {
          status.textContent = `${site} access declined. You can still select text and right-click Echo it.`
          return
        }
        if (!(await chrome.runtime.sendMessage({ type: 'configure', origin })))
          throw Error('Registration failed')
      } else {
        if (!(await chrome.permissions.remove(permission))) throw Error('Could not revoke permission')
      }
      status.textContent = wanted
        ? `Enabled on ${site}. Refresh an open chat if needed.`
        : `Disabled on ${site}.`
    } catch {
      status.textContent = `Check ${site} access in Chrome’s extension settings and try again.`
    } finally {
      await refresh()
      toggle.disabled = false
    }
  }
}
document.querySelector('#erase').addEventListener('click', async () => {
  try {
    const grants = (await chrome.permissions.getAll()).origins.filter((origin) => sites.includes(origin))
    if (grants.length) await chrome.permissions.remove({ origins: grants })
    status.textContent = ''
  } catch {
    status.textContent = 'Review remaining site access in Chrome’s extension settings.'
  }
})
