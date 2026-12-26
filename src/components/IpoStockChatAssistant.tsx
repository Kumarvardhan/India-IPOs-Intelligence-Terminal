import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquareText,
  X,
  Send,
  RotateCcw,
  Sparkles,
  HelpCircle,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
}

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-1',
  role: 'model',
  content:
    'Welcome to the **India IPOs Intelligence Terminal Desk**! Ask me any generic or specific question without needing to select an IPO first:\n• **IPO Concepts & Strategy**: Fresh Issue vs. OFS, verified GMP, QIB/sNII/Retail quotas, Allotment lottery, or Listing Day Zero-Loss exits.\n• **Specific Mainboard & SME IPOs**: Ask about any currently Open, Allotment, Listed, or Upcoming IPO synced from **NSE Demat** & verified GMP feeds.\n• **NSE & BSE Stocks**: Live share prices, P/E valuation, demergers (**NSE: TMPV**, **NSE: HEROMOTOCO**, **NSE: COALINDIA**), or any Indian stock.\n• **App Support**: How to use any tab, filter, or calculator in India IPOs Intelligence Terminal.',
  timestamp: 'Live Desk',
};

const QUICK_PROMPTS = [
  'What is the difference between Fresh Issue and OFS?',
  'Which Open IPOs are live in NSE Demat today?',
  'Explain Parent Shareholder Quota & NSE: TMPV stock',
  'How does the Listing Day zero-loss strategy work?',
];

export const IpoStockChatAssistant: React.FC = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    const nowTime = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowTime,
    };

    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    setInputText('');
    setIsSending(true);

    try {
      const apiMessages = updatedHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
        }),
      });

      const data = await res.json();
      const replyContent =
        data?.reply ||
        data?.error ||
        'I specialize exclusively in the India IPOs Intelligence Terminal, primary market IPO intelligence (Mainboard & SME), and NSE/BSE stock analysis. Could you please ask a question related to IPOs, stocks, or how to use this application?';

      const modelMsg: ChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        content: replyContent,
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setMessages((prev) => [...prev, modelMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          content:
            'Unable to reach the India IPOs Intelligence Terminal Desk server right now. Please try your IPO or stock question again in a moment.',
          timestamp: nowTime,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleResetChat = () => {
    setMessages([INITIAL_WELCOME_MESSAGE]);
  };

  // Lightweight formatter for bold segments (**text**) and line breaks
  const renderFormattedContent = (raw: string) => {
    return raw.split('\n').map((line, lineIdx) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5 leading-relaxed' : 'leading-relaxed'}>
          {parts.map((part, partIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={partIdx} className="font-semibold text-white">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            return <span key={partIdx}>{part}</span>;
          })}
        </p>
      );
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Chat Window Panel */}
      {isOpen && (
        <div className="mb-3 flex h-[540px] w-[350px] sm:w-[420px] flex-col overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-2xl">
          {/* Header — No pre-selected IPO prerequisite */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold tracking-tight text-white">
                  IPO, Stock & App Support Desk
                </h3>
                <p className="font-mono text-[10px] text-emerald-400">
                  All Indian IPOs · NSE/BSE Stocks · App Guide
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetChat}
                title="Clear conversation"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-950/60 text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-lg px-3 py-2.5 ${
                    msg.role === 'user'
                      ? 'bg-emerald-500 text-slate-950 font-medium'
                      : 'border border-slate-800 bg-slate-900 text-slate-200'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="leading-relaxed">{msg.content}</p>
                  ) : (
                    renderFormattedContent(msg.content)
                  )}
                </div>
                <span className="mt-1 font-mono text-[10px] text-slate-500">
                  {msg.role === 'user' ? 'You' : 'IPO Intelligence Desk'} · {msg.timestamp}
                </span>
              </div>
            ))}

            {isSending && (
              <div className="flex items-start">
                <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-400 font-mono">
                  Analyzing your question...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Starter Prompts */}
          <div className="border-t border-slate-800/80 bg-slate-900 px-3 py-2">
            <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-1.5">
              <HelpCircle className="h-3 w-3 text-emerald-400" />
              <span>Quick Questions (Generic, IPOs & Stocks):</span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {QUICK_PROMPTS.map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isSending}
                  onClick={() => sendMessage(promptText)}
                  className="rounded-md border border-slate-700/80 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-white whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                >
                  {promptText}
                </button>
              ))}
            </div>
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(inputText);
            }}
            className="flex items-center gap-2 border-t border-slate-800 bg-slate-950 p-3"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask any generic IPO, stock, or app question..."
              className="flex-1 rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isSending}
              className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors disabled:opacity-40 shrink-0"
              title="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Bottom-Right Chatbot Symbol / Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open IPO and Stock Support Chatbot"
        className="flex items-center gap-2.5 rounded-lg border border-emerald-400/40 bg-emerald-500 px-4 py-3 text-xs font-bold text-slate-950 shadow-lg hover:bg-emerald-400 transition-all cursor-pointer"
      >
        <MessageSquareText className="h-4 w-4 shrink-0" />
        <span>{isOpen ? 'Close Desk Chat' : 'Ask IPO & Stock Desk'}</span>
      </button>
    </div>
  );
};
