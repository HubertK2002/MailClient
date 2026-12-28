const allowed = 'b,strong,i,em,u,s,strike,div,p,ul,ol,li,br,h1,h2,h3,h4,h5,h6,blockquote,pre,code,sub,sup,hr'

function safeLink(value: string | null) {
  if (!value) return null
  const url = URL.parse(value)
  if (!url || !['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol)) return null
  return url.href.replaceAll(' ', '%20')
}

// Parse in an inert template so clipboard resources never load in the editor.
export function messageHtml(html: string) {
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
  return template.innerHTML
}
