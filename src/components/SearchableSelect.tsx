import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import type { MasterItem } from '@/src/types';

interface SearchableSelectProps {
  label: string;
  required?: boolean;
  items: MasterItem[];
  valueId: string;
  onChange: (item: MasterItem | null) => void;
  placeholder?: string;
  allowAdd?: boolean;
  onAddNew?: (name: string) => Promise<MasterItem>;
  disabled?: boolean;
  error?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  label,
  required = false,
  items,
  valueId,
  onChange,
  placeholder = 'Select an option...',
  allowAdd = false,
  onAddNew,
  disabled = false,
  error,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const activeItems = useMemo(
    () => items.filter((i) => i.status === 'active'),
    [items]
  );

  const selectedItem = useMemo(
    () => items.find((i) => i.id === valueId) ?? null,
    [items, valueId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeItems;
    return activeItems.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.code && i.code.toLowerCase().includes(q))
    );
  }, [activeItems, search]);

  const exactExists = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return items.some((i) => i.name.trim().toLowerCase() === q);
  }, [items, search]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleQuickAdd = async () => {
    if (!onAddNew || !search.trim()) return;
    setAdding(true);
    setAddError('');
    try {
      const created = await onAddNew(search.trim());
      onChange(created);
      setSearch('');
      setOpen(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Unable to add item.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
        {required && <span className="text-red-600 ml-0.5">*</span>}
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm text-left bg-white border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
          error
            ? 'border-red-400 focus:border-red-600'
            : 'border-slate-300 hover:border-slate-400 focus:border-blue-700'
        } ${disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'text-slate-900'}`}
      >
        <span className={`truncate ${!selectedItem ? 'text-slate-400' : ''}`}>
          {selectedItem ? selectedItem.name : placeholder}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {selectedItem && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Clear ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              className="p-0.5 text-slate-400 hover:text-slate-700 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className="w-4 h-4 text-slate-400" />
        </div>
      </button>

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

      {open && !disabled && (
        <div className="absolute z-40 mt-1.5 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setAddError('');
                }}
                placeholder={`Search ${label.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-500 text-center">
                No matching {label.toLowerCase()} found.
              </div>
            ) : (
              filtered.map((item) => {
                const isSelected = item.id === valueId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onChange(item);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900 font-medium'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">
                      {item.name}
                      {item.code ? (
                        <span className="ml-2 text-xs text-slate-400 font-mono-tabular">
                          {item.code}
                        </span>
                      ) : null}
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {allowAdd && onAddNew && search.trim() && !exactExists && (
            <div className="p-2 border-t border-slate-200 bg-slate-50">
              {addError && <p className="text-xs text-red-600 mb-1.5">{addError}</p>}
              <button
                type="button"
                disabled={adding}
                onClick={() => void handleQuickAdd()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-900 hover:bg-blue-800 rounded-md disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {adding ? 'Adding...' : `Add "${search.trim()}"`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
