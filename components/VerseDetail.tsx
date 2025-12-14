import React, { useState, useEffect, useRef } from 'react';
import { GitaVerse } from '../types';
import { X, Bookmark, Loader2, Play, Pause, ChevronLeft, ChevronRight, Copy, Volume2, VolumeX, Minimize2, Sparkles, AlertTriangle, Repeat, Gauge, WifiOff, RefreshCw, Maximize2 } from 'lucide-react';
import { streamSpeech, AUDIO_CACHE } from '../services/geminiService';
import { PcmAudioPlayer, DroneSynthesizer } from '../utils/audio';

interface VerseDetailProps {
  verse: GitaVerse;
  onClose: () => void;
  isSaved?: boolean;
  onToggleSave?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  hasNext?: boolean;
  hasPrev?: boolean;
  nextVerse?: GitaVerse; 
}

const SAFETY_TIMEOUT_MS = 15000; 

// --- CUSTOM HINDU ICONS ---

const LotusIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2.5C12 2.5 15.5 8 16.5 11C17.5 14 15 16.5 12 16.5C9 16.5 6.5 14 7.5 11C8.5 8 12 2.5 12 2.5Z" opacity="0.8"/>
    <path d="M12 16.5C12 16.5 16 16.5 19 14.5C21 13 21 10 21 10C21 10 19 19 12 21.5C5 19 3 10 3 10C3 13 5 14.5C8 16.5 12 16.5 12 16.5Z" />
    <circle cx="12" cy="19" r="1.5" className="animate-pulse" />
  </svg>
);

const ShankhIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M19 10c0-4-3-7-7-7-3 0-6 2-6 6 0 3 2 5 4 6l-2 4 4-2 3 2c3 0 5-3 5-6 0-1 0-2-1-3z" />
    <path d="M12 3a6 6 0 0 0-6 6c0 1.5.5 3 1.5 4" />
  </svg>
);

const DiyaIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2C12 2 10 6 10 9C10 11.5 12 12 12 12C12 12 14 11.5 14 9C14 6 12 2 12 2Z" className="text-orange-500 animate-pulse" />
      <path d="M4 14C4 18.4183 7.58172 22 12 22C16.4183 22 20 18.4183 20 14H4Z" />
      <path d="M4 14L2 13M20 14L22 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const VerseDetail: React.FC<VerseDetailProps> = ({ 
    verse, onClose, isSaved = false, onToggleSave, 
    onNext, onPrev, hasNext, hasPrev 
}) => {
  // Audio State
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [volume, setVolume] = useState(1);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isIslandExpanded, setIsIslandExpanded] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  
  // Features
  const [isLooping, setIsLooping] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [isDroneActive, setIsDroneActive] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  
  // Pranayama
  const [isMeditating, setIsMeditating] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');

  // Touch
  const [touchStart, setTouchStart] = useState<{x: number, y: number} | null>(null);
  const [touchEnd, setTouchEnd] = useState<{x: number, y: number} | null>(null);

  // Refs
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const droneRef = useRef<DroneSynthesizer | null>(null);
  const streamSessionRef = useRef<number>(0);
  const safetyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const breathIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const bgParallaxRef = useRef<HTMLDivElement>(null);

  const isAudioActive = isPlaying || isPaused || isLoadingAudio || (duration > 0) || !!audioError;
  const playerMode = isIslandExpanded ? 'expanded' : (isAudioActive ? 'mini' : 'fab');

  useEffect(() => {
      playerRef.current = new PcmAudioPlayer(24000);
      droneRef.current = new DroneSynthesizer();
      return () => {
          streamSessionRef.current += 1; 
          playerRef.current?.stop();
          droneRef.current?.stop();
          if (animationRef.current) cancelAnimationFrame(animationRef.current);
          if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
          if (breathIntervalRef.current) clearInterval(breathIntervalRef.current);
      };
  }, []);

  useEffect(() => { stopAudio(); }, [verse.id]);

  useEffect(() => {
      if (isDroneActive) droneRef.current?.start();
      else droneRef.current?.stop();
  }, [isDroneActive]);

  useEffect(() => {
      if (isMeditating) {
          let timer = 0;
          setBreathPhase('Inhale');
          PcmAudioPlayer.playBell();
          breathIntervalRef.current = setInterval(() => {
              timer = (timer + 1) % 12;
              if (timer === 0) { setBreathPhase('Inhale'); PcmAudioPlayer.playBell(); }
              else if (timer === 4) { setBreathPhase('Hold'); }
              else if (timer === 8) { setBreathPhase('Exhale'); PcmAudioPlayer.playBell(); }
          }, 1000);
      } else {
          if (breathIntervalRef.current) clearInterval(breathIntervalRef.current);
      }
      return () => { if (breathIntervalRef.current) clearInterval(breathIntervalRef.current); };
  }, [isMeditating]);

  const stopAudio = () => {
      streamSessionRef.current += 1;
      playerRef.current?.stop();
      if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
      setIsPlaying(false);
      setIsPaused(false);
      setIsLoadingAudio(false);
      setProgress(0);
      setDuration(0);
      setAudioError(null);
      setIsIslandExpanded(false);
  };

  const updateVisuals = () => {
    if (!playerRef.current) return;
    if (isPlaying && !isPaused) {
        setProgress(playerRef.current.getCurrentTime());
        setDuration(playerRef.current.getDuration() || 0);
    }
    // Mandala
    if (canvasRef.current && isIslandExpanded) {
        const analyser = playerRef.current.getAnalyser();
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (analyser && ctx) {
            if (canvas.width !== canvas.offsetWidth) { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight; }
            const bufferLength = analyser.frequencyBinCount;
            const dataArray = new Uint8Array(bufferLength);
            analyser.getByteFrequencyData(dataArray);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const cx = canvas.width / 2, cy = canvas.height / 2;
            const mr = Math.min(cx, cy) * 0.9;
            ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255, 193, 7, 0.4)';
            ctx.beginPath();
            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 255.0;
                const angle = (i / bufferLength) * Math.PI * 2;
                const r = (mr * 0.4) + (v * mr * 0.6);
                const x = cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.closePath(); ctx.stroke();
            const avg = dataArray.reduce((a,b)=>a+b,0) / bufferLength;
            ctx.beginPath(); ctx.arc(cx, cy, (avg/255) * mr * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 160, 0, ${0.1 + (avg/255)*0.3})`; ctx.fill();
        }
    }
    if (isPlaying && !isPaused) animationRef.current = requestAnimationFrame(updateVisuals);
  };

  useEffect(() => {
    if (isPlaying && !isPaused) animationRef.current = requestAnimationFrame(updateVisuals);
    else if (animationRef.current) cancelAnimationFrame(animationRef.current);
    return () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); }
  }, [isPlaying, isPaused, isIslandExpanded]);

  useEffect(() => {
      if(playerRef.current) playerRef.current.setOnEnded(() => {
           if (isLooping) { playerRef.current?.playFrom(0); setIsPlaying(true); }
           else { setIsPlaying(false); setIsPaused(false); setProgress(0); }
      });
  }, [isLooping]);

  const handlePlay = async () => {
    setAudioError(null);
    if (!playerRef.current) return;
    if (isPaused) { playerRef.current.resume(); setIsPlaying(true); setIsPaused(false); return; }
    if (isPlaying) return;

    const currentSessionId = Date.now();
    streamSessionRef.current = currentSessionId;
    setIsLoadingAudio(true);
    playerRef.current.stop();
    playerRef.current.setPlaybackRate(playbackRate);

    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    safetyTimeoutRef.current = setTimeout(() => {
        if (streamSessionRef.current === currentSessionId && isLoadingAudio) {
            setIsLoadingAudio(false); stopAudio(); setAudioError("Connection timeout."); setIsIslandExpanded(true);
        }
    }, SAFETY_TIMEOUT_MS);

    try {
        const cacheKey = `verse-${verse.id}`;
        if (AUDIO_CACHE.has(cacheKey)) {
            playerRef.current.scheduleChunk(AUDIO_CACHE.get(cacheKey)!); 
            playerRef.current.playFrom(0); 
            setIsLoadingAudio(false); setIsPlaying(true);
            if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
            return;
        }

        const cleanSanskrit = verse.sanskrit.replace(/[*_#`~]/g, '');
        const cleanTranslation = verse.translation.replace(/[*_#`~]/g, '');
        playerRef.current.startStreaming();
        let chunksReceived = 0;

        const fullBase64 = await streamSpeech(`${cleanSanskrit}. ${cleanTranslation}`, (chunk) => {
             if (streamSessionRef.current !== currentSessionId) return;
             if (playerRef.current) {
                 playerRef.current.scheduleChunk(chunk);
                 chunksReceived++;
                 if (chunksReceived === 1) { // Instant Playback
                     setIsLoadingAudio(false); setIsPlaying(true);
                     if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
                 }
             }
        });

        if (streamSessionRef.current === currentSessionId) {
             if (fullBase64 && chunksReceived > 0) AUDIO_CACHE.set(cacheKey, fullBase64);
             setIsLoadingAudio(false);
             if(playerRef.current.getDuration() > 0 || chunksReceived > 0) setIsPlaying(true);
        }

    } catch (error: any) {
        if (streamSessionRef.current === currentSessionId) {
             console.error("Audio playback error:", error);
             stopAudio();
             let msg = "Playback failed.";
             const errStr = error.message || error.toString();
             if (errStr.includes("QUOTA") || errStr.includes("429")) {
                 msg = "Daily voice limit reached.";
             } else if (error.name === 'NotAllowedError') {
                 msg = "Autoplay blocked. Tap play again.";
             } else if (errStr.includes('Network')) {
                 msg = "Network error. Check connection.";
             }
             setAudioError(msg); setIsIslandExpanded(true);
        }
    } finally {
        if (streamSessionRef.current === currentSessionId) setIsLoadingAudio(false); 
    }
  };

  const handlePause = () => { if (playerRef.current && isPlaying) { playerRef.current.pause(); setIsPaused(true); } };
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const t = parseFloat(e.target.value); setProgress(t);
      if (playerRef.current) { playerRef.current.playFrom(t); if (!isPlaying) { setIsPlaying(true); setIsPaused(false); } }
  };
  const cycleSpeed = () => {
      const rates = [0.75, 1.0, 1.25, 1.5], idx = rates.indexOf(playbackRate), next = rates[(idx + 1) % rates.length];
      setPlaybackRate(next); playerRef.current?.setPlaybackRate(next);
  };
  const fmtTime = (t: number) => { if (isNaN(t) || !isFinite(t)) return "0:00"; const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${s.toString().padStart(2, '0')}`; };

  // Swipe
  const onTouchStart = (e: React.TouchEvent) => { if ((e.target as HTMLElement).tagName !== 'INPUT') { setTouchEnd(null); setTouchStart({x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY}); } };
  const onTouchMove = (e: React.TouchEvent) => { setTouchEnd({x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY}); };
  const onTouchEnd = () => {
      if (!touchStart || !touchEnd) return;
      const dx = touchStart.x - touchEnd.x;
      if (Math.abs(dx) > 50) { if (dx > 0 && hasNext && onNext) onNext(); if (dx < 0 && hasPrev && onPrev) onPrev(); }
  };
  
  // Parallax Effect on Mouse Move
  const handleMouseMove = (e: React.MouseEvent) => {
      if (!bgParallaxRef.current || window.innerWidth < 768) return;
      const { width, height, left, top } = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - left) / width - 0.5) * 20; // Increased range
      const y = ((e.clientY - top) / height - 0.5) * 20;
      bgParallaxRef.current.style.transform = `translate(${x}px, ${y}px) scale(1.1)`;
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 md:p-4 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-black/95 backdrop-blur-md transition-opacity" onClick={onClose} />
      
      {/* Ancient Torn Scroll Container */}
      <div 
        className={`relative bg-[#dcb880] w-full max-w-7xl h-full md:h-[95vh] flex flex-col transition-all duration-700 overflow-hidden ${isZenMode ? 'sepia-[0.3] contrast-110 saturate-[0.8] animate-parchment' : ''}`}
        style={{
            // Polygon for jagged edge look
            clipPath: window.innerWidth > 768 
                ? "polygon(1% 0%, 5% 1%, 10% 0%, 15% 1.5%, 20% 0%, 25% 1%, 30% 0%, 35% 1.5%, 40% 0%, 45% 1%, 50% 0%, 55% 1.5%, 60% 0%, 65% 1%, 70% 0%, 75% 1.5%, 80% 0%, 85% 1%, 90% 0%, 95% 1.5%, 100% 0%, 99% 100%, 0% 100%)"
                : "none",
            boxShadow: "inset 0 0 100px rgba(62, 39, 35, 0.4), 0 20px 50px rgba(0,0,0,0.5)"
        }}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onMouseMove={handleMouseMove}
      >
        {/* Parallax Background Layer */}
        <div ref={bgParallaxRef} className="absolute inset-0 z-0 pointer-events-none transition-transform duration-100 ease-out will-change-transform" style={{ transform: 'scale(1.1)' }}>
             <div className="absolute inset-0 bg-[#dcb880]"></div>
             <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/aged-paper.png')] opacity-100 mix-blend-multiply"></div>
             <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/handmade-paper-pattern.png')] opacity-60 mix-blend-overlay"></div>
             <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.05)_0%,rgba(62,39,35,0.4)_100%)]"></div>
        </div>

        {/* Burned Edge Overlay */}
        <div className="absolute inset-0 z-20 pointer-events-none" style={{ boxShadow: "inset 0 0 30px #3e2723, inset 0 0 10px #000" }}></div>

        {/* Header - Sticky */}
        <div className={`sticky top-0 z-30 px-8 py-5 flex justify-between items-center shadow-lg bg-[#bcaaa4] border-b-2 border-[#8d6e63] shrink-0 transition-all duration-500 ${isZenMode ? '-translate-y-full opacity-0' : ''}`}>
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/aged-paper.png')] opacity-70"></div>
          <div className="flex items-center gap-4 relative z-10">
             <div className="w-12 h-12 rounded-full bg-[#3e2723] flex items-center justify-center text-[#ffcc80] font-serif font-bold text-2xl border-2 border-[#8d6e63] shadow-inner">ॐ</div>
             <div>
                <span className="text-xs font-bold text-[#4e342e] tracking-[0.2em] uppercase block mb-1">Bhagavad Gita</span>
                <h2 className="text-xl md:text-2xl font-epic font-bold text-[#2d1b0e]">Chapter {verse.chapter} • Verse {verse.verse}</h2>
             </div>
          </div>
          <div className="flex gap-2 relative z-10">
            <button onClick={() => setIsMeditating(true)} className="p-2 hover:bg-[#8d6e63]/20 rounded-full transition-colors text-[#3e2723]" title="Pranayama"><ShankhIcon className="w-6 h-6" /></button>
            <button onClick={() => setIsDroneActive(!isDroneActive)} className={`p-2 hover:bg-[#8d6e63]/20 rounded-full transition-colors ${isDroneActive ? 'text-saffron-700 bg-[#8d6e63]/10' : 'text-[#3e2723]'}`} title="Atmosphere"><DiyaIcon className="w-6 h-6" /></button>
            <button onClick={() => setIsZenMode(!isZenMode)} className="p-2 hover:bg-[#8d6e63]/20 rounded-full transition-colors text-[#3e2723]" title="Zen Mode"><LotusIcon className="w-7 h-7" /></button>
            <button onClick={onClose} className="p-2 hover:bg-[#8d6e63]/20 rounded-full transition-colors"><X className="w-8 h-8 text-[#3e2723]" /></button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-grow relative overflow-hidden z-10 flex flex-col">
          <div className="w-full h-full overflow-y-auto scrollbar-hide p-6 md:p-12 pb-96 relative">
              <div className="relative mx-auto max-w-4xl mt-4 text-center group/text animate-in slide-in-from-bottom-6 duration-700">
                <div className={`relative p-10 md:p-16 border-y-2 border-[#5d4037] bg-[#f5f5f5]/50 backdrop-blur-[2px] shadow-[inset_0_0_40px_rgba(62,39,35,0.1)] transition-all duration-700 hover:bg-[#f5f5f5]/60 ${isZenMode ? 'scale-105 border-transparent shadow-none bg-transparent' : ''}`}>
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')] opacity-40 mix-blend-multiply pointer-events-none"></div>
                    {!isZenMode && (<div className="absolute top-2 left-1/2 -translate-x-1/2 text-[#5d4037] opacity-60"><Sparkles className="w-6 h-6 animate-pulse" /></div>)}
                    <p className="relative z-10 font-antique text-3xl md:text-5xl lg:text-6xl text-[#1a0f0a] leading-[1.8] whitespace-pre-line drop-shadow-sm mb-6" style={{ textShadow: '1px 1px 2px rgba(62, 39, 35, 0.2)' }}>{verse.sanskrit}</p>
                    <div className="flex items-center justify-center my-8 opacity-80 relative z-10">
                        <div className="h-px w-24 bg-gradient-to-r from-transparent to-[#5d4037]"></div>
                        <div className="mx-4 text-[#5d4037]"><LotusIcon className="w-6 h-6" /></div>
                        <div className="h-px w-24 bg-gradient-to-l from-transparent to-[#5d4037]"></div>
                    </div>
                    <p className="relative z-10 text-xl md:text-3xl text-[#4e342e] font-serif italic opacity-90">{verse.transliteration}</p>
                </div>
              </div>

              <div className={`text-center max-w-5xl mx-auto relative z-10 px-4 mt-12 transition-opacity duration-500`}>
                <p className={`text-2xl md:text-3xl text-[#2d1b0e] font-serif leading-relaxed ${isZenMode ? 'opacity-90' : 'opacity-100'}`}>"{verse.translation}"</p>
              </div>

              <div className={`grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10 transition-all duration-500 mt-12 max-w-5xl mx-auto ${isZenMode ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100'}`}>
                <div className="bg-[#fff8e1]/70 backdrop-blur-sm rounded-xl p-8 border border-[#a1887f] shadow-sm relative overflow-hidden">
                    <h3 className="flex items-center text-sm font-bold text-[#3e2723] uppercase tracking-widest mb-4 border-b-2 border-[#d7ccc8] pb-3">Core Teaching</h3>
                    <p className="text-[#3e2723] leading-relaxed text-lg font-serif">{verse.coreTeaching}</p>
                </div>
                <div className="bg-[#fff8e1]/70 backdrop-blur-sm rounded-xl p-8 border border-[#a1887f] shadow-sm relative overflow-hidden">
                    <h3 className="flex items-center text-sm font-bold text-[#3e2723] uppercase tracking-widest mb-4 border-b-2 border-[#d7ccc8] pb-3">Practical Application</h3>
                    <p className="text-[#3e2723] leading-relaxed text-lg font-serif">{verse.practicalApplication}</p>
                </div>
              </div>
          </div>
        </div>

        {/* Floating Player */}
        <div className={`absolute bottom-6 left-1/2 -translate-x-1/2 z-40 transition-all duration-500 ease-out 
              ${isIslandExpanded ? 'w-[90%] md:w-[500px]' : playerMode === 'mini' ? 'w-[90%] md:w-[420px]' : 'w-16 md:w-20'} 
              ${isZenMode ? 'translate-y-full opacity-0 pointer-events-none' : ''}`}
        >
            <div 
                className={`relative w-full overflow-hidden transition-all duration-500
                ${isIslandExpanded ? 'h-auto min-h-[350px] rounded-[32px]' : playerMode === 'mini' ? 'h-20 rounded-2xl' : 'h-16 md:h-20 rounded-full hover:scale-110 shadow-xl'} 
                bg-gradient-to-b from-[#1a0f0a] to-[#3e2723] border-[3px] border-[#ffb300]/40 shadow-2xl`}
                onClick={(e) => { e.stopPropagation(); !isIslandExpanded && playerMode === 'fab' && handlePlay(); }}
            >
                {/* 1. FAB State */}
                {!isIslandExpanded && playerMode === 'fab' && (
                     <div className="absolute inset-0 flex items-center justify-center cursor-pointer">
                         {isLoadingAudio && <div className="absolute inset-0 border-2 border-[#ffb300] rounded-full border-t-transparent animate-spin"></div>}
                         <div className="text-[#ffcc80]">{isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}</div>
                     </div>
                )}

                {/* 2. Miniplayer State */}
                {playerMode === 'mini' && (
                    <div className="absolute inset-0 flex items-center justify-between px-6 py-2 animate-in fade-in duration-300">
                        <button onClick={(e) => { e.stopPropagation(); isPlaying && !isPaused ? handlePause() : handlePlay(); }} className="w-10 h-10 rounded-full bg-[#ffca28] text-[#1a0f0a] flex items-center justify-center hover:scale-110 transition-transform">
                            {isLoadingAudio ? <Loader2 className="w-5 h-5 animate-spin" /> : (isPlaying && !isPaused ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />)}
                        </button>
                        <div className="flex-1 mx-4 flex flex-col justify-center">
                            <span className="text-[10px] font-bold text-[#ffcc80]/60 uppercase tracking-widest mb-1">Chanting Mode</span>
                            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                                <div className="h-full bg-[#ffca28] transition-all duration-300 ease-linear" style={{ width: `${(progress / (duration || 1)) * 100}%` }}></div>
                            </div>
                        </div>
                        <button onClick={(e) => { e.stopPropagation(); setIsIslandExpanded(true); }} className="p-2 text-[#ffcc80]/50 hover:text-[#ffcc80]"><Maximize2 className="w-5 h-5" /></button>
                    </div>
                )}

                {/* 3. Expanded Island State */}
                <div className={`w-full h-full flex flex-col p-6 transition-all duration-500 relative z-10 ${isIslandExpanded ? 'opacity-100 delay-100' : 'opacity-0 pointer-events-none absolute inset-0'}`}>
                    <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-40 pointer-events-none mix-blend-screen" />
                    
                    {audioError ? (
                        <div className="flex flex-col items-center justify-center h-full text-center z-20 animate-in fade-in">
                            {audioError.includes("Network") ? <WifiOff className="w-8 h-8 text-red-400 mb-2"/> : <AlertTriangle className="w-8 h-8 text-red-400 mb-2"/>}
                            <p className="text-xs text-[#ffcc80]/80 mb-4">{audioError}</p>
                            {!audioError.includes("Daily") && <button onClick={(e) => { e.stopPropagation(); handlePlay(); }} className="px-4 py-2 bg-red-500/20 text-red-200 rounded-full text-xs font-bold hover:bg-red-500/30">Retry</button>}
                            <button onClick={(e) => { e.stopPropagation(); setIsIslandExpanded(false); setAudioError(null); }} className="absolute top-4 right-4 text-[#ffcc80]/50"><Minimize2 className="w-5 h-5" /></button>
                        </div>
                    ) : (
                        <>
                            <div className="flex justify-between items-center z-10 mb-2">
                                <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_5px_#22c55e]"></div><span className="text-[10px] text-[#ffcc80]/60 font-bold uppercase tracking-widest">Active</span></div>
                                <button onClick={(e) => { e.stopPropagation(); setIsIslandExpanded(false); }} className="text-[#ffcc80]/50 hover:text-[#ffcc80]"><Minimize2 className="w-5 h-5" /></button>
                            </div>
                            <div className="flex-1 flex flex-col items-center justify-center z-10">
                                <div className="relative mb-6">
                                    {isLoadingAudio ? <div className="w-20 h-20 rounded-full border-2 border-[#ffca28] border-t-transparent animate-spin"></div> : (
                                        <button onClick={(e) => { e.stopPropagation(); isPlaying && !isPaused ? handlePause() : handlePlay(); }} className="w-20 h-20 rounded-full bg-gradient-to-br from-[#ffca28] to-[#ff6f00] text-[#1a0f0a] flex items-center justify-center shadow-2xl border-4 border-[#1a0f0a] hover:scale-105 transition-transform">
                                            {isPlaying && !isPaused ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
                                        </button>
                                    )}
                                </div>
                                <div className="flex gap-10">
                                    <button onClick={(e) => { e.stopPropagation(); onPrev?.(); }} disabled={!hasPrev} className="text-[#ffcc80]/50 hover:text-[#ffcc80] disabled:opacity-20"><ChevronLeft className="w-8 h-8" /></button>
                                    <button onClick={(e) => { e.stopPropagation(); onNext?.(); }} disabled={!hasNext} className="text-[#ffcc80]/50 hover:text-[#ffcc80] disabled:opacity-20"><ChevronRight className="w-8 h-8" /></button>
                                </div>
                            </div>
                            <div className="flex flex-col gap-4 z-10 bg-black/30 p-4 rounded-xl border border-[#ffb300]/10">
                                <div className="flex justify-between text-[9px] text-[#ffcc80]/50 font-mono"><span>{fmtTime(progress)}</span><span>{fmtTime(duration)}</span></div>
                                <input type="range" min="0" max={duration > 0 ? duration : 100} value={progress} onChange={handleSeek} className="w-full h-1 bg-white/10 rounded-full appearance-none accent-[#ffcc80]" />
                                <div className="flex justify-between items-center">
                                    <button onClick={(e) => { e.stopPropagation(); cycleSpeed(); }} className="text-[9px] font-bold text-[#ffcc80]/70 flex gap-1 px-2 py-1 bg-white/5 rounded border border-white/10"><Gauge className="w-3 h-3" />{playbackRate}x</button>
                                    <button onClick={(e) => { e.stopPropagation(); setIsLooping(!isLooping); }} className={`p-1.5 rounded ${isLooping ? 'text-[#1a0f0a] bg-[#ffcc80]' : 'text-[#ffcc80]/30'}`}><Repeat className="w-4 h-4" /></button>
                                    <div className="flex items-center gap-2 w-20">{volume===0?<VolumeX className="w-3 h-3 text-[#ffcc80]/50"/>:<Volume2 className="w-3 h-3 text-[#ffcc80]/50"/>}<input type="range" min="0" max="1" step="0.1" value={volume} onChange={(e) => {setVolume(parseFloat(e.target.value)); playerRef.current?.setVolume(parseFloat(e.target.value))}} className="w-12 h-1 bg-white/20 rounded-full appearance-none accent-[#ffcc80]" /></div>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>

        {/* Footer Controls */}
        <div className={`sticky bottom-0 bg-[#bcaaa4] border-t-2 border-[#8d6e63] px-6 py-4 flex justify-between items-center z-20 shrink-0 ${isZenMode ? 'translate-y-full opacity-0 pointer-events-none' : ''} transition-all duration-500`}>
             <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/aged-paper.png')] opacity-70"></div>
             <div className="relative z-10 flex gap-2">{onPrev && (<button onClick={onPrev} disabled={!hasPrev} className="p-3 bg-[#d7ccc8] rounded-full text-[#3e2723] border border-[#a1887f] hover:bg-[#3e2723] hover:text-[#ffcc80] transition-colors"><ChevronLeft className="w-6 h-6" /></button>)}</div>
             <div className="flex gap-4 relative z-10">
                <button onClick={onToggleSave} className={`flex items-center gap-2 px-5 py-3 rounded-full font-bold text-sm shadow-md transition-all ${isSaved ? 'bg-[#3e2723] text-[#ffcc80] border-2 border-[#5d4037]' : 'bg-[#d7ccc8] text-[#3e2723] border border-[#a1887f]'}`}><Bookmark className={`w-5 h-5 ${isSaved?'fill-current':''}`}/><span>{isSaved?'Saved':'Save'}</span></button>
                <button onClick={() => navigator.clipboard.writeText(`${verse.sanskrit}\n\n${verse.translation}`)} className="flex items-center gap-2 text-[#3e2723] hover:bg-[#a1887f]/20 px-4 py-2 rounded-lg font-medium transition-colors"><Copy className="w-5 h-5"/><span>Copy</span></button>
             </div>
             <div className="relative z-10 flex gap-2">{onNext && (<button onClick={onNext} disabled={!hasNext} className="p-3 bg-[#d7ccc8] rounded-full text-[#3e2723] border border-[#a1887f] hover:bg-[#3e2723] hover:text-[#ffcc80] transition-colors"><ChevronRight className="w-6 h-6" /></button>)}</div>
        </div>

        {/* Zen & Pranayama Overlays */}
        {isZenMode && !isMeditating && <button onClick={() => setIsZenMode(false)} className="absolute top-4 right-4 z-[50] p-3 bg-black/20 text-white rounded-full animate-pulse"><Minimize2 className="w-6 h-6" /></button>}
        {isMeditating && (
            <div className="absolute inset-0 z-[60] bg-[#1a0f0a]/95 backdrop-blur-xl flex flex-col items-center justify-center animate-in fade-in">
                <button onClick={() => setIsMeditating(false)} className="absolute top-6 right-6 text-[#ffcc80]/50 hover:text-[#ffcc80]"><X className="w-8 h-8" /></button>
                <div className="relative w-72 h-72 flex items-center justify-center">
                    <div className="absolute inset-0 border-4 border-[#ffb300]/20 rounded-full animate-ping"></div>
                    <div className={`w-48 h-48 rounded-full border-4 border-saffron-500 shadow-[0_0_50px_rgba(255,160,0,0.4)] flex flex-col items-center justify-center bg-gradient-to-br from-[#3e2723] to-[#1a0f0a] transition-all duration-[4000ms] ease-in-out transform ${breathPhase==='Inhale'?'scale-125 opacity-100':breathPhase==='Hold'?'scale-125 opacity-90':'scale-90 opacity-70'}`}>
                        <span className="text-3xl font-epic font-bold text-saffron-100 uppercase mb-1">{breathPhase}</span>
                        <span className="text-xs text-saffron-400/80 font-serif italic">{breathPhase==='Inhale'?'Prana':breathPhase==='Hold'?'Kumbhaka':'Apana'}</span>
                    </div>
                </div>
                <div className="mt-12 text-center space-y-2 animate-pulse">
                    <p className="text-[#ffcc80] font-serif text-xl">{breathPhase==='Inhale'?'Draw the wisdom inward...':breathPhase==='Hold'?'Internalize the truth...':'Release all anxiety...'}</p>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default VerseDetail;