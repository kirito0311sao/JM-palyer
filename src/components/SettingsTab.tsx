import { Eye, EyeOff, Shield, SlidersHorizontal } from 'lucide-react';
import type { MediaItem, SortConfig } from '../types/media';
import { VaultTab } from './VaultTab';

interface SettingsTabProps {
  showContinueWatching: boolean;
  onToggleContinueWatching: (next: boolean) => void;
  vaultItems: MediaItem[];
  vaultPin: string | null;
  vaultUnlocked: boolean;
  vaultSort: SortConfig;
  layout: 'list' | 'grid';
  activeMediaId?: string;
  onSetVaultPin: (pin: string) => void;
  onUnlockVault: (pinAttempt: string) => boolean;
  onLockVault: () => void;
  onChangeVaultSort: (next: SortConfig) => void;
  onChangeLayout: (next: 'list' | 'grid') => void;
  onPlay: (item: MediaItem) => void;
  onOpenOptions: (item: MediaItem) => void;
}

export function SettingsTab({
  showContinueWatching,
  onToggleContinueWatching,
  vaultItems,
  vaultPin,
  vaultUnlocked,
  vaultSort,
  layout,
  activeMediaId,
  onSetVaultPin,
  onUnlockVault,
  onLockVault,
  onChangeVaultSort,
  onChangeLayout,
  onPlay,
  onOpenOptions,
}: SettingsTabProps) {
  return (
    <section className="space-y-6">
      {/* General Display & Library Settings */}
      <div className="rounded-2xl bg-[#111916] border border-[#10B981]/20 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="w-5 h-5 text-[#10B981]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[#ECFDF5]">Library &amp; Player Settings</h2>
            <p className="text-xs text-[#94A3B8]">
              Customize how your Videos page and Private Vault behave.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#10B981]/15">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#17221D] border border-[#10B981]/20 flex items-center justify-center shrink-0">
              {showContinueWatching ? (
                <Eye className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
              ) : (
                <EyeOff className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#ECFDF5]">
                Show &ldquo;Continue Watching&rdquo; Banner
              </p>
              <p className="text-xs text-[#94A3B8]">
                Display or hide the top resume card on the Library Videos screen.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={showContinueWatching}
            aria-label="Toggle Continue Watching banner"
            onClick={() => onToggleContinueWatching(!showContinueWatching)}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
              showContinueWatching ? 'bg-[#10B981]' : 'bg-[#1E2924]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-[#060807] transition-transform ${
                showContinueWatching ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Private Vault inside Settings ONLY */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#D4AF37]">
            Private Vault
          </h2>
        </div>

        <VaultTab
          items={vaultItems}
          vaultPin={vaultPin}
          isUnlocked={vaultUnlocked}
          sort={vaultSort}
          layout={layout}
          activeMediaId={activeMediaId}
          onSetPin={onSetVaultPin}
          onUnlock={onUnlockVault}
          onLockVault={onLockVault}
          onChangeSort={onChangeVaultSort}
          onChangeLayout={onChangeLayout}
          onPlay={onPlay}
          onOpenOptions={onOpenOptions}
        />
      </div>
    </section>
  );
}
