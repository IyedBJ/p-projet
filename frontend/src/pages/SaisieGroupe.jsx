import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  FileArchive,
  FileText,
  Receipt,
  X,
  Loader2,
  Upload,
  Calendar,
  Users,
  UserCheck,
  AlertCircle
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import api from '../api/axios';
import toast, { Toaster } from 'react-hot-toast';

import UploadCard from '../components/SaisieSalarieUnique/UploadCard';
import GroupResultSection from '../components/SaisieGroupe/GroupResultSection';

// ─── constants ───────────────────────────────────────────────────────────────

const MONTH_NAMES = {
  "01": "Janvier", "02": "Février", "03": "Mars", "04": "Avril",
  "05": "Mai",     "06": "Juin",    "07": "Juillet", "08": "Août",
  "09": "Septembre","10": "Octobre","11": "Novembre","12": "Décembre"
};

const formatCurrency = (v) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v || 0);

// ─── helpers ─────────────────────────────────────────────────────────────────

/** Fuzzy match an extracted name against the employee list */
function matchEmployee(extractedName, employees) {
  if (!extractedName || !employees?.length) return null;
  const n = extractedName.toLowerCase().trim();
  return (
    employees.find(emp => emp.name.toLowerCase() === n) ||
    employees.find(emp => {
      const parts = emp.name.toLowerCase().split(/\s+/);
      return parts.some(p => p.length > 2 && n.includes(p));
    }) ||
    null
  );
}

/**
 * Call /upload-zip with a given fileType and optional mode.
 * Returns an array of extracted items.
 */
async function extractZip(file, fileType, mode = '') {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('employeeName', 'Batch');
  fd.append('fileType', fileType);
  if (mode) fd.append('mode', mode);
  const res = await api.post('/upload-zip', fd);
  return Array.isArray(res.data) ? res.data : [];
}

// ─── component ───────────────────────────────────────────────────────────────

