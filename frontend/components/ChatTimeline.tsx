'use client';

import ChatMessage, { ChatMessageData } from './ChatMessage';

interface ChatTimelineProps {
  messages: ChatMessageData[];
}

export default function ChatTimeline({ messages }: ChatTimelineProps) {
  return (
    <div className="flex flex-col">
      {messages.map((message, index) => (
        <ChatMessage key={index} message={message} />
      ))}
    </div>
  );
}
