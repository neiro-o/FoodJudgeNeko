export function requiresProxy(src: string) {
  try {
    return /(^|\.)(meituan\.com|meituan\.net|sankuai\.com)$/i.test(new URL(src).hostname);
  } catch {
    return false;
  }
}

export function isVideoUrl(src: string) {
  if (/^data:video\//i.test(src)) return true;
  try {
    const path = new URL(src, 'https://local.invalid').pathname;
    return /\.(mp4|m4v|m3u8|webm|mov|avi|mkv|flv)(?:$|@)/i.test(path) || /\/media\/video$/.test(path);
  } catch {
    return false;
  }
}
