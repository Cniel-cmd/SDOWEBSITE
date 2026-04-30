import React from 'react';
import sdoLogo from '../../../assets/sdo-logo.webp';
import { motion } from 'motion/react';
import { LogOut, CheckCircle2, ArrowRight, UserCheck, Clock } from 'lucide-react';
import { Department, Ticket } from '../../../types';
import { formatTicket } from '../../../lib/ticket';
import { resolveDept } from '../../../constants/departmentMap';



export function formatTime(value: any): string {
  if (value && typeof value.toDate === "function") {
    return value
      .toDate()
      .toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return "Just now";
}


interface StaffDashboardViewProps {
  selectedDept: Department;
  selectedSubDept: string | null;
  deptStats: {  
    active: Ticket | undefined;
    waiting: number;
    completed: number;
    cancelled: number;
   };
  tickets: Ticket[];
  onLogout: () => void;
  onNext: (dept: Department, subDept: string | null) => void | Promise<void>;
  onComplete: (id: string) => void | Promise<void>;
  onCallTicket: (ticketDocId: string, force?: boolean) => void | Promise<void>;
  onSelectSubDept: (subDept: string | null) => void;
  announcement?: { text: string; targets: string[] };
}

export const StaffDashboardView: React.FC<StaffDashboardViewProps> = ({
  selectedDept,
  selectedSubDept,
  deptStats,
  tickets,
  onLogout,
  onNext,
  onComplete,
  onCallTicket,
  onSelectSubDept
  ,announcement
}) => {
  const annAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const lastAnnouncementRef = React.useRef<string | null>(null);
  const notificationAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const notificationIntervalRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!announcement || !announcement.text) return;
    const targets = announcement.targets || [];
    const normalizedTarget = (selectedSubDept || selectedDept).toString().trim().toUpperCase();
    const matches = targets.includes('ALL') || targets.map(t => t.toString().toUpperCase()).includes(normalizedTarget);
    if (!matches) return;
    if (lastAnnouncementRef.current === announcement.text) return; // avoid repeating
    lastAnnouncementRef.current = announcement.text;

    // play chime then speak announcement
    try {
      if (!annAudioRef.current) annAudioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/656/656-preview.mp3');
      annAudioRef.current.currentTime = 0;
      annAudioRef.current.play().catch(() => {});
    } catch (e) {
      // ignore audio errors
    }

    try {
      const utter = new SpeechSynthesisUtterance(announcement.text);
      utter.lang = 'en-US';
      utter.rate = 1;
      utter.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch (e) {
      // speech may be blocked by browser until user interaction
    }
  }, [announcement, selectedDept, selectedSubDept]);

  // Play a short notification chime repeatedly while there are waiting tickets.
  React.useEffect(() => {
    const intervalMs = 2000; // repeat every ~2 seconds
    if (deptStats.waiting > 0) {
      try {
        if (!notificationAudioRef.current) notificationAudioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        notificationAudioRef.current.currentTime = 0;
        notificationAudioRef.current.play().catch(() => {});
      } catch (e) {
        // ignore
      }

      if (notificationIntervalRef.current == null) {
        notificationIntervalRef.current = window.setInterval(() => {
          try {
            if (notificationAudioRef.current) {
              notificationAudioRef.current.currentTime = 0;
              notificationAudioRef.current.play().catch(() => {});
            }
          } catch (e) {
            // ignore
          }
        }, intervalMs) as unknown as number;
      }
    } else {
      if (notificationIntervalRef.current != null) {
        clearInterval(notificationIntervalRef.current as number);
        notificationIntervalRef.current = null;
      }
      if (notificationAudioRef.current) {
        try {
          notificationAudioRef.current.pause();
          notificationAudioRef.current.currentTime = 0;
        } catch (e) { /* ignore */ }
      }
    }

    return () => {
      if (notificationIntervalRef.current != null) {
        clearInterval(notificationIntervalRef.current as number);
        notificationIntervalRef.current = null;
      }
    };
  }, [deptStats.waiting]);

  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>({});
  const toggleExpand = (id: string) => {
    setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };
  const [historyType, setHistoryType] = React.useState<'completed' | 'cancelled' | null>(null);
  const closeHistory = () => setHistoryType(null);
  return (
    <motion.div 
      key="staff_dashboard"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <div className="flex justify-between items-center mb-8 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl overflow-hidden">
            <img src={sdoLogo} alt="SDO Logo" className="w-full h-full object-cover" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{selectedSubDept ?? selectedDept} Dashboard</h2>
            <p className="text-xs text-slate-500 font-medium">Managing queue for {new Date().toLocaleDateString()}</p>
          </div>
        </div>
        
        <button 
          onClick={onLogout}
          className="flex items-center gap-2 text-red-500 hover:text-red-700 transition-colors font-bold text-sm bg-red-50 px-4 py-2 rounded-xl"
        >
          <LogOut size={18} /> Logout
        </button>
      </div>
      {/* History Modal */}
      {historyType && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/40">
          <div className="bg-white rounded-2xl p-6 w-full max-w-2xl shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h4 className="font-bold text-lg">{historyType === 'completed' ? 'Completed Tickets' : 'Cancelled Tickets'}</h4>
              <button onClick={closeHistory} className="text-sm text-slate-500">Close</button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {tickets
                .filter(t => t.status === (historyType === 'completed' ? 'Completed' : 'Cancelled') && resolveDept(t.department) === resolveDept(selectedDept) && (selectedSubDept ? (t.subDepartment || '').toString().trim().toUpperCase() === selectedSubDept.toString().trim().toUpperCase() : true))
                .map(t => (
                  <div key={t.docId} className="p-3 border rounded-md flex justify-between items-center">
                    <div>
                      <div className="font-bold">{t.visitorName}</div>
                      <div className="text-sm text-slate-500">{t.visitorId || 'No contact'}</div>
                      <div className="text-xs text-slate-400">Ticket: {t.id}</div>
                      <div className="mt-2">
                        <div
                          style={expandedIds[t.docId || t.id] ? undefined : { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' } as React.CSSProperties}
                          className="text-sm text-slate-500 max-w-xs"
                        >
                          {t.purpose || 'No purpose specified'}
                        </div>
                        {t.purpose && t.purpose.length > 80 && (
                          <button
                            onClick={(e) => { e.stopPropagation(); toggleExpand(t.docId || t.id); }}
                            className="text-xs text-blue-600 hover:underline mt-1"
                          >
                            {expandedIds[t.docId || t.id] ? 'Show less' : 'Show more'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-slate-400">{t.createdAt ? new Date((t.createdAt as any).toDate()).toLocaleString() : ''}</div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {announcement && announcement.text && (() => {
        const targets = announcement.targets || [];
        const matches = targets.includes('ALL') || targets.map(t => t.toString().toUpperCase()).includes((selectedSubDept || selectedDept).toString().toUpperCase());
        if (!matches) return null;
        return (
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 p-4 rounded-2xl mb-4">
            <strong className="block font-bold">Announcement</strong>
            <div className="mt-1 text-sm">{announcement.text}</div>
          </div>
        );
      })()}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">Waiting</p>
          <p className="text-3xl font-black text-blue-600">{deptStats.waiting}</p>
        </div>
        <button onClick={() => setHistoryType('completed')} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-left">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">Completed</p>
          <p className="text-3xl font-black text-emerald-600">{deptStats.completed}</p>
        </button>
        <button onClick={() => setHistoryType('cancelled')} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm text-left">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">Cancelled</p>
          <p className="text-3xl font-black text-red-600">{deptStats.cancelled}</p>
        </button>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-400 uppercase mb-1">Total Today</p>
          <p className="text-3xl font-black text-slate-600">{deptStats.waiting + deptStats.completed + deptStats.cancelled + (deptStats.active ? 1 : 0)}</p>
        </div>
      </div>

      {/* Active Ticket */}
      <div className="bg-slate-900 text-white rounded-[2rem] p-8 shadow-2xl relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex justify-between items-start mb-8">
            <div>
              <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">Currently Serving</p>
              {deptStats.active ? (
                <h3 className="text-7xl font-black tracking-tighter mt-2">{formatTicket(deptStats.active)}</h3>
              ) : (
                <h3 className="text-4xl font-bold text-slate-600 mt-4 italic">No Active Ticket</h3>
              )}
            </div>
            {deptStats.active && (
              <div className="bg-blue-500/20 text-blue-400 px-4 py-2 rounded-full text-xs font-bold border border-blue-500/30">
                IN PROGRESS
              </div>
            )}
          </div>

          {deptStats.active && (
            <div className="space-y-4 mb-8">
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <UserCheck className="text-slate-400" size={20} />
                  <span className="font-medium">{deptStats.active.visitorName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="text-slate-400" size={20} />
                  <span className="font-medium">Started {deptStats.active.servedAt ? new Date(deptStats.active.servedAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Just now'}</span>
                </div>
              </div>
              <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                <p className="text-xs font-bold text-slate-500 uppercase mb-1 tracking-wider">Purpose of Visit</p>
                <p className="text-sm text-slate-300">{deptStats.active.purpose || 'No purpose specified'}</p>
              </div>
            </div>
          )}

              <div className="flex gap-4">
                {deptStats.active ? (
                  <>
                    <button 
                      onClick={() => onComplete(deptStats.active!.docId!)}
                      className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-4 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 size={24} /> Complete Transaction
                    </button>
                    <button
                      onClick={() => onCallTicket(deptStats.active!.docId!, true)}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2"
                    >
                      Call Again
                    </button>
                  </>
                ) : (
                  <button 
                    onClick={() => onNext(selectedDept!, selectedSubDept)}
                    disabled={deptStats.waiting === 0}
                    className={`flex-1 py-4 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2 ${
                      deptStats.waiting > 0 
                        ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-900/40' 
                        : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    <ArrowRight size={24} /> Call Next Ticket
                  </button>
                )}
              </div>
        </div>
        {/* Decorative background element */}
        <div className="absolute -right-20 -bottom-20 w-64 h-64 bg-blue-600/10 rounded-full blur-3xl"></div>
      </div>

      {/* Waiting List */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
          <h4 className="font-bold text-slate-700">Waiting Queue</h4>
          <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-bold">{deptStats.waiting} People</span>
        </div>
        <div className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto">
          {
            // create a single consistent filtered list for the waiting queue
            (() => {
              const filtered = tickets
                .filter(t =>
                  resolveDept(t.department) === resolveDept(selectedDept) &&
                  // only show tickets for the staff's selected sub-department when set (case-insensitive)
                  (selectedSubDept ? (t.subDepartment || '').toString().trim().toUpperCase() === selectedSubDept.toString().trim().toUpperCase() : true) &&
                  t.status === 'Waiting'
                )
                .sort((a, b) => {
                  if (a.priorityStatus === 'Priority' && b.priorityStatus === 'Regular') return -1;
                  if (a.priorityStatus === 'Regular' && b.priorityStatus === 'Priority') return 1;
                  return 0;
                });

              if (filtered.length === 0) {
                return (
                  <div className="p-12 text-center text-slate-400 italic">
                    Queue is empty.
                  </div>
                );
              }

              return filtered.map(ticket => (
                <div
                  key={ticket.id}
                  onClick={() => { if (!deptStats.active) onCallTicket(ticket.docId!); }}
                  className={`px-6 py-4 flex justify-between items-center hover:bg-slate-50 transition-colors ${deptStats.active ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl flex flex-col items-center justify-center font-bold text-sm bg-slate-100 text-slate-700">
                      <div className="text-lg">{formatTicket(ticket)}</div>
                      <div className="text-[10px] text-slate-500 mt-1 truncate max-w-[6rem] text-center break-words">{(ticket.subDepartment || ticket.department)}</div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">{ticket.visitorName}</p>
                      <p className="text-xs text-slate-500">Issued {ticket.createdAt ? new Date(ticket.createdAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Just now'}</p>
                      <div className="mt-1">
                        <div
                          style={expandedIds[ticket.docId || ticket.id] ? undefined : { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' } as React.CSSProperties}
                          className="text-sm text-slate-500 max-w-xs"
                        >
                          {ticket.purpose || 'No purpose specified'}
                        </div>
                        {ticket.purpose && ticket.purpose.length > 80 && (
                          <button
                            onClick={(e) => { e.stopPropagation(); toggleExpand(ticket.docId || ticket.id); }}
                            className="text-xs text-blue-600 hover:underline mt-1"
                          >
                            {expandedIds[ticket.docId || ticket.id] ? 'Show less' : 'Show more'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500">
                      Waiting
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); onCallTicket(ticket.docId!, true); }}
                      className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700"
                    >Recall</button>
                  </div>
                </div>
              ));
            })()
          }
        </div>
      </div>
    </motion.div>
  );
};
