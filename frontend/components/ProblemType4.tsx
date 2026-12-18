'use client';

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import ChatTimeline from './ChatTimeline';
import ImageModal from './ImageModal';
import RatioBar, { type UploaderAccount } from './RatioBar';
import MediaThumbnail from './MediaThumbnail';

interface Appeal {
  role: string;
  timestamp: number;
  content: string;
  pics?: string[];
}

interface OrderInfoRaw {
  productImageUrl?: string;
  productName?: string;
  orderPrice?: number;
  [key: string]: any;
}

interface OrderInfo {
  raw?: OrderInfoRaw;
  processed?: any;
}

interface ProblemType4Props {
  appeals?: Appeal[];
  orderInfo?: OrderInfo;
  others?: string;
  ratio1?: number;
  ratio2?: number;
  answer?: number;
  uploaders?: UploaderAccount[];
}

export default function ProblemType4({
  appeals = [],
  orderInfo,
  others,
  ratio1,
  ratio2,
  answer,
  uploaders,
}: ProblemType4Props) {
  const { language } = useLanguage();
  const [modalImage, setModalImage] = useState<string | null>(null);

  // Check if order info should be shown (only if productName AND orderPrice exist)
  const showOrderInfo = orderInfo?.raw?.productName && orderInfo?.raw?.orderPrice !== undefined;
  
  const productImageUrl = orderInfo?.raw?.productImageUrl;

  const problemTitle = language === 'zh' ? '题目' : 'Problem';
  const problemDescription = language === 'zh' ? '线下服务退款申诉' : 'Offline Service Refund Appeal';
  const ordersTitle = language === 'zh' ? '订单信息' : 'Orders';
  const noteTitle = language === 'zh' ? '备注' : 'Note';

  return (
    <div>
      {/* Problem Section */}
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{problemTitle}</h2>
      <RatioBar ratio1={ratio1} ratio2={ratio2} answer={answer} uploaders={uploaders} />
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{problemDescription}</h3>

      {/* Order Info Section */}
      {showOrderInfo && (
        <div className="mb-6">
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-3">{ordersTitle}</h3>
          <div className="flex gap-4">
            {/* Product Image */}
            {productImageUrl && (
              <div className="flex-shrink-0">
                <MediaThumbnail src={productImageUrl} alt={orderInfo?.raw?.productName || 'Product'}
                    className="w-20 h-20 object-cover rounded cursor-pointer hover:opacity-80 transition"
                    onOpen={setModalImage} />
              </div>
            )}
            
            {/* Product Info */}
            <div className="flex-1 min-w-0">
              {/* Product Name */}
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 break-words">
                {orderInfo?.raw?.productName}
              </p>
              
              {/* Price */}
              <p className="text-sm text-orange-600 font-medium mt-1">
                ¥{orderInfo?.raw?.orderPrice}
              </p>
            </div>
          </div>
          
          {/* Others as Note */}
          {others && (
            <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                <span className="font-medium">{noteTitle}: </span>
                <span className="text-gray-600 dark:text-gray-300">{others}</span>
              </p>
            </div>
          )}
        </div>
      )}

      {/* Appeals Section */}
      {appeals.length > 0 && (
        <div className="mb-6">
          <ChatTimeline messages={appeals} />
        </div>
      )}

      {/* Image Modal */}
      <ImageModal
        imageUrl={modalImage || ''}
        isOpen={!!modalImage}
        onClose={() => setModalImage(null)}
      />
    </div>
  );
}
