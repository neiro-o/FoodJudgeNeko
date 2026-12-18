'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import ChatTimeline from './ChatTimeline';
import RatioBar, { type UploaderAccount } from './RatioBar';

interface Reply {
  role: string;
  timestamp: number;
  content: string;
}

interface Appeal {
  role: string;
  timestamp: number;
  content: string;
  pics?: string[];
}

interface ProblemType2Props {
  userReview: string;
  reviewPics?: string[];
  timestamp: number;
  replies?: Reply[];
  appeals?: Appeal[];
  others?: string;
  ratio1?: number;
  ratio2?: number;
  answer?: number;
  uploaders?: UploaderAccount[];
}

export default function ProblemType2({
  userReview,
  reviewPics,
  timestamp,
  replies = [],
  appeals = [],
  others,
  ratio1,
  ratio2,
  answer,
  uploaders,
}: ProblemType2Props) {
  const { language } = useLanguage();

  const problemTitle = language === 'zh' ? '题目' : 'Problem';
  const problemDescription = language === 'zh' ? '堂食评价纠纷' : 'Dining Review Disputes';
  const appealsTitle = language === 'zh' ? '商家申诉' : 'Appeals';
  const othersTitle = language === 'zh' ? '其他信息' : 'Other Info';

  return (
    <div>
      {/* Problem Section */}
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{problemTitle}</h2>
      <RatioBar ratio1={ratio1} ratio2={ratio2} answer={answer} uploaders={uploaders} />
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{problemDescription}</h3>
      <div className="mb-6">
        <ChatTimeline messages={[{ role: 'user', timestamp, content: userReview, pics: reviewPics }, ...replies]} />
      </div>

      {/* Appeals Section */}
      {appeals.length > 0 && (
        <>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{appealsTitle}</h3>
          <div className="mb-6">
            <ChatTimeline messages={appeals} />
          </div>
        </>
      )}

      {/* Others Section */}
      {others && (
        <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">{othersTitle}</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{others}</p>
        </div>
      )}
    </div>
  );
}
