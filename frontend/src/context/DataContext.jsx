import React, { createContext, useContext, useState, useEffect } from 'react';

const DataContext = createContext();

export const useData = () => {
  return useContext(DataContext);
};

export const DataProvider = ({ children }) => {
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchEmployees = async () => {
    try {
      const res = await fetch("http://localhost:7000/api/employees");
      const data = await res.json();
      setEmployees(data);
    } catch (error) {
      console.error("Erreur lors du chargement des salariés dans DataContext:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await fetch("http://localhost:7000/api/projects");
      const data = await res.json();
      setProjects(data);
    } catch (error) {
      console.error("Erreur lors du chargement des projets dans DataContext:", error);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchProjects();
  }, []);

  const addMonthlyData = (data) => {
    setMonthlyData((prevData) => [...prevData, data]);

    setEmployees((prevEmployees) => 
      prevEmployees.map((emp) => {
        const empId = emp.id;
        if (empId === data.employeeId) {
          return {
            ...emp,
            monthlyData: [...(emp.monthlyData || []), data]
          };
        }
        return emp;
      })
    );
    
    console.log("Données ajoutées:", data);
  };

  const value = {
    employees,
    projects,
    monthlyData,
    loading,
    addMonthlyData,
    fetchEmployees,
    fetchProjects
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
};
