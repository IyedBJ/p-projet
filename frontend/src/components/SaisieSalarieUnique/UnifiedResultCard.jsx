import React, { useState, useEffect } from 'react';
import { Save, Building2, ChevronDown, ChevronRight, FileText, Receipt, RefreshCw } from 'lucide-react';
import { useData } from '../../context/DataContext';
import Autocomplete from '../Shared/Autocomplete';
import api from '../../api/axios';
import toast from 'react-hot-toast';

const UnifiedResultCard = ({ 
  items,
  dateGroup,
  formatCurrency, 
  defaultEmployeeId,
  theme,
  hideDolibarr = false
}) => {
  const { addMonthlyData, projects, employees } = useData();
  
  const [employeeId, setEmployeeId] = useState(defaultEmployeeId || '');
  const [projectId, setProjectId] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  // Dolibarr states (only used when hideDolibarr is false)
  const [invoices, setInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [isDolibarrLoading, setIsDolibarrLoading] = useState(false);
  const [invoicePaid, setInvoicePaid] = useState(false);

  // Pre-fill invoice data from extracted items when hideDolibarr is true
  const initTjm = items.reduce((sum, it) => sum + (Number(it.tjm ?? it.total ?? 0) || 0), 0);
  const initDaysWorked = items.reduce((sum, it) => sum + (Number(it.daysWorked ?? it.jours ?? 0) || 0), 0);
  const initInvoiceAmount = items.reduce((sum, it) =>
    it.type === 'invoices' ? sum + (Number(it.total ?? it.invoiceAmount ?? 0) || 0) : sum, 0);

  const [tjm, setTjm] = useState(hideDolibarr ? (initTjm || 0) : 0);
  const [daysWorked, setDaysWorked] = useState(hideDolibarr ? (initDaysWorked || 0) : 0);

  // Aggregate values from the items
  const aggregate = (key) => items.reduce((sum, item) => sum + (Number(item[key]) || 0), 0);
  // Special fallbacks for the initial calculation
  const initSalaireBrut = items.reduce((sum, it) => sum + (Number(it.salaire_brut ?? it.salaireBrut) || 0), 0);
  const initNetApresPAS = items.reduce((sum, it) => sum + (Number(it.net_paye ?? it.salaireNetApresPAS) || 0), 0);
  const initNetAvantPAS = items.reduce((sum, it) => sum + (Number(it.net_avant_impot ?? it.salaireNetAvantPAS) || 0), 0);
  const initFraisRepas = items.reduce((sum, it) => sum + (Number(it.repas_restaurant ?? it.fraisRepas) || 0), 0);
  const initChargesPat = items.reduce((sum, it) => sum + (Number(it.total_charges_patronales ?? it.chargesPatronales) || 0), 0);
  const initChargesSal = items.reduce((sum, it) => sum + (Number(it.total_cotisations_salariales ?? it.chargesSalariales) || 0), 0);
  
  // For expenses and mileage
  const initFraisKm = items.reduce((sum, it) => {
    if (it.type === 'mileage') return sum + (Number(it.fraisKilometriques ?? it.totalKms ?? it.total) || 0);
    return sum;
  }, 0);

  const initFraisAutres = items.reduce((sum, it) => {
    if (it.type === 'expenses') return sum + (Number(it.autresFrais ?? it.totalFrais ?? it.total) || 0);
    return sum;
  }, 0);

  const [salaireBrut, setSalaireBrut] = useState(initSalaireBrut);
  const [salaireNetApresPAS, setSalaireNetApresPAS] = useState(initNetApresPAS);
  const [salaireNetAvantPAS, setSalaireNetAvantPAS] = useState(initNetAvantPAS);
  const [chargesPatronales, setChargesPatronales] = useState(initChargesPat);
  const [chargesSalariales, setChargesSalariales] = useState(initChargesSal);
  const [fraisKilometriques, setFraisKilometriques] = useState(initFraisKm);
  const [autresFrais, setAutresFrais] = useState(initFraisAutres);

  useEffect(() => {
    if (hideDolibarr) return; // No need to fetch invoices from Dolibarr
    const fetchInvoices = async () => {
      try {
        const res = await api.get("/invoices");
        if (Array.isArray(res.data)) {
          setInvoices(res.data);
          setFilteredInvoices(res.data);
        }
      } catch {
        // Handled by interceptor
      }
    };
    fetchInvoices();
  }, [hideDolibarr]);

  useEffect(() => {
    const filterInvoices = () => {
      if (!invoices.length) {
        setFilteredInvoices([]);
        return;
      }

      const project = projects.find((p) => String(p.id) === String(projectId));
      if (!project) {
        setFilteredInvoices([]);
        setSelectedInvoiceId('');
        return;
      }

      const projectClientId = project.clientDolibarrId ? String(project.clientDolibarrId).trim() : null;
      const projectClientName = project.clientName ? String(project.clientName).trim().toLowerCase() : null;
      const projectTjm = project.tjm ? Number(project.tjm) : null;

      let startDate = null;
      let endDate = null;
      if (dateGroup && dateGroup !== 'Unknown') {
        const [year, month] = dateGroup.split('-');
        const y = parseInt(year);
        const m = parseInt(month);
        startDate = new Date(y, m - 1, 1, 0, 0, 0);
        endDate = new Date(y, m, 0, 23, 59, 59, 999);
      }

      const filtered = invoices.filter((inv) => {
        const invClientId = inv.client_id !== undefined && inv.client_id !== null ? String(inv.client_id).trim() : '';
        const invClientName = inv.client_name ? String(inv.client_name).trim().toLowerCase() : '';
        
        const clientMatch = (projectClientId && invClientId === projectClientId) ||
          (projectClientName && invClientName === projectClientName);
        
        if (!clientMatch) return false;

        // Match TJM 
        if (projectTjm && projectTjm > 0) {
          if (!inv.lines || inv.lines.length === 0) return false;
          const hasMatchingLine = inv.lines.some(line => {
            const lineTjm = parseFloat(line.subprice || line.price || 0);
            return lineTjm > 0 && Math.abs(lineTjm - projectTjm) <= 1;
          });
          if (!hasMatchingLine) return false;
        }

        // Match Date 
        if (startDate || endDate) {
          if (!inv.date) return false;
          const invDate = typeof inv.date === 'number' ? new Date(inv.date * 1000) : new Date(inv.date);
          if (isNaN(invDate.getTime())) return false;
          if (startDate && invDate < startDate) return false;
          if (endDate && invDate > endDate) return false;
        }

        return true;
      });

      setFilteredInvoices(filtered);
      if (selectedInvoiceId && !filtered.some((inv) => String(inv.id) === String(selectedInvoiceId))) {
        setSelectedInvoiceId('');
      }
    };
    filterInvoices();
  }, [invoices, projects, projectId, dateGroup, selectedInvoiceId]);

  useEffect(() => {
    // Sync default TJM from project
    if (projectId) {
      const proj = projects.find((p) => String(p.id) === String(projectId));
      if (proj && !daysWorked) { // only if daysWorked is 0
        setTjm(proj.tjm || 0);
      }
    }
  }, [projectId, projects, daysWorked]);

  const handleDolibarrSync = async () => {
    if (!projectId) {
      toast.error('Veuillez sélectionner un projet');
      return;
    }
    if (!selectedInvoiceId) {
      toast.error('Veuillez sélectionner une facture Dolibarr');
      return;
    }

    setIsDolibarrLoading(true);
    const toastId = toast.loading('Récupération depuis Dolibarr...');
    try {
      const res = await api.get(`/invoices/${selectedInvoiceId}`);
      const invoiceData = res.data;
      
      if (invoiceData.lines && invoiceData.lines.length > 0) {
        const primaryLine = invoiceData.lines[0];
        setTjm(parseFloat(primaryLine.subprice || primaryLine.price || 0));
        setDaysWorked(parseFloat(primaryLine.qty || 0));
      }
      setInvoicePaid(invoiceData.paye === "1" || invoiceData.paye === 1 || invoiceData.status === "2");
      
      toast.success('Données récupérées avec succès', { id: toastId });
    } catch {
      toast.error('Échec de la synchronisation', { id: toastId });
    } finally {
      setIsDolibarrLoading(false);
    }
  };

  const employeeProjects = projects.filter(p => String(p.employeeId) === String(employeeId));

  const handleNumericChange = (setter) => (e) => {
    const { value } = e.target;
    setter(value === '' ? '' : value);
  };

  const toNumber = (value) => {
    if (value === '' || value === null || value === undefined) return 0;
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!employeeId) {
      toast.error("Veuillez sélectionner un salarié pour cette période");
      return;
    }

    const monthStr = dateGroup !== 'Unknown' ? dateGroup : `${new Date().getFullYear()}-01`;

    const numericTjm = toNumber(tjm);
    const numericDaysWorked = toNumber(daysWorked);
    const numericSalaireBrut = toNumber(salaireBrut);
    const numericSalaireNetApresPAS = toNumber(salaireNetApresPAS);
    const numericSalaireNetAvantPAS = toNumber(salaireNetAvantPAS);
    const numericChargesPatronales = toNumber(chargesPatronales);
    const numericChargesSalariales = toNumber(chargesSalariales);
    const numericFraisKilometriques = toNumber(fraisKilometriques);
    const numericAutresFrais = toNumber(autresFrais);
    const numericSalaireNetHorsRepas = numericSalaireNetAvantPAS - initFraisRepas;

    const invoiceAmount = hideDolibarr && initInvoiceAmount > 0
      ? initInvoiceAmount
      : numericTjm * numericDaysWorked;
    const totalPercu = numericSalaireNetHorsRepas + initFraisRepas + numericFraisKilometriques + numericAutresFrais;
    const totalFrais = initFraisRepas + numericFraisKilometriques + numericAutresFrais;
    const totalCharges = numericChargesPatronales + numericChargesSalariales;
    const coutTotal = numericSalaireBrut + totalFrais + totalCharges;
    const rentabilite = totalPercu - coutTotal;
    const pourcentageRentabilite = totalPercu > 0 ? (rentabilite / totalPercu) * 100 : 0;

    const initialData = {
      id: `${employeeId}-${monthStr}-${Date.now()}`,
      employeeId,
      month: monthStr,
      projectId: projectId || null,
      salaireBrut: numericSalaireBrut,
      salaireNetApresPAS: numericSalaireNetApresPAS,
      salaireNetAvantPAS: numericSalaireNetAvantPAS,
      chargesPatronales: numericChargesPatronales,
      chargesSalariales: numericChargesSalariales,
      tjm: numericTjm, 
      daysWorked: numericDaysWorked, 
      invoiceAmount, 
      invoicePaid,
      extra: 0,
      salaireNetHorsRepas: numericSalaireNetAvantPAS - initFraisRepas,
      fraisRepas: initFraisRepas,
      fraisKilometriques: numericFraisKilometriques, 
      autresFrais: numericAutresFrais,
      totalPercu,
      totalFrais,
      totalCharges,
      coutTotal,
      rentabilite,
      pourcentageRentabilite
    };

    try {
      await addMonthlyData(initialData);
      toast.success(`Données enregistrées pour la période !`);
    } catch (error) {
      toast.error("Échec de l'enregistrement");
    }
  };

  const inputClass = `w-full px-4 py-2 border rounded-lg focus:ring-2 transition-all ${
    theme === 'dark' 
      ? 'bg-gray-800 border-gray-700 text-white focus:ring-[#7ED957]' 
      : 'bg-white border-gray-300 focus:ring-[#7ED957]'
  }`;
  
  const labelClass = `block text-sm font-medium mb-2 ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`;

  // Summarize what files we found
  const filesList = items.map((it, idx) => {
    const isFee = it.type === 'expenses' || it.type === 'mileage';
    const Icon = isFee ? Receipt : FileText;
    const label = it.type === 'payslips' ? 'Fiche de paie' : (it.type === 'expenses' ? 'Notes de frais' : 'Frais KMs');
    return (
      <div key={idx} className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
         <Icon size={16} className={isFee ? 'text-[#7ED957]' : 'text-blue-500'} />
         <span className="font-semibold">{label}</span>: {it.filename || 'Inconnu'}
      </div>
    );
  });

  return (
    <div className={`rounded-xl shadow-sm border transition-colors ${theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} overflow-hidden`}>
      <div 
        className={`flex justify-between items-center p-6 cursor-pointer ${theme === 'dark' ? 'hover:bg-gray-700/50' : 'hover:bg-slate-50'}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div>
          <h3 className={`text-lg font-bold flex items-center gap-2 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            <Building2 className="text-[#7ED957]" size={20} />
            Données du mois
          </h3>
          <div className="mt-2 space-y-1">
             {filesList}
          </div>
        </div>
        <div className="flex items-center gap-4">
           {isExpanded ? <ChevronDown size={24} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-500'} /> : <ChevronRight size={24} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-500'} />}
        </div>
      </div>

      {isExpanded && (
        <div className="p-6 pt-0 border-t border-gray-200 dark:border-gray-700 mt-4">
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Affectation */}
              <div className={`col-span-1 md:col-span-2 p-4 rounded-lg border ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
                <h4 className={`text-sm font-bold mb-4 flex items-center gap-2 ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                  Affectation
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Salarié concerné</label>
                    <select
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">-- Sélectionner --</option>
                      {employees.map(emp => (
                        <option key={emp.id} value={emp.id}>{emp.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Projet associé</label>
                    <select
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      className={inputClass}
                      disabled={!employeeId}
                    >
                      <option value="">-- Aucun projet --</option>
                      {employeeProjects.map(project => (
                        <option key={project.id} value={project.id}>
                          {project.title} {project.ref ? `(${project.ref})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  {/* Select Invoice */}
                  {!hideDolibarr && (
                  <div className="mt-2 md:col-span-2">
                    <label className={labelClass}>Facture</label>
                    <div className="flex flex-col gap-2">
                      <Autocomplete
                        value={selectedInvoiceId}
                        onChange={setSelectedInvoiceId}
                        options={filteredInvoices.map((inv) => {
                          const invDate = inv.date ? new Date(typeof inv.date === 'number' ? inv.date * 1000 : inv.date) : null;
                          const invDateText = invDate && !isNaN(invDate.getTime()) ? invDate.toLocaleDateString() : 'Date inconnue';
                          return {
                            id: inv.id,
                            name: `${inv.ref} (${formatCurrency(inv.total_ttc)}) - ${inv.client_name} - ${invDateText}`
                          };
                        })}
                        placeholder={filteredInvoices.length > 0 ? "Sélectionner une facture" : "Aucune facture détectée pour ce projet/mois"}
                        disabled={filteredInvoices.length === 0 || !projectId}
                        className="w-full"
                      />
                      <button
                        type="button"
                        onClick={handleDolibarrSync}
                        disabled={isDolibarrLoading || !selectedInvoiceId || !projectId}
                        className={`mt-2 flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all shadow-sm ${
                          isDolibarrLoading || !selectedInvoiceId || !projectId
                            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        <RefreshCw size={18} className={isDolibarrLoading ? 'animate-spin' : ''} />
                        Extraire depuis la facture
                      </button>
                    </div>
                  </div>
                  )}
                </div>
              </div>

              {/* Facturation Inputs */}
              <div className="col-span-1 md:col-span-2 space-y-4">
                <h4 className={`text-sm font-bold border-b pb-2 ${theme === 'dark' ? 'text-gray-300 border-gray-700' : 'text-gray-700 border-gray-200'}`}>Facturation</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className={labelClass}>TJM (€)</label>
                    <input type="number" step="any" value={tjm} onChange={handleNumericChange(setTjm)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Jours travaillés</label>
                    <input type="number" step="any" value={daysWorked} onChange={handleNumericChange(setDaysWorked)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Facture (auto)</label>
                    <div className="px-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-200 font-semibold">
                      {formatCurrency(tjm * daysWorked)}
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Payée ?</label>
                    <div className="flex items-center h-10">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={invoicePaid}
                          onChange={(e) => setInvoicePaid(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#7ED957] dark:peer-focus:ring-[#7ED957] rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#7ED957]"></div>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Fiches de paie */}
              <div className="space-y-4">
                <h4 className={`text-sm font-bold border-b pb-2 ${theme === 'dark' ? 'text-gray-300 border-gray-700' : 'text-gray-700 border-gray-200'}`}>Fiche de paie</h4>
                <div>
                  <label className={labelClass}>Salaire brut (€)</label>
                  <input type="number" step="any" value={salaireBrut} onChange={handleNumericChange(setSalaireBrut)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Net Payé (€)</label>
                  <input type="number" step="any" value={salaireNetApresPAS} onChange={handleNumericChange(setSalaireNetApresPAS)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Net avant Impôt (€)</label>
                  <input type="number" step="any" value={salaireNetAvantPAS} onChange={handleNumericChange(setSalaireNetAvantPAS)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Charges patronales</label>
                  <input type="number" step="any" value={chargesPatronales} onChange={handleNumericChange(setChargesPatronales)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Charges salariales</label>
                  <input type="number" step="any" value={chargesSalariales} onChange={handleNumericChange(setChargesSalariales)} className={inputClass} />
                </div>
              </div>

              {/* Frais et KM */}
              <div className="space-y-4">
                <h4 className={`text-sm font-bold border-b pb-2 ${theme === 'dark' ? 'text-gray-300 border-gray-700' : 'text-gray-700 border-gray-200'}`}>Frais et Kilomètres</h4>
                <div>
                  <label className={labelClass}>Autres Frais (€)</label>
                  <input type="number" step="any" value={autresFrais} onChange={handleNumericChange(setAutresFrais)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Frais Kilométriques (€)</label>
                  <input type="number" step="any" value={fraisKilometriques} onChange={handleNumericChange(setFraisKilometriques)} className={inputClass} />
                </div>
              </div>
            </div>

            <div className="flex justify-end mt-4">
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-2 bg-[#7ED957] text-white font-semibold rounded-lg hover:bg-green-500 transition-colors shadow-sm"
              >
                <Save size={18} />
                Enregistrer la période
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default UnifiedResultCard;