const SaisieGroupe = () => {
  const { theme } = useTheme();
  const { employees } = useData();

  const currentYear  = new Date().getFullYear();
  const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear,  setSelectedYear]  = useState(String(currentYear));
  const years = Array.from({ length: 8 }, (_, i) => String(currentYear - 2 + i));

  const [zipFiles, setZipFiles] = useState({
    payslips: null, expenses: null, mileage: null
  });
  const [loadingCard, setLoadingCard] = useState({
    payslips: false,
    expenses: false,
    mileage: false
  });
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState([]);

  const [isExtracting,   setIsExtracting]   = useState(false);
  const [extractionStep, setExtractionStep] = useState('');
  const [grouped,        setGrouped]        = useState([]);

  const dateGroup = `${selectedYear}-${selectedMonth}`;

  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      if (!inv.date) return false;
      const invDate = typeof inv.date === 'number' ? new Date(inv.date * 1000) : new Date(inv.date);
      if (isNaN(invDate.getTime())) return false;
      return (
        invDate.getFullYear() === Number(selectedYear) &&
        String(invDate.getMonth() + 1).padStart(2, '0') === selectedMonth
      );
    });
  }, [invoices, selectedYear, selectedMonth]);

  useEffect(() => {
    setSelectedInvoiceIds(prevIds => prevIds.filter(id => filteredInvoices.some(inv => inv.id === id)));
  }, [filteredInvoices]);

  // ── file handlers ─────────────────────────────────────────────────────────

  const handleFileChange = (type, e) => {
    const file = e.target.files?.[0];
    if (file) {
      setZipFiles(prev => ({ ...prev, [type]: file }));
    }
  };

  const handleCancelFile = (type) => {
    setZipFiles(prev => ({ ...prev, [type]: null }));
  };

  const toggleInvoiceSelection = (invoiceId) => {
    setSelectedInvoiceIds(prev =>
      prev.includes(invoiceId)
        ? prev.filter(id => id !== invoiceId)
        : [...prev, invoiceId]
    );
  };

  const resetAll = () => {
    setZipFiles({ payslips: null, expenses: null, mileage: null });
    setSelectedInvoiceIds([]);
    setGrouped([]);
    setExtractionStep('');
    toast.success('Formulaire réinitialisé');
  };

  // ── manual assignment (called from GroupResultSection) ────────────────────

  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const res = await api.get('/invoices');
        if (Array.isArray(res.data)) {
          setInvoices(res.data);
        }
      } catch (err) {
        console.error('Erreur de récupération des factures :', err);
      }
    };

    fetchInvoices();
  }, []);

  const assignToEmployee = useCallback((fromKey, targetEmployeeId) => {
    const targetEmp = employees.find(e => String(e.id) === String(targetEmployeeId));
    if (!targetEmp) return;
    const targetKey = `emp_${targetEmp.id}`;

    setGrouped(prev => {
      const src  = prev.find(g => g.employeeKey === fromKey);
      if (!src) return prev;

      const itemsToMove = src.items;
      const existing    = prev.find(g => g.employeeKey === targetKey);

      let next = prev.filter(g => g.employeeKey !== fromKey);

      if (existing) {
        next = next.map(g =>
          g.employeeKey === targetKey
            ? { ...g, items: [...g.items, ...itemsToMove] }
            : g
        );
      } else {
        next = [
          ...next,
          {
            employeeKey:       targetKey,
            employeeName:      targetEmp.name,
            matchedEmployeeId: targetEmp.id,
            items:             itemsToMove,
            dateGroup
          }
        ];
      }

      // Keep identified first
      return next.sort((a, b) =>
        (a.matchedEmployeeId ? 0 : 1) - (b.matchedEmployeeId ? 0 : 1)
      );
    });

    toast.success(`Fichiers assignés à ${targetEmp.name}`);
  }, [employees, dateGroup]);

  // ── extraction ────────────────────────────────────────────────────────────

  const startExtraction = async () => {
    if (!zipFiles.payslips && !zipFiles.expenses && !zipFiles.mileage && selectedInvoiceIds.length === 0) {
      toast.error('Veuillez uploader au moins un fichier ZIP ou sélectionner des factures');
      return;
    }

    setIsExtracting(true);
    setGrouped([]);

    // employeeKey → { employeeName, matchedEmployeeId, items }
    const empMap = {};

    const addToMap = (key, name, matchedId, item) => {
      if (!empMap[key]) empMap[key] = { employeeName: name, matchedEmployeeId: matchedId, items: [] };
      empMap[key].items.push(item);
    };

    /**
     * Identify the employee for each item in a list by:
     * 1) Using profile results (for PDFs)
     * 2) Falling back to filename match
     */
    const identifyAndGroup = (financialItems, profileItems, fileType) => {
      // Build lookup: filename → extracted name from profile
      const profileByFile = {};
      profileItems.forEach(p => {
        if (p.filename && p.name) profileByFile[p.filename] = p.name;
      });

      financialItems.forEach(item => {
        if (item.error) return;

        // Try profile result first
        const extractedName = profileByFile[item.filename] || null;
        const matched = extractedName ? matchEmployee(extractedName, employees) : null;

        // Fallback: filename matching
        const fallbackMatch = !matched
          ? employees.find(emp => {
              const parts = emp.name.toLowerCase().split(/\s+/);
              return parts.some(p => p.length > 2 && (item.filename || '').toLowerCase().includes(p));
            })
          : null;

        const finalMatch      = matched || fallbackMatch || null;
        const key             = finalMatch
          ? `emp_${finalMatch.id}`
          : `unassigned_${fileType}_${item.filename || Math.random()}`;
        const displayName     = finalMatch?.name || null;

        addToMap(key, displayName, finalMatch?.id || null, { ...item, type: fileType });
      });
    };

    const extractionTasks = [];

    // ── 1. Fiches de paie ────────────────────────────────────────────────
    if (zipFiles.payslips) {
      extractionTasks.push((async () => {
        setLoadingCard(prev => ({ ...prev, payslips: true }));
        setExtractionStep('Extraction des fiches de paie...');
        try {
          const [financialItems, profileItems] = await Promise.all([
            extractZip(zipFiles.payslips, 'payslips'),
            extractZip(zipFiles.payslips, 'payslips', 'profile')
          ]);
          identifyAndGroup(financialItems, profileItems, 'payslips');
        } catch (e) {
          toast.error("Erreur lors de l'extraction des fiches de paie");
        } finally {
          setLoadingCard(prev => ({ ...prev, payslips: false }));
        }
      })());
    }

    // ── 2. Factures sélectionnées ──────────────────────────────────────────
    if (selectedInvoiceIds.length > 0) {
      setExtractionStep('Ajout des factures sélectionnées...');
      const selectedInvoices = invoices
        .filter(inv => selectedInvoiceIds.includes(inv.id))
        .map(inv => ({
          ...inv,
          type: 'invoices',
          filename: `Facture ${inv.ref} — ${inv.client_name}`,
          total: inv.total_ttc ?? inv.total_ht ?? 0,
          invoiceAmount: inv.total_ttc ?? inv.total_ht ?? 0
        }));

      selectedInvoices.forEach(item => {
        addToMap(`unassigned_invoices_${item.id}`, null, null, item);
      });
    }

    // ── 3. Notes de frais ────────────────────────────────────────────────
    if (zipFiles.expenses) {
      extractionTasks.push((async () => {
        setLoadingCard(prev => ({ ...prev, expenses: true }));
        setExtractionStep('Extraction des notes de frais...');
        try {
          const [financialItems, profileItems] = await Promise.all([
            extractZip(zipFiles.expenses, 'expenses'),
            extractZip(zipFiles.expenses, 'expenses', 'profile')
          ]);
          identifyAndGroup(financialItems, profileItems, 'expenses');
        } catch (e) {
          toast.error("Erreur lors de l'extraction des notes de frais");
        } finally {
          setLoadingCard(prev => ({ ...prev, expenses: false }));
        }
      })());
    }

    // ── 4. Frais kilométriques ───────────────────────────────────────────
    if (zipFiles.mileage) {
      extractionTasks.push((async () => {
        setLoadingCard(prev => ({ ...prev, mileage: true }));
        setExtractionStep('Extraction des frais kilométriques...');
        try {
          const [financialItems, profileItems] = await Promise.all([
            extractZip(zipFiles.mileage, 'mileage'),
            extractZip(zipFiles.mileage, 'mileage', 'profile')
          ]);
          identifyAndGroup(financialItems, profileItems, 'mileage');
        } catch (e) {
          toast.error("Erreur lors de l'extraction des frais kilométriques");
        } finally {
          setLoadingCard(prev => ({ ...prev, mileage: false }));
        }
      })());
    }

    try {
      await Promise.all(extractionTasks);

      // ── Consolidate: merge lone unassigned files into a single group ─────
      // Group all "unassigned_*" keys by type so as not to have one card per file
      const consolidated = {};
      Object.entries(empMap).forEach(([key, val]) => {
        if (val.matchedEmployeeId != null) {
          // Identified employee — keep as-is
          consolidated[key] = val;
        } else {
          // Unidentified — group all into single "unassigned" bucket
          const unassignedKey = 'unassigned';
          if (!consolidated[unassignedKey]) {
            consolidated[unassignedKey] = {
              employeeName:      null,
              matchedEmployeeId: null,
              items:             []
            };
          }
          consolidated[unassignedKey].items.push(...val.items);
        }
      });

      const groupArray = Object.entries(consolidated).map(([key, val]) => ({
        employeeKey: key,
        ...val,
        dateGroup
      })).sort((a, b) => (a.matchedEmployeeId ? 0 : 1) - (b.matchedEmployeeId ? 0 : 1));

      setGrouped(groupArray);
      setExtractionStep('');

      const identified = groupArray.filter(g => g.matchedEmployeeId).length;
      toast.success(
        `Extraction terminée — ${identified} salarié${identified > 1 ? 's' : ''} identifié${identified > 1 ? 's' : ''}`
      );
    } catch (err) {
      console.error(err);
      toast.error('Échec de l\'extraction');
      setExtractionStep('');
    } finally {
      setIsExtracting(false);
    }
  };

  // ── styles ────────────────────────────────────────────────────────────────

  const selectClass = `px-4 py-2.5 rounded-xl border font-semibold focus:ring-2 focus:ring-[#7ED957] transition-all outline-none ${
    theme === 'dark' ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-300 text-gray-800'
  }`;

  const unassignedCount = grouped.find(g => g.employeeKey === 'unassigned')?.items.length ?? 0;

  // ── render ────────────────────────────────────────────────────────────────

  return (
    <div className={`p-8 max-w-7xl mx-auto min-h-screen transition-colors ${
      theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-slate-50 text-slate-900'
    }`}>
      <Toaster position="top-right" />

      {/* Header */}
      <div className="mb-8">
        <h1 className={`text-3xl font-bold flex items-center gap-3 ${theme === 'dark' ? 'text-white' : 'text-black'}`}>
          <FileArchive size={32} className="text-[#7ED957]" />
          Saisie groupe des données mensuelles
        </h1>
        <p className={`mt-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>
          Importation par lots · Identification automatique des salariés par IA
        </p>
      </div>

      {/* Month / Year */}
      <div className={`flex flex-wrap items-center gap-4 mb-8 p-5 rounded-2xl border shadow-sm ${
        theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
      }`}>
        <div className="flex items-center gap-2">
          <Calendar size={20} className="text-[#7ED957]" />
          <span className={`font-semibold ${theme === 'dark' ? 'text-white' : 'text-gray-800'}`}>
            Période concernée :
          </span>
        </div>
        <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className={selectClass}>
          {Object.entries(MONTH_NAMES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)} className={selectClass}>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <span className={`ml-2 px-3 py-1 rounded-full text-sm font-bold ${
          theme === 'dark' ? 'bg-[#7ED957]/20 text-[#7ED957]' : 'bg-[#7ED957]/10 text-green-700'
        }`}>
          {MONTH_NAMES[selectedMonth]} {selectedYear}
        </span>
      </div>

      {/* Upload cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 mb-8">
        <UploadCard title="Fiches de paie (ZIP)" description="Bulletins de salaire du mois pour tous les salariés"
          file={zipFiles.payslips} onFileSelect={e => handleFileChange('payslips', e)}
          onCancel={() => handleCancelFile('payslips')} isLoading={loadingCard.payslips}
          id="zip-payslips" icon={<FileText size={32} />} theme={theme} accept=".zip" buttonText="Sélectionner ZIP" />
        <UploadCard title="Notes de frais (ZIP)" description="Justificatifs de frais PDF/Excel du mois"
          file={zipFiles.expenses} onFileSelect={e => handleFileChange('expenses', e)}
          onCancel={() => handleCancelFile('expenses')} isLoading={loadingCard.expenses}
          id="zip-expenses" icon={<Receipt size={32} />} theme={theme} accept=".zip" buttonText="Sélectionner ZIP" />
        <UploadCard title="Frais kilométriques (ZIP)" description="Relevés kilométriques Excel du mois"
          file={zipFiles.mileage} onFileSelect={e => handleFileChange('mileage', e)}
          onCancel={() => handleCancelFile('mileage')} isLoading={loadingCard.mileage}
          id="zip-mileage" icon={<FileArchive size={32} />} theme={theme} accept=".zip" buttonText="Sélectionner ZIP" />
      </div>

      {/* Invoice selection */}
      <div className={`mb-8 p-6 rounded-2xl border shadow-sm ${theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <Receipt size={26} className="text-[#7ED957]" />
            <div>
              <h2 className={`text-xl font-bold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                Factures
              </h2>
              <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>
                Sélectionnez les factures émises pendant la période choisie.
              </p>
            </div>
          </div>
          <div className={`text-sm font-semibold ${theme === 'dark' ? 'text-gray-300' : 'text-gray-600'}`}>
            {filteredInvoices.length === 0
              ? 'Aucune facture disponible pour cette période.'
              : `${filteredInvoices.length} facture(s) disponibles pour ${MONTH_NAMES[selectedMonth]} ${selectedYear}`}
          </div>
        </div>

        {filteredInvoices.length > 0 && (
          <div className="grid grid-cols-1 gap-3 max-h-72 overflow-y-auto">
            {filteredInvoices.map(inv => {
              const isSelected = selectedInvoiceIds.includes(inv.id);
              const invDate = inv.date ? new Date(typeof inv.date === 'number' ? inv.date * 1000 : inv.date) : null;
              return (
                <label
                  key={inv.id}
                  className={`flex items-center gap-4 p-4 rounded-2xl border transition-colors cursor-pointer ${
                    theme === 'dark'
                      ? isSelected
                        ? 'border-[#7ED957]/60 bg-[#7ED957]/10'
                        : 'border-gray-700 bg-gray-900'
                      : isSelected
                        ? 'border-[#7ED957]/60 bg-[#7ED957]/10'
                        : 'border-gray-200 bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleInvoiceSelection(inv.id)}
                    className="w-4 h-4 rounded border-gray-300 text-[#7ED957] focus:ring-[#7ED957]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-1">
                      <span className={`text-sm font-semibold ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
                        {inv.ref} — {inv.client_name}
                      </span>
                      <span className="text-xs text-slate-500">
                        {invDate ? invDate.toLocaleDateString('fr-FR') : 'Date inconnue'} · {formatCurrency(inv.total_ttc ?? inv.total_ht ?? 0)}
                      </span>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-4 justify-center mb-10">
        <button onClick={resetAll} disabled={isExtracting}
          className={`flex items-center gap-2 px-8 py-3 font-semibold rounded-xl border transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed ${
            theme === 'dark' ? 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
          }`}>
          <X size={20} /> Tout annuler
        </button>
        <button onClick={startExtraction} disabled={isExtracting}
          className="flex items-center gap-2 px-10 py-3 bg-[#7ED957] text-black font-bold rounded-xl transition-all shadow-lg hover:bg-[#6FC847] hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100">
          {isExtracting
            ? <><Loader2 size={22} className="animate-spin" />{extractionStep || 'Extraction en cours...'}</>
            : <><Upload size={22} />Lancer l'extraction groupée</>}
        </button>
      </div>

      {/* Results */}
      {grouped.length > 0 && (
        <div className="space-y-6 mt-4">
          {/* Summary bar */}
          <div className="flex flex-wrap items-center gap-4 mb-2">
            <h2 className={`text-2xl font-bold flex items-center gap-2 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
              <Users className="text-[#7ED957]" />
              Résultats
            </h2>
            <span className={`px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1 ${
              theme === 'dark' ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700'
            }`}>
              <UserCheck size={14} />
              {grouped.filter(g => g.matchedEmployeeId).length} identifié(s)
            </span>
            {unassignedCount > 0 && (
              <span className={`px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1 ${
                theme === 'dark' ? 'bg-orange-900/30 text-orange-400' : 'bg-orange-100 text-orange-600'
              }`}>
                <AlertCircle size={14} />
                {unassignedCount} fichier(s) à assigner
              </span>
            )}
            <span className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>
              · {MONTH_NAMES[selectedMonth]} {selectedYear}
            </span>
          </div>

          {grouped.map(group => (
            <GroupResultSection
              key={group.employeeKey}
              employeeKey={group.employeeKey}
              employeeName={group.employeeName}
              matchedEmployeeId={group.matchedEmployeeId}
              items={group.items}
              dateGroup={group.dateGroup}
              formatCurrency={formatCurrency}
              theme={theme}
              employees={employees}
              onAssign={assignToEmployee}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default SaisieGroupe;
