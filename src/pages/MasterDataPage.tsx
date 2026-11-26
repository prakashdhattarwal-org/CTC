import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Power, Search, X } from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useData } from '@/src/context/DataContext';
import {
  createMasterItem,
  MASTER_CATEGORY_LABELS,
  toggleMasterItemStatus,
  updateMasterItem,
} from '@/src/services/masterDataService';
import type { MasterCategory, MasterItem } from '@/src/types';

const CATEGORIES: MasterCategory[] = [
  'tollPlazas',
  'suppliers',
  'transporters',
  'locations',
  'materials',
  'operators',
];

export const MasterDataPage: React.FC = () => {
  const { profile, isAdmin } = useAuth();
  const { masterData, settings } = useData();

  const [activeCategory, setActiveCategory] = useState<MasterCategory>('tollPlazas');
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const [editingItem, setEditingItem] = useState<MasterItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const canCreate =
    activeCategory === 'operators'
      ? isAdmin
      : isAdmin || settings.allowOperatorMasterAdd;

  const items = useMemo(() => {
    const list = masterData[activeCategory] || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.code && i.code.toLowerCase().includes(q))
    );
  }, [masterData, activeCategory, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newName.trim()) return;
    setError('');
    setAdding(true);
    try {
      await createMasterItem(activeCategory, {
        name: newName,
        code: newCode,
        actorUid: profile.uid,
        actorName: profile.fullName,
      });
      setNewName('');
      setNewCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add record.');
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!profile || !editingItem) return;
    setSavingEdit(true);
    setError('');
    try {
      await updateMasterItem(
        activeCategory,
        editingItem,
        { name: editName, code: editCode },
        { uid: profile.uid, name: profile.fullName }
      );
      setEditingItem(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update record.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (item: MasterItem) => {
    if (!profile) return;
    setError('');
    try {
      await toggleMasterItemStatus(
        activeCategory,
        item,
        item.status === 'active' ? 'inactive' : 'active',
        { uid: profile.uid, name: profile.fullName }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change status.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-white border border-slate-200 rounded-xl">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setActiveCategory(cat);
              setError('');
              setEditingItem(null);
            }}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              activeCategory === cat
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {MASTER_CATEGORY_LABELS[cat]} ({masterData[cat].length})
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 text-xs sm:text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      {/* Add Form + Search */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {canCreate && (
          <form
            onSubmit={handleAdd}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 lg:col-span-1 self-start"
          >
            <h2 className="font-display text-base font-semibold text-slate-900">
              Add {MASTER_CATEGORY_LABELS[activeCategory].slice(0, -1)}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={`Enter ${MASTER_CATEGORY_LABELS[activeCategory].toLowerCase().slice(0, -1)} name`}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Short Code (Optional)
              </label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="e.g. TP-01"
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {adding ? 'Adding...' : 'Add Record'}
            </button>
          </form>
        )}

        <div
          className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${
            canCreate ? 'lg:col-span-2' : 'lg:col-span-3'
          }`}
        >
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {MASTER_CATEGORY_LABELS[activeCategory]}
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search master list..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No records in {MASTER_CATEGORY_LABELS[activeCategory]} yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold text-right">Usage Count</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    {isAdmin && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const isEditing = editingItem?.id === item.id;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="px-2 py-1 text-xs border border-blue-700 rounded w-full"
                            />
                          ) : (
                            item.name
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono-tabular text-slate-500">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editCode}
                              onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                              className="px-2 py-1 text-xs font-mono-tabular border border-blue-700 rounded w-24"
                            />
                          ) : (
                            item.code || '—'
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-tabular font-medium">
                          {item.usageCount}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`font-medium ${
                              item.status === 'active' ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {item.status === 'active' ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() => void handleSaveEdit()}
                                  className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                                  title="Save"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingItem(null)}
                                  className="p-1.5 text-slate-500 hover:bg-slate-100 rounded"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItem(item);
                                    setEditName(item.name);
                                    setEditCode(item.code || '');
                                  }}
                                  title="Edit"
                                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleStatus(item)}
                                  title={item.status === 'active' ? 'Deactivate' : 'Activate'}
                                  className={`p-1.5 rounded ${
                                    item.status === 'active'
                                      ? 'text-slate-500 hover:text-amber-700 hover:bg-amber-50'
                                      : 'text-emerald-700 hover:bg-emerald-50'
                                  }`}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
