import React, { useState } from 'react';
import { motion } from 'motion/react';
import { UserPlus, ChevronRight, Clock, Eye } from 'lucide-react';
import { Ticket } from '../../../types';
import { Timestamp } from "firebase/firestore";
import { formatTicket } from '../../../lib/ticket';


interface LandingViewProps {
  myActiveTickets: Ticket[];
  tickets: Ticket[];
  onSetAppointment: () => void;
  onViewTicket: (ticket: Ticket) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ 
  myActiveTickets, 
  tickets, 
  onSetAppointment, 
  onViewTicket 
}) => {
  const [showActiveList, setShowActiveList] = useState(false);
  return (
    <motion.div 
      key="landing"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-md mx-auto mt-12 space-y-8 relative"
    >
      {/* small toggle button to show active tickets */}
      {myActiveTickets.length > 0 && (
        <button
          onClick={() => setShowActiveList(s => !s)}
          title={showActiveList ? 'Hide Active Tickets' : 'Show Active Tickets'}
          className="absolute -top-3 right-0 bg-white/90 px-3 py-2 rounded-full shadow-sm border border-slate-100 flex items-center gap-2 text-sm"
        >
          <Eye size={14} />
          <span className="font-bold">{myActiveTickets.length}</span>
        </button>
      )}

      {/* Active Tickets Section (only when toggled) */}
      {showActiveList && myActiveTickets.length > 0 && (
        <div className="divide-y divide-slate-100 max-h-[calc(9*72px)] overflow-auto rounded-2xl border border-slate-100 shadow-sm no-scrollbar">
          {myActiveTickets.map(ticket => (
            <button key={ticket.docId} onClick={() => onViewTicket(ticket)} className={`w-full p-4 flex justify-between items-center text-left ${ticket.status === 'In Progress' ? 'bg-blue-600 text-white' : 'bg-white text-slate-900'}`}>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl flex items-center justify-center font-bold text-sm bg-slate-100 text-slate-700">{formatTicket(ticket)}</div>
                <div>
                  <div className="font-bold">{ticket.visitorName}</div>
                  <div className="text-xs text-slate-500">{ticket.subDepartment ?? ticket.department}</div>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${ticket.status === 'In Progress' ? 'bg-white text-blue-600' : 'bg-blue-50 text-blue-600'}`}>{ticket.status}</div>
            </button>
          ))}
        </div>
      )}

      {/* Primary Action */}
      <button 
        onClick={onSetAppointment}
        className="group w-full bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-sm hover:shadow-2xl hover:border-blue-500 transition-all text-center"
      >
        <div className="bg-blue-50 w-20 h-20 rounded-3xl flex items-center justify-center mb-8 mx-auto group-hover:bg-blue-600 transition-colors">
          <UserPlus className="text-blue-600 group-hover:text-white w-10 h-10" />
        </div>
        <h2 className="text-3xl font-bold mb-3 tracking-tight">Set Appointment</h2>
        <p className="text-slate-500 mb-8 text-lg">Tap here to get a new queue number</p>
        <div className="inline-flex items-center gap-2 bg-blue-600 text-white px-8 py-4 rounded-2xl font-bold shadow-lg shadow-blue-200 group-hover:bg-blue-700 transition-all">
          Start Now <ChevronRight size={24} />
        </div>
      </button>
    </motion.div>
  );
};
