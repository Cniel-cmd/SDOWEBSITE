import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { UserCheck, Maximize2, Minimize2, ZoomIn, ZoomOut, Volume2 } from 'lucide-react';
import { Ticket } from '../../../types';
import { formatTicket } from '../../../lib/ticket';

interface DisplayBoardViewProps {
  tickets: Ticket[];
  displayVideoUrl?: string | null;
  lastCalledTicket?: Ticket | null;
}

const DISPLAY_DEPARTMENTS: string[] = [
  "OFFICE OF THE SCHOOLS DIVISION SUPERINTENDENT",
  "CURRICULUM IMPLEMENTATION DIVISION",
  "SCHOOL GOVERNANCE & OPERATIONS DIVISION"
];

// safe millis helper to avoid calling toMillis on FieldValue placeholders
function safeMillis(value: any): number {
  return value && typeof value.toMillis === 'function' ? value.toMillis() : 0;
}

// map sub-departments to their parent main department
const SUB_TO_MAIN: Record<string, string> = {
  "CASH": "CURRICULUM IMPLEMENTATION DIVISION",
  "ICTO UNIT": "SCHOOL GOVERNANCE & OPERATIONS DIVISION",
  // add more sub-departments here
};

// normalize + resolve to main department
function getMainDepartment(dept: string): string {
  const norm = dept.trim().toUpperCase();
  return SUB_TO_MAIN[norm] || norm;
}

