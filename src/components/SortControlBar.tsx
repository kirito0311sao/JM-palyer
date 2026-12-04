import { ArrowDownAZ, ArrowUpAZ, ArrowUpDown, LayoutGrid, List } from 'lucide-react';
import type { SortConfig, SortField } from '../types/media';

interface SortControlBarProps {
  label: string;
  sort: SortConfig;
  fields: { value: SortField; label: string }[];
  onChangeSort: (next: SortConfig) => void;
  layout?: 'list' | 'grid';
  onChangeLayout?: (next: 'list' | 'grid') => void;
  itemCountLabel?: string;
}

export function SortControlBar({
  label,
  sort,
  fields,
  onChangeSort,
  layout,
  onChangeLayout,
  itemCountLabel,
}: SortControlBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[#10B981]/15">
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

      <div className="flex items-center gap-2 shrink-0">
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
