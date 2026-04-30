/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect, useCallback, Component } from 'react';
import { 
  LogOut,
  ShieldCheck,
  Activity,
  LayoutDashboard,
  Volume2,
  VolumeX,
  AlertCircle
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { toPng } from 'html-to-image';

// Internal Imports
import { useQueue } from './hooks/useQueue';
import { query, collection, where, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { resolveDept, SUB_TO_MAIN } from './constants/departmentMap';
import { Department, PriorityStatus, Ticket, OperationType } from './types';
import { DEPARTMENTS, DEPARTMENT_PINS, SUB_DEPARTMENTS, COLORS } from './constants';
import { db, handleFirestoreError } from './lib/firebase';
// Feature Components
import { LandingView } from './components/features/Landing/LandingView';
import { KioskView } from './components/features/Kiosk/KioskView';
import { VisitorTicketView } from './components/features/Visitor/VisitorTicketView';
import { StaffLoginView } from './components/features/Staff/StaffLoginView';
import { StaffDashboardView } from './components/features/Staff/StaffDashboardView';
import { AdminDashboardView } from './components/features/Admin/AdminDashboardView';
import { DisplayBoardView } from './components/features/DisplayBoard/DisplayBoardView';
import { TicketDetailModal } from './components/features/Admin/TicketDetailModal';
import SDOLogo from "./assets/sdo-logo.webp";



import {
  getDocs,
  updateDoc,
  doc
} from "firebase/firestore";

// Error Boundary Component
interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorInfo: string;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorInfo: '' };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, errorInfo: error instanceof Error ? error.message : String(error) };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200 max-w-md w-full text-center">
            <div className="bg-red-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertCircle className="text-red-600 w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold mb-4">Something went wrong</h2>
            <p className="text-slate-500 mb-6 text-sm">The application encountered an unexpected error. Please try refreshing the page.</p>
            <div className="bg-slate-50 p-4 rounded-xl text-left mb-6 overflow-hidden">
              <p className="text-[10px] font-mono text-slate-400 uppercase mb-1">Error Details</p>
              <p className="text-xs font-mono text-red-500 break-all">{this.state.errorInfo}</p>
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold hover:bg-slate-800 transition-all"
            >
              Refresh Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const VIEW_HASH_MAP: Record<string, View> = {
  landing: 'landing',
  visitor: 'visitor',
  staff_login: 'staff_login',
  staff_dashboard: 'staff_dashboard',
  admin_dashboard: 'admin_dashboard',
  display_board: 'display_board',
};

type View = 'landing' | 'visitor' | 'staff_login' | 'staff_dashboard' | 'admin_dashboard' | 'display_board';

function getViewFromHash(): View {
  const hash = window.location.hash.replace('#', '');
  return VIEW_HASH_MAP[hash] ?? 'landing';
}

function setHashForView(view: View) {
  const hash = Object.entries(VIEW_HASH_MAP).find(([, value]) => value === view)?.[0] ?? 'landing';
  if (window.location.hash.replace('#', '') !== hash) {
    window.location.hash = hash;
  }
}

function getSelectedDeptFromStorage(): Department | null {
  const value = window.localStorage.getItem('queueSelectedDept');
  if (!value) return null;
  return value as Department;
}

function setSelectedDeptInStorage(dept: Department | null) {
  if (dept) {
    window.localStorage.setItem('queueSelectedDept', dept);
  } else {
    window.localStorage.removeItem('queueSelectedDept');
  }
}

function getPersistedAuth(): { view: View; selectedDept: Department; selectedSubDept?: string | null } | null {
  const view = window.localStorage.getItem('depedAuthView');
  const dept = window.localStorage.getItem('depedAuthDept');
  if (!view || !dept) return null;
  if (view !== 'staff_dashboard' && view !== 'admin_dashboard') return null;
  const subDept = window.localStorage.getItem('depedAuthSubDept');
  return { view: view as View, selectedDept: dept as Department, selectedSubDept: subDept ?? null } as any;
}

