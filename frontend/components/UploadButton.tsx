'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import Icon from './Icon';

const Upload = dynamic(() => import('./Upload'), { ssr: false });

export default function UploadButton() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const zh = useLanguage().language === 'zh';
  const label = zh ? '上传题目' : 'Upload problems';

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div className="upload-corner">
      <button type="button" className="upload-fab" aria-expanded={open} aria-haspopup="dialog"
        aria-label={label} title={label} ref={trigger} onClick={() => setOpen(!open)}>
        <Icon name="plus" size={28} />
      </button>
      {open && <Upload onClose={close} />}
    </div>
  );
}
