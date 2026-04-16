import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../api/axios';

const DataContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useData = () => {
  return useContext(DataContext);
};

const sortMonthlyData = (entries = []) => {
  return [...entries].sort((a, b) => String(b.month || '').localeCompare(String(a.month || '')));
};

const attachMonthlyDataToEmployees = (employeeList = [], entries = []) => {
  return employeeList.map((employee) => ({
    ...employee,
    monthlyData: sortMonthlyData(
      entries.filter((entry) => String(entry.employeeId) === String(employee.id))
    )
  }));
};

export const DataProvider = ({ children }) => {
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [loading, setLoading] = useState(true);
  const monthlyDataRef = useRef([]);

  useEffect(() => {
    monthlyDataRef.current = monthlyData;
  }, [monthlyData]);

  const fetchMonthlyData = useCallback(async () => {
    try {
      const res = await api.get('/monthly-data');
      const entries = Array.isArray(res.data) ? sortMonthlyData(res.data) : [];
      monthlyDataRef.current = entries;
      setMonthlyData(entries);
      setEmployees((prevEmployees) => attachMonthlyDataToEmployees(prevEmployees, entries));
      return entries;
    } catch {
      monthlyDataRef.current = [];
      setMonthlyData([]);
      return [];
    }
  }, []);

  const fetchEmployees = useCallback(async (existingMonthlyData) => {
    try {
      const res = await api.get('/employees');
      const employeeList = Array.isArray(res.data) ? res.data : [];
      const entriesToUse = Array.isArray(existingMonthlyData) ? existingMonthlyData : monthlyDataRef.current;
      const mergedEmployees = attachMonthlyDataToEmployees(employeeList, entriesToUse);
      setEmployees(mergedEmployees);
      return mergedEmployees;
    } catch {
      return [];
    }
  }, []);

  const fetchProjects = useCallback(async () => {
    try {
      const res = await api.get('/projects');
      setProjects(Array.isArray(res.data) ? res.data : []);
    } catch {
      // Error handled by interceptor
    }
  }, []);

  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true);
      try {
        const [entries] = await Promise.all([fetchMonthlyData(), fetchProjects()]);
        await fetchEmployees(entries);
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, [fetchEmployees, fetchMonthlyData, fetchProjects]);

  const upsertLocalMonthlyData = (savedEntry) => {
    setMonthlyData((prevData) => {
      const nextData = prevData.filter(
        (entry) => !(
          String(entry.employeeId) === String(savedEntry.employeeId) && 
          entry.month === savedEntry.month &&
          String(entry.projectId) === String(savedEntry.projectId)
        )
      );
      return sortMonthlyData([...nextData, savedEntry]);
    });

    setEmployees((prevEmployees) =>
      prevEmployees.map((emp) => {
        if (String(emp.id) !== String(savedEntry.employeeId)) {
          return emp;
        }

        const existingEntries = Array.isArray(emp.monthlyData) ? emp.monthlyData : [];
        const nextEntries = existingEntries.filter((entry) => !(entry.month === savedEntry.month && String(entry.projectId) === String(savedEntry.projectId)));

        return {
          ...emp,
          monthlyData: sortMonthlyData([...nextEntries, savedEntry])
        };
      })
    );
  };

  const addMonthlyData = async (data) => {
    const payload = {
      ...data,
      employeeId: Number(data.employeeId),
      totalFrais: data.totalFrais ?? ((Number(data.fraisRepas) || 0) + (Number(data.fraisKilometriques) || 0) + (Number(data.autresFrais) || 0)),
      totalCharges: data.totalCharges ?? ((Number(data.chargesPatronales) || 0) + (Number(data.chargesSalariales) || 0))
    };

    const res = await api.post('/monthly-data', payload);
    upsertLocalMonthlyData(res.data);
    return res.data;
  };

  const value = {
    employees,
    projects,
    monthlyData,
    loading,
    addMonthlyData,
    fetchEmployees,
    fetchProjects,
    fetchMonthlyData
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
};