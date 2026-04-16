import React, { useState } from 'react';
import { User, CheckCircle2, AlertCircle, ChevronDown, ChevronRight, UserCheck } from 'lucide-react';
import UnifiedResultCard from '../SaisieSalarieUnique/UnifiedResultCard';

const MONTH_NAMES = {
  "01": "Janvier", "02": "Février", "03": "Mars", "04": "Avril",
  "05": "Mai", "06": "Juin", "07": "Juillet", "08": "Août",
  "09": "Septembre", "10": "Octobre", "11": "Novembre", "12": "Décembre"
};

const GroupResultSection = ({
  employeeKey,
  employeeName,
  matchedEmployeeId,
  items,
  dateGroup,
  formatCurrency,
  theme,
  employees = [],
  onAssign
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [assignTarget, setAssignTarget] = useState('');
  const isIdentified = !!matchedEmployeeId;

  const cardBg    = theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200';
  const headerBg  = theme === 'dark' ? 'bg-gray-900/60 hover:bg-gray-900/80' : 'bg-slate-50 hover:bg-slate-100';
  const selectCls = `text-sm px-3 py-1.5 rounded-lg border font-medium focus:ring-2 focus:ring-[#7ED957] outline-none transition-all ${
    theme === 'dark' ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-800'
  }`;

  const [year, month] = (dateGroup || '').split('-');
  const formattedPeriod =
    year && month ? `${MONTH_NAMES[month] || month} ${year}` : dateGroup || 'Période inconnue';

  const handleAssign = () => {
    if (!assignTarget) return;
    onAssign?.(employeeKey, assignTarget);
  };

  return (
    <div className={`rounded-2xl border shadow-sm overflow-hidden transition-colors ${cardBg}`}>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div
        className={`flex items-center justify-between px-6 py-4 cursor-pointer transition-colors ${headerBg}`}
        onClick={() => setIsOpen(p => !p)}
      >
        <div className="flex items-center gap-4">
          <div className={`p-2 rounded-full ${
            isIdentified ? 'bg-[#7ED957]/20 text-[#7ED957]' : 'bg-orange-100 text-orange-500'
          }`}>
            <User size={22} />
          </div>

          <div>
            <h3 className={`text-lg font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
              {employeeName || 'Fichiers non identifiés'}
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex items-center gap-1 ${
                isIdentified
                  ? 'bg-green-100 text-green-700'
                  : 'bg-orange-100 text-orange-600'
              }`}>
                {isIdentified
                  ? <><CheckCircle2 size={11} /> Identifié automatiquement</>
                  : <><AlertCircle size={11} /> À assigner manuellement</>}
              </span>
              <span className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>
                · {items.length} fichier{items.length > 1 ? 's' : ''} — {formattedPeriod}
              </span>
            </div>
          </div>
        </div>

        {isOpen
          ? <ChevronDown size={20} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-500'} />
          : <ChevronRight size={20} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-500'} />
        }
      </div>

      {/* ── Content ────────────────────────────────────────────────────── */}
      {isOpen && (
        <div className="px-6 pb-6 pt-4">

          {/* Manual assignment banner (only for unidentified groups) */}
          {!isIdentified && employees.length > 0 && (
            <div
              className={`flex flex-wrap items-center gap-3 mb-5 p-4 rounded-xl border ${
                theme === 'dark'
                  ? 'bg-orange-900/20 border-orange-700/40'
                  : 'bg-orange-50 border-orange-200'
              }`}
              onClick={e => e.stopPropagation()}
            >
              <AlertCircle size={18} className="text-orange-500 shrink-0" />
              <span className={`text-sm font-medium ${theme === 'dark' ? 'text-orange-300' : 'text-orange-700'}`}>
                Ces fichiers ne contiennent pas de nom identifiable. Assignez-les à un salarié :
              </span>
              <select
                value={assignTarget}
                onChange={e => setAssignTarget(e.target.value)}
                className={selectCls}
                onClick={e => e.stopPropagation()}
              >
                <option value="">— Sélectionner un salarié —</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </select>
              <button
                disabled={!assignTarget}
                onClick={e => { e.stopPropagation(); handleAssign(); }}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#7ED957] text-black text-sm font-bold rounded-lg hover:bg-[#6FC847] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <UserCheck size={15} />
                Assigner
              </button>
            </div>
          )}

          {/* UnifiedResultCard — pre-fills the employee if identified */}
          <UnifiedResultCard
            items={items}
            dateGroup={dateGroup}
            formatCurrency={formatCurrency}
            defaultEmployeeId={matchedEmployeeId || ''}
            theme={theme}
            hideDolibarr={true}
          />
        </div>
      )}
    </div>
  );
};

export default GroupResultSection;
