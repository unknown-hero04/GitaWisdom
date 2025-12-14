import React, { useState, useMemo, useEffect } from 'react';
import { INITIAL_VERSES, CATEGORIES } from '../data';
import { GitaVerse, VerseCategory } from '../types';
import VerseCard from './VerseCard';
import VerseDetail from './VerseDetail';
import { generateMoreVerses, getSpecificVerse } from '../services/geminiService';
import { Loader2, Plus, Dices, Search, CloudDownload } from 'lucide-react';

interface LibraryProps {
  savedVerseIds: number[];
  onToggleSave: (id: number) => void;
}

const Library: React.FC<LibraryProps> = ({ savedVerseIds, onToggleSave }) => {
  const [verses, setVerses] = useState<GitaVerse[]>(INITIAL_VERSES);
  const [selectedVerseId, setSelectedVerseId] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<VerseCategory | 'All'>('All');
  
  // Search state
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFetchingSpecific, setIsFetchingSpecific] = useState(false);

  // Debounce search input
  useEffect(() => {
      const handler = setTimeout(() => {
          setSearchQuery(searchInput);
      }, 300); // 300ms debounce
      return () => clearTimeout(handler);
  }, [searchInput]);

  // Filter Logic
  const filteredVerses = useMemo(() => {
      let result = verses;

      // 1. Category Filter
      if (activeCategory !== 'All') {
          result = result.filter(v => v.tags.some(t => CATEGORIES[activeCategory]?.includes(t) || t === activeCategory));
      }

      // 2. Search Filter
      if (searchQuery.trim()) {
          const lowerQuery = searchQuery.toLowerCase();
          result = result.filter(v => 
             v.chapter.toString() === lowerQuery || 
             v.verse.toString() === lowerQuery ||
             `${v.chapter}.${v.verse}` === lowerQuery ||
             v.translation.toLowerCase().includes(lowerQuery) ||
             v.sanskrit.toLowerCase().includes(lowerQuery) ||
             v.coreTeaching.toLowerCase().includes(lowerQuery) ||
             v.practicalApplication.toLowerCase().includes(lowerQuery)
          );
      }

      return result;
  }, [verses, activeCategory, searchQuery]);

  // Detect specific verse request (e.g. "18.66")
  const specificVerseMatch = useMemo(() => {
      if (!searchQuery) return null;
      const match = searchQuery.match(/^(\d{1,2})\.(\d{1,2})$/);
      if (match) {
          const ch = parseInt(match[1]);
          const v = parseInt(match[2]);
          if (ch >= 1 && ch <= 18 && v >= 1 && v <= 78) { // Basic validation
              return { chapter: ch, verse: v };
          }
      }
      return null;
  }, [searchQuery]);

  const selectedVerse = useMemo(() => 
    verses.find(v => v.id === selectedVerseId) || null
  , [verses, selectedVerseId]);

  // Navigation Logic
  // Find index in FILTERED list to allow logical next/prev based on view
  const currentIndex = selectedVerse ? filteredVerses.findIndex(v => v.id === selectedVerse.id) : -1;
  const hasNext = currentIndex !== -1 && currentIndex < filteredVerses.length - 1;
  const hasPrev = currentIndex > 0;
  
  const nextVerse = hasNext ? filteredVerses[currentIndex + 1] : undefined;

  const handleNext = () => {
      if (hasNext) setSelectedVerseId(filteredVerses[currentIndex + 1].id);
  };

  const handlePrev = () => {
      if (hasPrev) setSelectedVerseId(filteredVerses[currentIndex - 1].id);
  };

  const handleGenerateMore = async () => {
    setIsGenerating(true);
    const existingIds = verses.map(v => v.id);
    const newVersesData = await generateMoreVerses(6, existingIds);
    
    if (newVersesData.length > 0) {
       const nextId = Math.max(...existingIds) + 1;
       const formattedNewVerses: GitaVerse[] = newVersesData.map((v, idx) => ({
         ...v,
         id: nextId + idx,
         tags: v.tags || ["Wisdom"]
       }));
       setVerses(prev => [...prev, ...formattedNewVerses]);
    }
    setIsGenerating(false);
  };

  const handleFetchSpecificVerse = async () => {
      if (!specificVerseMatch) return;
      setIsFetchingSpecific(true);
      
      const newVerse = await getSpecificVerse(specificVerseMatch.chapter, specificVerseMatch.verse);
      
      if (newVerse) {
          // Check duplicate
          setVerses(prev => {
              const exists = prev.find(v => v.chapter === newVerse.chapter && v.verse === newVerse.verse);
              if (exists) {
                  setSelectedVerseId(exists.id);
                  setSearchInput(''); // clear search
                  return prev;
              }
              return [newVerse, ...prev];
          });
          
          if (!verses.some(v => v.chapter === newVerse.chapter && v.verse === newVerse.verse)) {
              setSelectedVerseId(newVerse.id);
              setSearchInput(''); // Clear search so user sees their new verse in context (or we could keep it)
          }
      }
      setIsFetchingSpecific(false);
  };

  const handleSurpriseMe = () => {
      if (filteredVerses.length === 0) return;
      const randomIndex = Math.floor(Math.random() * filteredVerses.length);
      setSelectedVerseId(filteredVerses[randomIndex].id);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-in fade-in duration-500 min-h-screen transition-colors duration-500">
      
      {/* Header */}
      <div className="mb-12 text-center relative">
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-saffron-500/5 rounded-full blur-3xl pointer-events-none"></div>
        <h1 className="text-4xl md:text-6xl font-epic font-bold text-ink-900 dark:text-gray-100 mb-6 tracking-wide drop-shadow-xl transition-colors duration-500">Library of Wisdom</h1>
        
        {/* Search Bar */}
        <div className="max-w-xl mx-auto relative mb-8 group z-10">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-ink-400 dark:text-gray-500 group-focus-within:text-saffron-500 transition-colors" />
            </div>
            <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by Chapter.Verse, Sanskrit, or Teaching..."
                className="block w-full pl-11 pr-4 py-4 bg-white dark:bg-deep-900 border border-ink-500/10 dark:border-deep-700 rounded-full leading-5 text-ink-900 dark:text-gray-200 placeholder-ink-400 dark:placeholder-gray-500 focus:outline-none focus:border-saffron-500 focus:ring-1 focus:ring-saffron-500 transition-all shadow-lg"
            />
            {searchInput && (
                <div className="absolute inset-y-0 right-4 flex items-center text-xs text-ink-400 dark:text-gray-500">
                    {filteredVerses.length} matches
                </div>
            )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col xl:flex-row justify-between items-center mb-12 gap-8">
          {/* Filters */}
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => setActiveCategory('All')}
              className={`px-6 py-2.5 rounded-full text-sm font-bold tracking-wide transition-all duration-300 ${
                activeCategory === 'All' 
                  ? 'bg-saffron-600 text-white shadow-[0_0_20px_rgba(255,160,0,0.4)] scale-105 ring-2 ring-saffron-400/20' 
                  : 'bg-white dark:bg-deep-800 text-ink-500 dark:text-gray-400 hover:bg-ink-100 dark:hover:bg-deep-700 hover:text-ink-800 dark:hover:text-gray-200 border border-ink-500/10 dark:border-deep-700'
              }`}
            >
              All
            </button>
            {Object.keys(CATEGORIES).map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat as VerseCategory)}
                className={`px-6 py-2.5 rounded-full text-sm font-bold tracking-wide transition-all duration-300 ${
                  activeCategory === cat 
                    ? 'bg-saffron-600 text-white shadow-[0_0_20px_rgba(255,160,0,0.4)] scale-105 ring-2 ring-saffron-400/20' 
                    : 'bg-white dark:bg-deep-800 text-ink-500 dark:text-gray-400 hover:bg-ink-100 dark:hover:bg-deep-700 hover:text-ink-800 dark:hover:text-gray-200 border border-ink-500/10 dark:border-deep-700'
              }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Random Button */}
           <button
             onClick={handleSurpriseMe}
             className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-br from-indigo-600 to-purple-700 text-white rounded-full shadow-lg hover:shadow-[0_0_25px_rgba(129,140,248,0.4)] transition-all hover:-translate-y-1 border border-white/10 group"
           >
             <Dices className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
             <span className="text-sm font-bold tracking-wide">Surprise Me</span>
           </button>
      </div>

      {/* Specific Verse Fetch Call to Action */}
      {specificVerseMatch && filteredVerses.length === 0 && (
          <div className="text-center mb-12 animate-in fade-in zoom-in duration-300">
              <div className="bg-white/50 dark:bg-deep-800/50 p-8 rounded-2xl border border-saffron-500/30 inline-block max-w-lg">
                  <p className="text-lg text-ink-700 dark:text-gray-300 mb-4">Verse <span className="text-saffron-600 dark:text-saffron-400 font-bold">{specificVerseMatch.chapter}.{specificVerseMatch.verse}</span> is not in your current library.</p>
                  <button 
                    onClick={handleFetchSpecificVerse}
                    disabled={isFetchingSpecific}
                    className="flex items-center space-x-3 px-8 py-3 bg-saffron-600 hover:bg-saffron-500 text-white rounded-full font-bold shadow-lg hover:shadow-[0_0_30px_rgba(255,160,0,0.4)] transition-all mx-auto"
                  >
                      {isFetchingSpecific ? <Loader2 className="w-5 h-5 animate-spin" /> : <CloudDownload className="w-5 h-5" />}
                      <span>Retrieve from Archives</span>
                  </button>
              </div>
          </div>
      )}

      {/* Grid */}
      {filteredVerses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
            {filteredVerses.map((verse, index) => (
              <div 
                key={verse.id} 
                style={{ animationDelay: `${Math.min(index * 50, 500)}ms` }} // Cap delay
              >
                <VerseCard 
                  verse={verse} 
                  onClick={() => setSelectedVerseId(verse.id)} 
                />
              </div>
            ))}
          </div>
      ) : (
          !specificVerseMatch && (
            <div className="text-center py-20">
                <p className="text-ink-400 dark:text-gray-400 text-lg">No teachings found matching your search.</p>
            </div>
          )
      )}

      {/* Load More Action */}
      {!searchInput && (
        <div className="flex flex-col items-center justify-center pb-20 text-center">
            <button
            onClick={handleGenerateMore}
            disabled={isGenerating}
            className="group relative flex items-center space-x-3 bg-white dark:bg-deep-800 px-10 py-5 rounded-full shadow-2xl hover:shadow-[0_0_40px_rgba(255,160,0,0.2)] border border-ink-500/10 dark:border-deep-600 hover:border-saffron-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden transform hover:-translate-y-1"
            >
            {isGenerating && <div className="absolute inset-0 bg-saffron-500/10 animate-pulse" />}
            
            {isGenerating ? (
                <Loader2 className="w-5 h-5 text-saffron-600 dark:text-saffron-500 animate-spin" />
            ) : (
                <Plus className="w-5 h-5 text-saffron-600 dark:text-saffron-500 group-hover:rotate-90 transition-transform duration-300" />
            )}
            <span className="font-bold text-ink-700 dark:text-gray-300 group-hover:text-ink-900 dark:group-hover:text-white text-lg tracking-wide">
                {isGenerating ? "Consulting the Scriptures..." : "Reveal More Wisdom"}
            </span>
            </button>
        </div>
      )}

      {/* Modal */}
      {selectedVerse && (
        <VerseDetail 
          verse={selectedVerse} 
          onClose={() => setSelectedVerseId(null)} 
          isSaved={savedVerseIds.includes(selectedVerse.id)}
          onToggleSave={() => onToggleSave(selectedVerse.id)}
          onNext={handleNext}
          onPrev={handlePrev}
          hasNext={hasNext}
          hasPrev={hasPrev}
          nextVerse={nextVerse}
        />
      )}
    </div>
  );
};

export default Library;