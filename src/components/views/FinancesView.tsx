import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, PiggyBank, Trash2, Wallet } from 'lucide-react';
import type { DomainSpace, FinancialGoal, Transaction, TransactionType } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { downloadFile } from '../../store/storage';
import {
  formatCurrency,
  formatMonthLabel,
  formatReadableDate,
  getMonthKey,
  getYearFromKey,
  toDateKey,
} from '../../utils/dates';
import { computeFinanceSummary } from '../../utils/metrics';
import { EmptyState } from '../ui/EmptyState';
import { MoneyFlowGraph } from '../ui/MoneyFlowGraph';
import { ProgressBar } from '../ui/ProgressBar';
import { Segmented } from '../ui/Segmented';
import { Sheet } from '../ui/Sheet';
import { LentTrackerSection } from '../finance/LentTrackerSection';

export const FinancesView: React.FC<{ space: DomainSpace }> = ({ space }) => {
  const {
    state,
    getSpaceData,
    getAccentColor,
    addTransaction,
    deleteTransaction,
    addFinancialGoal,
    updateFinancialGoal,
    deleteFinancialGoal,
    notify,
  } = useAppStore();

  const data = getSpaceData(space);
  const accent = getAccentColor(space);
  const currency = state.settings.currency;
  const todayKey = toDateKey();
  const selectedYear = state.settings.activeYear;

  const [scope, setScope] = useState<'month' | 'year'>('month');
  const [selectedMonth, setSelectedMonth] = useState(getMonthKey(todayKey));
  const [ledgerFilter, setLedgerFilter] = useState<'all' | TransactionType>('all');

  // Fast inline entry
  const [quickType, setQuickType] = useState<TransactionType>('expense');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickCategory, setQuickCategory] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [quickDate, setQuickDate] = useState(todayKey);

  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [sheetPresetType, setSheetPresetType] = useState<TransactionType>('expense');
  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);

  const quickCatList =
    space === 'work'
      ? quickType === 'income'
        ? state.settings.financeCategories.work.income
        : state.settings.financeCategories.work.expense
      : state.settings.financeCategories.personal[quickType];

  React.useEffect(() => {
    setQuickCategory(quickCatList[0] || 'Other');
  }, [quickType, space, quickCatList]);

  const yearTx = useMemo(
    () => data.transactions.filter((t) => getYearFromKey(t.date) === selectedYear),
    [data.transactions, selectedYear]
  );

  const periodTx = useMemo(
    () =>
      data.transactions
        .filter((t) =>
          scope === 'month' ? getMonthKey(t.date) === selectedMonth : getYearFromKey(t.date) === selectedYear
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.transactions, scope, selectedMonth, selectedYear]
  );

  const visibleTx = useMemo(
    () => periodTx.filter((t) => ledgerFilter === 'all' || t.type === ledgerFilter),
    [periodTx, ledgerFilter]
  );

  const summary = useMemo(() => computeFinanceSummary(periodTx), [periodTx]);

  const spentBreakdown = useMemo(() => {
    const entries = Object.entries(summary.byCategory)
      .map(([category, v]) => ({ category, amount: v.expense }))
      .filter((e) => e.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    const max = entries[0]?.amount || 1;
    return entries.map((e) => ({ ...e, pct: Math.round((e.amount / max) * 100) }));
  }, [summary.byCategory]);

  const receivedBreakdown = useMemo(() => {
    const entries = Object.entries(summary.byCategory)
      .map(([category, v]) => ({ category, amount: v.income }))
      .filter((e) => e.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    const max = entries[0]?.amount || 1;
    return entries.map((e) => ({ ...e, pct: Math.round((e.amount / max) * 100) }));
  }, [summary.byCategory]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(quickAmount);
    if (!num || num <= 0) return;
    addTransaction(space, {
      type: quickType,
      amount: num,
      category: quickCategory || 'Other',
      date: quickDate,
      note: quickNote.trim() || undefined,
    });
    setQuickAmount('');
    setQuickNote('');
    notify(
      quickType === 'income'
        ? `Received ${formatCurrency(num, currency)}`
        : quickType === 'expense'
        ? `Spent ${formatCurrency(num, currency)}`
        : `Saved ${formatCurrency(num, currency)}`
    );
  };

  const openPresetSheet = (type: TransactionType) => {
    setSheetPresetType(type);
    setTxSheetOpen(true);
  };

  const handleExportCSV = () => {
    const rows = [
      ['Date', 'Space', 'Type', 'Category', 'Amount', 'Note'].join(','),
      ...data.transactions.map((t) =>
        [
          t.date,
          t.space,
          t.type === 'income' ? 'Received' : t.type === 'expense' ? 'Spent' : 'Savings',
          `"${t.category.replace(/"/g, '""')}"`,
          t.amount,
          `"${(t.note || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    downloadFile(`redemption-${space}-money-2027.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
    notify('CSV exported');
  };

  return (
    <div className="animate-view space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">
            {space === 'work' ? 'Work Money' : 'Personal Money'}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            Track every rupee/dollar <span className="text-[#D4D4D8]">received</span> and{' '}
            <span className="text-[#D4D4D8]">spent</span> across {selectedYear}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.transactions.length > 0 && (
            <button type="button" onClick={handleExportCSV} className="btn-ghost px-3 py-2 text-[12.5px]">
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => openPresetSheet('expense')}
            className="btn-ghost px-3.5 py-2 text-[13px] text-[#E4E4E7]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            Spent
          </button>
          <button
            type="button"
            onClick={() => openPresetSheet('income')}
            className="btn-primary px-3.5 py-2 text-[13px]"
          >
            <ArrowDownLeft className="h-3.5 w-3.5" />
            Received
          </button>
        </div>
      </header>

      {/* Fast inline Spent / Received capture */}
      <form
        onSubmit={handleQuickAdd}
        className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111114] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            options={
              space === 'personal'
                ? [
                    { value: 'expense', label: 'Spent' },
                    { value: 'income', label: 'Received' },
                    { value: 'savings', label: 'Saved' },
                  ]
                : [
                    { value: 'expense', label: 'Spent' },
                    { value: 'income', label: 'Received' },
                  ]
            }
            value={quickType}
            onChange={(v) => setQuickType(v as TransactionType)}
            size="sm"
          />
          <input
            type="date"
            value={quickDate}
            onChange={(e) => setQuickDate(e.target.value)}
            aria-label="Date"
            className="tabular rounded-xl border border-white/[0.07] bg-[#17171B] px-2.5 py-1.5 text-[12px] text-[#D4D4D8] outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="number"
            step="any"
            inputMode="decimal"
            value={quickAmount}
            onChange={(e) => setQuickAmount(e.target.value)}
            placeholder={`Amount (${currency})`}
            className="field tabular sm:col-span-3"
          />
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value)}
            className="field sm:col-span-3"
          >
            {quickCatList.map((c) => (
              <option key={c} value={c} className="bg-[#111114]">
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
            placeholder={quickType === 'income' ? 'From who / source...' : 'Spent on what...'}
            className="field sm:col-span-4"
          />
          <button
            type="submit"
            disabled={!quickAmount || Number(quickAmount) <= 0}
            className="btn-primary sm:col-span-2"
          >
            Add
          </button>
        </div>
      </form>

      {/* Period selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'month', label: 'Monthly' },
            { value: 'year', label: `All ${selectedYear}` },
          ]}
          value={scope}
          onChange={setScope}
          size="sm"
        />
        {scope === 'month' ? (
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="tabular rounded-xl border border-white/[0.08] bg-[#111114] px-3 py-1.5 text-[12.5px] text-[#D4D4D8] outline-none"
          />
        ) : (
          <span className="tabular rounded-xl border border-white/[0.08] bg-[#111114] px-3 py-1.5 text-[12.5px] text-[#D4D4D8]">
            {selectedYear}
          </span>
        )}
      </div>

      {/* Summary metrics */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
          <div className="text-[11px] text-[#71717A]">Money Received</div>
          <div className="tabular mt-1 text-[20px] font-semibold" style={{ color: accent }}>
            {formatCurrency(summary.income, currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
          <div className="text-[11px] text-[#71717A]">Money Spent</div>
          <div className="tabular mt-1 text-[20px] font-semibold text-[#D4D4D8]">
            {formatCurrency(summary.expense, currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
          <div className="text-[11px] text-[#71717A]">Net Balance</div>
          <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
            {formatCurrency(summary.net, currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
          <div className="text-[11px] text-[#71717A]">
            {space === 'personal' ? 'Saved' : 'Kept %'}
          </div>
          <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
            {space === 'personal'
              ? formatCurrency(summary.savings, currency)
              : summary.income > 0
              ? `${summary.savingsRate}%`
              : '—'}
          </div>
        </div>
      </section>

      {/* Received vs Spent Monthly Graph */}
      <MoneyFlowGraph
        transactions={yearTx}
        year={selectedYear}
        currency={currency}
        receivedColor={accent}
      />

      {/* Spent & Received Category Breakdown */}
      {(spentBreakdown.length > 0 || receivedBreakdown.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {receivedBreakdown.length > 0 && (
            <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
              <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
                Received by Source · {scope === 'month' ? formatMonthLabel(selectedMonth) : selectedYear}
              </h2>
              <div className="space-y-3">
                {receivedBreakdown.map((item) => (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[#D4D4D8]">{item.category}</span>
                      <span className="tabular text-[#F4F4F5]">{formatCurrency(item.amount, currency)}</span>
                    </div>
                    <ProgressBar value={item.pct} color={accent} height={3} />
                  </div>
                ))}
              </div>
            </section>
          )}
          {spentBreakdown.length > 0 && (
            <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
              <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
                Spent by Category · {scope === 'month' ? formatMonthLabel(selectedMonth) : selectedYear}
              </h2>
              <div className="space-y-3">
                {spentBreakdown.map((item) => (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[#D4D4D8]">{item.category}</span>
                      <span className="tabular text-[#A1A1AA]">{formatCurrency(item.amount, currency)}</span>
                    </div>
                    <ProgressBar value={item.pct} color="#71717A" height={3} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Savings / Financial Targets */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            {space === 'work' ? 'Financial Goals' : 'Savings & Purchase Goals'}
          </h2>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalSheetOpen(true);
            }}
            className="text-[12px] text-[#A1A1AA] transition hover:text-[#F4F4F5]"
          >
            + Add target
          </button>
        </div>

        {data.financialGoals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.08] px-5 py-5 text-[13px] text-[#71717A]">
            No {space === 'work' ? 'revenue or financial' : 'savings or purchase'} targets set yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {data.financialGoals.map((fg) => {
              const pct =
                fg.targetAmount > 0
                  ? Math.min(100, Math.round((fg.currentAmount / fg.targetAmount) * 100))
                  : 0;
              return (
                <button
                  key={fg.id}
                  type="button"
                  onClick={() => {
                    setEditingGoal(fg);
                    setGoalSheetOpen(true);
                  }}
                  className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4 text-left transition hover:border-white/16"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[14.5px] font-medium text-[#F4F4F5]">
                      {fg.title}
                    </span>
                    <span className="tabular text-[12px] text-[#A1A1AA]">{pct}%</span>
                  </div>
                  <ProgressBar value={pct} color={accent} height={2.5} className="mt-3" />
                  <div className="tabular mt-2 text-[12px] text-[#71717A]">
                    {formatCurrency(fg.currentAmount, currency)} of{' '}
                    {formatCurrency(fg.targetAmount, currency)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Money Lent / To Get Back Tracker */}
      <LentTrackerSection space={space} />

      {/* Ledger with Spent / Received filter */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            History
          </h2>
          <Segmented
            options={
              space === 'personal'
                ? [
                    { value: 'all', label: 'All' },
                    { value: 'expense', label: 'Spent' },
                    { value: 'income', label: 'Received' },
                    { value: 'savings', label: 'Saved' },
                  ]
                : [
                    { value: 'all', label: 'All' },
                    { value: 'expense', label: 'Spent' },
                    { value: 'income', label: 'Received' },
                  ]
            }
            value={ledgerFilter}
            onChange={(v) => setLedgerFilter(v as 'all' | TransactionType)}
            size="sm"
          />
        </div>

        {visibleTx.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-7 w-7" />}
            title="No entries yet"
            description="Use the quick bar above to log money received or spent. Work and Personal stay strictly separated."
          />
        ) : (
          <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
            {visibleTx.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                currency={currency}
                accent={accent}
                onDelete={() => deleteTransaction(space, tx.id)}
              />
            ))}
          </div>
        )}
      </section>

      <TransactionSheet
        open={txSheetOpen}
        space={space}
        presetType={sheetPresetType}
        currency={currency}
        categories={state.settings.financeCategories}
        onClose={() => setTxSheetOpen(false)}
        onSave={(payload) => {
          addTransaction(space, payload);
          setTxSheetOpen(false);
          notify(payload.type === 'income' ? 'Money received logged' : 'Money spent logged');
        }}
      />

      <FinancialGoalSheet
        open={goalSheetOpen}
        goal={editingGoal}
        defaultYear={selectedYear}
        currency={currency}
        onClose={() => setGoalSheetOpen(false)}
        onSave={(payload) => {
          if (editingGoal) {
            updateFinancialGoal(space, editingGoal.id, payload);
            notify('Target updated');
          } else {
            addFinancialGoal(space, payload);
            notify('Target added');
          }
          setGoalSheetOpen(false);
        }}
        onDelete={
          editingGoal
            ? () => {
                deleteFinancialGoal(space, editingGoal.id);
                setGoalSheetOpen(false);
              }
            : undefined
        }
      />
    </div>
  );
};

const TransactionRow: React.FC<{
  tx: Transaction;
  currency: string;
  accent: string;
  onDelete: () => void;
}> = ({ tx, currency, accent, onDelete }) => {
  const Icon =
    tx.type === 'income' ? ArrowDownLeft : tx.type === 'savings' ? PiggyBank : ArrowUpRight;
  const label = tx.type === 'income' ? 'Received' : tx.type === 'savings' ? 'Saved' : 'Spent';
  return (
    <div className="flex items-center justify-between gap-3 py-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#141418]">
          <Icon
            className="h-3.5 w-3.5"
            style={{ color: tx.type === 'income' ? accent : tx.type === 'savings' ? '#E4E4E7' : '#71717A' }}
          />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[14px] font-medium text-[#E4E4E7]">
            {tx.note || tx.category}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#71717A]">
            <span>{label}</span>
            <span>·</span>
            <span>{tx.category}</span>
            <span>·</span>
            <span className="tabular">{formatReadableDate(tx.date, { month: 'short', day: 'numeric' })}</span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span
          className={`tabular text-[14.5px] font-semibold ${
            tx.type === 'income' ? 'text-[#F4F4F5]' : tx.type === 'savings' ? 'text-[#D4D4D8]' : 'text-[#A1A1AA]'
          }`}
        >
          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : ''}
          {formatCurrency(tx.amount, currency)}
        </span>
        <button
          type="button"
          aria-label="Delete entry"
          onClick={onDelete}
          className="p-1 text-[#3F3F46] transition hover:text-[#E49595]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

const TransactionSheet: React.FC<{
  open: boolean;
  space: DomainSpace;
  presetType: TransactionType;
  currency: string;
  categories: {
    work: { income: string[]; expense: string[] };
    personal: { income: string[]; expense: string[]; savings: string[] };
  };
  onClose: () => void;
  onSave: (payload: Omit<Transaction, 'id' | 'space' | 'createdAt'>) => void;
}> = ({ open, space, presetType, currency, categories, onClose, onSave }) => {
  const [type, setType] = useState<TransactionType>(presetType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(toDateKey());
  const [note, setNote] = useState('');

  const list =
    space === 'work'
      ? type === 'income'
        ? categories.work.income
        : categories.work.expense
      : categories.personal[type];

  React.useEffect(() => {
    if (!open) return;
    setAmount('');
    setNote('');
    setDate(toDateKey());
    setType(presetType);
  }, [open, presetType]);

  React.useEffect(() => {
    setCategory(list[0] || 'Other');
  }, [type, space, list]);

  return (
    <Sheet open={open} onClose={onClose} title={type === 'income' ? 'Log Money Received' : type === 'savings' ? 'Log Savings' : 'Log Money Spent'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          if (!num || num <= 0) return;
          onSave({ type, amount: num, category: category || 'Other', date, note: note.trim() || undefined });
        }}
        className="space-y-4"
      >
        <Segmented
          options={
            space === 'personal'
              ? [
                  { value: 'expense', label: 'Spent' },
                  { value: 'income', label: 'Received' },
                  { value: 'savings', label: 'Saved' },
                ]
              : [
                  { value: 'expense', label: 'Spent' },
                  { value: 'income', label: 'Received' },
                ]
          }
          value={type}
          onChange={(v) => setType(v as TransactionType)}
          size="sm"
          fullWidth
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Amount ({currency})</label>
            <input type="number" step="any" inputMode="decimal" required autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} className="field tabular" placeholder="0" />
          </div>
          <div>
            <label className="field-label">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field tabular" />
          </div>
        </div>
        <div>
          <label className="field-label">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="field">
            {list.map((c) => (
              <option key={c} value={c} className="bg-[#111114]">
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label">{type === 'income' ? 'Source / from who (optional)' : 'What for (optional)'}</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} className="field" placeholder={type === 'income' ? 'Client, salary, refund...' : 'Groceries, gear, rent...'} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </Sheet>
  );
};

const FinancialGoalSheet: React.FC<{
  open: boolean;
  goal: FinancialGoal | null;
  defaultYear: number;
  currency: string;
  onClose: () => void;
  onSave: (payload: Omit<FinancialGoal, 'id' | 'space' | 'createdAt'>) => void;
  onDelete?: () => void;
}> = ({ open, goal, defaultYear, currency, onClose, onSave, onDelete }) => {
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setTitle(goal?.title ?? '');
    setTargetAmount(goal?.targetAmount?.toString() ?? '');
    setCurrentAmount(goal?.currentAmount?.toString() ?? '0');
    setTargetDate(goal?.targetDate ?? '');
    setNotes(goal?.notes ?? '');
  }, [open, goal]);

  return (
    <Sheet open={open} onClose={onClose} title={goal ? 'Edit Target' : 'New Financial Target'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = Number(targetAmount);
          if (!title.trim() || !t || t <= 0) return;
          onSave({
            title: title.trim(),
            targetAmount: t,
            currentAmount: Number(currentAmount) || 0,
            targetDate: targetDate || undefined,
            year: goal?.year ?? defaultYear,
            notes: notes.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <div>
          <label className="field-label">Target name</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="e.g. Emergency fund" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Current ({currency})</label>
            <input type="number" step="any" inputMode="decimal" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Target ({currency})</label>
            <input type="number" step="any" inputMode="decimal" required value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} className="field tabular" />
          </div>
        </div>
        <div>
          <label className="field-label">Target date (optional)</label>
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="field tabular" />
        </div>
        <div>
          <label className="field-label">Notes</label>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="field resize-none" />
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
