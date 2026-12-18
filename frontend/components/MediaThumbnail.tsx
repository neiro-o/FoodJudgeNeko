'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { mediaAPI, type ProblemCommentAudio } from '@/lib/api';
import { requiresProxy } from '@/lib/media';
import Icon from './Icon';

interface Props {
  src: string;
  alt: string;
  className: string;
  onOpen: (src: string) => void;
}

// Lazy-loading the img alone wouldn't defer the API request for a signed URL.
function useVisibleMedia(target: RefObject<HTMLElement>, src: string, type: 'image' | 'audio' | 'thumbnail') {
  const [resolved, setResolved] = useState<{ src: string; url: string }>();
  useEffect(() => {
    if (type !== 'thumbnail' && !requiresProxy(src)) return;
    let active = true;
    const resolve = () => {
      if (!requiresProxy(src)) {
        setResolved({ src, url: src });
        return;
      }
      const getUrl = type === 'thumbnail' ? mediaAPI.getThumbnailUrl
        : type === 'audio' ? mediaAPI.getAudioUrl : mediaAPI.getImageUrl;
      getUrl(src).catch(() => type === 'thumbnail' ? '' : src).then(url => { if (active) setResolved({ src, url }); });
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer?.disconnect();
        resolve();
      }
    }, { rootMargin: '200px' });
    if (observer && target.current) observer.observe(target.current);
    else resolve();
    return () => { active = false; observer?.disconnect(); };
  }, [src, type, target]);
  if (type !== 'thumbnail' && !requiresProxy(src)) return src;
  return resolved?.src === src ? resolved.url : undefined;
}

export default function MediaThumbnail({ src, alt, className, onOpen }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const url = useVisibleMedia(button, src, 'image');
  if (!src) return null;
  return (
    <button type="button" ref={button} className={className + ' block overflow-hidden bg-[var(--soft)]'}
      onClick={() => onOpen(url || src)} aria-label={alt}>
      {url && <img data-content-media loading="lazy" src={url} alt={alt} className="w-full h-full [object-fit:inherit]" />}
    </button>
  );
}

// The preview is always disposable. Opening uses the original URL, including
// for video posters and after thumbnail generation has failed.
export function ChatThumbnail({ src, alt, video, onOpen }: Omit<Props, 'className'> & { video: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const url = useVisibleMedia(button, src, 'thumbnail');
  const [failed, setFailed] = useState(false);
  const directVideo = video && !requiresProxy(src);
  return (
    <button ref={button} type="button" className="chat-tile" onClick={() => onOpen(src)} aria-label={alt} title={alt}>
      {failed || url === '' ? <span className="chat-fallback"><Icon name={video ? 'video' : 'image'} />{alt}</span>
        : url && (directVideo
          ? <video muted playsInline preload="metadata" src={url.split('#')[0] + '#t=0.1'} onError={() => setFailed(true)} aria-hidden="true" />
          : <img src={url} alt="" decoding="async" onError={() => setFailed(true)} />)}
      {video && !failed && url && <span className="chat-play"><Icon name="play" size={16} /></span>}
    </button>
  );
}

function CommentAudio({ audio }: { audio: ProblemCommentAudio }) {
  const player = useRef<HTMLAudioElement>(null);
  const url = useVisibleMedia(player, audio.url, 'audio');
  const seconds = Math.max(0, Math.round(audio.duration || 0));
  return (
    <div className="max-w-md my-2">
      <div className="flex items-center gap-2">
        <audio ref={player} controls preload="none" src={url} className="min-w-0 flex-1 h-8" />
        <span className="text-xs muted">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>
      {audio.audioText && <p className="text-xs muted mt-1">{audio.audioText}</p>}
    </div>
  );
}

interface CommentMediaProps {
  name: string;
  images?: string[];
  audios?: ProblemCommentAudio[];
  onOpen: (src: string) => void;
}

export function CommentMedia({ name, images, audios, onOpen }: CommentMediaProps) {
  return (
    <>
      {audios?.map((audio, i) => <CommentAudio key={audio.url + i} audio={audio} />)}
      {!!images?.length && <div className="flex flex-wrap gap-2 my-2">
        {images.map((src, i) => <MediaThumbnail key={src + i} src={src} alt={name + ' · ' + (i + 1)}
          className="w-16 h-16 object-cover rounded hover:opacity-80" onOpen={onOpen} />)}
      </div>}
    </>
  );
}
