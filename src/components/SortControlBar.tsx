import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown, LayoutGrid, List } from 'lucide-react';
import type { LibrarySubTab, SortConfig, SortField } from '../types/media';

interface SortControlBarProps {
  label: string;
  sort: SortConfig;
  fields: { value: SortField; label: string }[];
  onChangeSort: (next: SortConfig) => void;
  layout?: 'list' | 'grid';
  onChangeLayout?: (next: 'list' | 'grid') => void;
  itemCountLabel?: string;
  librarySubTab?: LibrarySubTab;
  onChangeLibrarySubTab?: (next: LibrarySubTab) => void;
}

const LIBRARY_SUB_TABS: { id: LibrarySubTab; label: string }[] = [
  { id: 'videos', label: 'Videos' },
  { id: 'folders', label: 'Folders' },
  { id: 'series', label: 'Series' },
];

export function SortControlBar({
  label,
  sort,
  fields,
  onChangeSort,
  layout,
  onChangeLayout,
  itemCountLabel,
  librarySubTab,
  onChangeLibrarySubTab,
}: SortControlBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[#10B981]/15">
      {librarySubTab && onChangeLibrarySubTab ? (
        <div
          role="tablist"
          aria-label="Library sections"
          className="flex items-center gap-1 p-1 rounded-xl bg-[#111916] border border-[#10B981]/20 shrink-0"
        >
          {LIBRARY_SUB_TABS.map((tab) => {
            const active = librarySubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeLibrarySubTab(tab.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#10B981] text-[#060807]'
                    : 'text-[#94A3B8] hover:text-[#ECFDF5]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
          <ArrowUpDown className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
          <span className="font-medium text-[#ECFDF5]/80 whitespace-nowrap">{label}</span>
          {itemCountLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums whitespace-nowrap">{itemCountLabel}</span>
            </>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 shrink-0">
        {librarySubTab && itemCountLabel && (
          <span className="hidden sm:inline text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
            {itemCountLabel}
          </span>
        )}

        <label className="sr-only" htmlFor={`sort-select-${label.replace(/\s+/g, '-')}`}>
          {label}
        </label>
        <select
          id={`sort-select-${label.replace(/\s+/g, '-')}`}
          aria-label={label}
          value={sort.field}
          onChange={(e) => onChangeSort({ ...sort, field: e.target.value as SortField })}
          className="h-9 px-2.5 rounded-lg bg-[#111916] border border-[#10B981]/20 text-xs font-medium text-[#ECFDF5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
        >
          {fields.map((f) => (
            <option key={f.value} value={f.value}>
              Sort: {f.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            onChangeSort({
              ...sort,
              direction: sort.direction === 'asc' ? 'desc' : 'asc',
            })
          }
          aria-label={`${label} direction ${sort.direction === 'asc' ? 'ascending' : 'descending'}`}
          className="min-h-[36px] px-2.5 rounded-lg bg-[#111916] border border-[#10B981]/20 text-xs font-medium text-[#ECFDF5] hover:border-[#10B981]/50 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {sort.direction === 'asc' ? (
            <>
              <ArrowUpAZ className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
              <span>Asc</span>
            </>
          ) : (
            <>
              <ArrowDownAZ className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
              <span>Desc</span>
            </>
          )}
        </button>

        {layout && onChangeLayout && (
          <button
            type="button"
            onClick={() => onChangeLayout(layout === 'list' ? 'grid' : 'list')}
            aria-label={`Switch to ${layout === 'list' ? 'grid' : 'list'} view`}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#111916] border border-[#10B981]/20 flex items-center justify-center text-[#ECFDF5] hover:border-[#10B981]/50 shrink-0 transition-colors"
          >
            {layout === 'list' ? (
              <LayoutGrid className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
            ) : (
              <List className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
