'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

function maskEmail(email: string) {
  const at = email.lastIndexOf('@');
  if (at < 1) return '';
  const visible = Math.min(2, Math.floor((at - 1) / 2));
  return email.slice(0, visible) + '***' + email.slice(at - visible);
}

function tile(name: string, email: string, dark: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.translate(300, 180);
  ctx.rotate(-Math.PI / 8);
  ctx.font = '24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  // A faint counterstroke keeps the text legible over maps and photos.
  ctx.lineWidth = 2;
  ctx.strokeStyle = dark ? '#0000000c' : '#ffffff11';
  ctx.fillStyle = dark ? '#ffffff11' : '#2420130c';
  const label = [name, maskEmail(email)].filter(Boolean).join('  ·  ');
  ctx.strokeText(label, 0, 0, 520);
  ctx.fillText(label, 0, 0, 520);
  return canvas.toDataURL();
}

export default function Watermark() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const path = usePathname();
  const protectedPage = /^\/(problems|user_stats|user|points|stats|locator)(\/|$)/.test(path);

  useEffect(() => {
    if (!user || !protectedPage) return;
    const layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;user-select:none;z-index:2147483647;background-size:300px 180px';
    layer.style.backgroundImage = 'url(' + tile(user.username, user.email || '', isDark) + ')';
    const original = layer.style.cssText;
    const mount = () => {
      observer.disconnect();
      const host = document.fullscreenElement || document.body;
      layer.style.cssText = original;
      layer.removeAttribute('hidden');
      layer.removeAttribute('class');
      if (layer.parentNode !== host) host.appendChild(layer);
      observer.observe(host, { childList: true });
      observer.observe(layer, { attributes: true });
    };
    const observer = new MutationObserver(records => {
      if (layer.parentNode !== (document.fullscreenElement || document.body) || records.some(record => record.target === layer)) mount();
    });
    mount();
    document.addEventListener('fullscreenchange', mount);
    return () => {
      observer.disconnect();
      document.removeEventListener('fullscreenchange', mount);
      layer.remove();
    };
  }, [user, isDark, protectedPage]);
  return null;
}
