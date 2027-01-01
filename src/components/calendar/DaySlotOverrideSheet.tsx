import React, { useEffect, useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import type { ResolvedSlot } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { formatReadableDate } from '../../utils/dates';
import { buildGoogleCalendarEventUrl } from '../../utils/gcal';
import { Sheet } from '../ui/Sheet';

interface DaySlotOverrideSheetProps {
  slot: ResolvedSlot | null;
  onClose: () => void;
  onOpenTemplateEditor: () => void;
}

export const DaySlotOverrideSheet: React.FC<DaySlotOverrideSheetProps> = ({
  slot,
  onClose,
  onOpenTemplateEditor,
}) => {
  const { upsertSlotOverride, clearSlotOverride, notify } = useAppStore();

  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!slot) return;
    setTitle(slot.title);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setNotes(slot.notes || '');
  }, [slot]);

  if (!slot) return null;

  const handleSaveForDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || endTime <= startTime) return;
    upsertSlotOverride(slot.space, {
      slotId: slot.slotId,
      date: slot.date,
      skipped: false,
      title: title.trim(),
      startTime,
      endTime,
      notes: notes.trim() || undefined,
    });
    notify(`Updated for ${formatReadableDate(slot.date, { month: 'short', day: 'numeric' })}`);
    onClose();
  };

  const handleSkipDay = () => {
    upsertSlotOverride(slot.space, {
      slotId: slot.slotId,
      date: slot.date,
      skipped: true,
    });
    notify(`Skipped on ${formatReadableDate(slot.date, { month: 'short', day: 'numeric' })}`);
    onClose();
  };

  const handleReset = () => {
    clearSlotOverride(slot.space, slot.slotId, slot.date);
    notify('Restored weekly slot default');
    onClose();
  };

  return (
    <Sheet
      open={Boolean(slot)}
      onClose={onClose}
      title={`Adjust for ${formatReadableDate(slot.date, { weekday: 'short', month: 'short', day: 'numeric' })}`}
      subtitle="Changes only this day. Your weekly template stays intact."
    >
      <form onSubmit={handleSaveForDay} className="space-y-4">
        <div>
          <label className="field-label">Title for this day</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="field" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Start time</label>
            <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">End time</label>
            <input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="field tabular" />
          </div>
        </div>
        {endTime <= startTime && (
          <p className="text-[12px] text-[#E49595]">End time must be after start time.</p>
        )}
        <div>
          <label className="field-label">Day note</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="field" placeholder="Optional note for this day..." />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-2">
            <a
              href={buildGoogleCalendarEventUrl({
                title,
                date: slot.date,
                startTime,
                endTime,
                notes,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost px-3 py-2 text-[12px]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              GCal
            </a>
            <button
              type="button"
              onClick={handleSkipDay}
              className="btn-danger px-3 py-2 text-[12px]"
            >
              Skip Day
            </button>
          </div>
          <button type="submit" disabled={endTime <= startTime} className="btn-primary">
            Save This Day
          </button>
        </div>

        <div className="hairline-t flex items-center justify-between pt-3 text-[12px]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTemplateEditor();
            }}
            className="text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            Edit all recurring days →
          </button>
          {(slot.isOverridden || slot.isSkipped) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[#71717A] hover:text-[#F4F4F5]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset to default
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
};
