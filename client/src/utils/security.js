const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'meta',
  'link',
  'base',
  'svg',
  'math',
  'noscript',
]);

const URL_ATTRIBUTES = new Set(['href', 'src', 'action', 'formaction', 'poster', 'cite', 'xlink:href']);
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i;

function stripControlChars(str = '') {
  return Array.from(String(str || ''))
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
}

export function isSafeUrl(rawUrl = '') {
  const cleaned = stripControlChars(rawUrl).replace(/\s+/g, '').toLowerCase();
  if (!cleaned) return false;
  if (cleaned.startsWith('#') || cleaned.startsWith('/')) return !cleaned.startsWith('//');
  if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) return true;
  if (cleaned.startsWith('mailto:') || cleaned.startsWith('tel:')) return true;
  if (cleaned.startsWith('blob:')) return true;
  if (SAFE_DATA_IMAGE_RE.test(cleaned)) return true;
  return false;
}

/**
 * Sanitizes HTML strings using an inert <template> document fragment before
 * injecting into contentEditable or previews to prevent Stored XSS.
 */
export function sanitizeRichHtml(rawHtml = '') {
  const html = String(rawHtml || '');
  if (!html) return '';
  if (typeof document === 'undefined') {
    return html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  }

  const template = document.createElement('template');
  template.innerHTML = html;

  const sanitizeNode = (node) => {
    const children = Array.from(node.childNodes || []);
    children.forEach((child) => {
      if (child.nodeType === 1) {
        const tag = child.tagName.toLowerCase();
        if (BLOCKED_TAGS.has(tag)) {
          child.remove();
          return;
        }

        const attrs = Array.from(child.attributes || []);
        attrs.forEach((attr) => {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on') || name === 'srcdoc' || name === 'style') {
            child.removeAttribute(attr.name);
            return;
          }
          if (URL_ATTRIBUTES.has(name) && !isSafeUrl(attr.value)) {
            child.removeAttribute(attr.name);
            return;
          }
          if (name === 'target' && attr.value === '_blank') {
            child.setAttribute('rel', 'noopener noreferrer');
          }
        });

        sanitizeNode(child);
      } else if (child.nodeType === 8) {
        child.remove();
      }
    });
  };

  sanitizeNode(template.content);
  return template.innerHTML;
}

export function extractSafeTextFromHtml(rawHtml = '') {
  if (typeof document === 'undefined') {
    return String(rawHtml || '').replace(/<[^>]*>/g, ' ').trim();
  }
  const template = document.createElement('template');
  template.innerHTML = sanitizeRichHtml(rawHtml);
  return (template.content.textContent || '').trim();
}

export function sanitizeFilename(name = '', fallback = 'untitled') {
  const cleaned = stripControlChars(name)
    .replace(/[/\\]+/g, '_')
    .replace(/\.{2,}/g, '.')
    .trim()
    .slice(0, 180);
  return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned : fallback;
}

function iteratedDigest(seed = '', rounds = 1200) {
  let hash = 2166136261;
  const input = `docucore-local-auth|${seed}`;
  for (let round = 0; round < rounds; round += 1) {
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i) + round;
      hash = Math.imul(hash, 16777619);
    }
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function createPasswordSalt() {
  let salt = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(2);
    crypto.getRandomValues(buffer);
    salt = Array.from(buffer, (n) => n.toString(16)).join('');
  } else {
    salt = `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
  }
  return salt.slice(0, 32);
}

// Local-only password hashing used by the in-browser demo accounts.
export function hashLocalPassword(password = '', salt = '') {
  return iteratedDigest(`${salt}:${String(password)}`);
}

export function verifyLocalPassword(password = '', salt = '', expectedHash = '') {
  if (!expectedHash) return false;
  return hashLocalPassword(password, salt) === String(expectedHash).toLowerCase();
}
