import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X, Check } from 'lucide-react';

/**
 * Trendy Multi-Select with Search and Checkboxes
 * Panel is portaled to document.body for overflow safety.
 */
export default function MultiSelect({ 
  values = [], 
  onChange, 
  options = [], 
  placeholder = 'Select options...',
  className = '', 
  disabled = false,
  label = ''
}) {
  const searchInputId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const [panelRect, setPanelRect] = useState({ top: 0, left: 0, width: 280 });

  const selectedOptions = useMemo(() => {
    return options.filter(o => values.includes(o.value));
  }, [options, values]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q)
    );
  }, [options, query]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const maxW = Math.min(450, window.innerWidth - 16);
    const w = Math.max(r.width, 300);
    let left = r.left;
    if (left + w > window.innerWidth - 8) left = Math.max(8, window.innerWidth - w - 8);
    if (left < 8) left = 8;
    
    const panelMaxH = 350;
    let top = r.bottom + 6;
    if (top + panelMaxH > window.innerHeight - 12 && r.top > panelMaxH + 12) {
      top = Math.max(8, r.top - panelMaxH - 6);
    }
    setPanelRect({ top, left, width: Math.min(w, maxW) });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      const t = e.target;
      if (triggerRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleOption = (val) => {
    let newValues;
    if (values.includes(val)) {
      newValues = values.filter(v => v !== val);
    } else {
      newValues = [...values, val];
    }
    onChange(newValues);
  };

  const removeValue = (e, val) => {
    e.stopPropagation();
    onChange(values.filter(v => v !== val));
  };

  const clearAll = (e) => {
    e.stopPropagation();
    onChange([]);
  };

  const toggleAll = () => {
    const allValues = options.map(o => o.value);
    const allSelected = allValues.every(v => values.includes(v));
    
    if (allSelected) {
      onChange([]);
    } else {
      onChange(allValues);
    }
  };

  const allSelected = options.length > 0 && options.every(o => values.includes(o.value));

  const panel =
    open &&
    createPortal(
      <div
        ref={panelRef}
        style={{
          position: 'fixed',
          top: panelRect.top,
          left: panelRect.left,
          width: panelRect.width,
          zIndex: 9999,
        }}
        className="rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        role="listbox"
      >
        <div className="shrink-0 border-b border-slate-100 p-3 space-y-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              id={searchInputId}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
              autoComplete="off"
              autoFocus
            />
          </div>
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {values.length > 0 ? `${values.length}/${options.length} selected` : `${filtered.length} options`}
            </span>
            {values.length > 0 && (
              <button 
                onClick={clearAll}
                className="text-[10px] font-bold uppercase tracking-wider text-rose-500 hover:text-rose-600 transition-colors"
              >
                Clear All
              </button>
            )}
          </div>
        </div>
        
        <ul className="min-h-0 flex-1 overflow-y-auto py-1 max-h-[250px] custom-scrollbar">
          {filtered.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-slate-400 italic">No matches found</li>
          ) : (
            <>
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={allSelected}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-bold transition-all hover:bg-green-50/50 border-b border-slate-100 ${
                    allSelected ? 'bg-green-50/30 text-green-700' : 'text-slate-600'
                  }`}
                  onClick={toggleAll}
                >
                  <div className={`shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                    allSelected 
                      ? 'bg-green-600 border-green-600 shadow-sm shadow-green-200' 
                      : 'border-slate-300 bg-white'
                  }`}>
                    {allSelected && <Check size={14} className="text-white stroke-[3]" />}
                  </div>
                  <span className="flex-1 text-left truncate">Select All</span>
                </button>
              </li>
              {filtered.map((o) => {
                const isSelected = values.includes(o.value);
                return (
                  <li key={String(o.value)}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-all hover:bg-indigo-50/50 ${
                        isSelected ? 'bg-indigo-50/30 text-indigo-700 font-medium' : 'text-slate-600'
                      }`}
                      onClick={() => toggleOption(o.value)}
                    >
                      <div className={`shrink-0 w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                        isSelected 
                          ? 'bg-indigo-600 border-indigo-600 shadow-sm shadow-indigo-200' 
                          : 'border-slate-300 bg-white'
                      }`}>
                        {isSelected && <Check size={14} className="text-white stroke-[3]" />}
                      </div>
                      <span className="flex-1 text-left truncate">{o.label}</span>
                    </button>
                  </li>
                );
              })}
            </>
          )}
        </ul>
      </div>,
      document.body
    );

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && <label className="text-xs font-semibold text-slate-500 ml-1">{label}</label>}
      <div ref={triggerRef} className="relative">
        <button
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setOpen((v) => !v)}
          aria-expanded={open}
          className={`w-full group flex items-center justify-between min-h-[42px] gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-sm text-slate-700 transition-all hover:border-slate-300 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 ${
            open ? 'border-indigo-500 ring-4 ring-indigo-500/10' : ''
          } disabled:opacity-50 disabled:bg-slate-50`}
        >
          <div className="flex-1 min-w-0">
            {selectedOptions.length > 0 ? (
              <span className="text-sm font-semibold text-indigo-600 pl-1">
                {selectedOptions.length} {selectedOptions.length === 1 ? 'selected' : 'selected'}
              </span>
            ) : (
              <span className="text-slate-400 pl-1">{placeholder}</span>
            )}
          </div>
          <ChevronDown 
            size={18} 
            className={`shrink-0 text-slate-400 transition-transform duration-300 ${open ? 'rotate-180 text-indigo-500' : 'group-hover:text-slate-600'}`} 
          />
        </button>
        {panel}
      </div>
    </div>
  );
}
