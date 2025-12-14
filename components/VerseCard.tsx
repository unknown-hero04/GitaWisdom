
import React from 'react';
import { GitaVerse } from '../types';
import { ArrowRight, Quote } from 'lucide-react';

interface VerseCardProps {
  verse: GitaVerse;
  onClick: () => void;
}

const VerseCard: React.FC<VerseCardProps> = ({ verse, onClick }) => {
  return (
    <div 
      onClick={onClick}
      className="group relative cursor-pointer transform transition-all duration-500 hover:-translate-y-2 hover:rotate-1 h-full"
    >
      <div className="relative bg-[#f5f0e6] dark:bg-deep-800 rounded-xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-500 border border-ink-500/10 dark:border-deep-700 h-full flex flex-col">
        
        {/* Parallax Background Texture */}
        <div className="absolute inset-0 z-0 opacity-40 group-hover:scale-110 transition-transform duration-[3s] ease-out">
             <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/aged-paper.png')] mix-blend-multiply"></div>
             <div className="absolute inset-0 bg-gradient-to-br from-saffron-500/5 to-transparent"></div>
        </div>

        {/* Content Container */}
        <div className="relative z-10 p-6 flex flex-col h-full">
          
          {/* Header */}
          <div className="flex justify-between items-start mb-4 border-b border-ink-500/10 dark:border-deep-600 pb-3">
            <span className="font-epic text-saffron-700 dark:text-saffron-400 text-xs font-bold tracking-widest uppercase">
              Chapter {verse.chapter} • Verse {verse.verse}
            </span>
            <Quote className="w-5 h-5 text-ink-300 dark:text-gray-600 fill-current transform scale-x-[-1]" />
          </div>
          
          {/* Sanskrit Text */}
          <div className="mb-4 flex-grow">
             <p className="font-antique text-lg text-ink-900 dark:text-gray-100 leading-relaxed font-medium line-clamp-2">
                {verse.sanskrit.split('\n')[0]}
             </p>
          </div>

          {/* Translation */}
          <h3 className="font-serif text-base text-ink-600 dark:text-gray-300 mb-6 line-clamp-3 italic group-hover:text-ink-900 dark:group-hover:text-white transition-colors">
            "{verse.translation}"
          </h3>
          
          {/* Footer */}
          <div className="mt-auto pt-4 flex justify-between items-center border-t border-ink-500/10 dark:border-deep-600">
             <div className="flex gap-2">
                {verse.tags.slice(0, 2).map(tag => (
                   <span key={tag} className="text-[10px] font-bold text-ink-600 dark:text-gray-300 bg-paper-200 dark:bg-deep-700 px-2 py-1 rounded-full uppercase tracking-wider">{tag}</span>
                ))}
             </div>
             
             <div className="w-8 h-8 flex items-center justify-center rounded-full bg-saffron-100 dark:bg-deep-700 text-saffron-700 dark:text-saffron-400 group-hover:bg-saffron-600 group-hover:text-white transition-colors duration-300">
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerseCard;
