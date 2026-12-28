const allowed = 'b,strong,i,em,u,s,strike,div,p,ul,ol,li,br,h1,h2,h3,h4,h5,h6,blockquote,pre,code,sub,sup,hr'

function safeLink(value: string | null) {
  if (!value) return null
  const url = URL.parse(value)
  if (!url || !['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol)) return null
  return url.href.replaceAll(' ', '%20')
}

// Parse in an inert template so clipboard resources never load in the editor.
export function messageHtml(html: string, { outgoing = false } = {}) {
  const template = document.createElement('template')
  template.innerHTML = html
  const root = template.content
  const comments = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT)
  const removed: Node[] = []
  while (comments.nextNode()) removed.push(comments.currentNode)
  for (const comment of removed) comment.parentNode?.removeChild(comment)
  root.querySelectorAll('script,style,svg,math,iframe,object,template,noscript').forEach(node => node.remove())

  for (const node of Array.from(root.querySelectorAll('*')).reverse()) {
    if (!(node instanceof HTMLElement)) {
      node.remove()
      continue
    }
    const href = node.localName === 'a' && safeLink(node.getAttribute('href'))
    // Google Docs and other editors often encode emphasis in inline styles.
    const { fontWeight, fontStyle, textDecoration, textDecorationLine } = node.style
    const decoration = textDecorationLine || textDecoration
    const wrap = (tag: string) => {
      const element = document.createElement(tag)
      element.append(...node.childNodes)
      node.append(element)
    }
    if (node.childNodes.length && !node.matches('ol,ul')) {
      if (fontWeight === 'bold' || Number(fontWeight) >= 600) wrap('strong')
      if (fontStyle === 'italic') wrap('em')
      if (decoration.includes('underline')) wrap('u')
      if (decoration.includes('line-through')) wrap('s')
    }
    const normalWeight = node.matches('b,strong') && fontWeight === 'normal'
    if (normalWeight || (!href && !node.matches(allowed))) {
      node.replaceWith(...node.childNodes)
      continue
    }
    for (const name of node.getAttributeNames()) node.removeAttribute(name)
    if (href) node.setAttribute('href', href)
  }
  if (outgoing) preserveSpacing(root)
  return template.innerHTML
}

// Mail readers do not inherit the editor's white-space: pre-wrap.
function preserveSpacing(root: DocumentFragment) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  while (walker.nextNode()) texts.push(walker.currentNode as Text)
  for (const text of texts) {
    if (text.parentElement?.closest('pre')) continue
    const lines = text.data.split('\n')
    const fragment = document.createDocumentFragment()
    for (const [index, line] of lines.entries()) {
      if (index) fragment.append(document.createElement('br'))
      // Keep ordinary word boundaries available for wrapping.
      fragment.append(line.replaceAll('\t', '    ').replace(/  +/g, (spaces, offset) => {
        if (offset === 0 || offset + spaces.length === line.length) {
          return '\u00a0'.repeat(spaces.length)
        }
        return '\u00a0'.repeat(spaces.length - 1) + ' '
      }))
    }
    text.replaceWith(fragment)
  }

  for (const block of root.querySelectorAll('div,p')) {
    if (!block.textContent && !block.querySelector('div,p,ul,ol,hr,pre,blockquote,h1,h2,h3,h4,h5,h6')
      && block.querySelectorAll('br').length <= 1) {
      block.textContent = '\u00a0'
    }
  }
}
