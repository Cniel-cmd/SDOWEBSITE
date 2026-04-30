import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { LogOut, BarChart as BarChartIcon, PieChart as PieChartIcon, Users, CheckCircle2, AlertCircle, XCircle, ShieldCheck, RotateCcw } from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie,
  Legend
} from 'recharts';
import { Ticket, Department } from '../../../types';
import { DEPARTMENTS, COLORS, STAFF_AUTH_DEPARTMENTS } from '../../../constants';

interface AdminDashboardViewProps {
  tickets: Ticket[];
  allStats: {
    total: number;
    completed: number;
    waiting: number;
    cancelled: number;
  };
  analyticsData: {
    chartData: any[];
    statusCounts: any[];
  };
  lastResetInfo: { date: Date; by: string } | null;
  departmentPins: Record<Department, string>;
  isLoadingPins: boolean;
  onUpdatePin: (dept: Department, pin: string) => Promise<void>;
  onResetPins: () => Promise<void>;
  onLogout: () => void;
  onSelectTicket: (ticket: Ticket) => void;
  onResetStatistics: () => void;
  isResetting: boolean;
  onDeleteTicket?: (ticketDocId: string) => Promise<void>;
  onRestoreTicket?: (ticketDocId: string) => Promise<void>;
  onPermanentlyDeleteTicket?: (ticketDocId: string) => Promise<void>;
  announcement: { text: string; targets: string[] };
  onSetAnnouncement: (text: string, targets: string[]) => Promise<void> | void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  tickets,
  allStats,
  analyticsData,
  lastResetInfo,
  departmentPins,
  isLoadingPins,
  onUpdatePin,
  onResetPins,
  onLogout,
  onSelectTicket,
  onResetStatistics,
  isResetting,
  onDeleteTicket,
  onRestoreTicket,
  onPermanentlyDeleteTicket,
  announcement,
  onSetAnnouncement
}) => {
  const [pinValues, setPinValues] = useState<Record<Department, string>>(departmentPins);
  const [pinTypes, setPinTypes] = useState<Record<Department, 'pin' | 'password'>>(() => {
    return (Object.keys(departmentPins) as Department[]).reduce((acc, dept) => {
      acc[dept] = 'pin';
      return acc;
    }, {} as Record<Department, 'pin' | 'password'>);
  });
  const [savingDept, setSavingDept] = useState<Department | null>(null);
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const chartsRef = useRef<HTMLDivElement | null>(null);
  const pinRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [manualUrl, setManualUrl] = useState<string>('');
  // announcement editor state
  const [announcementText, setAnnouncementText] = useState<string>(announcement?.text || '');
  const [announcementTargets, setAnnouncementTargets] = useState<string[]>(announcement?.targets || []);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [showTrashModal, setShowTrashModal] = useState(false);
  const [showPinsModal, setShowPinsModal] = useState(false);
  const [selectedDeptDetails, setSelectedDeptDetails] = useState<Department | null>(null);
  const [detailTab, setDetailTab] = useState<'served' | 'cancelled'>('served');

  useEffect(() => {
    setPinValues(departmentPins);
    setPinTypes(prev => {
      const next = { ...prev } as Record<Department, 'pin' | 'password'>;
      (Object.keys(departmentPins) as Department[]).forEach(dept => {
        if (!next[dept]) next[dept] = 'pin';
      });
      return next;
    });
  }, [departmentPins]);

  const pinDepartments = Object.keys(departmentPins) as Department[];

  const scrollToSection = (ref: React.RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePinTypeChange = (dept: Department, type: 'pin' | 'password') => {
    setPinTypes(prev => ({ ...prev, [dept]: type }));
    setPinValues(prev => ({
      ...prev,
      [dept]: type === 'pin' ? (prev[dept] || '').replace(/\D/g, '') : prev[dept]
    }));
  };

  const handlePinValueChange = (dept: Department, value: string) => {
    const normalized = pinTypes[dept] === 'pin' ? value.replace(/\D/g, '') : value;
    setPinValues(prev => ({ ...prev, [dept]: normalized }));
  };

  const handleSavePin = async (dept: Department) => {
    setPinMessage(null);
    setPinError(null);
    setSavingDept(dept);
    try {
      await onUpdatePin(dept, pinValues[dept]);
      setPinMessage(`${dept} PIN saved successfully.`);
    } catch (err) {
      console.error(err);
      setPinError('Unable to save PIN. Try again.');
    } finally {
      setSavingDept(null);
    }
  };

  const handleResetPins = async () => {
    setPinMessage(null);
    setPinError(null);
    setSavingDept(null);
    try {
      await onResetPins();
      setPinMessage('All department PINs reset to defaults.');
    } catch (err) {
      console.error(err);
      setPinError('Unable to reset PINs. Try again.');
    }
  };

  // Admin verification PIN (change only in code/VSCode)
  const ADMIN_PIN = 'Admin123';
  const handleVerifyAndReset = () => {
    const entered = adminPin || '';
    const trimmed = entered.trim();
    const normalized = trimmed.replace(/\s+/g, '');
    // small debug log to help diagnose mismatches during development
    // remove or comment out in production
    // eslint-disable-next-line no-console
    console.debug('Admin PIN verify', { entered, trimmed, normalized, expected: ADMIN_PIN });
    if (normalized === ADMIN_PIN) {
      setShowResetModal(false);
      setAdminPin('');
      setResetError(null);
      onResetStatistics();
    } else {
      setResetError('Incorrect admin PIN.');
    }
  };

  return (
    <motion.div 
      key="admin_dashboard"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-8"
    >
      <div className="flex justify-between items-center mb-8 bg-slate-900 p-6 rounded-3xl text-white shadow-xl">
        <div className="flex items-center gap-4">
          <div className="bg-blue-600 w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-xl">
            A
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">System-Wide Overview</h2>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-slate-400 text-xs">Consolidated analytics</p>
              {lastResetInfo && (
                <span className="text-[10px] bg-white/10 text-slate-300 px-2 py-0.5 rounded-full border border-white/5">
                  Last Reset: {lastResetInfo.date.toLocaleDateString()} by {lastResetInfo.by}
                </span>
              )}
            </div>
          </div>
          {/* Manual URL input removed per request */}
        </div>
          <div className="flex flex-col gap-4 lg:flex-row lg:gap-6 items-center">
          <button 
            onClick={() => scrollToSection(chartsRef)}
            className="flex-1 text-slate-700 hover:text-slate-900 transition-colors font-bold text-sm bg-slate-100 hover:bg-slate-200 px-4 py-3 rounded-3xl"
          >
            <div className="flex items-center justify-center gap-2">
              <BarChartIcon size={18} /> View Graphs
            </div>
          </button>
          
          <button 
            onClick={() => scrollToSection(feedRef)}
            className="flex-1 text-slate-700 hover:text-slate-900 transition-colors font-bold text-sm bg-slate-100 hover:bg-slate-200 px-4 py-3 rounded-3xl"
          >
            <div className="flex items-center justify-center gap-2">
              <PieChartIcon size={18} /> Live Activity
            </div>
          </button>
          <button 
            onClick={onLogout}
            className="flex-1 text-red-700 hover:text-red-900 transition-colors font-bold text-sm bg-red-100 hover:bg-red-200 px-4 py-3 rounded-3xl"
          >
            <div className="flex items-center justify-center gap-2">
              <LogOut size={18} /> Logout
            </div>
          </button>
        </div>
      </div>
      {/* Display Video Upload */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
        <div className="mb-6">
          <h4 className="font-bold text-slate-700 mb-2">System Announcement</h4>
          <p className="text-sm text-slate-500 mb-3">Write a message for selected staff dashboards. Choose recipients below (or choose All).</p>
          <textarea
            value={announcementText}
            onChange={e => setAnnouncementText(e.target.value)}
            placeholder="Enter announcement for staff dashboards"
            className="w-full p-3 rounded-xl border border-slate-200 mb-3"
            rows={3}
          />
          <div className="flex items-center gap-3 mb-3">
            <select
              multiple
              value={announcementTargets}
              onChange={e => setAnnouncementTargets(Array.from(e.target.selectedOptions).map(o => o.value))}
              className="w-full p-2 rounded-xl border border-slate-200 bg-slate-50"
            >
              <option value="ALL">All Staff Dashboards</option>
              {STAFF_AUTH_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                setSavingAnnouncement(true);
                try {
                  await onSetAnnouncement(announcementText || '', announcementTargets.length ? announcementTargets : ['ALL']);
                } catch (err) {
                  console.error('Failed to save announcement', err);
                  alert('Failed to save announcement. See console.');
                } finally {
                  setSavingAnnouncement(false);
                }
              }}
              className="px-4 py-2 rounded-2xl bg-blue-600 text-white font-bold"
            >{savingAnnouncement ? 'Saving...' : 'Save Announcement'}</button>
            <button
              onClick={async () => {
                setAnnouncementText('');
                setAnnouncementTargets([]);
                try {
                  await onSetAnnouncement('', []);
                } catch (err) {
                  console.error('Failed to clear announcement', err);
                  alert('Failed to clear announcement. See console.');
                }
              }}
              className="px-4 py-2 rounded-2xl bg-red-100 text-red-700 font-bold"
            >Clear</button>
          </div>
        </div>
        {/* Display video removed per request */}
      </div>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-700 mb-3">Admin Quick Actions</h3>
            <p className="text-sm text-slate-500">Use these buttons to go directly to the main admin sections.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm border border-slate-200 shadow transition-colors"
              onClick={() => setShowTrashModal(true)}
            >
              Trash Bin
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm border border-slate-200 shadow transition-colors"
              onClick={() => setShowPinsModal(true)}
            >
              Show PINs
            </button>
          </div>
        </div>
        {showResetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="bg-white rounded-2xl p-8 shadow-xl w-full max-w-xs flex flex-col items-center gap-4">
              <h4 className="font-bold text-lg text-slate-800 mb-2">Admin Verification</h4>
              <p className="text-sm text-slate-500 mb-2">Enter admin PIN to reset statistics.</p>
              <input
                type="password"
                className="w-full px-4 py-2 border rounded-lg text-center text-lg font-mono"
                placeholder="Admin PIN"
                value={adminPin}
                onChange={e => setAdminPin(e.target.value)}
                autoFocus
                maxLength={8}
              />
              {resetError && <p className="text-red-600 text-sm">{resetError}</p>}
              <div className="flex gap-2 mt-2">
                <button
                  className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold"
                  onClick={() => { setShowResetModal(false); setAdminPin(''); setResetError(null); }}
                >Cancel</button>
                <button
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold"
                  onClick={handleVerifyAndReset}
                  disabled={isResetting}
                >Verify & Reset</button>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-700 mb-3">Admin Quick Actions</h3>
            <p className="text-sm text-slate-500">Use these buttons to go directly to the main admin sections.</p>
          </div>
          <button
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 font-bold text-sm border border-red-200 shadow transition-colors"
            onClick={() => { setShowResetModal(true); setResetError(null); }}
            disabled={isResetting}
          >
            <RotateCcw size={18} /> Reset Statistics
          </button>
        </div>
        {showResetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="bg-white rounded-2xl p-8 shadow-xl w-full max-w-xs flex flex-col items-center gap-4">
              <h4 className="font-bold text-lg text-slate-800 mb-2">Admin Verification</h4>
              <p className="text-sm text-slate-500 mb-2">Enter admin PIN to reset statistics.</p>
              <input
                type="password"
                className="w-full px-4 py-2 border rounded-lg text-center text-lg font-mono"
                placeholder="Admin PIN"
                value={adminPin}
                onChange={e => setAdminPin(e.target.value)}
                autoFocus
                maxLength={8}
              />
              {resetError && <p className="text-red-600 text-sm">{resetError}</p>}
              <div className="flex gap-2 mt-2">
                <button
                  className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold"
                  onClick={() => { setShowResetModal(false); setAdminPin(''); setResetError(null); }}
                >Cancel</button>
                <button
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold"
                  onClick={handleVerifyAndReset}
                  disabled={isResetting}
                >Verify & Reset</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Analytics Charts */}
      <div ref={chartsRef} className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-blue-50 p-2 rounded-xl"><BarChartIcon className="text-blue-600 w-5 h-5" /></div>
            <h4 className="font-bold text-slate-800">Department Distribution</h4>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData.chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#64748b', fontSize: 12, fontWeight: 600}}
                  dy={10}
                />
                <YAxis hide />
                <Tooltip 
                  cursor={{fill: '#f8fafc'}}
                  contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                />
                <Bar dataKey="tickets" radius={[8, 8, 8, 8]} barSize={40}>
                  {analyticsData.chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-emerald-50 p-2 rounded-xl"><PieChartIcon className="text-emerald-600 w-5 h-5" /></div>
            <h4 className="font-bold text-slate-800">Status Breakdown</h4>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analyticsData.statusCounts}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {analyticsData.statusCounts.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Global Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-blue-50 p-2 rounded-lg"><Users className="text-blue-600 w-4 h-4" /></div>
            <p className="text-xs font-bold text-slate-400 uppercase">Total Issued</p>
          </div>
          <p className="text-3xl font-black text-slate-900">{allStats.total}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-emerald-50 p-2 rounded-lg"><CheckCircle2 className="text-emerald-600 w-4 h-4" /></div>
            <p className="text-xs font-bold text-slate-400 uppercase">Completed</p>
          </div>
          <p className="text-3xl font-black text-slate-900">{allStats.completed}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-orange-50 p-2 rounded-lg"><AlertCircle className="text-orange-600 w-4 h-4" /></div>
            <p className="text-xs font-bold text-slate-400 uppercase">Waiting</p>
          </div>
          <p className="text-3xl font-black text-slate-900">{allStats.waiting}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-red-50 p-2 rounded-lg"><XCircle className="text-red-600 w-4 h-4" /></div>
            <p className="text-xs font-bold text-slate-400 uppercase">Cancelled</p>
          </div>
          <p className="text-3xl font-black text-slate-900">{allStats.cancelled}</p>
        </div>
      </div>

      {/* Department PIN Settings removed from page — managed via modal */}

      {/* Department Breakdown */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
          <h4 className="font-bold text-slate-700">Department Performance</h4>
        </div>
        <div className="p-6">
          <div className="space-y-6">
            {DEPARTMENTS.map(dept => {
              const deptTickets = tickets.filter(t => t.department === dept);
              const completed = deptTickets.filter(t => t.status === 'Completed').length;
              const waiting = deptTickets.filter(t => t.status === 'Waiting').length;
              const cancelled = deptTickets.filter(t => t.status === 'Cancelled').length;
              const progress = deptTickets.length > 0 ? (completed / deptTickets.length) * 100 : 0;

              return (
                <div key={dept} className="space-y-2">
                  <button onClick={() => { setSelectedDeptDetails(dept); setDetailTab('served'); }} className="w-full text-left">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-700">{dept}</span>
                      <span className="text-xs font-medium text-slate-500">
                        {completed} Served • {waiting} Waiting • {cancelled} Cancelled
                      </span>
                    </div>
                  </button>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      className="bg-blue-600 h-full rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Department details modal */}
        {selectedDeptDetails && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white w-full max-w-3xl rounded-2xl p-6 shadow-xl overflow-auto max-h-[80vh]">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold">{selectedDeptDetails} — Details</h3>
                  <p className="text-sm text-slate-500">Showing served and cancelled tickets for this department.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setDetailTab('served')} className={`px-3 py-2 rounded-xl font-bold ${detailTab === 'served' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Served</button>
                  <button onClick={() => setDetailTab('cancelled')} className={`px-3 py-2 rounded-xl font-bold ${detailTab === 'cancelled' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Cancelled</button>
                  <button onClick={() => setSelectedDeptDetails(null)} className="px-3 py-2 rounded-xl bg-slate-200">Close</button>
                </div>
              </div>

              <div>
                {(() => {
                  const deptTickets = tickets.filter(t => t.department === selectedDeptDetails);
                  const list = detailTab === 'served' ? deptTickets.filter(t => t.status === 'Completed') : deptTickets.filter(t => t.status === 'Cancelled');
                  if (list.length === 0) return <div className="text-slate-500 italic">No tickets found.</div>;
                  return (
                    <div className="divide-y divide-slate-100">
                      {list.map(t => (
                        <div key={t.docId || t.id} className="w-full p-4 flex justify-between items-start hover:bg-slate-50">
                          <div onClick={() => { onSelectTicket(t); setSelectedDeptDetails(null); }} className="flex-1 cursor-pointer">
                            <div className="text-sm font-bold text-slate-900">{t.visitorName || 'No name'}</div>
                            <div className="text-xs text-slate-500">{t.visitorId || 'No email'} • {t.department}</div>
                            <div className="text-xs text-slate-400 mt-1">Ticket: {t.id} • {t.ticketNumber}</div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <div className="text-right text-xs text-slate-500">
                              {t.status === 'Completed' && t.completedAt ? new Date(t.completedAt.toDate()).toLocaleString() : ''}
                              {t.status === 'Cancelled' && t.cancelledAt ? new Date(t.cancelledAt.toDate()).toLocaleString() : ''}
                            </div>
                            <div>
                              <button
                                onClick={async (e) => { e.stopPropagation(); if (!onDeleteTicket) return; if (!confirm('Move ticket to Trash?')) return; try { await onDeleteTicket(t.docId!); alert('Ticket moved to Trash'); } catch (err) { console.error(err); alert('Failed to move ticket to Trash'); } }}
                                className="text-xs px-3 py-1 rounded-xl bg-red-100 text-red-700"
                              >Move to Trash</button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div ref={feedRef} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
          <h4 className="font-bold text-slate-700">Live Activity Feed</h4>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Click for details</p>
        </div>
        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {tickets.map(ticket => (
            <button 
              key={ticket.id} 
              onClick={() => onSelectTicket(ticket)}
              className="w-full px-6 py-4 flex justify-between items-center hover:bg-slate-50 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="text-xs font-bold text-slate-400 w-16">{ticket.createdAt ? new Date(ticket.createdAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Just now'}</div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{ticket.visitorName} set an appointment for {ticket.department}</p>
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Ticket: {ticket.id}</p>
                </div>
              </div>
              <div className={`px-2 py-1 rounded text-[10px] font-bold ${
                ticket.status === 'Completed' ? 'bg-green-100 text-green-700' :
                ticket.status === 'In Progress' ? 'bg-blue-100 text-blue-700' :
                'bg-slate-100 text-slate-500'
              }`}>
                {ticket.status}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Trash Bin Modal */}
      {showTrashModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-black/40">
          <div className="bg-white rounded-2xl p-6 w-full max-w-3xl shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-lg font-bold">Trash Bin</h4>
              <div className="flex items-center gap-2">
                <button onClick={() => setShowTrashModal(false)} className="px-3 py-2 rounded-lg bg-slate-200">Close</button>
              </div>
            </div>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {tickets.filter(t => t.status === 'Deleted').length === 0 && (
                <div className="text-slate-500 italic">Trash is empty.</div>
              )}
              {tickets.filter(t => t.status === 'Deleted').map(t => (
                <div key={t.docId || t.id} className="p-3 border rounded-md flex justify-between items-center">
                  <div>
                    <div className="font-bold">{t.visitorName || 'No name'}</div>
                    <div className="text-xs text-slate-500">{t.visitorId || 'No email'} • {t.department}</div>
                    <div className="text-xs text-slate-400">Ticket: {t.id}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => { if (!onRestoreTicket) return; try { await onRestoreTicket(t.docId!); alert('Ticket restored (set to Cancelled)'); } catch (err) { console.error(err); alert('Restore failed'); } }}
                      className="px-3 py-2 rounded-lg bg-emerald-100 text-emerald-700 font-bold text-sm"
                    >Restore</button>
                    <button
                      onClick={async () => { if (!onPermanentlyDeleteTicket) return; const ok = confirm('Permanently delete this ticket? This cannot be undone.'); if (!ok) return; try { await onPermanentlyDeleteTicket(t.docId!); alert('Ticket permanently deleted'); } catch (err) { console.error(err); alert('Permanent delete failed'); } }}
                      className="px-3 py-2 rounded-lg bg-red-600 text-white font-bold text-sm"
                    >Delete</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pins Modal */}
      {showPinsModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-black/40">
          <div className="bg-white rounded-2xl p-6 w-full max-w-2xl shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-lg font-bold">Department PIN Settings</h4>
              <div className="flex items-center gap-2">
                <button onClick={() => { setShowPinsModal(false); }} className="px-3 py-2 rounded-lg bg-slate-200">Close</button>
              </div>
            </div>
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              {isLoadingPins ? (
                <div className="text-slate-500">Loading PIN settings...</div>
              ) : (
                pinDepartments.map(dept => (
                  <div key={dept} className="grid grid-cols-1 md:grid-cols-[220px_1fr_160px] gap-4 items-center p-3 border rounded-md">
                    <div className="font-semibold text-slate-700">{dept}</div>
                    <input
                      type="text"
                      value={pinValues[dept] || ''}
                      onChange={e => handlePinValueChange(dept, e.target.value)}
                      placeholder={'Enter alphanumeric password'}
                      className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50"
                      maxLength={24}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSavePin(dept)}
                        disabled={savingDept === dept}
                        className="rounded-2xl bg-blue-600 text-white px-4 py-3 font-semibold hover:bg-blue-700 disabled:opacity-50"
                      >{savingDept === dept ? 'Saving...' : 'Save'}</button>
                      <button
                        onClick={() => { navigator.clipboard?.writeText(pinValues[dept] || ''); }}
                        className="px-3 py-2 rounded-lg bg-slate-100 border border-slate-200"
                      >Copy</button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => { if (!confirm('Reset all PINs to defaults?')) return; handleResetPins(); }} className="px-4 py-2 rounded-xl bg-red-100 text-red-700">Reset All</button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