export const DisplayBoardView: React.FC<DisplayBoardViewProps> = ({ tickets, displayVideoUrl = null, lastCalledTicket = null }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scale, setScale] = useState<number>(1);
  const [speechEnabled, setSpeechEnabled] = useState<boolean>(() => !!sessionStorage.getItem('display_speech_enabled'));

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const enableSpeech = () => {
    try {
      // speaking a short confirmation on user interaction should allow future speech
      const u = new SpeechSynthesisUtterance('Audio enabled');
      u.lang = 'en-US';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      sessionStorage.setItem('display_speech_enabled', '1');
      setSpeechEnabled(true);
    } catch (err) {
      console.error('Failed to enable speech:', err);
    }
  };

  const disableSpeech = () => {
    try {
      window.speechSynthesis.cancel();
    } catch (err) {
      // ignore
    }
    sessionStorage.removeItem('display_speech_enabled');
    setSpeechEnabled(false);
  };

  // 🔎 Debug: log unique department strings
  console.log([...new Set(tickets.map(t => t.department))]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  // use shared formatTicket helper

  // speak when a ticket becomes In Progress
  const prevServingRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const serving = tickets.filter(t => t.status === 'In Progress');
    const currentIds = new Set(serving.map(s => s.docId || s.id));
    const prev = prevServingRef.current;
    // find newly started tickets
    const newly = serving.filter(s => !prev.has(s.docId || s.id));
    if (newly.length > 0) {
      newly.forEach(nt => {
        try {
            if (speechEnabled) {
              const utter = new SpeechSynthesisUtterance(`Now serving ${formatTicket(nt)}`);
              utter.lang = 'en-US';
              window.speechSynthesis.cancel();
              window.speechSynthesis.speak(utter);
            }
        } catch (err) {
          console.error('Speech synth failed:', err);
        }
      });
    }
    prevServingRef.current = currentIds;
  }, [tickets]);

  // Speak when a ticket is explicitly called/recall (e.g., staff 'Call Again' or programmatic call)
  useEffect(() => {
    if (!lastCalledTicket) return;
    try {
      if (speechEnabled) {
        const msg = `Now serving ${formatTicket(lastCalledTicket)}`;
        const utter = new SpeechSynthesisUtterance(msg);
        utter.lang = 'en-US';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      }
    } catch (err) {
      console.error('Speech synth failed for lastCalledTicket:', err);
    }
  }, [lastCalledTicket, speechEnabled]);

  return (
    <motion.div
      key="display_board"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="space-y-8 flex flex-col"
      style={{ minHeight: 'calc(100vh - 80px)' }}
    >
      <div className="bg-slate-900 rounded-[3rem] p-8 shadow-2xl relative overflow-hidden flex-1 flex flex-col">
        <style>{`@keyframes blink { 0% { opacity: 1; } 50% { opacity: 0; } 100% { opacity: 1; } } .blink { animation: blink 1s step-start infinite; }`}</style>
        <div className="relative z-10 flex-1 flex flex-col">
          <div className="flex justify-between items-center mb-12">
            <div>
              <h2 className="text-4xl tracking-tighter" style={{ color: '#FAF9F6' }}>Live Queue Display</h2>
              <p className="font-medium mt-2" style={{ color: '#FAF9F6' }}>Real-time updates for selected departments</p>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={toggleFullscreen}
                className="bg-white/5 hover:bg-white/10 px-4 py-2 rounded-full border border-white/10 transition-all flex items-center gap-2"
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                style={{ color: '#FAF9F6' }}
              >
                {isFullscreen ? <Minimize2 size={16} style={{ color: '#FAF9F6' }} /> : <Maximize2 size={16} style={{ color: '#FAF9F6' }} />}
                <span className="text-xs font-bold uppercase tracking-widest" style={{ color: '#FAF9F6' }}>
                  {isFullscreen ? 'Exit' : 'Full'}
                </span>
              </button>

              <div className="flex items-center gap-2 bg-white/5 px-3 py-2 rounded-full border border-white/10" style={{ color: '#FAF9F6' }}>
                <button
                  onClick={() => setScale(s => Math.max(0.5, +(s - 0.1).toFixed(2)))}
                  title="Zoom Out"
                  className="p-1"
                >
                  <ZoomOut size={14} style={{ color: '#FAF9F6' }} />
                </button>
                <div className="text-xs font-bold px-2" style={{ color: '#FAF9F6' }}>{Math.round(scale * 100)}%</div>
                <button
                  onClick={() => setScale(s => Math.min(1.5, +(s + 0.1).toFixed(2)))}
                  title="Zoom In"
                  className="p-1"
                >
                  <ZoomIn size={14} style={{ color: '#FAF9F6' }} />
                </button>
              </div>
              <button
                onClick={() => { speechEnabled ? disableSpeech() : enableSpeech(); }}
                className={`bg-white/5 hover:bg-white/10 px-4 py-2 rounded-full border border-white/10 transition-all flex items-center gap-2 ${speechEnabled ? 'text-emerald-400' : 'text-slate-300'}`}
                title={speechEnabled ? 'Disable audio announcements' : 'Enable audio announcements'}
              >
                <Volume2 size={16} />
                <span className="text-xs font-bold uppercase tracking-widest">{speechEnabled ? 'Audio On' : 'Enable Audio'}</span>
              </button>

              {/* removed columns selector per request */}
              <div className="flex items-center gap-2 bg-white/5 px-4 py-2 rounded-full border border-white/10">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">Live System</span>
              </div>
            </div>
          </div>

            <div className="flex gap-8 flex-1">
              {/* Left column: Now Serving (top) then Waiting (bottom) */}
              <div className="flex-1 flex flex-col gap-6" style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                <div className="rounded-[1.5rem] p-6 h-1/2 flex flex-col bg-blue-600 border border-blue-700/40">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-3xl font-black" style={{ color: '#FAF9F6' }}>Now Serving</h3>
                    <div className="text-lg font-bold" style={{ color: '#FAF9F6' }}>{([...tickets].filter(t=>t.status==='In Progress').length)} active</div>
                  </div>
                  <div className="space-y-3 flex-1 pr-2 no-scrollbar" style={{ overflowY: 'auto', maxHeight: 'calc(3 * 7rem + 1rem)' }}>
                    {([...tickets].filter(t=>t.status==='In Progress')).length === 0 && <p className="text-white/90 italic">No active serving</p>}
                    {([...tickets].filter(t=>t.status==='In Progress')).map(t => (
                      <motion.div key={t.docId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between bg-blue-700/10 px-4 rounded-xl h-28">
                        <div>
                          <div className="text-5xl font-black blink" style={{ color: '#FAF9F6' }}>{formatTicket(t)}</div>
                          <div className="text-lg" style={{ color: '#FAF9F6' }}><UserCheck size={16} />{t.visitorName}</div>
                        </div>
                        <div className="text-sm font-bold" style={{ color: '#FAF9F6' }}>{getMainDepartment(t.department)}</div>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[1.5rem] p-6 h-1/2 flex flex-col bg-emerald-600 border border-emerald-700/40">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-3xl font-black" style={{ color: '#FAF9F6' }}>Waiting</h3>
                    <div className="text-lg font-bold" style={{ color: '#FAF9F6' }}>{(() => [...tickets].filter(t=>t.status==='Waiting').length)()} total</div>
                  </div>
                  <div className="space-y-3 flex-1 pr-2 no-scrollbar" style={{ overflowY: 'auto', maxHeight: 'calc(3 * 5rem + 1rem)' }}>
                    {([...tickets].filter(t=>t.status==='Waiting').length) === 0 && <p className="text-white/80 italic">No waiting tickets</p>}
                    {([...tickets].filter(t=>t.status==='Waiting')).map(t => (
                      <div key={t.docId} className="flex items-center justify-between bg-emerald-700/10 px-4 rounded-xl h-20">
                        <div>
                          <div className="text-2xl font-black" style={{ color: '#FAF9F6' }}>{formatTicket(t)}</div>
                          <div className="text-sm" style={{ color: '#FAF9F6' }}>{t.visitorName}</div>
                        </div>
                        <div className="text-sm font-bold" style={{ color: '#FAF9F6' }}>{t.subDepartment ?? getMainDepartment(t.department)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right column: Video (large) */}
              <div className="w-1/2 bg-black rounded-2xl overflow-hidden border border-white/10 flex flex-col h-full items-center justify-center">
                <div className="w-full h-full bg-black flex items-center justify-center overflow-hidden">
                  {displayVideoUrl ? (
                    <video src={displayVideoUrl} autoPlay loop muted playsInline controls title="Open landing page" onClick={() => { window.location.href = '/'; }} className="w-full h-full object-cover cursor-pointer" />
                  ) : (
                    <div className="text-slate-400 italic">No video uploaded. Upload from Admin Dashboard.</div>
                  )}
                </div>
              </div>
            </div>
        </div>

        {/* Global background glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-600/5 rounded-full blur-[120px]"></div>
      </div>

      {/* removed per-department 'Next' boxes as requested */}
    </motion.div>
  );
};

