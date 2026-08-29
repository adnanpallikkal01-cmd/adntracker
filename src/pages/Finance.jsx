import React, { useMemo, useState, useRef } from 'react'
import { useApp } from '../context/AppContext.jsx'
import Modal, { ConfirmModal } from '../components/shared/Modal.jsx'
import { getFinanceTotals, getExpensesByCategory } from '../utils/calculations.js'
import { toDateStr, startOfMonth, startOfWeek, formatTime12 } from '../utils/dateHelpers.js'
import { FINANCE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from '../data/categories.js'
import { nanoid } from '../utils/nanoid.js'
import { Plus, Trash2, TrendingUp, TrendingDown, Wallet, ArrowUpRight, ArrowDownLeft, RotateCcw, Pencil, Bell, CheckCircle2, CalendarDays, Clock, IndianRupee, X } from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'

const FILTERS = [{ id: 'today', label: 'Today' }, { id: 'week', label: 'This Week' }, { id: 'month', label: 'This Month' }, { id: 'all', label: 'All Time' }]

/* ── Glassmorphism Repayment Modal ── */
function RepayModal({ loan, currency, onConfirm, onClose }) {
  const [value, setValue] = useState('')
  const inputRef = useRef(null)
  const remaining = Number(loan.remainingAmount ?? ((Number(loan.amount) || 0) - (Number(loan.repaidAmount) || 0)))
  const paid = Math.min(remaining, Math.max(0, Number(value) || 0))
  const isValid = paid > 0

  React.useEffect(() => { setTimeout(() => inputRef.current?.focus(), 100) }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      {/* Blurred backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />

      {/* Modal card */}
      <div className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/80 backdrop-blur-2xl shadow-2xl shadow-black/60 p-6 animate-in slide-in-from-bottom-4 duration-300">
        {/* Close */}
        <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors">
          <X size={15} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 flex items-center justify-center">
            <CheckCircle2 size={20} className="text-emerald-400" />
          </div>
          <div>
            <p className="text-base font-semibold text-white">Record Repayment</p>
            <p className="text-xs text-slate-400">{loan.direction === 'borrowed' ? `Returning to ${loan.person}` : `Received from ${loan.person}`}</p>
          </div>
        </div>

        {/* Remaining chip */}
        <div className="rounded-2xl bg-white/5 border border-white/8 p-4 mb-5">
          <div className="flex justify-between items-center">
            <span className="text-xs text-slate-400">Remaining balance</span>
            <span className="text-lg font-bold text-white">{currency}{remaining.toLocaleString()}</span>
          </div>
          {paid > 0 && (
            <div className="mt-2 pt-2 border-t border-white/5 flex justify-between items-center">
              <span className="text-xs text-slate-500">After repayment</span>
              <span className={`text-sm font-semibold ${remaining - paid <= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {remaining - paid <= 0 ? '✅ Fully settled' : `${currency}${(remaining - paid).toLocaleString()} left`}
              </span>
            </div>
          )}
        </div>

        {/* Quick fill buttons */}
        <div className="flex gap-2 mb-3">
          {[25, 50, 75, 100].map(pct => (
            <button
              key={pct}
              type="button"
              onClick={() => setValue(String(Math.round(remaining * pct / 100)))}
              className={`flex-1 py-1.5 rounded-xl text-xs font-semibold border transition-all active:scale-95
                ${value === String(Math.round(remaining * pct / 100))
                  ? 'bg-emerald-500/25 border-emerald-500/50 text-emerald-300'
                  : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:text-white'}`}
            >
              {pct}%
            </button>
          ))}
        </div>

        {/* Amount input */}
        <div className="relative mb-5">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium">{currency}</span>
          <input
            ref={inputRef}
            type="number"
            min="0"
            max={remaining}
            value={value}
            onChange={e => setValue(e.target.value)}
            placeholder={`Max ${remaining.toLocaleString()}`}
            className="w-full pl-8 pr-4 py-3 rounded-2xl bg-white/5 border border-white/10 focus:border-emerald-500/60 focus:bg-white/8 text-white text-base font-semibold placeholder-slate-600 outline-none transition-all"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-2xl bg-white/5 border border-white/8 text-slate-300 text-sm font-medium hover:bg-white/10 transition-colors">
            Cancel
          </button>
          <button
            disabled={!isValid}
            onClick={() => { if (isValid) onConfirm(paid) }}
            className="flex-1 py-3 rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <CheckCircle2 size={15} /> Confirm {isValid ? `${currency}${paid.toLocaleString()}` : ''}
          </button>
        </div>
      </div>
    </div>
  )
}

function getInitials(name = '') {
  return name.trim().split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?'
}

function getDueStatus(returnDate) {
  if (!returnDate) return null
  const today = toDateStr()
  if (returnDate < today) return { label: 'Overdue', color: 'text-red-400', bg: 'bg-red-500/15 border-red-500/30' }
  if (returnDate === today) return { label: 'Due today', color: 'text-amber-400', bg: 'bg-amber-500/15 border-amber-500/30' }
  const days = Math.round((new Date(returnDate) - new Date(today)) / 86400000)
  if (days <= 3) return { label: `Due in ${days}d`, color: 'text-yellow-400', bg: 'bg-yellow-500/15 border-yellow-500/30' }
  return { label: `Due in ${days}d`, color: 'text-slate-400', bg: 'bg-slate-700/40 border-slate-600/30' }
}

function TxForm({ type, onSave, onClose, currency }) {
  const [form, setForm] = useState({ type, amount: '', category: type === 'income' ? 'salary' : 'food', description: '', date: toDateStr(), paymentMethod: 'upi', notes: '' })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const cats = type === 'income' ? INCOME_CATEGORIES : FINANCE_CATEGORIES
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div><label className="text-xs text-slate-400 mb-1 block">Amount ({currency}) *</label><input type="number" min="0" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" value={form.amount} onChange={e => set('amount', e.target.value)} /></div>
        <div><label className="text-xs text-slate-400 mb-1 block">Date</label><input type="date" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" value={form.date} onChange={e => set('date', e.target.value)} /></div>
      </div>
      <div><label className="text-xs text-slate-400 mb-1 block">Category</label><select className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" value={form.category} onChange={e => set('category', e.target.value)}>{cats.map(c => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}</select></div>
      <div><label className="text-xs text-slate-400 mb-1 block">Description</label><input className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" placeholder="e.g. Lunch at restaurant" value={form.description} onChange={e => set('description', e.target.value)} /></div>
      {type === 'expense' && <div><label className="text-xs text-slate-400 mb-1 block">Payment Method</label><select className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" value={form.paymentMethod} onChange={e => set('paymentMethod', e.target.value)}>{PAYMENT_METHODS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></div>}
      <div className="flex gap-3">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300">Cancel</button>
        <button onClick={() => form.amount > 0 && onSave({ ...form, amount: Number(form.amount), id: nanoid() })} className={`flex-1 py-2.5 rounded-xl text-white font-semibold ${type === 'income' ? 'bg-green-600' : 'bg-red-600'}`}>Add {type === 'income' ? 'Income' : 'Expense'}</button>
      </div>
    </div>
  )
}

function LoanForm({ initial, onSave, onClose, currency }) {
  const [form, setForm] = useState({
    direction: initial?.direction || 'borrowed', person: initial?.person || '', amount: initial?.amount || '',
    givenDate: initial?.givenDate || toDateStr(), returnDate: initial?.returnDate || toDateStr(), returnTime: initial?.returnTime || '18:00',
    reminderEnabled: initial?.reminderEnabled ?? true, description: initial?.description || '', returned: initial?.returned ?? false,
    repaidAmount: initial?.repaidAmount || 0, repayments: initial?.repayments || []
  })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const [activePreset, setActivePreset] = useState(null)
  const [pressedPreset, setPressedPreset] = useState(null)
  const setDuePreset = (preset) => {
    const d = new Date(form.givenDate || toDateStr())
    if (preset === '1w') d.setDate(d.getDate() + 7)
    if (preset === '1m') d.setMonth(d.getMonth() + 1)
    if (preset === '3m') d.setMonth(d.getMonth() + 3)
    set('returnDate', toDateStr(d))
    setActivePreset(preset)
    setPressedPreset(preset)
    setTimeout(() => setPressedPreset(null), 300)
  }
  const amount = Number(form.amount) || 0, repaid = Number(form.repaidAmount) || 0, remaining = Math.max(0, amount - repaid)
  const save = () => onSave({ ...form, person: form.person.trim(), amount, repaidAmount: Math.min(repaid, amount), remainingAmount: remaining, id: initial?.id || nanoid(), returned: remaining <= 0 })
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 bg-slate-800 rounded-xl p-1">
        <button onClick={() => set('direction', 'borrowed')} className={`py-2 rounded-lg text-sm font-medium transition-all ${form.direction === 'borrowed' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'text-slate-400'}`}>↙ Borrowed</button>
        <button onClick={() => set('direction', 'lent')} className={`py-2 rounded-lg text-sm font-medium transition-all ${form.direction === 'lent' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'text-slate-400'}`}>↗ Lent</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="text-xs text-slate-400 mb-1 block">Person *</label><input value={form.person} onChange={e => set('person', e.target.value)} placeholder="Name" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" /></div>
        <div><label className="text-xs text-slate-400 mb-1 block">Amount ({currency}) *</label><input type="number" min="0" value={form.amount} onChange={e => set('amount', e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" /></div>
      </div>
      <div><label className="text-xs text-slate-400 mb-1 block">Given date</label><input type="date" value={form.givenDate} onChange={e => set('givenDate', e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" /></div>
      <div>
        <label className="text-xs text-slate-400 mb-2 block">Return period</label>
        <div className="grid grid-cols-4 gap-2 mb-2">
          {[['1w', '1W'], ['1m', '1M'], ['3m', '3M']].map(([id, label]) => (
            <button
              type="button"
              key={id}
              onClick={() => setDuePreset(id)}
              className={`py-2 rounded-lg text-xs font-bold border transition-all duration-200 select-none
                ${pressedPreset === id ? 'scale-90' : 'scale-100'}
                ${activePreset === id
                  ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/30'
                  : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-white hover:border-slate-600'
                }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => { setActivePreset('custom') }}
            className={`py-2 rounded-lg text-xs font-bold border transition-all duration-200 select-none
              ${activePreset === 'custom'
                ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/30'
                : 'border-violet-500/30 bg-violet-500/10 text-violet-300 hover:bg-violet-500/20'
              }`}
          >
            Custom
          </button>
        </div>
        <input type="date" value={form.returnDate} onChange={e => set('returnDate', e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" />
      </div>
      <div><label className="text-xs text-slate-400 mb-1 block">Reminder time</label><input type="time" value={form.returnTime} onChange={e => set('returnTime', e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" /></div>
      {initial?.id && (
        <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-3">
          <div className="flex justify-between text-xs"><span className="text-slate-400">Already repaid</span><span className="text-emerald-400 font-semibold">{currency}{repaid.toLocaleString()}</span></div>
          <div className="flex justify-between text-sm mt-1"><span className="text-slate-300">Remaining</span><span className="text-white font-bold">{currency}{remaining.toLocaleString()}</span></div>
        </div>
      )}
      <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700/40 cursor-pointer">
        <input type="checkbox" checked={form.reminderEnabled} onChange={e => set('reminderEnabled', e.target.checked)} />
        <span><span className="block text-sm text-white">🔔 Remind me on return date</span><span className="block text-xs text-slate-500">Push notification when the return time arrives.</span></span>
      </label>
      <input value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional note…" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white" />
      <div className="flex gap-3">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300">Cancel</button>
        <button disabled={!form.person.trim() || !amount || !form.returnDate} onClick={save} className="flex-1 py-2.5 rounded-xl bg-violet-600 text-white font-semibold disabled:opacity-40">Save {form.direction === 'borrowed' ? 'Borrow' : 'Lend'}</button>
      </div>
    </div>
  )
}

/* ── Premium LoanCard ── */
function LoanCard({ loan, currency, onEdit, onRepay, onDelete, onClick }) {
  const total = Number(loan.amount) || 0
  const repaid = Number(loan.repaidAmount) || 0
  const remaining = Math.max(0, Number(loan.remainingAmount ?? (total - repaid)))
  const pct = total > 0 ? Math.min(100, Math.round((repaid / total) * 100)) : 0
  const isBorrowed = loan.direction === 'borrowed'
  const dueStatus = getDueStatus(loan.returnDate)
  const initials = getInitials(loan.person)

  return (
    <div
      onClick={onClick}
      className={`relative rounded-2xl border bg-slate-900/60 cursor-pointer transition-all hover:shadow-lg hover:-translate-y-0.5 overflow-hidden
        ${isBorrowed ? 'border-amber-500/20 hover:border-amber-500/40 hover:shadow-amber-500/5' : 'border-emerald-500/20 hover:border-emerald-500/40 hover:shadow-emerald-500/5'}`}
    >
      {/* Left accent stripe */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${isBorrowed ? 'bg-gradient-to-b from-amber-400 to-amber-600' : 'bg-gradient-to-b from-emerald-400 to-emerald-600'}`} />

      <div className="pl-4 pr-3 pt-3.5 pb-3">
        {/* Top row: avatar + info + amount */}
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-bold
            ${isBorrowed ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
            {initials}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold text-white">{loan.person}</p>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border
                ${isBorrowed ? 'text-amber-400 bg-amber-500/10 border-amber-500/25' : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'}`}>
                {isBorrowed ? '↙ Borrowed' : '↗ Lent'}
              </span>
              {loan.reminderEnabled && <Bell size={11} className="text-violet-400" />}
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-xs text-slate-500 flex items-center gap-1"><CalendarDays size={10} />{loan.returnDate}</span>
              <span className="text-xs text-slate-500 flex items-center gap-1"><Clock size={10} />{formatTime12(loan.returnTime)}</span>
              {dueStatus && (
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${dueStatus.bg} ${dueStatus.color}`}>
                  {dueStatus.label}
                </span>
              )}
            </div>
          </div>

          <div className="text-right flex-shrink-0">
            <p className={`text-base font-bold ${isBorrowed ? 'text-amber-400' : 'text-emerald-400'}`}>
              {currency}{remaining.toLocaleString()}
            </p>
            <p className="text-[10px] text-slate-500">of {currency}{total.toLocaleString()}</p>
          </div>
        </div>

        {/* Repayment progress bar */}
        {total > 0 && (
          <div className="mt-3">
            <div className="flex justify-between text-[10px] text-slate-500 mb-1">
              <span>{pct}% repaid</span>
              <span>{currency}{repaid.toLocaleString()} paid</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div className={`h-full rounded-full transition-all ${isBorrowed ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {/* Action row */}
        <div className="flex gap-1.5 mt-3" onClick={e => e.stopPropagation()}>
          <button onClick={onRepay} className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 transition-colors">
            <CheckCircle2 size={12} /> Repaid
          </button>
          <button onClick={onEdit} className="flex items-center justify-center px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-violet-300 text-xs hover:bg-slate-700 transition-colors" title="Edit">
            <Pencil size={12} />
          </button>
          <button onClick={onDelete} className="flex items-center justify-center px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-500 text-xs hover:text-red-400 hover:border-red-500/30 transition-colors" title="Delete">
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Finance() {
  const { state, dispatch } = useApp()
  const [filter, setFilter] = useState('today')
  const [modal, setModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [loanModal, setLoanModal] = useState(null)
  const [loanDetail, setLoanDetail] = useState(null)
  const [repayTarget, setRepayTarget] = useState(null)

  const currency = state.settings?.currency || '₹'
  const today = toDateStr()

  const { startDate, endDate } = useMemo(() => {
    const end = today
    const start = filter === 'today' ? today : filter === 'week' ? startOfWeek() : filter === 'month' ? startOfMonth() : '2000-01-01'
    return { startDate: start, endDate: end }
  }, [filter, today])

  const totals = useMemo(() => getFinanceTotals(state.transactions, startDate, endDate), [state.transactions, startDate, endDate])
  const catBreakdown = useMemo(() => getExpensesByCategory(state.transactions, startDate, endDate), [state.transactions, startDate, endDate])
  const pieData = useMemo(() => FINANCE_CATEGORIES.filter(c => catBreakdown[c.id] > 0).map(c => ({ name: c.label, value: catBreakdown[c.id], color: c.color, icon: c.icon })).sort((a, b) => b.value - a.value), [catBreakdown])
  const filteredTx = useMemo(() => state.transactions.filter(t => t.date >= startDate && t.date <= endDate).sort((a, b) => b.date.localeCompare(a.date)), [state.transactions, startDate, endDate])

  const activeLoans = (state.loans || []).filter(l => !l.returned).sort((a, b) => (a.returnDate || '').localeCompare(b.returnDate || ''))
  const loanTotals = useMemo(() => activeLoans.reduce((acc, loan) => {
    const amount = Number(loan.remainingAmount ?? ((Number(loan.amount) || 0) - (Number(loan.repaidAmount) || 0)))
    if (loan.direction === 'borrowed') acc.borrowed += amount; else acc.lent += amount
    return acc
  }, { borrowed: 0, lent: 0 }), [activeLoans])
  const loanNet = loanTotals.lent - loanTotals.borrowed

  const handleSave = tx => { dispatch({ type: 'ADD_TRANSACTION', payload: tx }); setModal(null) }
  const getCatInfo = catId => [...FINANCE_CATEGORIES, ...INCOME_CATEGORIES].find(c => c.id === catId) || { icon: '💰', label: catId }

  const doRepay = (loan, paid) => {
    const remaining = Number(loan.remainingAmount ?? ((Number(loan.amount) || 0) - (Number(loan.repaidAmount) || 0)))
    const next = Math.max(0, remaining - paid)
    const repayment = { id: nanoid(), amount: paid, date: toDateStr(), time: new Date().toTimeString().slice(0, 5) }
    const updated = { ...loan, repaidAmount: Number(loan.repaidAmount || 0) + paid, remainingAmount: next, repayments: [...(loan.repayments || []), repayment], returned: next <= 0, returnedAt: next <= 0 ? new Date().toISOString() : loan.returnedAt }
    dispatch({ type: 'UPDATE_LOAN', payload: updated })
    if (loanDetail?.id === loan.id) setLoanDetail(next <= 0 ? null : updated)
    setRepayTarget(null)
  }

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl p-4 bg-green-900/30 border border-green-700/30"><div className="flex items-center gap-2 mb-1"><TrendingUp size={14} className="text-green-400" /><p className="text-xs text-green-300">Income</p></div><p className="text-2xl font-bold text-white">{currency}{totals.income.toLocaleString()}</p></div>
        <div className="rounded-2xl p-4 bg-red-900/30 border border-red-700/30"><div className="flex items-center gap-2 mb-1"><TrendingDown size={14} className="text-red-400" /><p className="text-xs text-red-300">Expenses</p></div><p className="text-2xl font-bold text-white">{currency}{totals.expenses.toLocaleString()}</p></div>
        <div className="rounded-2xl p-4 bg-slate-800/60 border border-slate-700/40"><p className="text-xs text-slate-400 mb-1">Savings</p><p className={`text-2xl font-bold ${totals.savings >= 0 ? 'text-green-400' : 'text-red-400'}`}>{currency}{Math.abs(totals.savings).toLocaleString()}</p></div>
        <div className="rounded-2xl p-4 bg-slate-800/60 border border-slate-700/40"><p className="text-xs text-slate-400 mb-1">Savings Rate</p><p className={`text-2xl font-bold ${totals.savingsRate >= 30 ? 'text-green-400' : totals.savingsRate > 0 ? 'text-yellow-400' : 'text-red-400'}`}>{totals.savingsRate}%</p></div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 bg-slate-800 rounded-xl p-1">{FILTERS.map(f => <button key={f.id} onClick={() => setFilter(f.id)} className={`flex-1 py-2 rounded-lg text-xs font-medium ${filter === f.id ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>{f.label}</button>)}</div>

      {/* Add buttons */}
      <div className="flex gap-3">
        <button onClick={() => setModal('income')} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-500 transition-colors"><Plus size={16} />Income</button>
        <button onClick={() => setModal('expense')} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-500 transition-colors"><Plus size={16} />Expense</button>
      </div>

      {/* ══ Borrow & Lend ══ */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold text-white">💰 Borrow &amp; Lend</h3>
            <p className="text-xs text-slate-500 mt-0.5">Track money you owe or are owed, with due-date reminders</p>
          </div>
          <button onClick={() => setLoanModal({})} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold hover:bg-violet-500 transition-colors">
            <Plus size={13} /> Add
          </button>
        </div>

        {/* Totals */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/20 text-center"><p className="text-[10px] text-amber-300 font-medium mb-1">↙ Borrowed</p><p className="text-base font-bold text-white">{currency}{loanTotals.borrowed.toLocaleString()}</p></div>
          <div className="rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/20 text-center"><p className="text-[10px] text-emerald-300 font-medium mb-1">↗ Lent</p><p className="text-base font-bold text-white">{currency}{loanTotals.lent.toLocaleString()}</p></div>
          <div className="rounded-xl p-3 bg-violet-500/10 border border-violet-500/20 text-center"><p className="text-[10px] text-violet-300 font-medium mb-1">Net</p><p className={`text-base font-bold ${loanNet >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{loanNet >= 0 ? '+' : '-'}{currency}{Math.abs(loanNet).toLocaleString()}</p></div>
        </div>

        {activeLoans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700/60 p-8 text-center bg-slate-900/20">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/10 flex items-center justify-center mx-auto mb-3">
              <ArrowUpRight size={22} className="text-violet-400" />
            </div>
            <p className="text-sm font-semibold text-white mb-1">No active records</p>
            <p className="text-xs text-slate-500 mb-4">Track money you borrowed or lent and get a reminder on the return date.</p>
            <button onClick={() => setLoanModal({})} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold"><Plus size={13} />Add First Record</button>
          </div>
        ) : (
          <div className="space-y-3">
            {activeLoans.map(loan => (
              <LoanCard
                key={loan.id}
                loan={loan}
                currency={currency}
                onClick={() => setLoanDetail(loan)}
                onEdit={() => setLoanModal(loan)}
                onRepay={() => setRepayTarget(loan)}
                onDelete={() => setDeleteTarget({ kind: 'loan', id: loan.id })}
              />
            ))}
          </div>
        )}
      </section>

      {/* Spending chart */}
      {pieData.length > 0 && (
        <div className="rounded-2xl p-5 bg-slate-800/60 border border-slate-700/40">
          <h3 className="text-sm font-semibold text-white mb-4">Spending by Category</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart><Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value">{pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}</Pie><Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }} formatter={v => [`${currency}${v.toLocaleString()}`, '']} /></PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-2 justify-center">{pieData.map(d => <div key={d.name} className="flex items-center gap-1 text-xs text-slate-400"><span className="w-2 h-2 rounded-full" style={{ background: d.color }} /><span>{d.icon} {d.name}</span></div>)}</div>
        </div>
      )}

      {/* Transactions */}
      <div>
        <h3 className="text-sm font-semibold text-white mb-3">Transactions · {FILTERS.find(f => f.id === filter)?.label}</h3>
        {filteredTx.length === 0 ? (
          <div className="text-center py-12 rounded-2xl bg-slate-800/40 border border-slate-700/40"><Wallet size={32} className="text-slate-600 mx-auto mb-3" /><p className="text-white font-semibold mb-1">No transactions</p><p className="text-slate-400 text-sm">Add your first income or expense</p></div>
        ) : (
          <div className="space-y-2">
            {filteredTx.map(tx => {
              const cat = getCatInfo(tx.category)
              return (
                <div key={tx.id} className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/40">
                  <div className="w-9 h-9 rounded-lg bg-slate-700 flex items-center justify-center text-base flex-shrink-0">{cat.icon}</div>
                  <div className="flex-1 min-w-0"><p className="text-sm font-medium text-white truncate">{tx.description || cat.label}</p><p className="text-xs text-slate-500">{tx.date} · {tx.paymentMethod || ''}</p></div>
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-bold ${tx.type === 'income' ? 'text-green-400' : 'text-red-400'}`}>{tx.type === 'income' ? '+' : '-'}{currency}{tx.amount.toLocaleString()}</span>
                    <button onClick={() => setDeleteTarget({ kind: 'tx', id: tx.id })} className="p-1 text-slate-500 hover:text-red-400"><Trash2 size={13} /></button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      {modal && <Modal isOpen={!!modal} onClose={() => setModal(null)} title={modal === 'income' ? 'Add Income' : 'Add Expense'} size="md"><TxForm type={modal} onSave={handleSave} onClose={() => setModal(null)} currency={currency} /></Modal>}

      {/* Loan detail */}
      <Modal isOpen={!!loanDetail} onClose={() => setLoanDetail(null)} title="Borrow / Lend Details" size="md">
        {loanDetail && (() => {
          const total = Number(loanDetail.amount) || 0
          const paid = Number(loanDetail.repaidAmount) || 0
          const remaining = Math.max(0, total - paid)
          const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0
          const isBorrowed = loanDetail.direction === 'borrowed'
          const dueStatus = getDueStatus(loanDetail.returnDate)
          return (
            <div className="space-y-4">
              <div className={`rounded-2xl p-4 border ${isBorrowed ? 'bg-amber-500/5 border-amber-500/20' : 'bg-emerald-500/5 border-emerald-500/20'}`}>
                <div className="flex items-center gap-3">
                  <div className={`h-12 w-12 rounded-xl flex items-center justify-center text-lg font-bold ${isBorrowed ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>{getInitials(loanDetail.person)}</div>
                  <div><p className="text-base font-semibold text-white">{loanDetail.direction === 'borrowed' ? 'Borrowed from' : 'Lent to'} {loanDetail.person}</p><p className="text-xs text-slate-400">{loanDetail.direction === 'borrowed' ? 'You need to return this money' : 'You are waiting to receive this money'}</p></div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-900/60 border border-white/5 p-3"><p className="text-[11px] text-slate-500">Total</p><p className="mt-1 font-bold text-white">{currency}{total.toLocaleString()}</p></div>
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/15 p-3"><p className="text-[11px] text-emerald-300">Paid</p><p className="mt-1 font-bold text-emerald-300">{currency}{paid.toLocaleString()}</p></div>
                <div className="rounded-xl bg-violet-500/10 border border-violet-500/15 p-3"><p className="text-[11px] text-violet-300">Remaining</p><p className="mt-1 font-bold text-violet-300">{currency}{remaining.toLocaleString()}</p></div>
              </div>
              {total > 0 && (
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1.5"><span>Repayment progress</span><span>{pct}%</span></div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className={`h-full rounded-full ${isBorrowed ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} /></div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-900/50 p-3"><p className="text-xs text-slate-500 flex items-center gap-1"><CalendarDays size={12} /> Given</p><p className="mt-1 text-white">{loanDetail.givenDate || '—'}</p></div>
                <div className="rounded-xl bg-slate-900/50 p-3"><p className="text-xs text-slate-500 flex items-center gap-1"><Clock size={12} /> Return</p><p className="mt-1 text-white">{loanDetail.returnDate || '—'} · {formatTime12(loanDetail.returnTime)}</p>{dueStatus && <span className={`text-[10px] font-semibold mt-1 block ${dueStatus.color}`}>{dueStatus.label}</span>}</div>
              </div>
              {loanDetail.description && <div className="rounded-xl bg-slate-900/50 p-3"><p className="text-xs text-slate-500 mb-1">Note</p><p className="text-sm text-white">{loanDetail.description}</p></div>}
              <div>
                <p className="text-xs font-semibold text-slate-300 mb-2">Payment history</p>
                {(loanDetail.repayments || []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700 p-3 text-xs text-slate-500">No payments recorded yet.</div>
                ) : (
                  <div className="space-y-2">{(loanDetail.repayments || []).slice().reverse().map(r => <div key={r.id || `${r.date}-${r.amount}`} className="flex items-center justify-between rounded-xl bg-slate-900/60 border border-white/5 p-3"><span className="text-xs text-slate-400">{r.date}{r.time ? ` · ${formatTime12(r.time)}` : ''}</span><span className="text-sm font-semibold text-emerald-400">{currency}{Number(r.amount || 0).toLocaleString()}</span></div>)}</div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setRepayTarget(loanDetail)} className="py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-emerald-500 transition-colors"><CheckCircle2 size={15} />Record Repayment</button>
                <button onClick={() => { setLoanModal(loanDetail); setLoanDetail(null) }} className="py-2.5 rounded-xl bg-violet-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-violet-500 transition-colors"><Pencil size={15} />Edit</button>
              </div>
              <button onClick={() => setLoanDetail(null)} className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm hover:bg-slate-700 transition-colors">Close</button>
            </div>
          )
        })()}
      </Modal>

      <Modal isOpen={!!loanModal} onClose={() => setLoanModal(null)} title={loanModal?.id ? 'Edit Borrow / Lend' : 'Add Borrow / Lend'} size="md">
        <LoanForm initial={loanModal?.id ? loanModal : null} onClose={() => setLoanModal(null)} currency={currency} onSave={data => { dispatch({ type: loanModal?.id ? 'UPDATE_LOAN' : 'ADD_LOAN', payload: data }); setLoanModal(null) }} />
      </Modal>

      {repayTarget && (
        <RepayModal
          loan={repayTarget}
          currency={currency}
          onConfirm={paid => doRepay(repayTarget, paid)}
          onClose={() => setRepayTarget(null)}
        />
      )}

      <ConfirmModal isOpen={!!deleteTarget} title="Delete record" message="This record will be permanently removed." confirmText="Delete" onConfirm={() => { dispatch({ type: deleteTarget?.kind === 'loan' ? 'DELETE_LOAN' : 'DELETE_TRANSACTION', payload: deleteTarget?.id }); setDeleteTarget(null) }} onClose={() => setDeleteTarget(null)} />
    </div>
  )
}
