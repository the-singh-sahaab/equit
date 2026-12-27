const sites = chrome.runtime.getManifest().optional_host_permissions
const panelURL = chrome.runtime.getURL('index.html')
const pending = new Map()
const scriptId = (origin) => 'echo-' + new URL(origin).hostname.replaceAll('.', '-')

// Register only the exact origins the owner enabled. Apply changes to open tabs too.
async function configure(origin) {
  const id = scriptId(origin)
  const enabled = await chrome.permissions.contains({ origins: [origin] })
  const registered = (await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length > 0
  if (enabled && !registered) {
    await chrome.scripting.registerContentScripts([
      { id, matches: [origin], js: ['echo-it.js'], runAt: 'document_idle' },
    ])
  } else if (!enabled && registered) {
    await chrome.scripting.unregisterContentScripts({ ids: [id] })
  }
  if (enabled) {
    const tabs = await chrome.tabs.query({ url: origin })
    await Promise.allSettled(
      tabs.map((tab) =>
        chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['echo-it.js'] }),
      ),
    )
  } else {
    // Permission may already be gone, so do not query or inspect tab URLs.
    const tabs = await chrome.tabs.query({})
    await Promise.allSettled(
      tabs.map((tab) => chrome.tabs.sendMessage(tab.id, { type: 'disable', origin })),
    )
  }
  return enabled
}

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'listen',
    title: 'Echo it — read selection aloud',
    contexts: ['selection'],
    documentUrlPatterns: ['https://*/*', 'http://127.0.0.1/*'],
  })
  for (const origin of sites)
    void chrome.permissions.contains({ origins: [origin] }).then((granted) => {
      if (granted) return configure(origin)
    })
})
chrome.permissions.onRemoved.addListener(({ origins }) => {
  for (const origin of origins ?? []) if (sites.includes(origin)) void configure(origin)
})

function openPlayer(windowId, text, origin) {
  // open() has to run in the click gesture, before any asynchronous work.
  const opening = chrome.sidePanel.open({ windowId })
  const item = { text, origin, expires: Date.now() + 15000 }
  pending.set(windowId, item)
  const clear = () => {
    if (pending.get(windowId) === item) pending.delete(windowId)
  }
  setTimeout(clear, 15000)
  return opening.then(
    () => {
      // New panels also ask for their item on load.
      if (pending.get(windowId) === item) void chrome.runtime.sendMessage('import').catch(() => {})
      return true
    },
    () => {
      clear()
      return false
    },
  )
}
function valid(text) {
  return typeof text === 'string' && text.length <= 500000 && !!text.trim()
}
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'listen' && tab && valid(info.selectionText))
    void openPlayer(tab.windowId, info.selectionText)
})
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return
  if (
    message?.type === 'echo' &&
    sender.tab &&
    sender.frameId === 0 &&
    sites.includes(sender.origin + '/*') &&
    valid(message.text)
  ) {
    openPlayer(sender.tab.windowId, message.text, sender.origin + '/*').then(reply)
    return true
  }
  if (sender.url !== panelURL) return
  if (message?.type === 'configure' && sites.includes(message.origin)) {
    configure(message.origin).then(reply, () => reply(null))
    return true
  }
  // Side panels have no sender.tab and may also lack a sender.documentId.
  // A separate extension tab must never consume the panel's text.
  if (message?.type === 'selected' && !sender.tab && Number.isInteger(message.windowId)) {
    const item = pending.get(message.windowId)
    pending.delete(message.windowId)
    if (item?.origin) {
      chrome.permissions.contains({ origins: [item.origin] }).then(
        (granted) => reply(granted && item.expires > Date.now() ? item.text : ''),
        () => reply(''),
      )
      return true
    }
    reply(item && item.expires > Date.now() ? item.text : '')
  }
})
