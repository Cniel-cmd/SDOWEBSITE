import React from 'react';
import { UserPlus, ArrowRight, AlertCircle } from 'lucide-react';
import { Department, PriorityStatus } from '../../../types';
import { APPOINTMENT_DEPARTMENTS, SUB_DEPARTMENTS } from '../../../constants';

interface KioskViewProps {
  selectedDept: Department | null;
  setSelectedDept: (dept: Department) => void;
  visitorData: { name: string; id: string; purpose: string; priority: PriorityStatus; subDepartment?: string };
  setVisitorData: (data: any) => void;
  error: string;
  onIssueTicket: (dept: Department | null, visitor: any) => void;

}

export const KioskView: React.FC<KioskViewProps> = ({
  selectedDept,
  setSelectedDept,
  visitorData,
  setVisitorData,
  error,
  onIssueTicket
}) => {
  // ✅ new state for sub-department
  const [selectedSubDept, setSelectedSubDept] = React.useState<string | null>(null);

  return (
    <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <UserPlus className="text-blue-600" />
        Set Appointment
      </h2>
      
      <div className="space-y-6">
        {/* Main Department */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Select Department</label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {APPOINTMENT_DEPARTMENTS.map(dept => (
              <button
                key={dept}
                type="button"
                onClick={() => {
                  setSelectedDept(dept);
                  setSelectedSubDept(null); // reset sub-dept when switching main dept
                }}
                className={`py-3 px-4 rounded-xl border text-sm font-medium transition-all ${
                  selectedDept === dept
                    ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200' 
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-blue-300'
                }`}
              >
                {dept}
              </button>
            ))}
          </div>
        </div>

        {/* Sub-Department */}
        {selectedDept && SUB_DEPARTMENTS[selectedDept] && (
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Select Specific Department</label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {SUB_DEPARTMENTS[selectedDept].map(subDept => (
                <button
                  key={subDept}
                  type="button"
                  onClick={() => {
                    setSelectedSubDept(subDept);
                    setVisitorData({ ...visitorData, subDepartment: subDept });
                  }}
                  className={`py-3 px-4 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                    selectedSubDept === subDept 
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-200' 
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50'
                  }`}
                >
                  {subDept}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Visitor Info */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Full Name</label>
          <input 
            type="text" 
            placeholder="Enter your name"
            value={visitorData.name}
            onChange={e => setVisitorData({...visitorData, name: e.target.value})}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Email (Optional)</label>
          <input 
            type="email" 
            placeholder="Email for contact (optional)"
            value={visitorData.id}
            onChange={e => setVisitorData({...visitorData, id: e.target.value})}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Purpose of Visit</label>
          <textarea 
            placeholder="What is the reason for your visit?"
            value={visitorData.purpose}
            onChange={e => setVisitorData({...visitorData, purpose: e.target.value})}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all resize-none h-24"
          />
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl flex items-center gap-2 text-sm">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {/* Generate Ticket */}
        <button 
          type="button"
          onClick={() => onIssueTicket(selectedDept, { ...visitorData, subDepartment: selectedSubDept })}
          className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
       >
              Generate Ticket <ArrowRight size={20} />
       </button>

      </div>
    </div>
  );
};
