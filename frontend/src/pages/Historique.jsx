import { useMemo, useState, useEffect } from 'react';
import { 
  CalendarRange, 
  Database, 
  RefreshCw, 
  Search, 
  User as UserIcon, 
  Briefcase, 
  Calendar,
  ChevronDown,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  XCircle,
  Download
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import ForecastingAlert from '../components/Common/ForecastingAlert';

const formatCurrency = (value = 0) => {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR'
  }).format(Number(value) || 0);
};

const MONTH_NAMES = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

const Historique = () => {
  const { monthlyData, employees, projects, loading, fetchMonthlyData, fetchEmployees, fetchProjects } = useData();
  const { theme } = useTheme();
  const [search, setSearch] = useState('');
  const [selectedYear, setSelectedYear] = useState(null); // Will be initialized by useEffect
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedEmployees, setExpandedEmployees] = useState(new Set());
  const [expandedProjects, setExpandedProjects] = useState(new Set());

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([fetchMonthlyData(), fetchEmployees(), fetchProjects()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const toggleEmployee = (id) => {
    const next = new Set(expandedEmployees);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedEmployees(next);
  };

  const toggleProject = (empId, projId) => {
    const key = `${empId}-${projId}`;
    const next = new Set(expandedProjects);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExpandedProjects(next);
  };

  const exportToExcel = (projectNode) => {
    const yearStr = String(selectedYear);
    const rows = MONTH_NAMES.map((name, index) => {
      const monthNum = String(index + 1).padStart(2, '0');
      const key = `${yearStr}-${monthNum}`;
      const d = projectNode.months[key];
      
      const totalFacture = (d?.invoiceAmount || 0) + (d?.extra || 0);
      const totalPercuSalarie = (d?.salaireNetApresPAS || 0) + (d?.totalFrais || 0);

      return {
        "Mois": name,
        "TJM": d?.tjm || 0,
        "Jours": d?.daysWorked || 0,
        "Facture": d?.invoiceAmount || 0,
        "Extra": d?.extra || 0,
        "Payée": d?.invoicePaid ? "Oui" : "Non",
        "Total Facturé": totalFacture,
        "Salaire Brut": d?.salaireBrut || 0,
        "Salaire Net FP après PAS": d?.salaireNetApresPAS || 0,
        "Salaire Net FP avant PAS": d?.salaireNetAvantPAS || 0,
        "Salaire Net hors repas": d?.salaireNetHorsRepas || 0,
        "Frais Repas": d?.fraisRepas || 0,
        "Frais Kilo": d?.fraisKilometriques || 0,
        "Autre Frais": d?.autresFrais || 0,
        "Total Perçu (Salarié)": totalPercuSalarie,
        "Charges Patronales": d?.chargesPatronales || 0,
        "Charges Salariales": d?.chargesSalariales || 0
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Projet " + (projectNode.project.title || "Export"));
    XLSX.writeFile(workbook, `Export_${projectNode.project.title}_${yearStr}.xlsx`);
  };

  const years = useMemo(() => {
    const yearsSet = new Set([new Date().getFullYear()]);
    monthlyData.forEach(d => {
      if (d.month) {
        const year = parseInt(d.month.split('-')[0]);
        if (year) yearsSet.add(year);
      }
    });
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [monthlyData]);

  // Initialize selectedYear to most recent year with data
  useEffect(() => {
    if (selectedYear === null && years.length > 0) {
      setSelectedYear(years[0]);
    }
  }, [years, selectedYear]);

  // Auto-expand employees with data for the current year
  useEffect(() => {
    if (selectedYear && monthlyData.length > 0) {
      const yearStr = String(selectedYear);
      const toExpand = new Set();
      monthlyData.forEach(d => {
        if (d.month?.startsWith(yearStr)) {
          toExpand.add(String(d.employeeId));
        }
      });
      if (toExpand.size > 0) {
        setExpandedEmployees(prev => {
            const next = new Set(prev);
            toExpand.forEach(id => next.add(id));
            return next;
        });
      }
    }
  }, [selectedYear, monthlyData]);

  const groupedData = useMemo(() => {
    const term = search.toLowerCase().trim();
    
    // Group by employee -> project -> month
    const structure = new Map();

    employees.forEach(emp => {
      if (term && !emp.name.toLowerCase().includes(term) && !emp.role?.toLowerCase().includes(term)) {
        return;
      }

      const empId = String(emp.id);
      if (!structure.has(empId)) {
        structure.set(empId, {
          employee: emp,
          projects: new Map()
        });
      }

      // Initialize all employee projects
      const empProjects = projects.filter(p => String(p.employeeId) === empId);
      empProjects.forEach(p => {
        structure.get(empId).projects.set(String(p.id), {
          project: p,
          months: {}
        });
      });

      // Special group for "No Project"
      structure.get(empId).projects.set('null', {
        project: { title: 'Sans Projet Spécifique', ref: 'N/A' },
        months: {}
      });
    });

    monthlyData.forEach(entry => {
      const empId = String(entry.employeeId);
      const projId = entry.projectId ? String(entry.projectId) : 'null';
      
      if (structure.has(empId)) {
        const empNode = structure.get(empId);
        if (!empNode.projects.has(projId)) {
          // If project not in employee projects (maybe deleted?), add it as placeholder
          const projectInfo = projects.find(p => String(p.id) === projId) || { title: `Projet #${projId}`, ref: '?' };
          empNode.projects.set(projId, { project: projectInfo, months: {} });
        }
        empNode.projects.get(projId).months[entry.month] = entry;
      }
    });

    // Cleanup: remove projects/employees with no data if searching and they don't match
    // Or just keep them if we want to see the "empty" 12-month table

    return Array.from(structure.values()).sort((a, b) => a.employee.name.localeCompare(b.employee.name));
  }, [employees, projects, monthlyData, search]);

  const renderTable = (projectNode) => {
    const yearStr = String(selectedYear);
    const rows = MONTH_NAMES.map((name, index) => {
      const monthNum = String(index + 1).padStart(2, '0');
      const key = `${yearStr}-${monthNum}`;
      const data = projectNode.months[key];
      return { name, key, data };
    });
    const totals = rows.reduce((acc, row) => {
      if (row.data) {
        acc.ca += (row.data.invoiceAmount || 0);
        acc.extra += (row.data.extra || 0);
        acc.days += (row.data.daysWorked || 0);
        acc.brut += (row.data.salaireBrut || 0);
        acc.netApres += (row.data.salaireNetApresPAS || 0);
        acc.netAvant += (row.data.salaireNetAvantPAS || 0);
        acc.netHorsRepas += (row.data.salaireNetHorsRepas || 0);
        acc.fraisRepas += (row.data.fraisRepas || 0);
        acc.fraisKilo += (row.data.fraisKilometriques || 0);
        acc.fraisAutres += (row.data.autresFrais || 0);
        acc.chargesPatronales += (row.data.chargesPatronales || 0);
        acc.chargesSalariales += (row.data.chargesSalariales || 0);
        acc.cost += (row.data.coutTotal || 0);
        acc.marge += (row.data.rentabilite || 0);
      }
      return acc;
    }, { 
      ca: 0, extra: 0, days: 0, brut: 0, netApres: 0, netAvant: 0, 
      netHorsRepas: 0, fraisRepas: 0, fraisKilo: 0, fraisAutres: 0, 
      chargesPatronales: 0, chargesSalariales: 0, cost: 0, marge: 0 
    });

    return (
      <div className="overflow-x-auto">
        <table className={`w-full text-left border-collapse ${theme === 'dark' ? 'text-gray-300' : 'text-gray-600'}`}>
          <thead>
            <tr className={`border-b ${theme === 'dark' ? 'border-gray-700 bg-gray-900/40' : 'border-gray-100 bg-gray-50/50'}`}>
              <th className="sticky left-0 bg-inherit z-10 px-4 py-3 font-semibold text-sm whitespace-nowrap">Mois</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap">TJM</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap">Jours</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Facture</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Extra</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-center">Payée</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Total Facturé</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Salaire Brut</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Net FP après PAS</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Net FP avant PAS</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Net hors repas</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Frais Repas</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Frais Kilo</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Autre Frais</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right px-6 bg-[#7ED957]/20 text-black dark:text-[#7ED957]">Total Perçu</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Charges Patronales</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Charges Salariales</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Marge €</th>
              <th className="px-4 py-3 font-semibold text-sm whitespace-nowrap text-right">Marge %</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className={`border-b transition-colors ${theme === 'dark' ? 'border-gray-800 hover:bg-gray-700/30' : 'border-gray-50 hover:bg-gray-50/80'}`}>
                <td className="sticky left-0 bg-inherit z-10 px-4 py-2 text-sm font-medium border-r">{row.name}</td>
                <td className="px-4 py-2 text-sm">{row.data ? formatCurrency(row.data.tjm) : '-'}</td>
                <td className="px-4 py-2 text-sm">{row.data ? row.data.daysWorked : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.invoiceAmount) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.extra) : '-'}</td>
                <td className="px-4 py-2 text-center">
                  {row.data ? (
                    row.data.invoicePaid ? 
                      <CheckCircle2 size={16} className="text-green-500 mx-auto" /> : 
                      <XCircle size={16} className="text-amber-500 mx-auto" />
                  ) : '-'}
                </td>
                <td className="px-4 py-2 text-sm text-right font-bold">
                  {row.data ? formatCurrency(row.data.invoiceAmount + (row.data.extra || 0)) : '-'}
                </td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.salaireBrut) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.salaireNetApresPAS) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.salaireNetAvantPAS) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.salaireNetHorsRepas) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.fraisRepas) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.fraisKilometriques) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.autresFrais) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right font-black bg-[#7ED957]/10 text-green-600">
                  {row.data ? formatCurrency(row.data.salaireNetApresPAS + (row.data.totalFrais || 0)) : '-'}
                </td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.chargesPatronales) : '-'}</td>
                <td className="px-4 py-2 text-sm text-right">{row.data ? formatCurrency(row.data.chargesSalariales) : '-'}</td>
                <td className={`px-4 py-2 text-sm text-right font-bold ${row.data?.rentabilite >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {row.data ? formatCurrency(row.data.rentabilite) : '-'}
                </td>
                <td className={`px-4 py-2 text-sm text-right font-bold ${row.data?.pourcentageRentabilite >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {row.data ? `${(row.data.pourcentageRentabilite || 0).toFixed(1)}%` : '-'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={`${theme === 'dark' ? 'bg-gray-900/60' : 'bg-slate-100/50'} font-bold`}>
              <td className="sticky left-0 bg-inherit z-10 px-4 py-3 text-sm border-r">TOTAL ANNUEL</td>
              <td className="px-4 py-3"></td>
              <td className="px-4 py-3 text-sm">{totals.days}j</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.ca)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.extra)}</td>
              <td className="px-4 py-3"></td>
              <td className="px-4 py-3 text-sm text-right font-bold">{formatCurrency(totals.ca + totals.extra)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.brut)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.netApres)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.netAvant)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.netHorsRepas)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.fraisRepas)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.fraisKilo)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.fraisAutres)}</td>
              <td className="px-4 py-3 text-sm text-right font-black bg-[#7ED957]/10 text-green-600">
                {formatCurrency(totals.netApres + totals.fraisRepas + totals.fraisKilo + totals.fraisAutres)}
              </td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.chargesPatronales)}</td>
              <td className="px-4 py-3 text-sm text-right">{formatCurrency(totals.chargesSalariales)}</td>
              <td className={`px-4 py-3 text-sm text-right ${totals.marge >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                {formatCurrency(totals.marge)}
              </td>
              <td className={`px-4 py-3 text-sm text-right ${totals.marge >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                {(totals.ca + totals.extra) > 0 ? `${((totals.marge / (totals.ca + totals.extra)) * 100).toFixed(1)}%` : '0%'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  return (
    <div className={`p-8 min-h-screen transition-colors ${theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-slate-50 text-slate-900'}`}>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className={`text-3xl font-bold flex items-center gap-3 ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
              <Database className="text-[#7ED957]" size={32} />
              Historique des Projets
            </h1>
            <p className={`mt-2 ${theme === 'dark' ? 'text-gray-300' : 'text-gray-600'}`}>
              Suivi détaillé de la rentabilité par salarié et par projet sur 12 mois.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Calendar className={`absolute left-3 top-1/2 -translate-y-1/2 ${theme === 'dark' ? 'text-gray-500' : 'text-gray-400'}`} size={18} />
              <select
                value={selectedYear || new Date().getFullYear()}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className={`pl-10 pr-4 py-2 rounded-lg border appearance-none focus:ring-2 focus:ring-[#7ED957] transition-all ${
                  theme === 'dark' ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200 text-slate-900 shadow-sm'
                }`}
              >
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            
            <button
              onClick={handleRefresh}
              className="inline-flex items-center gap-2 rounded-lg bg-[#7ED957] px-4 py-2 font-bold text-black transition hover:bg-[#6FC847] shadow-sm active:scale-95"
            >
              <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
              Actualiser
            </button>
          </div>
        </div>

        <div className={`mb-8 rounded-2xl border p-2 shadow-sm ${theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'}`}>
          <div className="relative">
            <Search size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un salarié (nom, rôle)..."
              className={`w-full rounded-xl border-none py-3 pl-12 pr-4 focus:ring-0 text-lg ${theme === 'dark' ? 'bg-transparent text-white' : 'bg-transparent text-slate-900'}`}
            />
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 grayscale opacity-50">
            <RefreshCw size={48} className="animate-spin text-[#7ED957] mb-4" />
            <p className="text-xl font-medium">Chargement des données...</p>
          </div>
        ) : groupedData.length === 0 ? (
          <div className={`rounded-2xl border border-dashed p-20 text-center ${theme === 'dark' ? 'bg-gray-800/50 border-gray-700 text-gray-400' : 'bg-white border-gray-200 text-gray-500'}`}>
            <Search size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-xl">Aucun résultat trouvé.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedData.map((node) => (
              <div 
                key={node.employee.id}
                className={`overflow-hidden rounded-2xl border shadow-sm transition-all ${
                  theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'
                }`}
              >
                <div 
                  onClick={() => toggleEmployee(node.employee.id)}
                  className={`p-6 flex items-center justify-between cursor-pointer group ${
                    theme === 'dark' ? 'hover:bg-gray-700/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${theme === 'dark' ? 'bg-gray-900' : 'bg-slate-100'} text-[#7ED957]`}>
                      <UserIcon size={24} />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold">{node.employee.name}</h2>
                      <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                        {node.employee.role || 'Salarié'} • {node.projects.size - 1} projet(s)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {expandedEmployees.has(node.employee.id) ? <ChevronDown size={24} /> : <ChevronRight size={24} />}
                  </div>
                </div>

                {expandedEmployees.has(node.employee.id) && (
                  <div className={`p-6 border-t space-y-10 ${theme === 'dark' ? 'border-gray-700 bg-gray-900/20' : 'border-gray-50 bg-slate-50/30'}`}>
                    {Array.from(node.projects.values())
                      .filter(pNode => pNode.project.id !== undefined || Object.keys(pNode.months).length > 0)
                      .map((pNode, pIdx) => {
                        const projId = pNode.project.id ? String(pNode.project.id) : 'null';
                        const isProjExpanded = expandedProjects.has(`${node.employee.id}-${projId}`);
                        
                        return (
                          <div key={pIdx} className="space-y-4">
                            <div 
                              onClick={() => toggleProject(node.employee.id, projId)}
                              className={`flex items-center justify-between px-4 py-3 rounded-xl cursor-pointer transition-colors ${
                                theme === 'dark' ? 'hover:bg-gray-700/50 bg-gray-800/40' : 'hover:bg-white bg-white/50 border border-gray-100'
                              }`}
                            >
                              <h3 className="text-lg font-bold flex items-center gap-3">
                                {isProjExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                                <Briefcase size={18} className="text-[#7ED957]" />
                                {pNode.project.title} 
                                {pNode.project.ref && <span className="text-sm font-normal opacity-50 ml-2">[{pNode.project.ref}]</span>}
                              </h3>
                              <div className="flex items-center gap-6">
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    exportToExcel(pNode);
                                  }}
                                  className="flex items-center gap-2 px-3 py-1.5 bg-[#7ED957] text-black rounded-lg text-sm font-bold hover:scale-105 transition-transform"
                                >
                                  <Download size={16} />
                                  Excel
                                </button>
                                <div className="text-right">
                                  <p className="text-xs uppercase tracking-wider opacity-50">Marge Annuelle</p>
                                  <p className={`text-lg font-black ${Object.values(pNode.months).reduce((s, m) => s + (m.rentabilite || 0), 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                    {formatCurrency(Object.values(pNode.months).filter(m => m.month.startsWith(selectedYear)).reduce((s, m) => s + (m.rentabilite || 0), 0))}
                                  </p>
                                </div>
                              </div>
                            </div>
                            
                            {isProjExpanded && (
                              <div className="space-y-6">
                                <div className={`rounded-xl border overflow-hidden ${theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200 shadow-sm'}`}>
                                  {renderTable(pNode)}
                                </div>
                                <ForecastingAlert projectId={projId} theme={theme} months={3} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Historique;
