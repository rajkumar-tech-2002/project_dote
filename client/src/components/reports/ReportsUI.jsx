import React from 'react';
import { 
  Search, 
  RotateCcw, 
  Calendar, 
  FileSpreadsheet, 
  FileText,
  Loader2,
  AlertCircle,
  ChevronDown,
  School
} from 'lucide-react';

/**
 * ReportTabs Component
 */
export const ReportTabs = ({ tabs, activeTab, onChange }) => (
  <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-slate-100 shadow-sm overflow-x-auto max-w-full no-scrollbar whitespace-nowrap">
    {tabs.map((tab) => {
      const isActive = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-black transition-all shrink-0 ${
            isActive 
              ? 'bg-slate-900 text-white shadow-lg shadow-slate-200' 
              : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
          }`}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      );
    })}
  </div>
);

/**
 * SearchableSelect Component
 */
export const SearchableSelect = ({ label, value, onChange, options, placeholder = "Search...", loading = false }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const containerRef = React.useRef(null);

  const filteredOptions = React.useMemo(() => {
    return (options || []).filter(opt => 
      String(opt.label).toLowerCase().includes(search.toLowerCase()) ||
      String(opt.value).toLowerCase().includes(search.toLowerCase())
    );
  }, [options, search]);

  const selectedOption = (options || []).find(opt => opt.value === value);

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex flex-col gap-2 min-w-[320px] relative" ref={containerRef}>
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
      <div 
        onClick={() => !loading && setIsOpen(!isOpen)}
        className={`bg-slate-50 border-none rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 flex items-center justify-between cursor-pointer transition-all hover:bg-slate-100 ${isOpen ? 'ring-2 ring-blue-500' : ''} ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span className={selectedOption ? 'text-slate-900' : 'text-slate-400'}>
          {loading ? 'Loading...' : (selectedOption ? selectedOption.label : placeholder)}
        </span>
        <ChevronDown size={14} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-100 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          <div className="p-2 border-b border-slate-50">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input 
                type="text" 
                autoFocus
                placeholder="Type to search..."
                className="w-full bg-slate-50 border-none rounded-lg pl-9 pr-4 py-2 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto custom-scrollbar">
            {filteredOptions.length > 0 ? (
              <>
                <div 
                  onClick={(e) => { e.stopPropagation(); onChange(""); setIsOpen(false); setSearch(""); }}
                  className="px-4 py-2.5 text-xs font-bold text-rose-500 hover:bg-rose-50 cursor-pointer transition-colors flex items-center gap-2 border-b border-slate-50"
                >
                  <RotateCcw size={12} />
                  Clear Selection
                </div>
                {filteredOptions.map((opt) => (
                  <div 
                    key={opt.value}
                    onClick={(e) => { e.stopPropagation(); onChange(opt.value); setIsOpen(false); setSearch(""); }}
                    className={`px-4 py-2.5 text-xs font-bold cursor-pointer transition-colors hover:bg-blue-50 ${opt.value === value ? 'bg-blue-50 text-blue-600' : 'text-slate-700'}`}
                  >
                    {opt.label}
                  </div>
                ))}
              </>
            ) : (
              <div className="px-4 py-8 text-center text-xs font-bold text-slate-400 italic">
                No matching results
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * ReportFilters Component
 */
export const ReportFilters = ({ filters, onFilterChange, onSearch, onReset, onExport, onExportPDF, title, type, masterData = {} }) => (
  <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-100/50 p-6 lg:p-8">
    <div className="space-y-8">
      {/* Title Row */}
      <div className="space-y-1 border-b border-slate-50 pb-6">
        <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
          {title}
        </h3>
        <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em]">
          Refine your data with tab-specific filters
        </p>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-end gap-6 lg:gap-8">
        {/* Date Filters */}
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">From Date</label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input 
              type="date" 
              value={filters.dateFrom || ''}
              onChange={(e) => onFilterChange('dateFrom', e.target.value)}
              className="bg-slate-50 border-none rounded-xl pl-9 pr-4 py-2.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all min-w-[150px]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">To Date</label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input 
              type="date" 
              value={filters.dateTo || ''}
              onChange={(e) => onFilterChange('dateTo', e.target.value)}
              className="bg-slate-50 border-none rounded-xl pl-9 pr-4 py-2.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all min-w-[150px]"
            />
          </div>
        </div>

        {/* Extra Tab Specific Filters */}
        {type === 'college' && (
          <SearchableSelect 
            label="College Selection"
            placeholder="Search College name or code..."
            value={filters.collegeCode || ""}
            onChange={(val) => onFilterChange('collegeCode', val)}
            options={masterData.colleges || []}
            loading={masterData.loadingColleges}
          />
        )}

        {type === 'admission' && (
          <SearchableSelect 
            label="Admission Type"
            placeholder="All Admission Types"
            value={filters.appType || ""}
            onChange={(val) => onFilterChange('appType', val)}
            options={[
              { value: 'First Year', label: 'First Year (Total)' },
              { value: 'First Year (Renewable Energy & Digital Manufacturing Technology)', label: 'First Year (Special)' },
              { value: 'Lateral Entry', label: 'Lateral Entry' },
              { value: 'Part Time', label: 'Part Time' },
            ]}
          />
        )}

        {type === 'gender' && (
          <SearchableSelect 
            label="Gender"
            placeholder="All Genders"
            value={filters.gender || ""}
            onChange={(val) => onFilterChange('gender', val)}
            options={[
              { value: 'Male', label: 'Male' },
              { value: 'Female', label: 'Female' },
              { value: 'Transgender', label: 'Transgender' },
            ]}
          />
        )}

        {/* Checkbox */}
        <label className="flex items-center gap-3 cursor-pointer group pb-3">
          <div className="relative flex items-center">
            <input 
              type="checkbox" 
              checked={filters.submittedOnly || false}
              onChange={(e) => onFilterChange('submittedOnly', e.target.checked)}
              className="w-6 h-6 rounded-lg border-2 border-slate-200 text-blue-600 focus:ring-blue-500/20 transition-all cursor-pointer appearance-none checked:bg-blue-600 checked:border-blue-600"
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-white opacity-0 transition-opacity peer-checked:opacity-100">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20"><path d="M0 11l2-2 5 5L18 3l2 2L7 18z"/></svg>
            </div>
          </div>
          <span className="text-xs font-black text-slate-600 uppercase tracking-tight group-hover:text-blue-600 transition-colors">Submitted Only</span>
        </label>

        {/* Action Buttons */}
        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pb-1 w-full md:w-auto md:ml-auto justify-start md:justify-end">
          <button 
            onClick={onSearch}
            className="flex items-center gap-2.5 px-6 sm:px-8 py-3 rounded-2xl bg-blue-600 text-white text-xs font-black shadow-xl shadow-blue-500/20 hover:bg-blue-700 hover:scale-[1.02] active:scale-95 transition-all"
          >
            <Search size={16} />
            SEARCH RECORDS
          </button>
          <button 
            onClick={onReset}
            className="flex items-center gap-2.5 px-5 sm:px-6 py-3 rounded-2xl bg-slate-100 text-slate-500 text-xs font-black hover:bg-slate-200 hover:text-slate-700 transition-all"
          >
            <RotateCcw size={16} />
            RESET
          </button>
          <div className="hidden sm:block h-10 w-px bg-slate-200 mx-2"></div>
          <div className="flex items-center gap-2">
            <button
              onClick={onExport}
              className="p-3 rounded-2xl bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white shadow-lg shadow-emerald-500/5 hover:shadow-emerald-500/20 transition-all"
              title="Export to Excel"
            >
              <FileSpreadsheet size={20} />
            </button>
            <button
              onClick={onExportPDF}
              className="p-3 rounded-2xl bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white shadow-lg shadow-rose-500/5 hover:shadow-rose-500/20 transition-all"
              title="Export to PDF"
            >
              <FileText size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
);

/**
 * LoadingState Component
 */
export const LoadingState = () => (
  <div className="flex flex-col items-center justify-center py-20 animate-in fade-in zoom-in duration-300">
    <div className="p-4 bg-blue-50 rounded-full mb-4">
      <Loader2 className="text-blue-500 animate-spin" size={40} />
    </div>
    <h3 className="text-lg font-black text-slate-900 tracking-tight">Fetching Records</h3>
    <p className="text-slate-400 text-sm font-medium mt-1">Please wait while we prepare your report...</p>
  </div>
);

/**
 * EmptyState Component
 */
export const EmptyState = ({ message = "No records found" }) => (
  <div className="flex flex-col items-center justify-center py-20 animate-in fade-in zoom-in duration-300">
    <div className="p-4 bg-slate-50 rounded-full mb-4">
      <AlertCircle className="text-slate-300" size={40} />
    </div>
    <h3 className="text-lg font-black text-slate-900 tracking-tight">{message}</h3>
    <p className="text-slate-400 text-sm font-medium mt-1">Try adjusting your filters or dates.</p>
  </div>
);
