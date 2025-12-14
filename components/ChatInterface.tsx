import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Loader2, Volume2, StopCircle, User } from 'lucide-react';
import { streamChatResponse, generateSpeech } from '../services/geminiService';
import { playPcmData, AudioController } from '../utils/audio';
import { ChatMessage } from '../types';

// Simple Markdown Parser Component
const MarkdownText: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');
  const renderedElements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];

  const parseBold = (str: string) => {
    const parts = str.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index} className="text-saffron-600 dark:text-saffron-400 font-bold">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
      listItems.push(
        <li key={`li-${index}`} className="ml-4 mb-1">
          {parseBold(trimmed.substring(2))}
        </li>
      );
    } else {
      if (listItems.length > 0) {
        renderedElements.push(<ul key={`ul-${index}`} className="list-disc mb-3 space-y-1">{listItems}</ul>);
        listItems = [];
      }
      if (trimmed) {
        renderedElements.push(
           <p key={`p-${index}`} className="mb-3 leading-relaxed last:mb-0">
             {parseBold(line)}
           </p>
        );
      }
    }
  });

  if (listItems.length > 0) {
    renderedElements.push(<ul key="ul-end" className="list-disc mb-3 space-y-1">{listItems}</ul>);
  }

  return <div className="font-sans text-[0.95rem] md:text-base">{renderedElements}</div>;
};

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      content: "Namaste. I am here to guide you. Ask me about your duty, your sorrows, or your search for peace.",
      timestamp: Date.now()
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const audioCache = useRef<Map<string, string>>(new Map());
  const currentAudioController = useRef<AudioController | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
      return () => {
          if (currentAudioController.current) {
              currentAudioController.current.stop();
          }
      }
  }, []);

  const handleSend = async () => {
    if (!input.trim() || isTyping) return;

    if (currentAudioController.current) {
        currentAudioController.current.stop();
        setPlayingAudioId(null);
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));

      const stream = await streamChatResponse(history, userMsg.content);
      
      const botMsgId = (Date.now() + 1).toString();
      setMessages(prev => [...prev, {
        id: botMsgId,
        role: 'model',
        content: '',
        timestamp: Date.now(),
        isLoading: true
      }]);

      let fullResponse = '';
      
      for await (const chunk of stream) {
        const text = chunk.text;
        
        if (text) {
          fullResponse += text;
          setMessages(prev => prev.map(m => 
            m.id === botMsgId 
              ? { ...m, content: fullResponse, isLoading: false }
              : m
          ));
        }
      }

    } catch (error: any) {
      if (error.message === "QUOTA_EXCEEDED") {
          setMessages(prev => [...prev, {
            id: Date.now().toString(),
            role: 'model',
            content: "I apologize, but my divine connection is momentarily overwhelming. Please try again later (Daily Quota Exceeded).",
            timestamp: Date.now()
          }]);
      } else {
          console.error("Chat error", error);
          setMessages(prev => [...prev, {
            id: Date.now().toString(),
            role: 'model',
            content: "I apologize, but I am unable to connect at this moment. Please check your connection.",
            timestamp: Date.now()
          }]);
      }
    } finally {
      setIsTyping(false);
    }
  };

  const handlePlayTTS = async (text: string, id: string) => {
    if (playingAudioId === id && currentAudioController.current) {
        currentAudioController.current.stop();
        setPlayingAudioId(null);
        currentAudioController.current = null;
        return;
    }

    if (currentAudioController.current) {
        currentAudioController.current.stop();
    }

    setPlayingAudioId(id);

    try {
        let base64 = audioCache.current.get(id);
        
        if (!base64) {
            const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
            base64 = await generateSpeech(cleanText.slice(0, 400));
            if (base64) {
                audioCache.current.set(id, base64);
            }
        }

        if (base64) {
            const controller = playPcmData(base64);
            currentAudioController.current = controller;
            await controller.completed;
            
            if (currentAudioController.current === controller) {
                 setPlayingAudioId(null);
                 currentAudioController.current = null;
            }
        } else {
             setPlayingAudioId(null);
        }

    } catch (e: any) {
        setPlayingAudioId(null);
        if (e.message === "QUOTA_EXCEEDED") {
             alert("Daily voice limit reached. Please try again later.");
        } else {
             console.error("Audio Playback Error", e);
        }
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-5xl mx-auto bg-white/50 dark:bg-deep-900/50 backdrop-blur-sm shadow-2xl rounded-none md:rounded-2xl overflow-hidden my-0 md:my-6 border border-ink-500/10 dark:border-deep-800 animate-in slide-in-from-bottom-4 duration-500 relative transition-colors">
      
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
         <div className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] bg-[radial-gradient(circle_at_center,_rgba(255,160,0,0.05),_transparent)] opacity-50 animate-spin-slow"></div>
      </div>

      <div className="bg-paper-100/90 dark:bg-deep-900/80 backdrop-blur-md p-4 md:p-6 border-b border-ink-500/10 dark:border-deep-700 flex items-center justify-between relative overflow-hidden z-10 transition-colors">
        <div className="flex items-center space-x-4 relative z-10">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-gradient-to-br from-saffron-500 to-saffron-700 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(255,160,0,0.5)] text-white border border-saffron-400/50">
                <Sparkles className="w-5 h-5 md:w-6 md:h-6 animate-pulse" />
            </div>
            <div>
                <h2 className="font-epic font-bold text-lg md:text-xl text-ink-900 dark:text-saffron-100">Ask Krishna</h2>
                <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]"></span>
                    <p className="text-xs md:text-sm text-ink-500 dark:text-gray-400">Online • Divine Connection</p>
                </div>
            </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 scrollbar-thin scrollbar-thumb-ink-300 dark:scrollbar-thumb-deep-700 scrollbar-track-transparent relative z-10">
        {messages.map((msg, index) => (
          <div
            key={msg.id}
            className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 fade-in duration-500`}
            style={{ animationDelay: `${index * 50}ms` }}
          >
            {msg.role === 'model' && (
                <div className="w-8 h-8 rounded-full bg-paper-200 dark:bg-deep-800 border border-saffron-500/30 flex items-center justify-center mr-3 mt-1 shadow-glow flex-shrink-0 transition-colors">
                    <span className="font-serif text-saffron-600 dark:text-saffron-500 text-xs">ॐ</span>
                </div>
            )}

            <div
              className={`max-w-[85%] md:max-w-[75%] rounded-2xl p-5 shadow-lg relative group transition-all duration-300 backdrop-blur-sm ${
                msg.role === 'user'
                  ? 'bg-gradient-to-br from-saffron-600 to-saffron-700 text-white rounded-tr-none shadow-saffron-900/30 border border-saffron-500/20'
                  : 'bg-white/80 dark:bg-deep-800/80 text-ink-800 dark:text-gray-200 border border-ink-500/10 dark:border-deep-700 rounded-tl-none hover:border-saffron-500/30 shadow-[0_4px_20px_rgba(0,0,0,0.1)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.2)]'
              }`}
            >
              {msg.role === 'model' && !msg.isLoading && (
                 <button 
                    onClick={() => handlePlayTTS(msg.content, msg.id)}
                    className={`absolute -top-3 -right-3 p-2 bg-white dark:bg-deep-800 border border-ink-200 dark:border-deep-600 rounded-full shadow-lg hover:text-saffron-600 dark:hover:text-saffron-400 hover:scale-110 transition-all z-10 ${playingAudioId === msg.id ? 'opacity-100 text-saffron-600 dark:text-saffron-400 ring-2 ring-saffron-500/50' : 'opacity-0 group-hover:opacity-100 text-gray-400'}`}
                 >
                     {playingAudioId === msg.id ? <StopCircle className="w-3.5 h-3.5 fill-current"/> : <Volume2 className="w-3.5 h-3.5" />}
                 </button>
              )}
              
              {msg.role === 'model' && msg.isLoading && !msg.content ? (
                 <div className="flex space-x-3 items-center text-ink-400 dark:text-gray-400 py-1">
                    <Loader2 className="w-4 h-4 animate-spin text-saffron-500" />
                    <span className="text-sm font-medium italic animate-pulse">Contemplating...</span>
                 </div>
              ) : (
                <MarkdownText text={msg.content} />
              )}
            </div>

            {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-deep-700 border border-deep-600 flex items-center justify-center ml-3 mt-1 shadow-inner flex-shrink-0">
                    <User className="w-4 h-4 text-gray-300" />
                </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 md:p-6 bg-paper-200/90 dark:bg-deep-900/90 border-t border-ink-500/10 dark:border-deep-800 relative z-20 transition-colors">
        <div className="flex items-center space-x-2 bg-white/50 dark:bg-deep-950/50 rounded-full px-2 py-2 border border-ink-500/10 dark:border-deep-700 focus-within:border-saffron-500/50 focus-within:ring-2 focus-within:ring-saffron-500/20 transition-all shadow-inner backdrop-blur-sm">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type your question here..."
            className="flex-1 bg-transparent border-none outline-none text-ink-900 dark:text-gray-200 placeholder-ink-400 dark:placeholder-gray-500 px-4 py-2 font-medium"
            disabled={isTyping}
            autoFocus
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className={`p-3 rounded-full transition-all duration-300 ${
              !input.trim() || isTyping
                ? 'bg-paper-300 dark:bg-deep-800 text-ink-400 dark:text-gray-600'
                : 'bg-gradient-to-r from-saffron-600 to-saffron-500 text-white hover:shadow-[0_0_20px_rgba(255,160,0,0.4)] transform hover:-translate-y-0.5 active:scale-95'
            }`}
          >
            {isTyping ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>
        <p className="text-center text-[10px] text-ink-400 dark:text-gray-600 mt-3 font-medium tracking-wide uppercase">AI Wisdom • May produce spiritual hallucinations</p>
      </div>
    </div>
  );
};

export default ChatInterface;