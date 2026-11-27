/*
 * File: src/components/HistoryDrawer.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Slide-over Snapshot History drawer persisted in localStorage, allowing users
 *              to browse saved pattern tiles, restore any previous state, or delete entries.
 */

import React from 'react';
import { Clock, RotateCcw, Trash2, X } from 'lucide-react';
import type { SavedSnapshot } from '../types/pattern';

interface HistoryDrawerProps {
  open: boolean;
  snapshots: readonly SavedSnapshot[];
  onClose: () => void;
  onRestore: (snapshot: SavedSnapshot) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  open,
  snapshots,
  onClose,
  onRestore,
  onDelete,
  onClearAll,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141418]/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Snapshot History"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-sm flex-col bg-white shadow-2xl ring-1 ring-black/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#141418]" />
            <h2 className="text-sm font-semibold text-[#141418]">Snapshot History</h2>
            <span className="rounded-full bg-[#eceaf2] px-2 py-0.5 font-mono-tech text-[10px] font-medium text-[#4b4b5c]">
              {snapshots.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {snapshots.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-full px-2.5 py-1 text-[11px] font-medium text-rose-600 transition-colors hover:bg-rose-50"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#f3f1f7] text-[#454555] hover:bg-[#e7e3ef] hover:text-[#141418]"
              aria-label="Close history"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 thin-scrollbar">
          {snapshots.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-black/10 bg-[#f8f7fb] p-6 text-center">
              <Clock className="h-6 w-6 text-[#8e8ea2]" />
              <p className="mt-2.5 text-xs font-semibold text-[#23232e]">No snapshots saved yet</p>
              <p className="mt-1 text-[11px] text-[#6d6d80]">
                Click Save Snapshot in the header to store pattern variations in your browser.
              </p>
            </div>
          ) : (
            snapshots.map((snap) => (
              <div
                key={snap.id}
                className="group flex items-center gap-3 rounded-2xl bg-[#f7f6fb] p-2.5 ring-1 ring-black/[0.06] transition-all hover:bg-[#f0edf7]"
              >
                <div
                  className="h-16 w-16 shrink-0 rounded-xl ring-1 ring-black/10"
                  style={{
                    backgroundColor: snap.config.colors[0],
                    backgroundImage: `url("${snap.thumbnailDataUrl}")`,
                    backgroundSize: '50% 50%',
                    backgroundRepeat: 'repeat',
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-[#141418]">{snap.name}</div>
                  <div className="mt-0.5 font-mono-tech text-[10px] text-[#646478]">
                    {snap.config.generator.toUpperCase()} / SEED #{snap.config.params.seed}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1">
                    {snap.config.colors.map((c, idx) => (
                      <span
                        key={idx}
                        className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    <span className="ml-auto font-mono-tech text-[9px] text-[#808094]">
                      {new Date(snap.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onRestore(snap);
                      onClose();
                    }}
                    title="Restore snapshot"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#141418] text-white transition-colors hover:bg-[#2a2a34]"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(snap.id)}
                    title="Delete snapshot"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#6a6a7c] ring-1 ring-black/10 transition-colors hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
