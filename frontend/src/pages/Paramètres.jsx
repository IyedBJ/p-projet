import { useState, useEffect } from 'react';
import { RefreshCw, Sun, Moon, Bell, Mail, Check, Loader2, Plus, Pencil, Trash2, X } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

import { useTheme } from '../context/ThemeContext';

const Paramètres = () => {
  const { theme, toggleTheme } = useTheme();
  // États pour les champs de formulaire
  const [profile, setProfile] = useState({
    nom: 'Jean Dupont',
    email: 'jean.dupont@example.com',
    poste: 'Développeur',
  });

  const [password, setPassword] = useState({
    current: '',
    new: '',
    confirm: '',
  });

  const [preferences, setPreferences] = useState({
    notifications: true,
    newsletter: false,
  });

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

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
      const res = await fetch('http://localhost:7000/api/roles');
      const data = await res.json();
      setRoles(data);
    } catch (error) {
      console.error('Erreur lors de la récupération des rôles:', error);
    } finally {
      setIsRolesLoading(false);
    }
  };

  const handleRoleSubmit = async (e) => {
    e.preventDefault();
    if (!newRole.name.trim()) return;

    try {
      const url = editingRole 
        ? `http://localhost:7000/api/roles/${editingRole.id}`
        : 'http://localhost:7000/api/roles';
      const method = editingRole ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRole),
      });

      if (res.ok) {
        toast.success(editingRole ? 'Rôle mis à jour' : 'Rôle ajouté');
        setNewRole({ name: '', description: '' });
        setEditingRole(null);
        fetchRoles();
      } else {
        const err = await res.json();
        toast.error(err.message || 'Une erreur est survenue');
      }
    } catch (error) {
      toast.error('Erreur de connexion');
      console.error('Erreur lors de l\'enregistrement du rôle:', error);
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
          const res = await fetch(`http://localhost:7000/api/roles/${id}`, {
            method: 'DELETE',
          });

          if (res.ok) {
            toast.success('Rôle supprimé');
            fetchRoles();
          } else {
            const err = await res.json();
            toast.error(err.message || 'Impossible de supprimer ce rôle');
          }
        } catch (error) {
          toast.error('Erreur de connexion');
          console.error('Erreur lors de la suppression du rôle:', error);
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
          const res = await fetch(`http://localhost:7000/api/roles/${role.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(result.value),
          });

          if (res.ok) {
            toast.success('Rôle mis à jour');
            fetchRoles();
          } else {
            const err = await res.json();
            toast.error(err.message || 'Erreur lors de la mise à jour');
          }
        } catch (error) {
          toast.error('Erreur de connexion');
        }
      }
    });
  };

  // Handlers
  const handleProfileChange = (e) => {
    setProfile({ ...profile, [e.target.name]: e.target.value });
  };

  const handlePasswordChange = (e) => {
    setPassword({ ...password, [e.target.name]: e.target.value });
  };

  const handlePreferenceChange = (e) => {
    const { name, value, type, checked } = e.target;
    setPreferences({
      ...preferences,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    console.log('Profil mis à jour :', profile);
    alert('Profil mis à jour avec succès !');
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (password.new !== password.confirm) {
      alert('Les nouveaux mots de passe ne correspondent pas.');
      return;
    }
    console.log('Mot de passe modifié');
    alert('Mot de passe modifié avec succès !');
    setPassword({ current: '', new: '', confirm: '' });
  };

  const handlePreferencesSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    try {
      // Simuler un appel API
      await new Promise(resolve => setTimeout(resolve, 1000));
      console.log('Préférences mises à jour :', preferences);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      console.error('Erreur', error);
    } finally {
      setSaving(false);
    }
  };

  const handleSyncSubmit = (e) => {
    e.preventDefault();
    console.log('Synchronisation avec Dolibarr...');
    alert('Synchronisation lancée !');
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Paramètres</h1>

      <div className="space-y-8">
        
        <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Synchroniser avec Dolibarr</h2>
          <form onSubmit={handleSyncSubmit} className="space-y-4">
            <p className="text-sm text-gray-600">
              Cette action permet de synchroniser les données avec Dolibarr.
            </p>
            <div className="flex">
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
              >
                <RefreshCw size={20} />
                <span>Lancer la synchronisation</span>
              </button>
            </div>
          </form>
        </section>


        <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Gestion des roles de salariés</h2>
          
          {/* Liste des rôles */}
          <div className="mb-6 overflow-hidden border border-gray-100 rounded-lg">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600 font-medium">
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
          <form onSubmit={handleRoleSubmit} className="space-y-4 bg-gray-50/50 p-4 rounded-xl border border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider">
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

<section className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
  <h2 className="text-lg font-semibold text-gray-800 mb-4">Préférences</h2>
  <form onSubmit={handlePreferencesSubmit} className="space-y-6">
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

    {/* Bouton de sauvegarde avec état de chargement et retour visuel */}
    <div className="flex justify-end items-center gap-3 pt-2">
      {saveSuccess && (
        <span className="flex items-center gap-1 text-sm text-green-600">
          <Check size={16} /> Enregistré
        </span>
      )}
      <button
        type="submit"
        disabled={saving}
        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-70"
      >
        {saving && <Loader2 size={18} className="animate-spin" />}
        {saving ? 'Enregistrement...' : 'Enregistrer les préférences'}
      </button>
    </div>
  </form>
</section>
      </div>
      <Toaster position="top-right" />
    </div>
  );
};

export default Paramètres;