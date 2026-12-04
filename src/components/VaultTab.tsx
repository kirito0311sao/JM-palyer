import { KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MediaItem, SortConfig, SortField } from '../types/media';
import { sortMediaItems } from '../utils/libraryEngine';
import { MediaCard } from './MediaCard';
import { SortControlBar } from './SortControlBar';

interface VaultTabProps {
  items: MediaItem[];
  vaultPin: string | null;
  isUnlocked: boolean;
  sort: SortConfig;
  layout: 'list' | 'grid';
  activeMediaId?: string;
  onSetPin: (pin: string) => void;
  onUnlock: (pinAttempt: string) => boolean;
  onLockVault: () => void;
  onChangeSort: (next: SortConfig) => void;
  onChangeLayout: (next: 'list' | 'grid') => void;
  onPlay: (item: MediaItem) => void;
  onToggleVault: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
}

const VAULT_SORT_FIELDS: { value: SortField; label: string }[] = [
  { value: 'date', label: 'Date Locked' },
  { value: 'name', label: 'Name' },
  { value: 'size', label: 'Size' },
  { value: 'duration', label: 'Duration' },
];

export function VaultTab({
  items,
  vaultPin,
  isUnlocked,
  sort,
  layout,
  activeMediaId,
  onSetPin,
  onUnlock,
  onLockVault,
  onChangeSort,
  onChangeLayout,
  onPlay,
  onToggleVault,
  onDelete,
}: VaultTabProps) {
  const [pinInput, setPinInput] = useState('');
  const [errorText, setErrorText] = useState('');

  const sortedVaultItems = useMemo(() => sortMediaItems(items, sort), [items, sort]);

  if (!vaultPin) {
    return (
      <section className="max-w-md mx-auto py-8">
        <div className="rounded-2xl bg-[#111916] border border-[#10B981]/25 p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#17221D] border border-[#D4AF37]/30 flex items-center justify-center">
            <KeyRound className="w-7 h-7 text-[#D4AF37]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#ECFDF5]">Create Private Vault PIN</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Set a 4-digit PIN to hide private videos from Videos, Folders, and Series tabs.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\d{4}$/.test(pinInput)) {
                setErrorText('Enter exactly 4 digits.');
                return;
              }
              setErrorText('');
              onSetPin(pinInput);
              setPinInput('');
            }}
            className="space-y-3"
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4-digit PIN (e.g. 1234)"
              aria-label="Create 4-digit vault PIN"
              className="w-full h-12 text-center tracking-[0.5em] font-mono text-lg rounded-xl bg-[#060807] border border-[#10B981]/25 text-[#ECFDF5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
            />
            {errorText && <p className="text-xs text-rose-400">{errorText}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#10B981] text-[#060807] font-semibold text-sm hover:bg-[#059669] transition-colors"
            >
              Enable Private Vault
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (!isUnlocked) {
    return (
      <section className="max-w-md mx-auto py-8">
        <div className="rounded-2xl bg-[#111916] border border-[#D4AF37]/30 p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#17221D] border border-[#D4AF37]/30 flex items-center justify-center">
            <Lock className="w-7 h-7 text-[#D4AF37]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#ECFDF5]">Private Vault Locked</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Enter your 4-digit PIN to access hidden media ({items.length} locked).
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const ok = onUnlock(pinInput);
              if (!ok) {
                setErrorText('Incorrect PIN. Please try again.');
              } else {
                setErrorText('');
                setPinInput('');
              }
            }}
            className="space-y-3"
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => {
                setErrorText('');
                setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
              }}
              placeholder="••••"
              aria-label="Enter 4-digit vault PIN"
              className="w-full h-12 text-center tracking-[0.5em] font-mono text-lg rounded-xl bg-[#060807] border border-[#10B981]/25 text-[#ECFDF5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
            />
            {errorText && <p className="text-xs text-rose-400">{errorText}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#D4AF37] text-[#060807] font-semibold text-sm hover:brightness-110 transition-all"
            >
              Unlock Vault
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#10B981]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[#ECFDF5]">Private Vault Unlocked</h2>
            <p className="text-xs text-[#94A3B8]">
              Use the lock button on any video card to move videos into or out of the Vault.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLockVault}
          className="min-h-[40px] px-3.5 rounded-xl bg-[#111916] border border-[#D4AF37]/35 text-xs font-semibold text-[#D4AF37] hover:bg-[#17221D] flex items-center gap-1.5 whitespace-nowrap"
        >
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Lock Now</span>
        </button>
      </div>

      <SortControlBar
        label="Vault Sort"
        sort={sort}
        fields={VAULT_SORT_FIELDS}
        onChangeSort={onChangeSort}
        layout={layout}
        onChangeLayout={onChangeLayout}
        itemCountLabel={`${sortedVaultItems.length} hidden`}
      />

      {sortedVaultItems.length === 0 ? (
        <div className="rounded-2xl bg-[#111916] border border-[#10B981]/15 p-8 text-center">
          <p className="text-sm font-medium text-[#ECFDF5]">Your Private Vault is empty</p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Tap the lock icon on any video in Videos, Folders, or Series to hide it here.
          </p>
        </div>
      ) : (
        <div
          className={
            layout === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
              : 'space-y-2.5'
          }
        >
          {sortedVaultItems.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              layout={layout}
              isActive={item.id === activeMediaId}
              onPlay={onPlay}
              onToggleVault={onToggleVault}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
