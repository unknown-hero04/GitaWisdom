import React, { useState, useEffect } from 'react';
import { GitaVerse, Theme } from '../types';
import VerseCard from './VerseCard';
import VerseDetail from './VerseDetail';
import { User, BookMarked, Award, Edit2, Star, Trophy, Zap, Flame, Lock, CheckCircle2, Moon, Sun, Scroll } from 'lucide-react';
import { INITIAL_VERSES } from '../data';

interface ProfileProps {
  savedVerseIds: number[];
  onToggleSave: (id: number) => void;
  currentTheme: Theme;
  onToggleTheme: () => void;
}

interface Achievement {
    id: string;
    name: string;
    description: string;
    icon: React.ElementType;
    unlocked: boolean;
    color: string;
}

const Profile: React.FC<ProfileProps> = ({ savedVerseIds, onToggleSave, currentTheme, onToggleTheme }) => {
  const [name, setName] = useState('Seeker');
  const [isEditing, setIsEditing] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState<GitaVerse | null>(null);
  const [readCount, setReadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'saved' | 'achievements'>('saved');
  
  // Hydrate verses
  const savedVerses = INITIAL_VERSES.filter(v => savedVerseIds.includes(v.id));

  useEffect(() => {
    const storedName = localStorage.getItem('gita_username');
    if (storedName) setName(storedName);

    const count = parseInt(localStorage.getItem('gita_read_count') || '0');
    setReadCount(count);
  }, []);

  const handleNameSave = () => {
    localStorage.setItem('gita_username', name);
    setIsEditing(false);
  };

  // Achievement Logic
  const achievements: Achievement[] = [
      {
          id: 'novice',
          name: 'Novice Seeker',
          description: 'Start your journey by reading 5 verses.',
          icon: Zap,
          unlocked: readCount >= 5,
          color: 'text-blue-600 dark:text-blue-400 from-blue-100 dark:from-blue-900/50 to-blue-50 dark:to-blue-800/20 border-blue-500/50'
      },
      {
          id: 'devotee',
          name: 'Devout Student',
          description: 'Read 20 verses to deepen your understanding.',
          icon: BookMarked,
          unlocked: readCount >= 20,
          color: 'text-purple-600 dark:text-purple-400 from-purple-100 dark:from-purple-900/50 to-purple-50 dark:to-purple-800/20 border-purple-500/50'
      },
      {
          id: 'collector',
          name: 'Keeper of Wisdom',
          description: 'Save 3 verses to your personal library.',
          icon: Star,
          unlocked: savedVerseIds.length >= 3,
          color: 'text-yellow-600 dark:text-yellow-400 from-yellow-100 dark:from-yellow-900/50 to-yellow-50 dark:to-yellow-800/20 border-yellow-500/50'
      },
      {
          id: 'sage',
          name: 'Enlightened Sage',
          description: 'Read 50 verses and save 10.',
          icon: Trophy,
          unlocked: readCount >= 50 && savedVerseIds.length >= 10,
          color: 'text-saffron-600 dark:text-saffron-400 from-saffron-100 dark:from-saffron-900/50 to-saffron-50 dark:to-saffron-800/20 border-saffron-500/50'
      },
      {
          id: 'dedication',
          name: 'Tapasya',
          description: 'Read 100 verses. True discipline.',
          icon: Flame,
          unlocked: readCount >= 100,
          color: 'text-red-600 dark:text-red-400 from-red-100 dark:from-red-900/50 to-red-50 dark:to-red-800/20 border-red-500/50'
      }
  ];

  const unlockedCount = achievements.filter(a => a.unlocked).length;
  const progressPercent = (unlockedCount / achievements.length) * 100;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-500">
      
      {/* Profile Header */}
      <div className="bg-paper-100 dark:bg-deep-900 rounded-2xl shadow-lg border border-ink-500/10 dark:border-deep-800 p-8 mb-8 relative overflow-hidden group transition-colors duration-500">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-saffron-500 to-saffron-700"></div>
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-saffron-500/5 rounded-full blur-3xl pointer-events-none group-hover:bg-saffron-500/10 transition-colors duration-700"></div>
        
        <div className="flex flex-col md:flex-row items-center md:items-start space-y-6 md:space-y-0 md:space-x-8 relative z-10">
          <div className="w-28 h-28 bg-white dark:bg-deep-800 rounded-full flex items-center justify-center border-4 border-paper-200 dark:border-deep-700 shadow-xl relative group/avatar overflow-hidden transition-colors duration-500">
            <User className="w-12 h-12 text-saffron-500 relative z-10" />
            <div className="absolute inset-0 bg-gradient-to-tr from-saffron-900/20 to-transparent opacity-0 group-hover/avatar:opacity-100 transition-opacity"></div>
            <div className="absolute inset-0 rounded-full border-2 border-saffron-500/20 group-hover/avatar:border-saffron-500/50 transition-colors"></div>
          </div>
          
          <div className="flex-1 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start space-x-3 mb-2">
              {isEditing ? (
                <div className="flex items-center space-x-2">
                  <input 
                    type="text" 
                    value={name} 
                    onChange={(e) => setName(e.target.value)}
                    className="border-b-2 border-saffron-500 focus:outline-none text-3xl font-serif font-bold text-ink-900 dark:text-white bg-transparent"
                    autoFocus
                  />
                  <button 
                      onClick={handleNameSave}
                      className="text-xs bg-saffron-600 text-white px-3 py-1 rounded-full hover:bg-saffron-700 shadow-sm"
                  >
                      Save
                  </button>
                </div>
              ) : (
                <>
                  <h1 className="text-3xl md:text-4xl font-serif font-bold text-ink-900 dark:text-white tracking-wide transition-colors duration-500">{name}</h1>
                  <button onClick={() => setIsEditing(true)} className="text-ink-500 dark:text-gray-500 hover:text-saffron-600 dark:hover:text-saffron-500 transition-colors">
                    <Edit2 className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            <p className="text-ink-600 dark:text-gray-400 text-lg mb-4 transition-colors duration-500">Student of Life • Exploring the Eternal Song</p>
            
            {/* Level Indicator */}
            <div className="inline-flex items-center space-x-2 bg-white dark:bg-deep-800 px-3 py-1 rounded-full text-sm font-medium text-ink-700 dark:text-gray-300 border border-ink-500/10 dark:border-deep-700 shadow-inner transition-colors duration-500">
                <Trophy className="w-4 h-4 text-saffron-500" />
                <span>Level {Math.floor(readCount / 10) + 1} Seeker</span>
            </div>
          </div>

          {/* Stats Cards & Theme Switcher */}
          <div className="flex flex-col gap-4 items-end">
             <div className="flex space-x-4">
                <div className="text-center p-5 bg-white dark:bg-deep-800 rounded-2xl shadow-lg border border-ink-500/10 dark:border-deep-700 min-w-[110px] transform hover:-translate-y-1 transition-all duration-500">
                <div className="text-3xl font-bold text-saffron-600 dark:text-saffron-500">{savedVerseIds.length}</div>
                <div className="text-xs text-ink-400 dark:text-gray-400 font-bold uppercase tracking-wider mt-1">Saved</div>
                </div>
                <div className="text-center p-5 bg-white dark:bg-deep-800 rounded-2xl shadow-lg border border-ink-500/10 dark:border-deep-700 min-w-[110px] transform hover:-translate-y-1 transition-all duration-500">
                <div className="text-3xl font-bold text-blue-600 dark:text-blue-500">{readCount}</div>
                <div className="text-xs text-ink-400 dark:text-gray-400 font-bold uppercase tracking-wider mt-1">Read</div>
                </div>
            </div>

            {/* Theme Selector */}
            <div className="flex items-center space-x-2 bg-white dark:bg-deep-800 p-1.5 rounded-full border border-ink-500/10 dark:border-deep-700 shadow-md">
                 <button
                    onClick={() => currentTheme === 'dark' && onToggleTheme()}
                    className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-sm font-bold transition-all duration-300 ${
                        currentTheme === 'parchment' 
                        ? 'bg-amber-100 text-ink-800 shadow-sm ring-1 ring-amber-200' 
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                 >
                     <Scroll className="w-4 h-4" />
                     <span>Parchment</span>
                 </button>
                 <button
                    onClick={() => currentTheme === 'parchment' && onToggleTheme()}
                    className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-sm font-bold transition-all duration-300 ${
                        currentTheme === 'dark' 
                        ? 'bg-deep-700 text-saffron-400 shadow-sm ring-1 ring-deep-600' 
                        : 'text-ink-400 hover:text-ink-600'
                    }`}
                 >
                     <Moon className="w-4 h-4" />
                     <span>Dark</span>
                 </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs / Sections */}
      <div className="flex space-x-8 border-b border-ink-500/10 dark:border-deep-700 mb-8 transition-colors duration-500">
        <button 
            onClick={() => setActiveTab('saved')}
            className={`pb-4 text-lg font-medium flex items-center space-x-2 transition-colors relative ${activeTab === 'saved' ? 'text-saffron-600 dark:text-saffron-500' : 'text-ink-500 dark:text-gray-500 hover:text-ink-800 dark:hover:text-gray-300'}`}
        >
            <BookMarked className="w-5 h-5" />
            <span>Saved Verses</span>
            {activeTab === 'saved' && <span className="absolute bottom-0 left-0 w-full h-1 bg-saffron-600 dark:bg-saffron-500 rounded-t-full shadow-[0_0_10px_rgba(255,193,7,0.5)]"></span>}
        </button>
        <button 
            onClick={() => setActiveTab('achievements')}
            className={`pb-4 text-lg font-medium flex items-center space-x-2 transition-colors relative ${activeTab === 'achievements' ? 'text-saffron-600 dark:text-saffron-500' : 'text-ink-500 dark:text-gray-500 hover:text-ink-800 dark:hover:text-gray-300'}`}
        >
            <Award className="w-5 h-5" />
            <span>Achievements</span>
            {activeTab === 'achievements' && <span className="absolute bottom-0 left-0 w-full h-1 bg-saffron-600 dark:bg-saffron-500 rounded-t-full shadow-[0_0_10px_rgba(255,193,7,0.5)]"></span>}
        </button>
      </div>

      {/* Saved Verses Content */}
      {activeTab === 'saved' && (
          savedVerses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4 duration-500">
              {savedVerses.map(verse => (
                <VerseCard 
                  key={verse.id} 
                  verse={verse} 
                  onClick={() => setSelectedVerse(verse)} 
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-paper-100 dark:bg-deep-900 rounded-2xl border-2 border-dashed border-ink-500/20 dark:border-deep-700 transition-colors duration-500">
              <BookMarked className="w-16 h-16 text-ink-300 dark:text-deep-700 mx-auto mb-4" />
              <h3 className="text-xl font-medium text-ink-800 dark:text-gray-300">No saved verses yet</h3>
              <p className="text-ink-500 dark:text-gray-500 mt-2 max-w-md mx-auto">Click the bookmark icon on any verse to save it here for quick reflection.</p>
            </div>
          )
      )}

      {/* Achievements Content */}
      {activeTab === 'achievements' && (
          <div className="animate-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8 bg-paper-100 dark:bg-deep-800 text-ink-900 dark:text-white p-6 rounded-xl shadow-lg border border-ink-500/10 dark:border-deep-700 relative overflow-hidden transition-colors duration-500">
                   <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-l from-saffron-500/5 dark:from-saffron-900/10 to-transparent"></div>
                   
                   <div className="flex justify-between items-end mb-4 relative z-10">
                      <div>
                          <h3 className="text-lg font-bold mb-1 font-epic text-ink-900 dark:text-saffron-100">Your Journey</h3>
                          <p className="text-ink-500 dark:text-gray-400 text-sm">Unlock badges by reading and saving verses.</p>
                      </div>
                      <div className="text-right">
                          <div className="text-3xl font-bold text-saffron-600 dark:text-saffron-400 leading-none">{unlockedCount} <span className="text-lg text-ink-400 dark:text-gray-500 font-normal">/ {achievements.length}</span></div>
                      </div>
                   </div>
                   
                   {/* Progress Bar */}
                   <div className="w-full h-3 bg-ink-200 dark:bg-deep-900/50 rounded-full overflow-hidden border border-ink-300 dark:border-deep-700/50 relative z-10">
                      <div 
                        className="h-full bg-gradient-to-r from-saffron-600 to-saffron-400 shadow-[0_0_10px_rgba(255,160,0,0.5)] transition-all duration-1000 ease-out"
                        style={{ width: `${progressPercent}%` }}
                      ></div>
                   </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-12">
                  {achievements.map((achievement, index) => (
                      <div 
                        key={achievement.id} 
                        className={`relative p-6 rounded-xl border-2 transition-all duration-500 overflow-hidden group 
                            ${achievement.unlocked 
                                ? `bg-gradient-to-br ${achievement.color} shadow-[0_0_15px_rgba(0,0,0,0.1)] hover:scale-[1.02] hover:shadow-[0_0_25px_rgba(255,160,0,0.15)]` 
                                : 'bg-paper-100/40 dark:bg-deep-900/40 border-ink-200 dark:border-deep-800/50 grayscale-[0.8] opacity-70 hover:opacity-100'
                            }`}
                        style={{ animationDelay: `${index * 100}ms` }}
                      >
                          {/* Unlocked Shine Effect */}
                          {achievement.unlocked && (
                              <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/20 dark:via-white/5 to-white/0 skew-x-12 translate-x-[-150%] group-hover:translate-x-[150%] transition-transform duration-1000"></div>
                          )}

                          <div className="flex items-start space-x-4 relative z-10">
                              <div className={`p-4 rounded-full border shadow-inner transition-transform duration-300 group-hover:scale-110 ${achievement.unlocked ? 'bg-white/50 dark:bg-deep-900/30 border-white/10' : 'bg-paper-200 dark:bg-deep-950 border-ink-200 dark:border-deep-800'}`}>
                                  <achievement.icon className={`w-6 h-6 ${achievement.unlocked ? 'text-ink-900 dark:text-white drop-shadow-md' : 'text-ink-400 dark:text-gray-600'}`} />
                              </div>
                              
                              <div className="flex-1">
                                  <div className="flex justify-between items-start">
                                      <h4 className={`font-bold font-serif text-lg ${achievement.unlocked ? 'text-ink-900 dark:text-white' : 'text-ink-400 dark:text-gray-400 group-hover:text-ink-600 dark:group-hover:text-gray-300'}`}>
                                          {achievement.name}
                                      </h4>
                                      {achievement.unlocked ? (
                                         <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 fill-green-100 dark:fill-green-900/30 animate-in zoom-in duration-300" />
                                      ) : (
                                         <Lock className="w-4 h-4 text-ink-400 dark:text-gray-600" />
                                      )}
                                  </div>
                                  
                                  <p className={`text-sm mt-2 leading-relaxed font-light ${achievement.unlocked ? 'text-ink-800 dark:text-gray-400' : 'text-ink-400 dark:text-gray-500'}`}>
                                      {achievement.description}
                                  </p>
                                  
                                  <div className={`mt-4 text-[10px] font-bold uppercase tracking-widest px-2 py-1 inline-block rounded border ${
                                      achievement.unlocked 
                                      ? 'text-ink-900/80 dark:text-white/80 border-black/10 dark:border-white/20 bg-white/20 dark:bg-white/10' 
                                      : 'text-ink-400 dark:text-gray-600 border-ink-300 dark:border-deep-700 bg-paper-200 dark:bg-deep-950'
                                  }`}>
                                      {achievement.unlocked ? 'Unlocked' : 'Locked'}
                                  </div>
                              </div>
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      )}

      {selectedVerse && (
        <VerseDetail 
          verse={selectedVerse} 
          onClose={() => setSelectedVerse(null)} 
          isSaved={savedVerseIds.includes(selectedVerse.id)}
          onToggleSave={() => onToggleSave(selectedVerse.id)}
        />
      )}
    </div>
  );
};

export default Profile;