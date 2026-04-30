import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Download, ShieldCheck, Clock } from 'lucide-react';
import { Ticket } from '../../../types';
import { formatTicket } from '../../../lib/ticket';
import { resolveDept } from '../../../constants/departmentMap';


interface VisitorTicketViewProps {
  liveTicket: Ticket;
  tickets: Ticket[];
  ticketRef: React.RefObject<HTMLDivElement | null>;
  onDownload: () => void;
  onExit: () => void;
  onCancel: (id: string) => void;
  onSetAnotherAppointment: () => void;
  isCancelling: boolean;
}

export const VisitorTicketView: React.FC<VisitorTicketViewProps> = ({
  liveTicket,
  tickets,
  ticketRef,
  onDownload,
  onExit,
  onCancel,
  onSetAnotherAppointment,
  isCancelling
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto"
    >
      <div className="bg-white rounded-[2.5rem] p-8 shadow-2xl border border-slate-100 overflow-hidden relative">
        {/* Physical Ticket Simulation */}
        <div 
          ref={ticketRef}
          className="bg-white text-slate-900 p-8 rounded-sm shadow-lg w-full border-t-8 border-blue-600 relative overflow-hidden mb-8"
          style={{ fontFamily: "'Courier New', Courier, monospace" }}
        >
          {/* Ticket Decoration */}
          <div className="absolute top-0 right-0 w-16 h-16 bg-blue-600/10 rounded-bl-full -mr-8 -mt-8" />
          <div className="absolute bottom-0 left-0 w-16 h-16 bg-blue-600/10 rounded-tr-full -ml-8 -mb-8" />
          
          <div className="text-center border-b-2 border-dashed border-slate-200 pb-6 mb-6">
            <div className="flex justify-center mb-2">
              <div className="bg-blue-600 text-white p-2 rounded-lg">
                <ShieldCheck size={24} />
              </div>
            </div>
            <h2 className="text-xl font-black tracking-widest uppercase">DepEd Queue</h2>
            <p className="text-[10px] text-slate-500 font-sans uppercase tracking-widest mt-1">Division Office - Official Ticket</p>
          </div>

          <div className="text-center mb-8">
            <p className="text-xs text-slate-400 uppercase tracking-widest mb-1 font-sans">Your Ticket Number</p>
            <h1 className="text-7xl font-black text-blue-600 tracking-tighter">{formatTicket(liveTicket)}</h1>
            <div className="mt-4 inline-block px-4 py-1 bg-blue-50 text-black-600 rounded-full text-[10px] font-bold uppercase tracking-widest font-sans">
             {liveTicket.subDepartment ?? liveTicket.department}
            </div>
          </div>

          <div className="space-y-4 text-sm border-t-2 border-dashed border-slate-200 pt-6">
            <div className="flex justify-between items-center">
              <span className="text-slate-400 uppercase text-[10px] font-sans tracking-widest">Visitor</span>
              <span className="font-bold">{liveTicket.visitorName}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 uppercase text-[10px] font-sans tracking-widest">Priority</span>
              <span className={`font-bold ${liveTicket.priorityStatus === 'Priority' ? 'text-orange-600' : ''}`}>
                {liveTicket.priorityStatus}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 uppercase text-[10px] font-sans tracking-widest">Status</span>
              <span className="font-bold text-blue-600">{liveTicket.status}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 uppercase text-[10px] font-sans tracking-widest">Date</span>
              <span className="font-bold font-sans">
                {liveTicket.createdAt ? new Date(liveTicket.createdAt.toDate()).toLocaleDateString() : new Date().toLocaleDateString()}
              </span>
            </div>
          </div>

          <div className="mt-10 text-center">
            <div className="bg-slate-100 h-12 w-full rounded flex items-center justify-center mb-4">
              <div className="flex gap-1">
                {[...Array(20)].map((_, i) => (
                  <div key={i} className={`w-1 bg-slate-400 ${i % 3 === 0 ? 'h-8' : 'h-6'}`} />
                ))}
              </div>
            </div>
            <p className="text-[9px] text-slate-400 font-sans italic">Please wait for your number to be called.<br/>Thank you for your patience.</p>
          </div>
        </div>

        <div className="space-y-4 mb-10">
          {liveTicket.status === 'Waiting' && (
            <div className="bg-blue-50 rounded-2xl p-6 border border-blue-100">
              <p className="text-blue-600 text-sm font-bold uppercase tracking-wider mb-1">Your Position</p>
                <p className="text-4xl font-black text-blue-700">
                  #{tickets.filter(t => 
                  t.department === liveTicket.department &&
                  (t.subDepartment || '').toString().trim().toUpperCase() === (liveTicket.subDepartment || '').toString().trim().toUpperCase() &&   // ✅ match sub-department (case-insensitive)
                  t.status === 'Waiting' &&
                  (
        ("toMillis" in (t.createdAt ?? {}))
          ? t.createdAt.toMillis()
          : 0
      ) <
      (
        ("toMillis" in (liveTicket.createdAt ?? {}))
          ? liveTicket.createdAt.toMillis()
          : Infinity
      )
    ).length + 1
  }
                </p>
              <p className="text-blue-500 text-xs mt-2">Please stay in the waiting area.</p>
            </div>
          )}

          {liveTicket.status === 'In Progress' && (
            <div className="bg-emerald-50 rounded-2xl p-6 border border-emerald-100">
              <p className="text-emerald-700 font-black text-xl">It's Your Turn!</p>
              <p className="text-emerald-600 text-sm mt-1">Please proceed to the {liveTicket.department} counter.</p>
            </div>
          )}

          {liveTicket.status === 'Completed' && (
            <div className="bg-slate-900 rounded-2xl p-6 text-white">
              <div className="flex items-center justify-center gap-2 mb-1">
                <CheckCircle2 size={20} className="text-emerald-400" />
                <p className="font-bold">Transaction Finished</p>
              </div>
              <p className="text-slate-400 text-xs">Thank you for visiting DepEd!</p>
            </div>
          )}

          {liveTicket.status === 'Cancelled' && (
            <div className="bg-red-50 rounded-2xl p-6 border border-red-100">
              <div className="flex items-center justify-center gap-2 mb-1">
                <AlertCircle size={20} className="text-red-600" />
                <p className="font-bold text-red-700">Ticket Cancelled</p>
              </div>
              <p className="text-red-500 text-xs">This ticket is no longer valid.</p>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-3">
          <button 
            onClick={onDownload}
            className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
          >
            <Download size={20} /> Download Ticket Image
          </button>
          
          <button 
            onClick={onSetAnotherAppointment}
            className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2"
          >
            Set Another Appointment
          </button>
          
          <div className="flex gap-3">
            <button 
              onClick={onExit}
              className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-bold hover:bg-slate-200 transition-all"
            >
              Exit
            </button>
            {liveTicket.status === 'Waiting' && liveTicket.docId && (
              <button 
                onClick={() => onCancel(liveTicket.docId!)}
                disabled={isCancelling}
                className={`flex-1 py-4 rounded-2xl font-bold transition-all ${
                  isCancelling 
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                    : 'bg-red-50 text-red-600 hover:bg-red-100'
                }`}
              >
                {isCancelling ? 'Cancelling...' : 'Cancel Ticket'}
              </button>
            )}
          </div>
        </div>
      </div> 
    </motion.div>
  );
};
