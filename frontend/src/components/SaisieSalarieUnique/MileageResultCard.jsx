import React, { useState } from 'react';
import { Receipt, Save, Building2, ChevronDown, ChevronRight } from 'lucide-react';
import { useData } from '../../context/DataContext';
import toast from 'react-hot-toast';

const MileageResultCard = ({ 
  result, 
  formatCurrency, 
  defaultEmployeeId,
  theme 
}) => {
  const { addMonthlyData, projects, employees } = useData();
  
  const [employeeId, setEmployeeId] = useState(defaultEmployeeId || '');
  const [projectId, setProjectId] = useState('');

  const initFraisKilometriques = result.fraisKilometriques ?? result.totalKms ?? result.total ?? 0;
  const [fraisKilometriques, setFraisKilometriques] = useState(initFraisKilometriques);

  const [isExpanded, setIsExpanded] = useState(false);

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
      toast.error("Veuillez sélectionner un salarié pour cette note");
      return;
    }

    const dateGroup = result.date_group && result.date_group !== 'Unknown' 
      ? result.date_group 
      : `${new Date().getFullYear()}-01`;

    const numericFraisKilometriques = toNumber(fraisKilometriques);

    const initialData = {
      id: `${employeeId}-${dateGroup}-km-${Date.now()}`,
      employeeId,
      month: dateGroup,
      projectId: projectId || null,
      salaireBrut: 0,
      salaireNetApresPAS: 0,
      salaireNetAvantPAS: 0,
      chargesPatronales: 0,
      chargesSalariales: 0,
      tjm: 0, daysWorked: 0, invoiceAmount: 0, extra: 0,
      salaireNetHorsRepas: 0,
      fraisRepas: 0,
      fraisKilometriques: numericFraisKilometriques, 
      autresFrais: 0
    };

    try {
      await addMonthlyData(initialData);
      toast.success(`Données pour ${result.filename || 'les kilomètres'} enregistrées !`);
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

  return (
    <div className={`rounded-xl shadow-sm border transition-colors ${theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} overflow-hidden`}>
      <div 
        className={`flex justify-between items-center p-6 cursor-pointer ${theme === 'dark' ? 'hover:bg-gray-700/50' : 'hover:bg-slate-50'}`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div>
          <h3 className={`text-lg font-bold flex items-center gap-2 ${theme === 'dark' ? 'text-white' : 'text-gray-900'}`}>
            <Receipt className="text-[#7ED957]" size={20} />
            {result.filename || 'Frais kilométriques'}
          </h3>
          <p className={`text-sm mt-1 ${theme === 'dark' ? 'text-gray-400' : 'text-gray-500'}`}>
            Période : <span className="font-semibold">{result.date_group !== 'Unknown' ? result.date_group : 'A préciser'}</span>
          </p>
        </div>
        <div className="flex items-center gap-4">
           {isExpanded ? <ChevronDown size={24} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-500'} /> : <ChevronRight size={24} className={theme === 'dark' ? 'text-gray-400' : 'text-gray-500'} />}
        </div>
      </div>

      {isExpanded && (
        <div className="p-6 pt-0 border-t border-gray-200 dark:border-gray-700 mt-4">
          <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className={`p-4 rounded-lg border ${theme === 'dark' ? 'bg-gray-900/50 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
            <h4 className={`text-sm font-bold mb-4 flex items-center gap-2 ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
              <Building2 size={16} /> Affectation
            </h4>
            <div className="space-y-4">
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
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className={labelClass}>Frais Kilométriques (€)</label>
              <input type="number" step="any" value={fraisKilometriques} onChange={handleNumericChange(setFraisKilometriques)} className={inputClass} />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-2 bg-[#7ED957] text-white font-semibold rounded-lg hover:bg-green-500 transition-colors shadow-sm"
          >
            <Save size={18} />
            Enregistrer les kilomètres
          </button>
        </div>
      </form>
      </div>
      )}
    </div>
  );
};

export default MileageResultCard;
