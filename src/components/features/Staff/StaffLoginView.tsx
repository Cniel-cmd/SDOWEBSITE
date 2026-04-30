import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, AlertCircle } from 'lucide-react';
import { Department } from '../../../types';
import { STAFF_AUTH_DEPARTMENTS } from '../../../constants';
import { SUB_DEPARTMENTS } from '../../../constants/departmentMap';

interface StaffLoginViewProps {
  selectedDept: Department | null;
  setSelectedDept: (dept: Department) => void;
  selectedSubDept: string | null;
  setSelectedSubDept: (sub: string | null) => void;
  passcode: string;
  setPasscode: (pin: string) => void;
  error: string;
  onLogin: () => void;
}

export const StaffLoginView: React.FC<StaffLoginViewProps> = ({
  selectedDept,
  setSelectedDept,
  selectedSubDept,
  setSelectedSubDept,
  passcode,
  setPasscode,
  error,
  onLogin
}) => {
  return (
    <motion.div 
      key="staff_login"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto"
    >
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <ShieldCheck className="text-emerald-600" />
          Staff Authentication
        </h2>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Department</label>
            <select 
              value={selectedDept || ''}
              onChange={e => setSelectedDept(e.target.value as Department)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
            >
              <option value="" disabled>Choose your department</option>
              {STAFF_AUTH_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          {selectedDept && SUB_DEPARTMENTS[selectedDept] && selectedDept !== 'ICTO UNIT' && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Your Sub-department</label>
              <select
                value={selectedSubDept ?? ''}
                onChange={e => setSelectedSubDept(e.target.value || null)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
              >
                <option value="" disabled>Choose your sub-department</option>
                {SUB_DEPARTMENTS[selectedDept].map(sd => <option key={sd} value={sd}>{sd}</option>)}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Department Password/PIN</label>
            <input 
              type="password" 
              placeholder="Enter your department password or PIN"
              value={passcode}
              onChange={e => setPasscode(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-center text-lg"
            />
            <p className="text-[10px] text-slate-400 mt-2 text-center">
              Ask your Admin for the current department password or PIN.
            </p>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-xl flex items-center gap-2 text-sm">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          <button 
            onClick={onLogin}
            className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2"
          >
            <ShieldCheck size={20} /> Login to Dashboard
          </button>
        </div>
      </div>
    </motion.div>
  );
};
