import React, { useState, useEffect } from 'react';
import { 
  X, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Calendar, 
  Tag, 
  Wallet, 
  CreditCard, 
  FileText, 
  CheckCircle2, 
  Clock 
} from 'lucide-react';
import { Transaction, Category, Account, TransactionType, TransactionStatus, PaymentMethod } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { CategorySelect } from './CategorySelect';
import { generateId, formatMonthYear } from '../utils/formatters';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Transaction) => void;
  categories: Category[];
  accounts: Account[];
  editingTransaction?: Transaction | null;
  initialType?: TransactionType;
  currentMonth: string;
  onAddCategory: (category: Category) => Promise<Category> | void;
  onDeleteCategory: (categoryId: string) => Promise<void> | void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  categories,
  accounts,
  editingTransaction,
  initialType = 'expense',
  currentMonth,
  onAddCategory,
  onDeleteCategory,
}) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pix');
  const [status, setStatus] = useState<TransactionStatus>('paid');
  const [notes, setNotes] = useState('');
  const [cycleMonth, setCycleMonth] = useState<string>(currentMonth);
  const [affectsBalance, setAffectsBalance] = useState<boolean>(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset or fill form when opening
  useEffect(() => {
    setIsSubmitting(false);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setDescription(editingTransaction.description);
      setAmount(editingTransaction.amount.toString());
      setCategoryId(editingTransaction.category);
      setAccountId(editingTransaction.accountId);
      setDate(editingTransaction.date);
      setPaymentMethod(editingTransaction.paymentMethod);
      setStatus(editingTransaction.status);
      setNotes(editingTransaction.notes || '');
      setCycleMonth(editingTransaction.cycleMonth || editingTransaction.date?.substring(0, 7) || currentMonth);
      setAffectsBalance(editingTransaction.affectsBalance !== false);
      setErrors({});
    } else {
      setType(initialType);
      setDescription('');
      setAmount('');
      
      // Select first category of this type
      const defaultCat = categories.find(c => c.type === initialType || c.type === 'both');
      setCategoryId(defaultCat ? defaultCat.id : categories[0]?.id || '');
      
      const preferredAccount = 
        accounts.find(a => a.isMain) ||
        accounts.find(a => (a.name && a.name.toLowerCase().includes('picpay')) || (a.institution && a.institution.toLowerCase().includes('picpay'))) ||
        accounts.find(a => a.type === 'checking') ||
        accounts[0];
      setAccountId(preferredAccount?.id || '');
      
      // Data padrão: se o usuário está visualizando um mês diferente do mês do calendário real,
      // a data padrão DEVE pertencer ao mês ativo (currentMonth) para que a receita/despesa não vá para outro mês!
      const now = new Date();
      const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      let defaultDate: string;
      if (currentMonth === currentYearMonth) {
        defaultDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      } else {
        // Ex: visualizando Outubro/2026 enquanto hoje é Novembro/2026:
        if (initialType === 'income') {
          // Para receita: 5º dia útil / pagamento de salário em Outubro
          defaultDate = `${currentMonth}-05`;
        } else {
          // Para despesa: dia equivalente ou dia 10 de Outubro
          const [y, m] = currentMonth.split('-');
          const daysInMonth = new Date(parseInt(y, 10), parseInt(m, 10), 0).getDate();
          const dayNum = Math.min(now.getDate(), daysInMonth);
          defaultDate = `${currentMonth}-${String(dayNum).padStart(2, '0')}`;
        }
      }

      setDate(defaultDate);
      setCycleMonth(currentMonth);
      setPaymentMethod('Pix');
      setStatus('paid');
      setNotes('');
      setAffectsBalance(true);
      setErrors({});
    }
  }, [isOpen, editingTransaction, initialType, currentMonth, categories, accounts]);

  // Fechar com tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Filtrar categorias aplicáveis
  const filteredCategories = categories.filter(
    c => c.type === type || c.type === 'both'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    const numAmount = parseFloat(amount.replace(',', '.'));
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      newErrors.amount = 'Informe um valor válido maior que zero';
    }

    if (!description.trim()) {
      newErrors.description = 'Informe a descrição do lançamento';
    }

    if (!categoryId) {
      newErrors.categoryId = 'Selecione uma categoria';
    }

    if (!date) {
      newErrors.date = 'Informe a data';
    }

    if (isSubmitting) return;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);

    const transactionData: Transaction = {
      id: editingTransaction ? editingTransaction.id : `tx-${generateId()}`,
      description: description.trim(),
      amount: numAmount,
      type,
      category: categoryId,
      date,
      status,
      accountId: accountId || accounts[0]?.id || 'acc-nubank',
      paymentMethod,
      notes: notes.trim() || undefined,
      createdAt: editingTransaction ? editingTransaction.createdAt : new Date().toISOString(),
      cycleMonth: cycleMonth || currentMonth,
      affectsBalance: type === 'expense' ? affectsBalance : true,
    };

    onSave(transactionData);
    onClose();
    setTimeout(() => setIsSubmitting(false), 400);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={e => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div 
        id="transaction-modal"
        className="bg-zinc-900 rounded-2xl w-full max-w-md max-h-[88vh] flex flex-col shadow-2xl border border-zinc-800 overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header do Modal (sempre visível) */}
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between shrink-0 bg-zinc-900">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white ${
              type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'
            }`}>
              {type === 'income' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
            </div>
            <h3 className="text-sm font-bold text-white">
              {editingTransaction ? 'Editar Lançamento' : 'Novo Lançamento'}
            </h3>
          </div>
          <button
            type="button"
            id="close-modal-btn"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Corpo com rolagem interna para caber confortavelmente em telas de notebook */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {/* Alternador de Tipo (Receita / Despesa) */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-800/80 rounded-xl border border-zinc-700/80">
              <button
                type="button"
                id="type-expense-btn"
                onClick={() => {
                  setType('expense');
                  const cat = categories.find(c => c.type === 'expense');
                  if (cat) setCategoryId(cat.id);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  type === 'expense'
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-xs'
                    : 'text-zinc-400 hover:text-white border border-transparent'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>Despesa</span>
              </button>
              <button
                type="button"
                id="type-income-btn"
                onClick={() => {
                  setType('income');
                  const cat = categories.find(c => c.type === 'income');
                  if (cat) setCategoryId(cat.id);
                  if (!date || !date.startsWith(currentMonth)) {
                    setDate(`${currentMonth}-05`);
                  }
                  setCycleMonth(currentMonth);
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  type === 'income'
                    ? 'bg-lime-400/20 text-lime-400 border border-lime-400/40 shadow-xs'
                    : 'text-zinc-400 hover:text-white border border-transparent'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Receita</span>
              </button>
            </div>

            {/* Valor e Data lado a lado */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide">
                  Valor (R$) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-zinc-500 text-sm">
                    R$
                  </span>
                  <input
                    id="transaction-amount-input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0,00"
                    value={amount}
                    onChange={e => {
                      setAmount(e.target.value);
                      if (errors.amount) setErrors(prev => ({ ...prev, amount: '' }));
                    }}
                    className={`w-full pl-9 pr-3 py-2 bg-zinc-800/90 border rounded-xl text-base font-bold text-white focus:outline-hidden focus:ring-2 focus:ring-lime-400/20 focus:border-lime-400 transition-all ${
                      errors.amount ? 'border-rose-500 bg-rose-950/30' : 'border-zinc-700'
                    }`}
                    autoFocus
                  />
                </div>
                {errors.amount && <p className="text-rose-400 text-[11px] mt-0.5">{errors.amount}</p>}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-zinc-400" />
                  <span>Data *</span>
                </label>
                <input
                  id="transaction-date-input"
                  type="date"
                  value={date}
                  onChange={e => {
                    const newDate = e.target.value;
                    setDate(newDate);
                    if (errors.date) setErrors(prev => ({ ...prev, date: '' }));
                    if (newDate) {
                      const dateMonth = newDate.substring(0, 7);
                      if (dateMonth === currentMonth) {
                        setCycleMonth(currentMonth);
                      }
                    }
                  }}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-xs font-medium text-white focus:outline-hidden focus:ring-2 focus:ring-lime-400/20 focus:border-lime-400 cursor-pointer h-[42px]"
                />
                {errors.date && <p className="text-rose-400 text-[11px] mt-0.5">{errors.date}</p>}
              </div>
            </div>

            {/* Descrição */}
            <div>
              <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide">
                Descrição *
              </label>
              <input
                id="transaction-description-input"
                type="text"
                placeholder="Ex: Supermercado, Salário, Conta de Luz..."
                value={description}
                onChange={e => {
                  setDescription(e.target.value);
                  if (errors.description) setErrors(prev => ({ ...prev, description: '' }));
                }}
                className={`w-full px-3 py-2 bg-zinc-800/90 border rounded-xl text-xs font-medium text-white placeholder-zinc-500 focus:outline-hidden focus:ring-2 focus:ring-lime-400/20 focus:border-lime-400 transition-all ${
                  errors.description ? 'border-rose-500 bg-rose-950/30' : 'border-zinc-700'
                }`}
              />
              {errors.description && <p className="text-rose-400 text-[11px] mt-0.5">{errors.description}</p>}
            </div>

            {/* Categoria e Conta/Carteira em 2 colunas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Tag className="w-3 h-3 text-zinc-400" />
                    <span>Categoria *</span>
                  </span>
                  <span className="text-[10px] text-zinc-400 font-normal">
                    Criar / Apagar
                  </span>
                </label>
                <CategorySelect
                  categories={categories}
                  selectedCategoryId={categoryId}
                  onSelectCategory={id => {
                    setCategoryId(id);
                    if (errors.categoryId) setErrors(prev => ({ ...prev, categoryId: '' }));
                  }}
                  transactionType={type}
                  onAddCategory={onAddCategory}
                  onDeleteCategory={onDeleteCategory}
                  error={errors.categoryId}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide flex items-center gap-1">
                  <Wallet className="w-3 h-3 text-zinc-400" />
                  <span>Conta / Carteira</span>
                </label>
                <select
                  id="transaction-account-select"
                  value={accountId}
                  onChange={e => setAccountId(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-xs font-medium text-white focus:outline-hidden focus:ring-2 focus:ring-lime-400/20 focus:border-lime-400 cursor-pointer h-[38px]"
                >
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.institution})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Ciclo Financeiro / Mês de Referência */}
            <div className="bg-zinc-850/80 border border-zinc-750/70 rounded-xl p-2.5 text-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-zinc-300 text-[11px] flex items-center gap-1">
                  <Calendar className={`w-3 h-3 ${type === 'income' ? 'text-emerald-400' : 'text-lime-400'}`} />
                  <span>{type === 'income' ? 'Mês da Receita' : 'Ciclo Salarial'}</span>
                </span>
                <span className="text-[10px] text-zinc-400">
                  {type === 'income' ? 'Contabilizar em qual mês?' : 'Qual salário paga?'}
                </span>
              </div>
              <select
                id="transaction-cycle-month-select"
                value={cycleMonth}
                onChange={e => setCycleMonth(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-semibold text-white focus:outline-hidden focus:ring-2 focus:ring-lime-400/20 focus:border-lime-400 cursor-pointer"
              >
                <option value={currentMonth}>
                  {type === 'income'
                    ? `Receita de ${formatMonthYear(currentMonth)} (Mês Ativo)`
                    : `Ciclo de ${formatMonthYear(currentMonth)} (Salário de ${formatMonthYear(currentMonth)})`}
                </option>
                {date && date.substring(0, 7) !== currentMonth && (
                  <option value={date.substring(0, 7)}>
                    {type === 'income'
                      ? `Receita de ${formatMonthYear(date.substring(0, 7))}`
                      : `Ciclo de ${formatMonthYear(date.substring(0, 7))} (Salário de ${formatMonthYear(date.substring(0, 7))})`}
                  </option>
                )}
              </select>
            </div>

            {/* Método de Pagamento e Status em 2 colunas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide flex items-center gap-1">
                  <CreditCard className="w-3 h-3 text-zinc-400" />
                  <span>Pagamento</span>
                </label>
                <select
                  id="transaction-payment-method-select"
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-xs font-medium text-white focus:outline-hidden focus:ring-2 focus:ring-lime-400/20 focus:border-lime-400 cursor-pointer"
                >
                  <option value="Pix">Pix</option>
                  <option value="Cartão">Cartão</option>
                  <option value="Boleto">Boleto</option>
                  <option value="Transferência">Transferência</option>
                  <option value="Dinheiro">Dinheiro</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide">
                  Status
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    id="status-paid-btn"
                    onClick={() => setStatus('paid')}
                    className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer ${
                      status === 'paid'
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-750'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">{type === 'income' ? 'Recebido' : 'Pago'}</span>
                  </button>
                  <button
                    type="button"
                    id="status-pending-btn"
                    onClick={() => setStatus('pending')}
                    className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer ${
                      status === 'pending'
                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-750'
                    }`}
                  >
                    <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">Pendente</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Opção para despesas apenas de controle (ex: faculdade ou desconto em folha) */}
            {type === 'expense' && (
              <label className="p-2.5 bg-zinc-800/60 rounded-xl border border-zinc-700/70 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <span className="text-[11px] font-semibold text-zinc-200 block">
                    Debitar do Saldo Disponível da Conta?
                  </span>
                  <span className="text-[10px] text-zinc-400 block leading-snug">
                    Desmarque se já foi descontado em folha ou for apenas para controle.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={affectsBalance}
                  onChange={e => setAffectsBalance(e.target.checked)}
                  className="w-4 h-4 accent-lime-400 rounded-sm cursor-pointer shrink-0"
                />
              </label>
            )}

            {/* Observações / Notas */}
            <div>
              <label className="block text-[11px] font-semibold text-zinc-300 mb-1 uppercase tracking-wide flex items-center gap-1">
                <FileText className="w-3 h-3 text-zinc-400" />
                <span>Observações (Opcional)</span>
              </label>
              <input
                id="transaction-notes-input"
                type="text"
                placeholder="Ex: Parcela 1 de 3, reembolsável..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-xs font-medium text-white placeholder-zinc-500 focus:outline-hidden focus:ring-2 focus:ring-lime-400/20 focus:border-lime-400"
              />
            </div>
          </div>

          {/* Footer Ações (sempre visível e clicável) */}
          <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-900 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              id="cancel-modal-btn"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-zinc-700 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              id="save-transaction-btn"
              disabled={isSubmitting}
              className={`px-5 py-2 rounded-xl text-xs font-bold text-zinc-950 transition-all cursor-pointer active:scale-98 ${
                isSubmitting ? 'bg-zinc-600 opacity-60 cursor-not-allowed' : 'bg-lime-400 hover:bg-lime-300 shadow-md shadow-lime-400/20'
              }`}
            >
              {isSubmitting ? 'Salvando...' : (editingTransaction ? 'Atualizar Transação' : 'Salvar Transação')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
