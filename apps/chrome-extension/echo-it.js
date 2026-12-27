// Isolated-world script. Watch for action controls; read a single rendered answer on click.
;(() => {
  if (globalThis.echoItInstalled) return
  const rules = {
    'chatgpt.com': {
      reply: '[data-message-author-role="assistant"]',
      turn: '[data-turn="assistant"],article,[data-testid^="conversation-turn-"]',
      body: '.markdown',
      copy: 'button[data-testid="copy-turn-action-button"],button[aria-label="Copy response" i],button[aria-label="Copy" i]',
    },
    'claude.ai': {
      reply: '.font-claude-response,[data-testid="assistant-message"]',
      turn: '[data-is-streaming],[data-testid="assistant-message-container"],article',
      body: '.standard-markdown,.progressive-markdown',
      copy: 'button[data-testid="action-bar-copy"],button[aria-label="Copy" i],button[aria-label="Copy response" i]',
    },
    'gemini.google.com': {
      reply: 'model-response',
      turn: 'model-response',
      body: 'message-content,.model-response-text',
      copy: 'button[data-test-id="copy-button"],button[aria-label="Copy response" i],button[aria-label="Copy" i]',
    },
  }
  const rule = rules[location.hostname]
  if (!rule) return
  globalThis.echoItInstalled = true
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'Echo it'
  button.title = 'Open EchoAgent and read this reply aloud'
  button.setAttribute('data-echo-agent', '')
  button.style.cssText =
    'display:inline-flex;align-items:center;justify-content:center;flex:none;white-space:nowrap;min-height:30px;padding:4px 10px;margin:0 3px;border-radius:9px;border:1px solid currentColor;background:transparent;color:inherit;font:600 13px/1.3 system-ui;cursor:pointer;'
  const busy = '[data-is-streaming="true"],[aria-busy="true"],.result-streaming,.streaming-animation'
  const excluded =
    'pre,code,[hidden],[aria-hidden="true"],[data-message-author-role="user"],[data-testid="user-message"]'
  function latest() {
    if (
      document.querySelector(
        'button[data-testid="stop-button"],button[aria-label="Stop generating" i],button[aria-label="Stop response" i]',
      )
    )
      return
    const replies = document.querySelectorAll(rule.reply)
    const reply = replies[replies.length - 1]
    if (!reply || !reply.getClientRects().length || reply.closest(busy) || reply.querySelector(busy))
      return
    const turn = reply.closest(rule.turn)
    let node = reply
    for (
      let depth = 0;
      node && depth < 7 && node !== document.body;
      depth++, node = node.parentElement
    ) {
      if (node.matches(busy)) return
      const copy = Array.from(node.querySelectorAll(rule.copy)).find(
        (candidate) =>
          !candidate.disabled &&
          !candidate.closest(excluded) &&
          candidate.getClientRects().length &&
          !candidate.closest(rule.body) &&
          (reply.contains(candidate) ||
            reply.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING),
      )
      if (copy) return { copy, reply }
      if (turn === node && location.hostname !== 'claude.ai') break
      if (node.querySelectorAll(rule.reply).length > 1) break
    }
  }
  function refresh() {
    const target = latest()
    if (!target) button.remove()
    else if (target.copy.nextElementSibling !== button) target.copy.after(button)
  }
  function visibleText(reply) {
    const parts = Array.from(reply.querySelectorAll(rule.body)).filter(
      (part) =>
        !part.parentElement.closest(rule.body) &&
        part.getClientRects().length &&
        !part.closest(excluded),
    )
    const lines = []
    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        lines.push(node.data)
        return
      }
      if (
        node.nodeType !== Node.ELEMENT_NODE ||
        node.matches(
          'button,svg,script,style,template,textarea,nav,[role="button"],[hidden],[aria-hidden="true"],.sr-only,[inert]',
        )
      )
        return
      const style = getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden') return
      const block = node.matches('p,br,pre,div,li,tr,h1,h2,h3,h4,h5,h6,blockquote')
      if (block) lines.push('\n')
      if (node.matches('pre') && node.querySelector('code')) walk(node.querySelector('code'))
      else for (const child of node.childNodes) walk(child)
      if (block) lines.push('\n')
      if (node.matches('td,th')) lines.push(' | ')
    }
    for (const part of parts.length ? parts : [reply]) walk(part)
    return lines
      .join('')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  button.addEventListener('click', async (event) => {
    if (!event.isTrusted || !navigator.userActivation.isActive) return
    event.preventDefault()
    event.stopPropagation()
    const target = latest()
    if (!target || target.copy.nextElementSibling !== button) return refresh()
    const text = visibleText(target.reply)
    try {
      if (!text || text.length > 500000 || !(await chrome.runtime.sendMessage({ type: 'echo', text })))
        throw Error()
    } catch {
      button.textContent = 'Select text & right-click'
      setTimeout(() => {
        button.textContent = 'Echo it'
      }, 4000)
    }
  })
  let frame
  const observer = new MutationObserver(() => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        refresh()
      })
  })
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-busy', 'data-is-streaming', 'disabled', 'aria-label', 'data-testid'],
  })
  const disable = (message) => {
    if (message?.type !== 'disable' || message.origin !== location.origin + '/*') return
    observer.disconnect()
    cancelAnimationFrame(frame)
    button.remove()
    chrome.runtime.onMessage.removeListener(disable)
    delete globalThis.echoItInstalled
  }
  chrome.runtime.onMessage.addListener(disable)
  refresh()
})()
