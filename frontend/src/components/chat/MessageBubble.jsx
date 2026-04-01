import React from 'react';
import { HeartPulse, User } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const MessageBubble = ({ message, isAI }) => {
  return (
    <div className={`flex w-full mb-6 ${isAI ? 'justify-start' : 'justify-end'}`}>
      <div className={`flex items-start max-w-[90%] md:max-w-[80%] gap-3 md:gap-4 ${isAI ? 'flex-row' : 'flex-row-reverse'}`}>
        
        {/* Avatar */}
        <div className="flex-shrink-0 mt-1">
          {isAI ? (
            <div className="w-8 h-8 rounded-full bg-accent-primary/20 flex items-center justify-center text-accent-primary ring-2 ring-accent-primary/50 shadow-glow">
               <HeartPulse size={18} />
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 ring-2 ring-blue-500/50">
               <User size={18} />
            </div>
          )}
        </div>

        {/* Message Content */}
        <div className={`
          p-4 rounded-2xl text-sm md:text-base leading-relaxed break-words
          ${isAI 
            ? 'bg-bg-tertiary text-text-primary rounded-tl-sm border border-white/5' 
            : 'bg-accent-primary text-bg-primary font-medium rounded-tr-sm shadow-glow'
          }
        `}>
           {isAI ? (
             <div className="markdown-prose prose-invert prose-sm">
                <ReactMarkdown>{message.content}</ReactMarkdown>
             </div>
           ) : (
             message.content
           )}
        </div>

      </div>
    </div>
  );
};

export default MessageBubble;
