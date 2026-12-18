'use client';

import { useParams } from 'next/navigation';
import { useDisplayMode } from '@/contexts/DisplayModeContext';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import ImageModal from './ImageModal';
import { ChatThumbnail } from './MediaThumbnail';
import { isVideoUrl } from '@/lib/media';
import Icon from './Icon';

export interface ChatMessageData {
  role: 'user' | 'merchant' | string; // string for 'others_{id}'
  timestamp: number;
  content: string;
  pics?: string[];
}

export default function ChatMessage({ message }: { message: ChatMessageData }) {
  const { mongo_id } = useParams();
  const { ready, isEnergySaving } = useDisplayMode();
  const row = message.role === 'user' ? 0 : message.role === 'merchant' ? 1 : 2;
  // Use the problem and role (including the bystander's ID) across all timelines.
  const key = String(mongo_id) + message.role;
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const { language } = useLanguage();
  const zh = language === 'zh';
  const name = row === 0 ? (zh ? '用户' : 'User') : row === 1 ? (zh ? '商家' : 'Merchant')
    : (zh ? '路人' : 'Bystander ') + message.role.replace(/^others_/, '');
  const [modalImage, setModalImage] = useState<string | null>(null);

  // Determine if message is on the right (merchant)
  const isRight = message.role === 'merchant';
  
  // Format timestamp
  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp * 1000);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
  };

  return (
    <>
      <div className={`flex gap-3 mb-4 ${isRight ? 'flex-row-reverse' : 'flex-row'}`}>
        <span className="chat-avatar" aria-hidden="true"
          style={{ backgroundPosition: `${(hash % 3) * 50}% ${row * 50}%` }} />

        {/* Message content */}
        <div className={`flex flex-col ${isRight ? 'items-end' : 'items-start'} min-w-0 max-w-[78%]`}>
          {/* Name and time */}
          <div className={`text-xs text-[var(--brand-muted)] mb-1 ${isRight ? 'text-right' : 'text-left'}`}>
            {name} ({formatTime(message.timestamp)})
          </div>

          {/* Message bubble */}
          <div
            className={`max-w-full min-w-0 px-4 py-2.5 text-[15px] leading-relaxed rounded-xl text-gray-900 dark:text-gray-100 ${
              message.role === 'merchant'
                ? 'rounded-tr-none'
                : 'rounded-tl-none'
            }`}
            style={{ backgroundColor: row === 0 ? 'var(--orange-bg)' : row === 1 ? 'var(--blue-bg)' : 'var(--green-bg)' }}
          >
            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.content}</p>
            
            {ready && !!message.pics?.length && (
              <div className="chat-attachments">
                {message.pics.map((src, index) => {
                  if (!src) return null;
                  const video = isVideoUrl(src);
                  const type = video ? (zh ? '视频' : 'Video ') : (zh ? '图片' : 'Image ');
                  const label = type + (index + 1);
                  const key = src + index;
                  return isEnergySaving ? (
                    <button type="button" className="chat-file" key={key} onClick={() => setModalImage(src)}>
                      <Icon name={video ? 'video' : 'image'} size={15} />{label}
                    </button>
                  ) : <ChatThumbnail key={key} src={src} video={video} alt={label} onOpen={setModalImage} />;
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {modalImage && <ImageModal imageUrl={modalImage} isOpen onClose={() => setModalImage(null)} />}
    </>
  );
}
