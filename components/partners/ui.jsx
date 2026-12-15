'use client';

// Piezas de interfaz compartidas por el panel del partner y el de Super Admin (Reserva360 Partners)
export const eur = (c) => `${(Number(c || 0) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
export const fdate = (d) => (d ? new Date(d).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

export async function api(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store' });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Error'), { data: d, status: r.status });
  return d;
}

const STATUS = {
  pending: ['Pendiente', 'bg-amber-100 text-amber-800'], info_requested: ['Info solicitada', 'bg-sky-100 text-sky-800'],
  approved: ['Aprobado', 'bg-emerald-100 text-emerald-800'], rejected: ['Rechazado', 'bg-rose-100 text-rose-800'],
  suspended: ['Suspendido', 'bg-orange-100 text-orange-800'], blocked: ['Bloqueado', 'bg-slate-800 text-white'],
  paid: ['Pagado', 'bg-indigo-100 text-indigo-800'], reversed: ['Revertido', 'bg-slate-200 text-slate-700'],
  requested: ['Solicitado', 'bg-amber-100 text-amber-800'], cancelled: ['Cancelado', 'bg-slate-200 text-slate-700'],
  registered: ['Registrado', 'bg-slate-100 text-slate-700'], active: ['Activo', 'bg-emerald-100 text-emerald-800'],
  completed: ['12 meses completados', 'bg-indigo-100 text-indigo-800'], trialing: ['Activo', 'bg-emerald-100 text-emerald-800'],
  past_due: ['Pago pendiente', 'bg-amber-100 text-amber-800'], canceled: ['Cancelada', 'bg-slate-200 text-slate-700'],
};
export function StatusBadge({ s }) {
  const [label, cls] = STATUS[s] || [s || '—', 'bg-slate-100 text-slate-700'];
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}

export function StatCard({ label, value, hint, onClick, icon: Icon, testid }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid}
      className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md disabled:cursor-default"
      disabled={!onClick}>
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
        <span>{label}</span>{Icon && <Icon className="h-4 w-4 text-indigo-500" aria-hidden="true" />}
      </div>
      <div className="mt-2 text-2xl font-bold text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </button>
  );
}

export function Table({ cols, rows, empty = 'Sin datos todavía', testid }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white" data-testid={testid}>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>{cols.map((c) => <th key={c.k} className="px-3 py-2 font-medium">{c.t}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.length === 0 && <tr><td colSpan={cols.length} className="px-3 py-8 text-center text-slate-500">{empty}</td></tr>}
          {rows.map((r, i) => (
            <tr key={r.id || i} className="hover:bg-slate-50">
              {cols.map((c) => <td key={c.k} className="px-3 py-2 align-top text-slate-700">{c.r ? c.r(r) : r[c.k]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Field({ label, children, error, hint }) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}
    </label>
  );
}
export const inputCls = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200';

export function Filters({ status, setStatus, statuses, from, setFrom, to, setTo }) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      {statuses && (
        <select className={`${inputCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          <option value="">Todos los estados</option>
          {statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
      <input type="date" className={`${inputCls} w-auto`} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Desde" />
      <input type="date" className={`${inputCls} w-auto`} value={to} onChange={(e) => setTo(e.target.value)} aria-label="Hasta" />
    </div>
  );
}
