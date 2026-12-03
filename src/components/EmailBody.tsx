import { useMemo } from 'react';
import type { ReactNode } from 'react';

interface EmailBodyProps { text: string; html?: string | null; }
const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const SAFE_CSS = new Set(['color','background-color','font','font-family','font-size','font-weight','font-style','text-align','text-decoration','line-height','letter-spacing','padding','padding-top','padding-right','padding-bottom','padding-left','margin','margin-top','margin-right','margin-bottom','margin-left','border','border-color','border-width','border-style','border-radius','width','max-width','min-width','height','max-height','min-height','display','vertical-align','white-space','word-break','overflow-wrap','list-style','list-style-type','border-collapse','border-spacing']);

function safeUrl(value: string, image = false): string | null {
  const raw = value.trim();
  if (image && /^data:image\/(?:png|gif|jpe?g|webp|avif);base64,/i.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol === 'https:' || url.protocol === 'http:' || (!image && ['mailto:', 'tel:'].includes(url.protocol))) return url.href;
  } catch { return null; }
  return null;
}

function cleanInlineStyle(input: string): string {
  return input.split(';').map((declaration) => {
    const separator = declaration.indexOf(':');
    if (separator < 1) return '';
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if (!SAFE_CSS.has(property) || value.length > 500 || /(url\s*\(|expression|javascript:|@import|behavior:|-moz-binding|position\s*:|z-index\s*:|pointer-events\s*:)/i.test(value)) return '';
    return property + ':' + value;
  }).filter(Boolean).join(';');
}

function sanitizeHtml(input: string): string {
  if (typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(input, 'text/html');
  doc.querySelectorAll('script, style, iframe, frame, frameset, object, embed, form, input, textarea, select, option, base, meta, link, svg, math, video, audio').forEach((node) => node.remove());
  const allowed = new Set(['A','ABBR','B','BLOCKQUOTE','BR','BUTTON','CAPTION','CENTER','CODE','DD','DEL','DIV','DL','DT','EM','FONT','H1','H2','H3','H4','HR','I','IMG','LI','OL','P','PRE','S','SMALL','SPAN','STRONG','SUB','SUP','TABLE','TBODY','TD','TH','THEAD','TR','U','UL']);
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
  const nodes: Element[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Element);
  for (const el of nodes) {
    if (!allowed.has(el.tagName)) { el.replaceWith(...Array.from(el.childNodes)); continue; }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || ['srcset','formaction','action','xmlns','id','name'].includes(name)) { el.removeAttribute(attr.name); continue; }
      if (name === 'href') {
        const value = safeUrl(attr.value);
        if (!value || el.tagName !== 'A') el.removeAttribute(attr.name);
        else el.setAttribute('href', value);
      } else if (name === 'src') {
        const value = safeUrl(attr.value, true);
        if (!value || el.tagName !== 'IMG') el.removeAttribute(attr.name);
        else { el.setAttribute('src', value); el.setAttribute('loading', 'lazy'); el.setAttribute('referrerpolicy', 'no-referrer'); }
      } else if (name === 'style') {
        const value = cleanInlineStyle(attr.value);
        if (value) el.setAttribute('style', value); else el.removeAttribute('style');
      } else if (!['alt','title','width','height','align','valign','colspan','rowspan','border','cellpadding','cellspacing','bgcolor','color','face','size','dir','lang','role'].includes(name)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'A' && el.hasAttribute('href')) {
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer nofollow');
    }
  }
  return doc.body.innerHTML;
}

function linkify(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let index = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const raw = match[0], position = match.index ?? 0;
    const urlText = raw.replace(/[.,!?;:)\]]+$/, '');
    const suffix = raw.slice(urlText.length);
    const href = safeUrl(urlText);
    if (!href) continue;
    if (position > cursor) nodes.push(text.slice(cursor, position));
    nodes.push(<a key={index++} href={href} target="_blank" rel="noopener noreferrer nofollow">{urlText}</a>);
    if (suffix) nodes.push(suffix);
    cursor = position + raw.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

export default function EmailBody({ text, html }: EmailBodyProps) {
  const safeHtml = useMemo(() => (html ? sanitizeHtml(html) : ''), [html]);
  if (safeHtml) return <div className="message-body email-html-body" dangerouslySetInnerHTML={{ __html: safeHtml }} />;
  return <div className="message-body">{linkify(text || '(mensagem sem texto)')}</div>;
}
