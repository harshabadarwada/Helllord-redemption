import React, { useMemo, useState } from 'react';
import { Check, HandCoins, Plus, Trash2 } from 'lucide-react';
import type { DomainSpace, LentDirection, LentEntry } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { formatCurrency, formatReadableDate, getCountdownLabel, toDateKey } from '../../utils/dates';
import { ProgressBar } from '../ui/ProgressBar';
import { Segmented } from '../ui/Segmented';
import { Sheet } from '../ui/Sheet';

export function getLentRemaining(entry: LentEntry): number {
  const paid = entry.payments.reduce((sum, p) => sum + p.amount, 0);
  return Math.max(0, entry.amount - paid);
}

export const LentTrackerSection: React.FC<{ space: DomainSpace }> = ({ space }) => {
  const {
    state,
    getSpaceData,
    getAccentColor,
    addLentEntry,
    updateLentEntry,
    recordLentPayment,
    deleteLentEntry,
    notify,
  } = useAppStore();

  const data = getSpaceData(space);
  const accent = getAccentColor(space);
  const currency = state.settings.currency;
  const todayKey = toDateKey();

  const [filter, setFilter] = useState<'pending' | 'settled' | 'all'>('pending');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<LentEntry | null>(null);
  const [paying, setPaying] = useState<LentEntry | null>(null);

  const summary = useMemo(() => {
    let toGetBack = 0;
    let iOwe = 0;
    let peopleOwing = 0;
    let overdueCount = 0;

    for (const e of data.lentEntries) {
      if (e.settled) continue;
      const rem = getLentRemaining(e);
      if (rem <= 0) continue;
      if (e.direction === 'lent') {
        toGetBack += rem;
        peopleOwing += 1;
        if (e.dueDate && e.dueDate < todayKey) overdueCount += 1;
      } else {
        iOwe += rem;
      }
    }
    return { toGetBack, iOwe, peopleOwing, overdueCount };
  }, [data.lentEntries, todayKey]);

  const visible = useMemo(
    () =>
      data.lentEntries
        .filter((e) => {
          if (filter === 'pending') return !e.settled;
          if (filter === 'settled') return e.settled;
          return true;
        })
        .sort((a, b) => {
          if (a.settled !== b.settled) return a.settled ? 1 : -1;
          return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
        }),
    [data.lentEntries, filter]
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            Lent · Money To Get Back
          </h2>
          <p className="mt-0.5 text-[12px] text-[#71717A]">
            {summary.toGetBack > 0 ? (
              <span className="tabular text-[#D4D4D8]">
                {formatCurrency(summary.toGetBack, currency)} pending from {summary.peopleOwing}{' '}
                {summary.peopleOwing === 1 ? 'person' : 'people'}
                {summary.overdueCount > 0 ? (
                  <span className="text-[#E49595]"> · {summary.overdueCount} overdue</span>
                ) : null}
              </span>
            ) : (
              'Track anyone who owes you money or needs to pay back.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Segmented
            options={[
              { value: 'pending', label: 'Pending' },
              { value: 'settled', label: 'Settled' },
              { value: 'all', label: 'All' },
            ]}
            value={filter}
            onChange={(v) => setFilter(v as 'pending' | 'settled' | 'all')}
            size="sm"
          />
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setEditorOpen(true);
            }}
            className="btn-ghost px-3 py-1.5 text-[12px] text-[#F4F4F5]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      {/* Totals strip when active */}
      {(summary.toGetBack > 0 || summary.iOwe > 0) && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-[420px]">
          <div className="rounded-xl border border-white/[0.07] bg-[#111114] px-4 py-3">
            <div className="text-[11px] text-[#71717A]">To get back</div>
            <div className="tabular mt-0.5 text-[17px] font-semibold" style={{ color: accent }}>
              {formatCurrency(summary.toGetBack, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-[#111114] px-4 py-3">
            <div className="text-[11px] text-[#71717A]">I borrowed</div>
            <div className="tabular mt-0.5 text-[17px] font-semibold text-[#D4D4D8]">
              {formatCurrency(summary.iOwe, currency)}
            </div>
          </div>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.08] px-5 py-7 text-center">
          <HandCoins className="mb-2 h-5 w-5 text-[#52525B]" />
          <p className="text-[13px] text-[#71717A]">
            {filter === 'settled'
              ? 'No settled entries yet.'
              : 'Nobody owes you money right now. Tap + Add whenever you lend money.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.08] bg-[#111114] px-4 sm:px-5">
          {visible.map((entry) => {
            const paid = entry.payments.reduce((s, p) => s + p.amount, 0);
            const remaining = getLentRemaining(entry);
            const pct = entry.amount > 0 ? Math.min(100, Math.round((paid / entry.amount) * 100)) : 0;
            const countdown = !entry.settled ? getCountdownLabel(entry.dueDate, todayKey) : null;
            const isOverdue = !entry.settled && Boolean(entry.dueDate && entry.dueDate < todayKey);

            return (
              <div key={entry.id} className="space-y-2.5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(entry);
                      setEditorOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[15px] font-semibold ${
                          entry.settled ? 'text-[#71717A] line-through' : 'text-[#F4F4F5]'
                        }`}
                      >
                        {entry.person}
                      </span>
                      <span className="rounded-full border border-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                        {entry.direction === 'lent' ? 'Owes me' : 'I owe'}
                      </span>
                      {countdown && (
                        <span
                          className={`tabular text-[11px] ${
                            isOverdue ? 'text-[#E49595]' : 'text-[#71717A]'
                          }`}
                        >
                          {isOverdue ? `Overdue · ${countdown.replace(' overdue', '')}` : `Due ${countdown}`}
                        </span>
                      )}
                      {entry.settled && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-[#A1A1AA]">
                          <Check className="h-2.5 w-2.5" />
                          Settled
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[#71717A]">
                      <span className="tabular">
                        {entry.direction === 'lent' ? 'Lent' : 'Borrowed'}{' '}
                        {formatReadableDate(entry.lentDate, { month: 'short', day: 'numeric' })}
                      </span>
                      {entry.note && (
                        <>
                          <span>·</span>
                          <span className="truncate text-[#A1A1AA]">{entry.note}</span>
                        </>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <div
                        className="tabular text-[15px] font-semibold"
                        style={{
                          color: entry.settled
                            ? '#71717A'
                            : entry.direction === 'lent'
                            ? accent
                            : '#F4F4F5',
                        }}
                      >
                        {formatCurrency(entry.settled ? entry.amount : remaining, currency)}
                      </div>
                      {!entry.settled && paid > 0 && (
                        <div className="tabular text-[10.5px] text-[#71717A]">
                          of {formatCurrency(entry.amount, currency)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {!entry.settled && paid > 0 && (
                  <ProgressBar value={pct} color={accent} height={2.5} />
                )}

                {!entry.settled && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="tabular text-[11px] text-[#52525B]">
                      {entry.payments.length > 0
                        ? `${entry.payments.length} partial payment${entry.payments.length > 1 ? 's' : ''} (${formatCurrency(paid, currency)} repaid)`
                        : entry.dueDate
                        ? `Payback date: ${formatReadableDate(entry.dueDate, { month: 'short', day: 'numeric', year: 'numeric' })}`
                        : 'No payback date set'}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPaying(entry)}
                        className="rounded-lg border border-white/14 bg-white/[0.05] px-2.5 py-1 text-[11.5px] font-medium text-[#F4F4F5] transition hover:bg-white/10"
                      >
                        {entry.direction === 'lent' ? 'Got Paid' : 'Paid Back'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          recordLentPayment(
                            space,
                            entry.id,
                            { amount: remaining, date: todayKey, note: 'Settled in full' },
                            true
                          )
                        }
                        className="rounded-lg border border-white/[0.08] px-2.5 py-1 text-[11.5px] text-[#A1A1AA] transition hover:border-white/18 hover:text-[#F4F4F5]"
                      >
                        Settle
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Sheet */}
      <LentEditorSheet
        open={editorOpen}
        entry={editing}
        currency={currency}
        onClose={() => setEditorOpen(false)}
        onSave={(payload) => {
          if (editing) {
            updateLentEntry(space, editing.id, payload);
            notify('Updated');
          } else {
            addLentEntry(space, payload);
            notify(
              payload.direction === 'lent'
                ? `Tracked ${formatCurrency(payload.amount, currency)} lent to ${payload.person}`
                : `Tracked ${formatCurrency(payload.amount, currency)} borrowed from ${payload.person}`
            );
          }
          setEditorOpen(false);
        }}
        onDelete={
          editing
            ? () => {
                deleteLentEntry(space, editing.id);
                setEditorOpen(false);
              }
            : undefined
        }
      />

      {/* Partial / Full Repayment Sheet */}
      <PaymentSheet
        entry={paying}
        currency={currency}
        onClose={() => setPaying(null)}
        onConfirm={(amount, date, note, alsoLog) => {
          if (!paying) return;
          recordLentPayment(space, paying.id, { amount, date, note }, alsoLog);
          setPaying(null);
        }}
      />
    </section>
  );
};

const LentEditorSheet: React.FC<{
  open: boolean;
  entry: LentEntry | null;
  currency: string;
  onClose: () => void;
  onSave: (payload: Omit<LentEntry, 'id' | 'space' | 'createdAt' | 'payments' | 'settled'>) => void;
  onDelete?: () => void;
}> = ({ open, entry, currency, onClose, onSave, onDelete }) => {
  const [direction, setDirection] = useState<LentDirection>('lent');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [lentDate, setLentDate] = useState(toDateKey());
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setDirection(entry?.direction ?? 'lent');
    setPerson(entry?.person ?? '');
    setAmount(entry?.amount?.toString() ?? '');
    setLentDate(entry?.lentDate ?? toDateKey());
    setDueDate(entry?.dueDate ?? '');
    setNote(entry?.note ?? '');
  }, [open, entry]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={entry ? 'Edit Entry' : 'Track Money Lent'}
      subtitle="Know who owes you and when to collect."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          if (!person.trim() || !num || num <= 0) return;
          onSave({
            direction,
            person: person.trim(),
            amount: num,
            lentDate,
            dueDate: dueDate || undefined,
            note: note.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <Segmented
          options={[
            { value: 'lent', label: 'I Lent (Get Back)' },
            { value: 'borrowed', label: 'I Borrowed' },
          ]}
          value={direction}
          onChange={(v) => setDirection(v as LentDirection)}
          size="sm"
          fullWidth
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">{direction === 'lent' ? 'Who owes you' : 'From whom'}</label>
            <input
              required
              autoFocus
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              placeholder="Name / client"
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Amount ({currency})</label>
            <input
              required
              type="number"
              step="any"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="field tabular"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">{direction === 'lent' ? 'Date lent' : 'Date borrowed'}</label>
            <input type="date" value={lentDate} onChange={(e) => setLentDate(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Payback date (optional)</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="field tabular" />
          </div>
        </div>
        <div>
          <label className="field-label">Reason / contact note (optional)</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Split dinner, travel advance, UPI..."
            className="field"
          />
        </div>
        <div className="flex items-center justify-between pt-2">
          {onDelete ? (
            <button type="button" onClick={onDelete} className="btn-danger">
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" className="btn-primary">Save</button>
          </div>
        </div>
      </form>
    </Sheet>
  );
};

const PaymentSheet: React.FC<{
  entry: LentEntry | null;
  currency: string;
  onClose: () => void;
  onConfirm: (amount: number, date: string, note: string | undefined, alsoLog: boolean) => void;
}> = ({ entry, currency, onClose, onConfirm }) => {
  const remaining = entry ? getLentRemaining(entry) : 0;
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(toDateKey());
  const [note, setNote] = useState('');
  const [alsoLog, setAlsoLog] = useState(true);

  React.useEffect(() => {
    if (!entry) return;
    setAmount(String(getLentRemaining(entry)));
    setDate(toDateKey());
    setNote('');
    setAlsoLog(true);
  }, [entry]);

  if (!entry) return null;

  return (
    <Sheet
      open={Boolean(entry)}
      onClose={onClose}
      title={entry.direction === 'lent' ? `Payment from ${entry.person}` : `Pay back ${entry.person}`}
      subtitle={`Remaining: ${formatCurrency(remaining, currency)}`}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          if (!num || num <= 0) return;
          onConfirm(num, date, note.trim() || undefined, alsoLog);
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Amount ({currency})</label>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="field tabular"
            />
          </div>
          <div>
            <label className="field-label">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field tabular" />
          </div>
        </div>
        <div>
          <label className="field-label">Note (optional)</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="UPI / cash / partial..." className="field" />
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#A1A1AA]">
          <input
            type="checkbox"
            checked={alsoLog}
            onChange={(e) => setAlsoLog(e.target.checked)}
            className="h-4 w-4 rounded accent-white"
          />
          {entry.direction === 'lent'
            ? 'Also add to Money Received'
            : 'Also add to Money Spent'}
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" className="btn-primary">Confirm</button>
        </div>
      </form>
    </Sheet>
  );
};
