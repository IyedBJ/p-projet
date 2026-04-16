import { useState, useEffect } from 'react';
import { RefreshCw, Sun, Moon, Bell, Mail, Check, Loader2, Plus, Pencil, Trash2, X } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

import { useTheme } from '../context/ThemeContext';

import api from '../api/axios';

const Paramètres = () => {
  const { theme, toggleTheme } = useTheme();

  // États pour la gestion des rôles
  const [roles, setRoles] = useState([]);
  const [newRole, setNewRole] = useState({ name: '', description: '' });
  const [editingRole, setEditingRole] = useState(null);
  const [isRolesLoading, setIsRolesLoading] = useState(false);

  useEffect(() => {
    fetchRoles();
  }, []);

  const fetchRoles = async () => {
    setIsRolesLoading(true);
    try {
      const res = await api.get('/roles');
      setRoles(res.data);
    } catch {
      // Handled by interceptor
    } finally {
      setIsRolesLoading(false);
    }
  };

  const cancelEdit = () => {
    setEditingRole(null);
    setNewRole({ name: '', description: '' });
  };

  const handleRoleSubmit = async (e) => {
    e.preventDefault();
    if (!newRole.name.trim()) return;

    try {
      editingRole 
        ? await api.put(`/roles/${editingRole.id}`, newRole)
        : await api.post('/roles', newRole);

      toast.success(editingRole ? 'Rôle mis à jour' : 'Rôle ajouté');
      cancelEdit();
      fetchRoles();
    } catch {
      // Handled by interceptor
    }
  };

  const deleteRole = async (id) => {
    MySwal.fire({
      title: 'Supprimer ce rôle ?',
      text: "Cette action est irréversible !",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#16a34a',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler'
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await api.delete(`/roles/${id}`);
          toast.success('Rôle supprimé');
          fetchRoles();
        } catch {
          // Handled by interceptor
        }
      }
    });
  };

  const handleEditRole = (role) => {
    MySwal.fire({
      title: 'Modifier le rôle',
      html: `
        <div class="text-left p-2">
          <label class="block text-xs font-bold text-gray-500 mb-2 uppercase">Nom du rôle</label>
          <input id="swal-name" class="w-full h-12 rounded-lg border border-gray-200 px-4 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 transition-all font-medium" placeholder="Nom" value="${role.name}">
          
          <label class="block text-xs font-bold text-gray-500 mb-2 uppercase">Description</label>
          <input id="swal-desc" class="w-full h-12 rounded-lg border border-gray-200 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 transition-all font-medium" placeholder="Description" value="${role.description || ''}">
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      allowOutsideClick: false,
      confirmButtonText: 'Enregistrer',
      cancelButtonText: 'Annuler',
      confirmButtonColor: '#16a34a',
      preConfirm: () => {
        const name = document.getElementById('swal-name').value;
        const description = document.getElementById('swal-desc').value;
        if (!name) {
          Swal.showValidationMessage('Le nom est obligatoire');
        }
        return { name, description };
      }
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await api.put(`/roles/${role.id}`, result.value);
          toast.success('Rôle mis à jour');
          fetchRoles();
        } catch {
          // Handled by interceptor
        }
      }
    });
  };

  const [isSyncing, setIsSyncing] = useState(false);

  // Handlers
  const handleSyncSubmit = async (e) => {
    e.preventDefault();
    setIsSyncing(true);
    const toastId = toast.loading('Synchronisation avec Dolibarr en cours...');
    try {
      await api.post('/sync');
      toast.success('Base de données synchronisée !', { id: toastId });
    } catch {
      toast.error('Erreur lors de la synchronisation', { id: toastId });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-6">Paramètres</h1>

      <div className="space-y-8">
        
        <section className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 transition-colors">
          <h2 className={`text-lg font-semibold mb-4 ${theme === 'dark' ? 'text-white' : 'text-gray-800'}`}>Synchroniser avec Dolibarr</h2>
          <form onSubmit={handleSyncSubmit} className="space-y-4">
            <p className={`text-sm ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
              Cette action permet de rafraîchir la base de données locale avec les dernières informations de Dolibarr (clients et factures). 
              L'application restera fonctionnelle avec ces données même sans accès à Dolibarr.
            </p>
            <div className="flex">
              <button
                type="submit"
                disabled={isSyncing}
                className={`flex items-center gap-2 px-6 py-4 rounded-lg transition shadow-sm ${
                  isSyncing 
                    ? 'bg-gray-400 cursor-not-allowed text-white' 
                    : 'bg-green-600 text-white hover:bg-green-700'
                }`}
              >
                {isSyncing ? <Loader2 size={20} className="animate-spin" /> : <RefreshCw size={20} />}
                <span>{isSyncing ? 'Synchronisation...' : 'Lancer la synchronisation'}</span>
              </button>
            </div>
          </form>
        </section>


        <section className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 transition-colors">
          <h2 className={`text-lg font-semibold mb-4 ${theme === 'dark' ? 'text-white' : 'text-gray-800'}`}>Gestion des roles de salariés</h2>
          
          {/* Liste des rôles */}
          <div className="mb-6 overflow-hidden border border-gray-100 dark:border-gray-700 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-black text-gray-600 dark:text-gray-400 font-medium transition-colors">
                <tr>
                  <th className="px-4 py-3">Rôle</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isRolesLoading ? (
                  <tr>
                    <td colSpan="3" className="px-4 py-8 text-center text-gray-400">
                      <div className="flex justify-center items-center gap-2">
                        <Loader2 size={18} className="animate-spin" />
                        Chargement des rôles...
                      </div>
                    </td>
                  </tr>
                ) : roles.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="px-4 py-8 text-center text-gray-400">
                      Aucun rôle défini.
                    </td>
                  </tr>
                ) : (
                  roles.map((role) => (
                    <tr key={role.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-800">{role.name}</td>
                      <td className="px-4 py-3 text-gray-500">{role.description || '-'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleEditRole(role)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                            title="Modifier"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() => deleteRole(role.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <hr className="my-6 border-gray-100" />

          {/* Formulaire d'ajout/modification */}
          <form onSubmit={handleRoleSubmit} className={`space-y-4 p-4 rounded-xl border ${theme === 'dark' ? 'bg-gray-900 border-gray-700' : 'bg-gray-50/50 border-gray-100'}`}>
            <div className="flex items-center gap-2 mb-2">
              <h3 className={`text-sm font-bold uppercase tracking-wider ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
                {editingRole ? 'Modifier le rôle' : 'Ajouter un nouveau rôle'}
              </h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Nom du rôle</label>
                <input
                  type="text"
                  placeholder="Ex: Consultant Senior"
                  value={newRole.name}
                  onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Description</label>
                <input
                  type="text"
                  placeholder="Description optionnelle"
                  value={newRole.description}
                  onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm"
                />
              </div>
            </div>
        

            <div className="flex justify-end gap-2 pt-2">
              {editingRole && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200 rounded-lg transition-colors flex items-center gap-1"
                >
                  <X size={16} />
                  Annuler
                </button>
              )}
              <button
                type="submit"
                className="px-6 py-2 bg-green-600 text-white text-sm font-bold rounded-lg hover:bg-green-700 transition flex items-center gap-2 shadow-sm"
              >
                {editingRole ? <Check size={16} /> : <Plus size={16} />}
                {editingRole ? 'Mettre à jour' : 'Ajouter le rôle'}
              </button>
            </div>
          </form>
        </section>

        <section className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 transition-colors">
          <h2 className={`text-lg font-semibold mb-4 ${theme === 'dark' ? 'text-white' : 'text-gray-800'}`}>Préférences</h2>
          <div className="space-y-6">
            {/* Thème - avec boutons visuels */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Thème</label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => theme === 'dark' && toggleTheme()}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition ${
                    theme === 'light'
                      ? 'border-green-500 bg-green-50 text-green-700'
                      : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  <Sun size={18} />
                  <span>Clair</span>
                </button>
                <button
                  type="button"
                  onClick={() => theme === 'light' && toggleTheme()}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition ${
                    theme === 'dark'
                      ? 'border-green-500 bg-green-900/30 text-green-400'
                      : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  <Moon size={18} />
                  <span>Sombre</span>
                </button>
              </div>
            </div>
          </div>
        </section>

      </div>
      <Toaster position="top-right" />
    </div>
  );
};

export default Paramètres;