function persistAuth(view: View, dept: Department, subDept?: string | null) {
  window.localStorage.setItem('depedAuthView', view);
  window.localStorage.setItem('depedAuthDept', dept);
  if (subDept) window.localStorage.setItem('depedAuthSubDept', subDept);
  else window.localStorage.removeItem('depedAuthSubDept');
}

function clearAuth() {
  window.localStorage.removeItem('depedAuthView');
  window.localStorage.removeItem('depedAuthDept');
  window.localStorage.removeItem('depedAuthSubDept');
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueueApp />
    </ErrorBoundary>
  );
}

function QueueApp() {
  const {
    tickets,
    myTicketIds,
    lastResetInfo,
    isResetting,
    isCancelling,
    departmentPins,
    isLoadingPins,
    issueTicket,
    cancelTicket,
    displayVideoUrl,
    uploadDisplayVideo,
    deleteDisplayVideo,
    setDisplayVideoUrlDirect,
    handleNext,
    callTicket,
    handleComplete,
    updateDepartmentPin,
    resetDepartmentPins,
    handleManualReset,
    playChime,
    lastAddedTicket,
    lastCalledTicket,
    deleteTicket,
    restoreTicket,
    permanentlyDeleteTicket,
    announcement,
    setAnnouncement
  } = useQueue();
  

  


  const handleLogout = () => {
    // Clear persisted staff auth and local selection on logout
    clearAuth();
    setSelectedDept(null);
    setSelectedSubDept(null);
    setView('visitor');
  };

  

  const persistedAuth = getPersistedAuth();
  const [view, setView] = useState<View>(() => {
    // Prefer explicit URL hash when present, then persisted auth, then last appView, then landing
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      return VIEW_HASH_MAP[hash] ?? 'landing';
    }
    // If auth persisted, restore staff/admin view. Otherwise default to landing.
    if (persistedAuth?.view) return persistedAuth.view;
    return 'landing';
  });
  const [selectedDept, setSelectedDept] = useState<Department | null>(() => (persistedAuth as any)?.selectedDept ?? null);
  const [selectedSubDept, setSelectedSubDept] = useState<string | null>(() => (persistedAuth as any)?.selectedSubDept ?? null);
  const [visitorData, setVisitorData] = useState({ name: '', id: '', purpose: '', priority: 'Regular' as PriorityStatus });
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [lastTicket, setLastTicket] = useState<Ticket | null>(null);
  const [lastTicketDocId, setLastTicketDocId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('lastTicketDocId');
    } catch (e) {
      return null;
    }
  });
  const [selectedTicketForDetail, setSelectedTicketForDetail] = useState<Ticket | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const ticketRef = useRef<HTMLDivElement | null>(null);

  const clearLastTicket = useCallback(() => {
    setLastTicket(null);
    setLastTicketDocId(null);
    try {
      window.localStorage.removeItem('lastTicketDocId');
    } catch (e) {
      // ignore
    }
  }, []);

  useEffect(() => {
    setHashForView(view);
  }, [view]);

  // Persist last ticket docId so visitor view can survive refresh
  useEffect(() => {
    try {
      if (lastTicket && lastTicket.docId) {
        window.localStorage.setItem('lastTicketDocId', lastTicket.docId);
        setLastTicketDocId(lastTicket.docId);
      } else {
        window.localStorage.removeItem('lastTicketDocId');
        setLastTicketDocId(null);
      }
    } catch (e) {
      // ignore
    }
  }, [lastTicket]);

  // When tickets update, if we have a persisted docId restore lastTicket
  useEffect(() => {
    if (!lastTicket && lastTicketDocId) {
      const found = tickets.find(t => t.docId === lastTicketDocId);
      if (found) setLastTicket(found);
    }
  }, [tickets, lastTicketDocId, lastTicket]);

  // persist the last-view so refresh restores it when no hash is present
  useEffect(() => {
    try {
      window.localStorage.setItem('appView', view);
    } catch (e) {
      // ignore
    }
  }, [view]);

  useEffect(() => {
    setSelectedDeptInStorage(selectedDept);
  }, [selectedDept]);

  useEffect(() => {
    const handleHashChange = () => {
      const nextView = getViewFromHash();
      setView(nextView);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Real-time listener for sound notifications on Display Board
  React.useEffect(() => {
    if (view === 'display_board' && soundEnabled) {
      const q = query(
        collection(db, 'tickets'),
        where('status', '==', 'In Progress'),
        orderBy('servedAt', 'desc'),
        limit(1)
      );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          const latestServed = snapshot.docs[0].data();
          const servedAt = latestServed.servedAt?.toDate();
          if (servedAt && (new Date().getTime() - servedAt.getTime()) < 5000) {
            playChime();
          }
        }
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, 'tickets');
      });
      return () => unsubscribe();
    }
  }, [view, soundEnabled, playChime]);

  // Staff dashboard: play a notification when a new 'Waiting' ticket is added that matches this staff's dept/sub
  useEffect(() => {
    if (view !== 'staff_dashboard' || !selectedDept || !lastAddedTicket) return;
    try {
      const normalized = resolveDept(selectedDept);
      if (resolveDept(lastAddedTicket.department) !== normalized) return;
      if (selectedSubDept) {
        if (!lastAddedTicket.subDepartment) return;
        if (lastAddedTicket.subDepartment.toString().trim().toUpperCase() !== selectedSubDept.toString().trim().toUpperCase()) return;
      }
      if (!soundEnabled) return;
      const toMillis = (v: any) => (v && typeof v.toDate === 'function') ? v.toDate().getTime() : (typeof v === 'number' ? v : 0);
      const createdAtMs = toMillis(lastAddedTicket.createdAt);
      if (createdAtMs === 0 || (Date.now() - createdAtMs) < 10000) {
        playChime();
      }
    } catch (err) {
      console.error('Error in staff notification effect:', err);
    }
  }, [lastAddedTicket, view, selectedDept, selectedSubDept, soundEnabled, playChime]);

  // Visitor Flow: Issue Ticket
  const handleIssueTicket = async (dept: Department | null, visitor: any) => {
    if (!dept || !visitor.name) {
      setError('Please select a department and enter your name');
      return;
    }
    if (!visitor.purpose || visitor.purpose.toString().trim() === '') {
      setError('Please provide the purpose of your visit');
      return;
    }

    try {
      const ticket = await issueTicket(dept, visitor);
      setLastTicket(ticket);
      setView('visitor');
      setError('');
      // Reset form
      setSelectedDept(null);
      setVisitorData({ name: '', id: '', purpose: '', priority: 'Regular' });
    } catch (err) {
      console.error('Issue ticket error:', err);
      setError(err instanceof Error ? `Failed to issue ticket: ${err.message}` : 'Failed to issue ticket. Please try again.');
    }
  };

  // Staff Flow: Login
  const handleStaffLogin = () => {
    if (!selectedDept) {
      setError('Please select a department');
      return;
    }
    // Determine whether the selectedDept is actually a sub-department (case-insensitive).
    const authDept = selectedDept; // department selected from STAFF_AUTH_DEPARTMENTS
    const foundSubKey = authDept ? Object.keys(SUB_TO_MAIN).find(k => k.toUpperCase() === authDept.toUpperCase()) : undefined;
    const isSub = !!foundSubKey;
    const effectiveMain = isSub ? (SUB_TO_MAIN as any)[foundSubKey as string] : resolveDept(authDept as string);
    const effectiveSub = isSub ? authDept as string : selectedSubDept ?? null;

    // If the effective main department has sub-departments, require a sub-department selection (except ICTO UNIT)
    const subList = (SUB_DEPARTMENTS as any)[effectiveMain];
    if (effectiveMain !== 'ICTO UNIT' && subList && subList.length > 0 && !effectiveSub) {
      setError('Please select your sub-department');
      return;
    }

    // Validate PIN against the originally selected authDept (so sub-department PINs still work)
    const pinForAuth = (departmentPins as Record<string, string>)[String(authDept)];
    if (passcode === pinForAuth) {
      // Route to admin dashboard when the effective main department is ICTO UNIT
      const nextView = effectiveMain === 'ICTO UNIT' ? 'admin_dashboard' : 'staff_dashboard';
      // Persist normalized main dept and sub-dept for filtering, but keep authDept logic for PINs/views
      setSelectedDept(effectiveMain);
      setSelectedSubDept(effectiveSub);
      setView(nextView);
      persistAuth(nextView, effectiveMain, effectiveSub ?? null);
      setError('');
      setPasscode('');
    } else {
      setError('Invalid PIN code');
    }
  };

  // Download Ticket as Image
  const downloadTicket = async () => {
    if (ticketRef.current === null) return;
    try {
      const dataUrl = await toPng(ticketRef.current, { cacheBust: true });
      const link = document.createElement('a');
      link.download = `deped-ticket-${liveTicket?.id || 'queue'}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to download ticket', err);
    }
  };

  // Computed Stats
  const myActiveTickets = useMemo(() => {
    return tickets.filter(t => 
      myTicketIds.includes(t.docId || '') && 
      t.status !== 'Completed' && 
      t.status !== 'Cancelled'
    );
  }, [tickets, myTicketIds]);

  const liveTicket = useMemo(() => {
    if (!lastTicket) return null;
    return tickets.find(t => t.docId === lastTicket.docId) || lastTicket;
  }, [tickets, lastTicket]);

  const deptStats = useMemo(() => {
    if (!selectedDept) return null;
    const normalizedDept = resolveDept(selectedDept);
    const deptTickets = tickets.filter(t =>
      resolveDept(t.department) === normalizedDept &&
      (selectedSubDept ? (t.subDepartment || '').toString().trim().toUpperCase() === selectedSubDept.toString().trim().toUpperCase() : true)
    );
    return {
      active: deptTickets.find(t => t.status === 'In Progress'),
      waiting: deptTickets.filter(t => t.status === 'Waiting').length,
      completed: deptTickets.filter(t => t.status === 'Completed').length,
      cancelled: deptTickets.filter(t => t.status === 'Cancelled').length,
    };
  }, [tickets, selectedDept, selectedSubDept]);

  const allStats = useMemo(() => {
    const nonAdminTickets = tickets.filter(t => t.department !== 'ICTO UNIT');
    return {
      total: nonAdminTickets.length,
      completed: nonAdminTickets.filter(t => t.status === 'Completed').length,
      waiting: nonAdminTickets.filter(t => t.status === 'Waiting').length,
      cancelled: nonAdminTickets.filter(t => t.status === 'Cancelled').length,
    };
  }, [tickets]);

  const analyticsData = useMemo(() => {
    const nonAdminTickets = tickets.filter(t => t.department !== 'ICTO UNIT');
    const chartData = DEPARTMENTS.filter(dept => dept !== 'ICTO UNIT').map(dept => ({
      name: dept,
      tickets: nonAdminTickets.filter(t => t.department === dept).length
    }));
    const statusCounts = ['Waiting', 'In Progress', 'Completed', 'Cancelled'].map(status => ({
      name: status,
      value: nonAdminTickets.filter(t => t.status === status).length
    }));
    return { chartData, statusCounts };
  }, [tickets]);


  // Ensure the app opens to the landing page by default
  useEffect(() => {
    const initialView = getViewFromHash();
    if (initialView === 'landing') {
      setHashForView('landing');
    }
    setView(initialView);
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <button 
          onClick={() => setView('landing')}
        
          title="Go to Landing Page"
          >
              <img src={SDOLogo} alt="SDO Logo" className="w-10 h-10 object-contain" />
          </button>
          <div>
            <h1 className="font-bold text-xl tracking-tight">DepEd Makati Smart Queue</h1>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Official Management System</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {view === 'landing' && (
            <>
              <button 
                onClick={() => setView('display_board')}
                className="text-slate-400 hover:text-blue-600 transition-colors p-2 rounded-lg hover:bg-blue-50"
                title="Live Queue Display"
              >
                <Activity size={20} />
              </button>
              <button 
                onClick={() => setView('staff_login')}
                className="text-slate-400 hover:text-emerald-600 transition-colors p-2 rounded-lg hover:bg-emerald-50"
                title="Staff Login"
              >
                <LayoutDashboard size={20} />
              </button>
            </>
          )}
          {view === 'display_board' && (
            <button 
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-lg transition-all ${soundEnabled ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-400'}`}
              title={soundEnabled ? 'Mute Sound' : 'Unmute Sound'}
            >
              {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
          )}
          {(view === 'visitor' || view === 'display_board') && (
            <button 
              onClick={() => { 
                setView('landing'); 
                clearLastTicket(); 
                setError('');
              }}
              className="flex items-center gap-2 text-slate-500 hover:text-slate-800 transition-colors font-medium text-sm"
            >
              <LogOut size={18} />
              Exit
            </button>
          )}
        </div>
      </header>

      <main className={view === 'display_board' ? 'w-full p-2' : 'max-w-4xl mx-auto p-6'}>
        <AnimatePresence mode="wait">
          {view === 'landing' && (
            <LandingView 
              myActiveTickets={myActiveTickets}
              tickets={tickets}
              onSetAppointment={() => { clearLastTicket(); setView('visitor'); }}
              onViewTicket={(ticket) => { setLastTicket(ticket); setView('visitor'); }}
            />
          )}

          {view === 'visitor' && !lastTicket && (
            <KioskView 
              selectedDept={selectedDept}
              setSelectedDept={setSelectedDept}
              visitorData={visitorData}
              setVisitorData={setVisitorData}
              error={error}
              onIssueTicket={handleIssueTicket}
            />
          )}

          {view === 'visitor' && liveTicket && (
            <VisitorTicketView 
              liveTicket={liveTicket}
              tickets={tickets}
              ticketRef={ticketRef}
              onDownload={downloadTicket}
              onExit={() => { clearLastTicket(); setView('landing'); setVisitorData({ name: '', id: '', purpose: '', priority: 'Regular' }); }}
              onCancel={cancelTicket}
              onSetAnotherAppointment={() => { clearLastTicket(); setView('visitor'); }}
              isCancelling={isCancelling}
            />
          )}

          {view === 'staff_login' && (
            <StaffLoginView 
              selectedDept={selectedDept}
              setSelectedDept={setSelectedDept}
              selectedSubDept={selectedSubDept}
              setSelectedSubDept={setSelectedSubDept}
              passcode={passcode}
              setPasscode={setPasscode}
              error={error}
              onLogin={handleStaffLogin}
            />
          )}

          {view === 'staff_dashboard' && selectedDept && deptStats && (
            <StaffDashboardView 
              selectedDept={selectedDept}
              selectedSubDept={selectedSubDept}
              deptStats={deptStats}
              tickets={tickets}
              announcement={announcement}
              lastAddedTicket={lastAddedTicket}
              onLogout={handleLogout}
              onNext={handleNext}
              onCallTicket={callTicket}
              onComplete={handleComplete}
              onSelectSubDept={(sub) => setSelectedSubDept(sub)}
            />
          )}
          

          {view === 'display_board' && (
            <DisplayBoardView tickets={tickets} displayVideoUrl={displayVideoUrl} lastCalledTicket={lastCalledTicket} />
          )}

          {view === 'admin_dashboard' && (
            <AdminDashboardView 
              tickets={tickets}
              allStats={allStats}
              analyticsData={analyticsData}
              lastResetInfo={lastResetInfo}
              departmentPins={departmentPins}
              isLoadingPins={isLoadingPins}
              onUpdatePin={updateDepartmentPin}
              onResetPins={resetDepartmentPins}
              onLogout={() => { clearAuth(); setView('staff_login'); setSelectedDept(null); setPasscode(''); setError(''); }}
              onSelectTicket={setSelectedTicketForDetail}
              onResetStatistics={() => handleManualReset('Admin Unit')}
              isResetting={isResetting}
              onDeleteTicket={deleteTicket}
              onRestoreTicket={restoreTicket}
              onPermanentlyDeleteTicket={permanentlyDeleteTicket}
              announcement={announcement}
              onSetAnnouncement={setAnnouncement}
            />
          )}
        </AnimatePresence>
      </main>

      {selectedTicketForDetail && (
        <TicketDetailModal 
          ticket={selectedTicketForDetail}
          onClose={() => setSelectedTicketForDetail(null)}
        />
      )}
    </div>
  );
}
