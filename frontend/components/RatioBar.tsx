'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import AccountAvatar from './AccountAvatar';

interface RatioBarProps {
  ratio1?: number;
  ratio2?: number;
  answer?: number; // 1 = support user, 2 = support merchant
  uploaders?: UploaderAccount[];
}

export interface UploaderAccount {
  id: string;
  name: string;
}

export default function RatioBar({ ratio1, ratio2, answer, uploaders = [] }: RatioBarProps) {
  const { language } = useLanguage();
  const hasRatio = typeof ratio1 === 'number' && typeof ratio2 === 'number' &&
    ratio1 >= 0 && ratio2 >= 0 && ratio1 + ratio2 > 0;
  const zh = language === 'zh';
  const sides = [zh ? '适合展示' : 'Support user', zh ? '不适合展示' : 'Support merchant'];
  const share = hasRatio ? 100 * ratio1 / (ratio1 + ratio2) : 0;

  return (
    <div className="vote" data-winner={answer}>
      {hasRatio && (
        <div className="vote-track" aria-hidden="true">
          <div className="vote-fill" style={{ width: share + '%' }} />
          <div className="vote-fill" style={{ width: (100 - share) + '%' }} />
          <span>{Math.round(ratio1)}%</span>
          <span>{Math.round(ratio2)}%</span>
        </div>
      )}
      <div className="vote-labels">
        {sides.map((label, i) => (
          <span key={label}>
            {label}
            {hasRatio && <span className="sr-only"> {Math.round(i === 0 ? ratio1 : ratio2)}%</span>}
            {answer === i + 1 && <span className="sr-only">{zh ? '，获胜' : ', winner'}</span>}
          </span>
        ))}
      </div>

      {uploaders.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
          <span>{language === 'zh' ? '上传者：' : 'Uploaders:'}</span>
          {uploaders.map((uploader) => (
            <span key={uploader.id} className="inline-flex items-center gap-1.5">
              <AccountAvatar
                accountId={uploader.id}
                username={uploader.name}
                sizeClassName="w-6 h-6"
              />
              <span className="font-medium text-gray-800 dark:text-gray-200">
                {uploader.name || (language === 'zh' ? '未知用户' : 'Unknown user')}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
