import React from 'react';
import { motion } from 'motion/react';
import { X, User, Building2, Clock, CheckCircle2, AlertCircle, XCircle } from 'lucide-react';
import { Ticket } from '../../../types';
import { Timestamp } from "firebase/firestore";



function formatDate(value: any): string {
  return value && typeof value.toDate === "function"
    ? value.toDate().toLocaleString()
    : "";
}


interface TicketDetailModalProps {
  ticket: Ticket;
  onClose: () => void;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({ ticket, onClose }) => {
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-lg rounded-[2.5rem] overflow-hidden shadow-2xl"
      >
        <div className="bg-slate-900 p-8 text-white flex justify-between items-center">
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">Ticket Details</p>
            <h3 className="text-3xl font-black tracking-tighter">{ticket.id}</h3>
          </div>
          <button 
            onClick={onClose}
            className="bg-white/10 hover:bg-white/20 p-2 rounded-full transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-8 space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-slate-400">
                <User size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">Visitor Name</span>
              </div>
              <p className="font-bold text-slate-900">{ticket.visitorName}</p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-slate-400">
                <Building2 size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">Department</span>
              </div>
              <p className="font-bold text-slate-900">{ticket.department}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-slate-400">
                <Clock size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">Status</span>
              </div>
              <div className="flex items-center gap-2">
                {ticket.status === 'Completed' && <CheckCircle2 size={16} className="text-emerald-500" />}
                {ticket.status === 'In Progress' && <Clock size={16} className="text-blue-500" />}
                {ticket.status === 'Waiting' && <AlertCircle size={16} className="text-orange-500" />}
                {ticket.status === 'Cancelled' && <XCircle size={16} className="text-red-500" />}
                <p className="font-bold text-slate-900">{ticket.status}</p>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-slate-400">
                <Clock size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">Priority</span>
              </div>
              <p className={`font-bold ${ticket.priorityStatus === 'Priority' ? 'text-orange-600' : 'text-slate-900'}`}>
                {ticket.priorityStatus}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-slate-400">
              <AlertCircle size={14} />
              <span className="text-[10px] font-bold uppercase tracking-widest">Purpose of Visit</span>
            </div>
            <p className="text-slate-600 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm italic">
              "{ticket.purpose || 'No purpose specified'}"
            </p>
          </div>

          <div className="pt-6 border-t border-slate-100 grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Created</p>
              <p className="text-xs font-medium text-slate-600">
                {formatDate(ticket.createdAt)}
              </p>
            </div>
            {ticket.servedAt && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Served</p>
                <p className="text-xs font-medium text-slate-600">
                  {formatDate(ticket.servedAt)}
                </p>
              </div>
            )}
            {ticket.completedAt && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Completed</p>
                <p className="text-xs font-medium text-slate-600">
                 {formatDate(ticket.completedAt)}
                </p>
              </div>
            )}
            {ticket.cancelledAt && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Cancelled</p>
                <p className="text-xs font-medium text-slate-600">
                  {formatDate(ticket.cancelledAt)}
                </p>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
