import { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

import { 
  Save, 
  Upload, 
  CheckCircle2, 
  Database, 
  FileText, 
  Receipt,
  X,
  TrendingUp,
  TrendingDown,
  Loader2
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

export function SaisieEmployee() {
  const { employees, addMonthlyData } = useData();

  const [selectedDate, setSelectedDate] = useState(null);


  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  
  // Nouveaux états de chargement
  const [isDolibarrLoading, setIsDolibarrLoading] = useState(false);
  const [isPayslipLoading, setIsPayslipLoading] = useState(false);
  const [isExpensesLoading, setIsExpensesLoading] = useState(false);
  const [isKmsLoading, setIsKmsLoading] = useState(false);
  
  const [selectedMonth, setSelectedMonth] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');

  
  const [dolibarrImported, setDolibarrImported] = useState(false);
  const [payslipImported, setPayslipImported] = useState(false);
  const [expensesImported, setExpensesImported] = useState(false);
  const [kmsImported, setKmsImported] = useState(false);

  const [tjm, setTjm] = useState(0);
  const [daysWorked, setDaysWorked] = useState(0);
  const [invoicePaid, setInvoicePaid] = useState(false);
  const [salaireBrut, setSalaireBrut] = useState(0);
  const [salaireNetApresPAS, setSalaireNetApresPAS] = useState(0);
  const [salaireNetAvantPAS, setSalaireNetAvantPAS] = useState(0);
  const [salaireNetHorsRepas, setSalaireNetHorsRepas] = useState(0);
  const [fraisRepas, setFraisRepas] = useState(0);
  const [fraisKilometriques, setFraisKilometriques] = useState(0);
  const [autresFrais, setAutresFrais] = useState(0);
  const [chargesPatronales, setChargesPatronales] = useState(0);
  const [chargesSalariales, setChargesSalariales] = useState(0);


  const invoiceAmount = tjm * daysWorked;
  const totalPercu = invoiceAmount;
  const totalFrais = fraisRepas + fraisKilometriques + autresFrais;
  const totalCharges = chargesPatronales + chargesSalariales;
  const coutTotal = salaireBrut + totalFrais + totalCharges;
  const rentabilite = totalPercu - coutTotal;
  const pourcentageRentabilite = totalPercu > 0 ? (rentabilite / totalPercu) * 100 : 0;


  const generateMonthOptions = () => {
    const options = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = date.toISOString().slice(0, 7);
      const label = date.toLocaleDateString('fr-FR', {
        month: 'long',
        year: 'numeric',
      });
      options.push({ value: monthStr, label });
    }
    return options;
  };

  const monthOptions = generateMonthOptions();

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await fetch("http://localhost:7000/api/projects");
        const data = await res.json();
        if (Array.isArray(data)) {
          setProjects(data);
        }
      } catch (error) {
        console.error("Erreur lors de la récupération des projets:", error);
      }
    };
    fetchProjects();
  }, []);

  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const res = await fetch("http://localhost:7000/api/invoices");
        const allInvoices = await res.json();
        if (Array.isArray(allInvoices)) {
          setInvoices(allInvoices);
          setFilteredInvoices(allInvoices);
        }
      } catch (error) {
        console.error("Erreur invoices:", error);
      }
    };
    fetchInvoices();
  }, []);

  useEffect(() => {
    const filterInvoices = () => {
      if (!invoices.length) {
        setFilteredInvoices([]);
        return;
      }

      const project = projects.find((p) => String(p.id) === String(selectedProjectId));
      if (!project) {
        setFilteredInvoices([]);
        setSelectedInvoiceId('');
        return;
      }

      const projectClientId = project.clientDolibarrId ? String(project.clientDolibarrId).trim() : null;
      const projectClientName = project.clientName ? String(project.clientName).trim().toLowerCase() : null;
      const projectTjm = project.tjm ? Number(project.tjm) : null;

      console.log(`[Projet sélectionné] ${project.title} | Client: ${project.clientName} | TJM: ${projectTjm} €`);

      const filtered = invoices.filter((inv) => {
        const invClientId = inv.client_id !== undefined && inv.client_id !== null ? String(inv.client_id).trim() : '';
        const invClientName = inv.client_name ? String(inv.client_name).trim().toLowerCase() : '';
        
        // Match Client/Project
        const clientMatch = (projectClientId && invClientId === projectClientId) ||
          (projectClientName && invClientName === projectClientName);
        
        if (!clientMatch) return false;

        // Match TJM : comparer avec toutes les lignes de la facture (tolérance ±1€)
        if (projectTjm && projectTjm > 0) {
          if (!inv.lines || inv.lines.length === 0) {
             console.log(`[Filtre TJM] Exclusion ${inv.ref} : aucune ligne de détail trouvée.`);
             return false; // Pas de lignes pour vérifier le TJM
          }
          
          const hasMatchingLine = inv.lines.some(line => {
            const lineTjm = parseFloat(line.subprice || line.price || 0);
            return lineTjm > 0 && Math.abs(lineTjm - projectTjm) <= 1;
          });

          if (!hasMatchingLine) {
            const lineTjms = inv.lines.filter(l=>parseFloat(l.subprice || l.price || 0)>0).map(l => parseFloat(l.subprice || l.price || 0)).join('€, ') + '€';
            console.log(`[Filtre TJM] Exclusion ${inv.ref} : P.U. HT constatés (${lineTjms}) ne correspondent pas au TJM projet (${projectTjm}€)`);
            return false;
          }
        }

        // Match Date Range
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

      if (selectedInvoiceId && !filtered.some((inv) => inv.id === selectedInvoiceId || String(inv.id) === String(selectedInvoiceId))) {
        setSelectedInvoiceId('');
      }
    };

    filterInvoices();
  }, [invoices, projects, selectedProjectId, startDate, endDate, selectedInvoiceId]);

  // Auto-select project when employee is selected
  useEffect(() => {
    if (selectedEmployeeId) {
      const empProjects = projects.filter(p => String(p.employeeId) === String(selectedEmployeeId));
      if (empProjects.length === 1) {
        const newProjId = empProjects[0].id;
        if (String(selectedProjectId) !== String(newProjId)) {
          setSelectedProjectId(newProjId);
        }
      }
    }
  }, [selectedEmployeeId, projects, selectedProjectId]);

  useEffect(() => {
    // Reset import states when selection changes
    setDolibarrImported(false);
    setPayslipImported(false);
    setExpensesImported(false);
    setKmsImported(false);
    setTjm(0);
    setDaysWorked(0);
    setInvoicePaid(false);
    setSalaireBrut(0);
    setSalaireNetApresPAS(0);
    setSalaireNetAvantPAS(0);
    setSalaireNetHorsRepas(0);
    setFraisRepas(0);
    setFraisKilometriques(0);
    setAutresFrais(0);
    setChargesPatronales(0);
    setChargesSalariales(0);

    if (selectedEmployeeId && selectedMonth) {
      const employee = employees.find((e) => e.id === selectedEmployeeId);
      if (employee) {
        const existingData = employee.monthlyData.find((d) => d.month === selectedMonth);
        if (existingData) {
          setTjm(existingData.tjm);
          setDaysWorked(existingData.daysWorked);
          setInvoicePaid(existingData.invoicePaid);
          setSalaireBrut(existingData.salaireBrut);
          setSalaireNetApresPAS(existingData.salaireNetApresPAS);
          setSalaireNetAvantPAS(existingData.salaireNetAvantPAS);
          setSalaireNetHorsRepas(existingData.salaireNetHorsRepas);
          setFraisRepas(existingData.fraisRepas);
          setFraisKilometriques(existingData.fraisKilometriques);
          setAutresFrais(existingData.autresFrais);
          setChargesPatronales(existingData.chargesPatronales);
          setChargesSalariales(existingData.chargesSalariales);
          
          if (existingData.tjm > 0) setDolibarrImported(true);
          if (existingData.salaireBrut > 0) setPayslipImported(true);
          if (existingData.autresFrais > 0) setExpensesImported(true);
          if (existingData.fraisKilometriques > 0) setKmsImported(true);
        }
      }
    }
  }, [selectedEmployeeId, selectedMonth, employees]);

 
  const handleDolibarrSync = async () => {
    console.log('[Sync Dolibarr] Déclenchement', { selectedEmployeeId, selectedProjectId, selectedInvoiceId, selectedMonth });

    if (!selectedProjectId) {
      toast.error('Veuillez sélectionner un projet');
      return;
    }

    if (!selectedInvoiceId) {
      toast.error('Veuillez sélectionner une facture Dolibarr');
      return;
    }

    setIsDolibarrLoading(true);
    const toastId = toast.loading('Récupération des données depuis Dolibarr...');
    try {
      console.log(`[Sync Dolibarr] Appel API: /api/invoices/${selectedInvoiceId}`);
      const res = await fetch(`http://localhost:7000/api/invoices/${selectedInvoiceId}`);
      if (!res.ok) throw new Error('Erreur lors de la récupération de la facture');
      
      const invoiceData = await res.json();
      
      if (invoiceData.lines && invoiceData.lines.length > 0) {
        const primaryLine = invoiceData.lines[0];
        setTjm(parseFloat(primaryLine.subprice || primaryLine.price || 0));
        setDaysWorked(parseFloat(primaryLine.qty || 0));
      }

      setInvoicePaid(invoiceData.paye === "1" || invoiceData.paye === 1 || invoiceData.status === "2");
      setDolibarrImported(true);
      
      toast.success('Données récupérées avec succès depuis Dolibarr', { id: toastId });
    } catch (error) {
      console.error("Sync error:", error);
      toast.error('Échec de la synchronisation Dolibarr', { id: toastId });
    } finally {
      setIsDolibarrLoading(false);
    }
  };


  const handlePayslipUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast.error('Veuillez uploader un fichier PDF');
      return;
    }

    setIsPayslipLoading(true);
    const toastId = toast.loading('Extraction des données de la fiche de paie...');
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch("http://localhost:7000/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error('Erreur lors de l\'extraction');
      
      const data = await res.json();
      console.log("Extraction result (Payslip):", data);
      
      if (data.error) {
        toast.error(`Erreur d'extraction : ${data.error}`, { id: toastId });
        return;
      }

      // Map Python snake_case keys to frontend camelCase
      if (data.salaire_brut !== undefined) setSalaireBrut(data.salaire_brut);
      else if (data.salaireBrut !== undefined) setSalaireBrut(data.salaireBrut);

      if (data.net_paye !== undefined) setSalaireNetApresPAS(data.net_paye);
      else if (data.salaireNetApresPAS !== undefined) setSalaireNetApresPAS(data.salaireNetApresPAS);

      if (data.net_avant_impot !== undefined) setSalaireNetAvantPAS(data.net_avant_impot);
      else if (data.salaireNetAvantPAS !== undefined) setSalaireNetAvantPAS(data.salaireNetAvantPAS);

      // Heuristic for Net hors repas if not directly provided
      if (data.net_paye !== undefined && data.repas_restaurant !== undefined) {
        setSalaireNetHorsRepas(data.net_paye - data.repas_restaurant);
      } else if (data.salaireNetHorsRepas !== undefined) {
        setSalaireNetHorsRepas(data.salaireNetHorsRepas);
      }

      if (data.repas_restaurant !== undefined) setFraisRepas(data.repas_restaurant);
      else if (data.fraisRepas !== undefined) setFraisRepas(data.fraisRepas);

      if (data.total_charges_patronales !== undefined) setChargesPatronales(data.total_charges_patronales);
      else if (data.chargesPatronales !== undefined) setChargesPatronales(data.chargesPatronales);

      if (data.total_cotisations_salariales !== undefined) setChargesSalariales(data.total_cotisations_salariales);
      else if (data.chargesSalariales !== undefined) setChargesSalariales(data.chargesSalariales);
      
      setPayslipImported(true);
      toast.success('Données extraites du PDF avec succès', { id: toastId });
    } catch (error) {
      console.error("Upload error:", error);
      toast.error('Échec de l\'extraction des données', { id: toastId });
    } finally {
      setIsPayslipLoading(false);
      e.target.value = ''; // Reset input to allow re-upload
    }
  };

  const handleExpensesUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsExpensesLoading(true);
    const toastId = toast.loading('Extraction des frais...');
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch("http://localhost:7000/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error('Erreur lors de l\'extraction');
      
      const data = await res.json();
      console.log("Extraction result (Expenses):", data);
      
      if (data.error) {
        toast.error(`Erreur d'extraction : ${data.error}`, { id: toastId });
        return;
      }

      if (data.autresFrais !== undefined && data.autresFrais > 0) {
        setAutresFrais(data.autresFrais);
        setExpensesImported(true);
        toast.success('Frais détectés automatiquement', { id: toastId });
      } else if (data.total !== undefined && data.total > 0) {
        setAutresFrais(data.total); 
        setExpensesImported(true);
        toast.success('Frais détectés automatiquement', { id: toastId });
      } else {
        toast.error('Aucun montant détecté dans le fichier', { id: toastId });
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error('Échec de l\'extraction des frais', { id: toastId });
    } finally {
      setIsExpensesLoading(false);
      e.target.value = ''; // Reset input
    }
  };

  const handleKmsUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsKmsLoading(true);
    const toastId = toast.loading('Extraction des frais kilométriques...');
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch("http://localhost:7000/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error('Erreur lors de l\'extraction');
      
      const data = await res.json();
      console.log("Extraction result (KMs):", data);
      
      if (data.error) {
        toast.error(`Erreur d'extraction : ${data.error}`, { id: toastId });
        return;
      }

      if (data.fraisKilometriques !== undefined && data.fraisKilometriques > 0) {
        setFraisKilometriques(data.fraisKilometriques);
        setKmsImported(true);
        toast.success('Frais kilométriques détectés automatiquement', { id: toastId });
      } else if (data.total !== undefined && data.total > 0) {
        setFraisKilometriques(data.total); 
        setKmsImported(true);
        toast.success('Frais kilométriques détectés automatiquement', { id: toastId });
      } else {
        toast.error('Aucun montant kilométrique détecté', { id: toastId });
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error('Échec de l\'extraction des frais kilométriques', { id: toastId });
    } finally {
      setIsKmsLoading(false);
      e.target.value = ''; // Reset input
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!selectedEmployeeId || !selectedMonth) {
      toast.error('Veuillez sélectionner un salarié et un mois');
      return;
    }

    const monthlyData = {
      id: `${selectedEmployeeId}-${selectedMonth}`,
      employeeId: selectedEmployeeId,
      month: selectedMonth,
      tjm,
      daysWorked,
      invoiceAmount,
      invoicePaid,
      salaireBrut,
      salaireNetApresPAS,
      salaireNetAvantPAS,
      salaireNetHorsRepas,
      fraisRepas,
      fraisKilometriques,
      autresFrais,
      chargesPatronales,
      chargesSalariales,
      totalPercu,
      coutTotal,
      rentabilite,
      pourcentageRentabilite,
    };

    addMonthlyData(monthlyData);
    toast.success('Données enregistrées avec succès !');
  };

  const handleCancelDolibarr = () => {
    setTjm(0);
    setDaysWorked(0);
    setInvoicePaid(false);
    setSelectedInvoiceId('');
    setDolibarrImported(false);
    toast.info('Données Dolibarr réinitialisées');
  };

  const handleCancelPayslip = () => {
    setSalaireBrut(0);
    setSalaireNetApresPAS(0);
    setSalaireNetAvantPAS(0);
    setSalaireNetHorsRepas(0);
    setFraisRepas(0);
    setChargesPatronales(0);
    setChargesSalariales(0);
    setPayslipImported(false);
    toast.info('Données de paie réinitialisées');
  };

  const handleCancelExpenses = () => {
    setAutresFrais(0);
    setExpensesImported(false);
    toast.info('Notes de frais réinitialisées');
  };

  const handleCancelKms = () => {
    setFraisKilometriques(0);
    setKmsImported(false);
    toast.info('Frais kilométriques réinitialisés');
  };

  const handleCancel = () => {
    handleCancelDolibarr();
    handleCancelPayslip();
    handleCancelExpenses();
    handleCancelKms();
    setSelectedProjectId('');
    setSelectedEmployeeId('');
    setSelectedDate(null);
    setSelectedMonth('');
    toast.info('Formulaire entièrement réinitialisé');
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const MONTHS = [
    { value: "01", label: "Janvier" }, { value: "02", label: "Février" },
    { value: "03", label: "Mars" }, { value: "04", label: "Avril" },
    { value: "05", label: "Mai" }, { value: "06", label: "Juin" },
    { value: "07", label: "Juillet" }, { value: "08", label: "Août" },
    { value: "09", label: "Septembre" }, { value: "10", label: "Octobre" },
    { value: "11", label: "Novembre" }, { value: "12", label: "Décembre" }
  ];
  
  const currentYear = new Date().getFullYear();
  const YEARS = Array.from({ length: 5 }, (_, i) => currentYear - i); // [2026, 2025, 2024, 2023, 2022]

  // --- LOGIQUE POUR LE POINTAGE ---
  const currentPointageMonth = selectedMonth ? selectedMonth.split('-')[1] : "";
  const currentPointageYear = selectedMonth ? selectedMonth.split('-')[0] : "";

  const handlePointageChange = (month, year) => {
    if (month && year) {
      const val = `${year}-${month}`;
      setSelectedMonth(val);
      setSelectedDate(new Date(`${val}-01T12:00:00`));
    } else {
      setSelectedMonth("");
      setSelectedDate(null);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-black dark:text-black">Saisie mensuelle des données salarié</h1>
        <p className="text-gray-600 mt-1">
          Centralisation automatique des données financières mensuelles
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Sélection salarié et mois */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Projet *
              </label>
              <select
                value={selectedProjectId}
                onChange={(e) => {
                  const pId = e.target.value;
                  setSelectedProjectId(pId);
                  const proj = projects.find(p => p.id === pId);
                  if (proj) {
                    // Set employee ID (handling populated or ID-only employeeId)
                    const empId = proj.employeeId?.id || proj.employeeId || '';
                    setSelectedEmployeeId(empId);
                    // Pre-fill TJM from project
                    setTjm(proj.tjm || 0);
                  } else {
                    setSelectedEmployeeId('');
                    setTjm(0);
                  }
                }}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent"
                required
              >
                <option value="">Sélectionner un projet</option>
                {projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.title} — {proj.clientName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Date du pointage *
              </label>
              <div className="flex gap-2">
                <select
                  value={currentPointageMonth}
                  onChange={(e) => handlePointageChange(e.target.value, currentPointageYear || new Date().getFullYear())}
                  className="w-1/2 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent"
                  required
                >
                  <option value="">Mois</option>
                  {MONTHS.map(m => <option key={`ptgm-${m.value}`} value={m.value}>{m.label}</option>)}
                </select>

                <select
                  value={currentPointageYear}
                  onChange={(e) => handlePointageChange(currentPointageMonth || "01", e.target.value)}
                  className="w-1/2 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent"
                  required
                >
                  <option value="">Année</option>
                  {YEARS.map(y => <option key={`ptgy-${y}`} value={y}>{y}</option>)}
                </select>
              </div>
            </div>



            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Facture Dolibarr *
              </label>
              <select
                value={selectedInvoiceId}
                onChange={(e) => setSelectedInvoiceId(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent"
              >
                <option value="">Sélectionner une facture</option>
                {filteredInvoices.length > 0 ? (
                  filteredInvoices.map((inv) => {
                    const invDate = inv.date ? new Date(typeof inv.date === 'number' ? inv.date * 1000 : inv.date) : null;
                    const invDateText = invDate && !isNaN(invDate.getTime()) ? invDate.toLocaleDateString() : 'Date inconnue';
                    return (
                      <option key={inv.id} value={inv.id}>
                        {inv.ref} ({formatCurrency(inv.total_ttc)}) - {inv.client_name} - {invDateText}
                      </option>
                    );
                  })
                ) : (
                  <option disabled>Aucune facture disponible pour ce filtre</option>
                )}
              </select>
            </div>
          </div>
        </div>

        {/* SECTION 1 - IMPORT AUTOMATIQUE */}
        <div className="bg-white dark:bg-white-800 rounded-xl shadow-lg p-8 border-2 border-[#7ED957]/20 mb-8 transition-colors">
          <h2 className="text-2xl font-semibold text-black mb-2">
            Import automatique des données
          </h2>
          <p className="text-gray-600 mb-6">
            Récupérez automatiquement vos données depuis vos sources
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {/* Bloc 1 - Dolibarr */}
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm flex flex-col items-center text-center">
              <div className="p-3 bg-[#7ED957]/10 rounded-full mb-4">
                <Database className="text-[#7ED957]" size={28} />
              </div>
              <h3 className="font-semibold text-black mb-2">Connexion Dolibarr</h3>
              <p className="text-xs text-gray-600 mb-6 flex-1">
                Récupérer la facturation et le TJM
              </p>
              
              <div className="w-full mt-auto">
                {dolibarrImported ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-2 rounded-lg w-full">
                      <CheckCircle2 size={18} />
                      <span className="font-medium text-xs">Synchronisé</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelDolibarr}
                      className="flex items-center justify-center gap-2 px-3 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors text-xs font-medium w-full"
                    >
                      <X size={14} />
                      Annuler
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleDolibarrSync}
                    disabled={isDolibarrLoading}
                    className={`flex items-center justify-center gap-2 px-3 py-4 w-full bg-[#7ED957] text-black font-semibold rounded-lg transition-colors text-xs ${isDolibarrLoading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-[#6FC847]'}`}
                  >
                    {isDolibarrLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Database size={16} />
                    )}
                    {isDolibarrLoading ? 'Sync...' : 'Synchroniser Dolibarr'}
                  </button>
                )}
              </div>
            </div>

            {/* Bloc 2 - Fiche de paie PDF */}
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm flex flex-col items-center text-center">
              <div className="p-3 bg-[#7ED957]/10 rounded-full mb-4">
                <FileText className="text-[#7ED957]" size={28} />
              </div>
              <h3 className="font-semibold text-black mb-2">Fiche de paie PDF</h3>
              <p className="text-xs text-gray-600 mb-6 flex-1">
                Extraction auto des données salariales
              </p>
              
              <div className="w-full mt-auto">
                {payslipImported ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-2 rounded-lg w-full">
                      <CheckCircle2 size={18} />
                      <span className="font-medium text-xs">Données extraites</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelPayslip}
                      className="flex items-center justify-center gap-2 px-3 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors text-xs font-medium w-full"
                    >
                      <X size={14} />
                      Annuler
                    </button>
                  </div>
                ) : (
                  <div className={`border-2 border-dashed ${isPayslipLoading ? 'border-[#7ED957] bg-[#7ED957]/5' : 'border-gray-300'} rounded-lg p-2 text-center hover:border-[#7ED957] transition-colors h-[50px] flex flex-col justify-center`}>
                    <input
                      type="file"
                      accept=".pdf"
                      onChange={handlePayslipUpload}
                      className="hidden"
                      id="payslip-upload"
                      disabled={isPayslipLoading}
                    />
                    <label
                      htmlFor="payslip-upload"
                      className={`flex items-center justify-center gap-2 ${isPayslipLoading ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                    >
                      {isPayslipLoading ? (
                        <Loader2 className="text-[#7ED957] animate-spin" size={18} />
                      ) : (
                        <Upload className="text-gray-400" size={18} />
                      )}
                      <span className="text-xs text-gray-500 font-medium">
                        {isPayslipLoading ? 'Extraction...' : 'Importer PDF'}
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Bloc 3 - Notes de frais PDF */}
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm flex flex-col items-center text-center">
              <div className="p-3 bg-[#7ED957]/10 rounded-full mb-4">
                <Receipt className="text-[#7ED957]" size={28} />
              </div>
              <h3 className="font-semibold text-black mb-2">Notes de frais</h3>
              <p className="text-xs text-gray-600 mb-6 flex-1">
                Extraction auto PDF ou Excel
              </p>
              
              <div className="w-full mt-auto">
                {expensesImported ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-2 rounded-lg w-full">
                      <CheckCircle2 size={18} />
                      <span className="font-medium text-xs">Frais détectés</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelExpenses}
                      className="flex items-center justify-center gap-2 px-3 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors text-xs font-medium w-full"
                    >
                      <X size={14} />
                      Annuler
                    </button>
                  </div>
                ) : (
                  <div className={`border-2 border-dashed ${isExpensesLoading ? 'border-[#7ED957] bg-[#7ED957]/5' : 'border-gray-300'} rounded-lg p-2 text-center hover:border-[#7ED957] transition-colors h-[50px] flex flex-col justify-center`}>
                    <input
                      type="file"
                      accept=".pdf,.xlsx,.xls"
                      onChange={handleExpensesUpload}
                      className="hidden"
                      id="expenses-upload"
                      disabled={isExpensesLoading}
                    />
                    <label
                      htmlFor="expenses-upload"
                      className={`flex items-center justify-center gap-2 ${isExpensesLoading ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                    >
                      {isExpensesLoading ? (
                        <Loader2 className="text-[#7ED957] animate-spin" size={18} />
                      ) : (
                        <Upload className="text-gray-400" size={18} />
                      )}
                      <span className="text-xs text-gray-500 font-medium">
                        {isExpensesLoading ? 'Extraction...' : 'Importer Fichier'}
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Bloc 4 - Frais kilométriques */}
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm flex flex-col items-center text-center">
              <div className="p-3 bg-[#7ED957]/10 rounded-full mb-4">
                <Receipt className="text-[#7ED957]" size={28} />
              </div>
              <h3 className="font-semibold text-black mb-2">Frais kilométriques</h3>
              <p className="text-xs text-gray-600 mb-6 flex-1">
                Extraction auto depuis Excel
              </p>
              
              <div className="w-full mt-auto">
                {kmsImported ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-2 rounded-lg w-full">
                      <CheckCircle2 size={18} />
                      <span className="font-medium text-xs">KMs détectés</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelKms}
                      className="flex items-center justify-center gap-2 px-3 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors text-xs font-medium w-full"
                    >
                      <X size={14} />
                      Annuler
                    </button>
                  </div>
                ) : (
                  <div className={`border-2 border-dashed ${isKmsLoading ? 'border-[#7ED957] bg-[#7ED957]/5' : 'border-gray-300'} rounded-lg p-2 text-center hover:border-[#7ED957] transition-colors h-[50px] flex flex-col justify-center`}>
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleKmsUpload}
                      className="hidden"
                      id="kms-upload"
                      disabled={isKmsLoading}
                    />
                    <label
                      htmlFor="kms-upload"
                      className={`flex items-center justify-center gap-2 ${isKmsLoading ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                    >
                      {isKmsLoading ? (
                        <Loader2 className="text-[#7ED957] animate-spin" size={18} />
                      ) : (
                        <Upload className="text-gray-400" size={18} />
                      )}
                      <span className="text-xs text-gray-500 font-medium">
                        {isKmsLoading ? 'Extraction...' : 'Importer Excel'}
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2 - VÉRIFICATION ET MODIFICATION */}
        <div className="bg-white rounded-xl shadow-sm p-8 border border-gray-100 mb-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-semibold text-black">
                Vérification des données
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Les champs peuvent être modifiés en cas de correction
              </p>
            </div>
          </div>

          {/* Facturation */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-black mb-4 flex items-center gap-2">
              <div className="w-1 h-6 bg-[#7ED957] rounded"></div>
              Facturation
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  TJM (€)
                </label>
                <input
                  type="number"
                  value={tjm}
                  onChange={(e) => setTjm(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Jours travaillés
                </label>
                <input
                  type="number"
                  value={daysWorked}
                  onChange={(e) => setDaysWorked(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Facture (auto)
                </label>
                <div className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-semibold">
                  {formatCurrency(invoiceAmount)}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payée ?
                </label>
                <div className="flex items-center h-10">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={invoicePaid}
                      onChange={(e) => setInvoicePaid(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#7ED957] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#7ED957]"></div>
                  </label>
                  <span className="ml-3 text-sm font-medium text-gray-700">
                    {invoicePaid ? 'Oui' : 'Non'} 
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Total facturé
                </label>
                <div className="px-4 py-2 bg-[#7ED957]/10 border-2 border-[#7ED957]/30 rounded-lg text-black font-semibold">
                  {formatCurrency(totalPercu)}
                </div>
              </div>
            </div>
          </div>

          {/* Salaire */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-black mb-4 flex items-center gap-2">
              <div className="w-1 h-6 bg-[#7ED957] rounded"></div>
              Salaire
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Salaire brut (€)
                </label>
                <input
                  type="number"
                  value={salaireBrut}
                  onChange={(e) => setSalaireBrut(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Net après PAS (€)
                </label>
                <input
                  type="number"
                  value={salaireNetApresPAS}
                  onChange={(e) => setSalaireNetApresPAS(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Net avant PAS (€)
                </label>
                <input
                  type="number"
                  value={salaireNetAvantPAS}
                  onChange={(e) => setSalaireNetAvantPAS(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Net hors repas (€)
                </label>
                <input
                  type="number"
                  value={salaireNetHorsRepas}
                  onChange={(e) => setSalaireNetHorsRepas(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
            </div>
          </div>

          {/* Frais */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-black mb-4 flex items-center gap-2">
              <div className="w-1 h-6 bg-[#7ED957] rounded"></div>
              Frais
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Frais repas (€)
                </label>
                <input
                  type="number"
                  value={fraisRepas}
                  onChange={(e) => setFraisRepas(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Frais kilométriques (€)
                </label>
                <input
                  type="number"
                  value={fraisKilometriques}
                  onChange={(e) => setFraisKilometriques(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Autres frais (€)
                </label>
                <input
                  type="number"
                  value={autresFrais}
                  onChange={(e) => setAutresFrais(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
            </div>
          </div>

          {/* Charges */}
          <div>
            <h3 className="text-lg font-semibold text-black dark:text-white mb-4 flex items-center gap-2">
              <div className="w-1 h-6 bg-[#7ED957] rounded"></div>
              Charges
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Charges patronales URSSAF (€)
                </label>
                <input
                  type="number"
                  value={chargesPatronales}
                  onChange={(e) => setChargesPatronales(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Charges salariales (€)
                </label>
                <input
                  type="number"
                  value={chargesSalariales}
                  onChange={(e) => setChargesSalariales(Number(e.target.value))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#7ED957] focus:border-transparent bg-white"
                  min="0"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3 - CALCUL AUTOMATIQUE */}
        <div className="bg-gradient-to-br from-[#7ED957]/10 to-[#7ED957]/5 dark:from-[#7ED957]/20 dark:to-[#7ED957]/10 rounded-xl shadow-lg p-8 border-2 border-[#7ED957]/30 mb-8 transition-colors">
          <div className="flex items-center gap-3 mb-6">
            {rentabilite >= 0 ? (
              <TrendingUp className="text-green-600 dark:text-green-400" size={28} />
            ) : (
              <TrendingDown className="text-red-600 dark:text-red-400" size={28} />
            )}
            <h2 className="text-2xl font-semibold text-black dark:text-white">Calcul automatique</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Total perçu</p>
              <p className="text-2xl font-bold text-black dark:text-white">
                {formatCurrency(totalPercu)}
              </p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Coût total salarié</p>
              <p className="text-2xl font-bold text-black dark:text-white">
                {formatCurrency(coutTotal)}
              </p>
            </div>

            <div
              className={`bg-white rounded-xl p-6 shadow-sm border-2 ${
                rentabilite >= 0 ? 'border-green-500' : 'border-red-500'
              }`}
            >
              <p className="text-sm text-gray-600 mb-2">Rentabilité</p>
              <p
                className={`text-2xl font-bold ${
                  rentabilite >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatCurrency(rentabilite)}
              </p>
            </div>

            <div
              className={`bg-white rounded-xl p-6 shadow-sm border-2 ${
                rentabilite >= 0 ? 'border-green-500' : 'border-red-500'
              }`}
            >
              <p className="text-sm text-gray-600 mb-2">Pourcentage rentabilité</p>
              <p
                className={`text-2xl font-bold ${
                  rentabilite >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {pourcentageRentabilite.toFixed(2)} %
              </p>
            </div>
          </div>
        </div>

        {/* Boutons d'action */}
        <div className="flex gap-4 justify-end">
          <button
            type="button"
            onClick={handleCancel}
            className="flex items-center gap-2 px-8 py-3 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <X size={20} />
            Annuler
          </button>
          <button
            type="submit"
            className="flex items-center gap-2 px-8 py-3 bg-[#7ED957] text-black font-semibold rounded-lg hover:bg-[#6FC847] transition-colors shadow-md"
          >
            <Save size={20} />
            Enregistrer les données mensuelles
          </button>
        </div>
      </form>
    </div>
  );
}
export default SaisieEmployee;