import React, { useMemo, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppContext } from '../AppContext';
import { ArrowLeft, Download, TrendingUp, DollarSign, PieChart, Activity } from 'lucide-react';

function calcXirr(cashFlows, guess = 0.1) {
  if (!cashFlows || cashFlows.length < 2) return 0;
  const hasPositive = cashFlows.some(c => c.amount > 0);
  const hasNegative = cashFlows.some(c => c.amount < 0);
  if (!hasPositive || !hasNegative) return 0;

  const DAYS_IN_YEAR = 365;
  const t0 = cashFlows[0].when;
  const years = cashFlows.map(c => (c.when - t0) / (DAYS_IN_YEAR * 86400 * 1000));

  const f  = (r) => cashFlows.reduce((s, c, i) => s + c.amount / Math.pow(1 + r, years[i]), 0);
  const df = (r) => cashFlows.reduce((s, c, i) => s - years[i] * c.amount / Math.pow(1 + r, years[i] + 1), 0);

  let rate = guess;
  for (let i = 0; i < 100; i++) {
    const fv = f(rate);
    const dfv = df(rate);
    if (Math.abs(dfv) < 1e-12) break;
    const newRate = rate - fv / dfv;
    if (Math.abs(newRate - rate) < 1e-7) return newRate;
    rate = newRate;
  }
  return rate;
}

const formatCurrency = (val) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val || 0);

// holdingsRows and txnRows are plain arrays from the BE (same shape as Cube.js resultSet.tablePivot())
const processDashboardData = (holdingsRows, txnRows) => {
  if (!holdingsRows || !txnRows) return { holdingsData: [], transactionsData: [], stats: {} };

  const txns = txnRows.map(t => ({
    date:   new Date(t.date),
    type:   t.type,
    quantity: parseFloat(t.quantity),
    price:    parseFloat(t.price),
    symbol:   t.symbol,
    amount:   parseFloat(t.quantity) * parseFloat(t.price),
  }));

  const holds = holdingsRows.map(h => {
    const investedValue = parseFloat(h.totalValue || 0);
    const currentMarketValue = investedValue * 1.15;
    return {
      symbol:   h.symbol,
      name:     h.name,
      avgCost:  parseFloat(h.avgCost),
      quantity: parseFloat(h.quantity),
      investedValue,
      currentMarketValue,
      profitLoss: currentMarketValue - investedValue,
    };
  });

  const totalInvested = holds.reduce((s, h) => s + h.investedValue, 0);
  const totalMarketValue = holds.reduce((s, h) => s + h.currentMarketValue, 0);
  const totalProfitLoss = totalMarketValue - totalInvested;

  let overallXirr = 0;
  try {
    const cashFlows = txns.map(t => ({ amount: t.type === 'Buy' ? -t.amount : t.amount, when: t.date }));
    if (totalMarketValue > 0) cashFlows.push({ amount: totalMarketValue, when: new Date() });
    overallXirr = cashFlows.length > 1 ? calcXirr(cashFlows) : 0;
  } catch (e) {
    console.error('XIRR calculation failed', e);
  }

  holds.forEach(h => {
    try {
      const cf = txns
        .filter(t => t.symbol === h.symbol)
        .map(t => ({ amount: t.type === 'Buy' ? -t.amount : t.amount, when: t.date }));
      if (h.currentMarketValue > 0) cf.push({ amount: h.currentMarketValue, when: new Date() });
      h.xirr = cf.length > 1 ? calcXirr(cf) : 0;
    } catch { h.xirr = 0; }
  });

  return { holdingsData: holds, transactionsData: txns, stats: { totalInvested, totalMarketValue, totalProfitLoss, overallXirr } };
};

export default function ClientDashboard() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  const { token, serverUrl } = useAppContext();
  const [isExporting, setIsExporting] = useState(false);

  const [holdingsRows, setHoldingsRows] = useState(null);
  const [txnRows, setTxnRows] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [hRes, tRes] = await Promise.all([
          fetch(`${serverUrl}/api/client/${clientId}/holdings`,    { headers }),
          fetch(`${serverUrl}/api/client/${clientId}/transactions`, { headers }),
        ]);
        if (!hRes.ok || !tRes.ok) throw new Error('Failed to fetch client data');
        const [h, t] = await Promise.all([hRes.json(), tRes.json()]);
        if (!cancelled) { setHoldingsRows(h); setTxnRows(t); }
      } catch (e) {
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [clientId, serverUrl, token]);

  const { holdingsData, transactionsData, stats } = useMemo(
    () => processDashboardData(holdingsRows, txnRows),
    [holdingsRows, txnRows]
  );

  const downloadCSV = (filename, csvContent) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Re-fetches fresh data from BE for exports (same endpoints, no cache)
  const fetchFresh = async () => {
    const headers = { Authorization: `Bearer ${token}` };
    const [hRes, tRes] = await Promise.all([
      fetch(`${serverUrl}/api/client/${clientId}/holdings`,    { headers }),
      fetch(`${serverUrl}/api/client/${clientId}/transactions`, { headers }),
    ]);
    return processDashboardData(await hRes.json(), await tRes.json());
  };

  const exportSummary = async () => {
    setIsExporting(true);
    try {
      const { stats } = await fetchFresh();
      downloadCSV(`client_${clientId}_summary.csv`,
        `Metric,Value\nTotal Invested,${stats.totalInvested}\nCurrent Value,${stats.totalMarketValue}\nTotal Profit/Loss,${stats.totalProfitLoss}\nOverall XIRR,${(stats.overallXirr * 100).toFixed(2)}%`
      );
    } catch { alert('Export failed.'); }
    finally { setIsExporting(false); }
  };

  const exportHoldings = async () => {
    setIsExporting(true);
    try {
      const { holdingsData } = await fetchFresh();
      const header = 'Instrument,Symbol,Quantity,Avg Cost,Invested Value,Current Value,Profit/Loss,XIRR\n';
      const content = holdingsData.map(h =>
        `"${h.name}",${h.symbol},${h.quantity},${h.avgCost},${h.investedValue},${h.currentMarketValue},${h.profitLoss},${(h.xirr * 100).toFixed(2)}%`
      ).join('\n');
      downloadCSV(`client_${clientId}_holdings.csv`, header + content);
    } catch { alert('Export failed.'); }
    finally { setIsExporting(false); }
  };

  const exportTransactions = async () => {
    setIsExporting(true);
    try {
      const { transactionsData } = await fetchFresh();
      const header = 'Date,Symbol,Type,Quantity,Price,Amount\n';
      const content = transactionsData.map(t =>
        `${t.date.toISOString().split('T')[0]},${t.symbol},${t.type},${t.quantity},${t.price},${t.amount}`
      ).join('\n');
      downloadCSV(`client_${clientId}_transactions.csv`, header + content);
    } catch { alert('Export failed.'); }
    finally { setIsExporting(false); }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 rounded-lg">
        Error loading dashboard: {error.message}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate('/dashboard')} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-3xl font-bold tracking-tight text-white">Client Portfolio</h1>
        </div>
        <div className="flex space-x-3 overflow-x-auto pb-2 md:pb-0">
          <ExportButton label="Summary"      onClick={exportSummary}      disabled={isExporting} />
          <ExportButton label="Holdings"     onClick={exportHoldings}     disabled={isExporting} />
          <ExportButton label="Transactions" onClick={exportTransactions}  disabled={isExporting} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Invested"   value={formatCurrency(stats.totalInvested)}   icon={<DollarSign size={20} className="text-indigo-400" />} />
        <StatCard title="Current Value"    value={formatCurrency(stats.totalMarketValue)} icon={<PieChart   size={20} className="text-purple-400" />} />
        <StatCard title="Total Profit/Loss" value={formatCurrency(stats.totalProfitLoss)} icon={<TrendingUp size={20} className={stats.totalProfitLoss >= 0 ? 'text-emerald-400' : 'text-red-400'} />} />
        <StatCard title="Overall XIRR"     value={(stats.overallXirr * 100).toFixed(2) + '%'} icon={<Activity size={20} className={stats.overallXirr >= 0 ? 'text-emerald-400' : 'text-red-400'} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col max-h-96">
          <div className="p-4 border-b border-slate-800 sticky top-0 bg-slate-900">
            <h2 className="text-lg font-semibold text-white">Current Holdings</h2>
          </div>
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/50 text-slate-400 text-xs uppercase tracking-wider">
                  <th className="p-4 font-medium">Instrument</th>
                  <th className="p-4 font-medium text-right">Qty</th>
                  <th className="p-4 font-medium text-right">Invested</th>
                  <th className="p-4 font-medium text-right">Value</th>
                  <th className="p-4 font-medium text-right">XIRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {holdingsData.map((h, i) => (
                  <tr key={i} className="hover:bg-slate-800/50 transition-colors">
                    <td className="p-4">
                      <div className="font-medium text-white">{h.symbol}</div>
                      <div className="text-xs text-slate-500 truncate w-32">{h.name}</div>
                    </td>
                    <td className="p-4 text-right text-slate-300">{h.quantity}</td>
                    <td className="p-4 text-right text-slate-300">{formatCurrency(h.investedValue)}</td>
                    <td className="p-4 text-right text-white font-medium">{formatCurrency(h.currentMarketValue)}</td>
                    <td className={`p-4 text-right font-medium ${h.xirr >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {(h.xirr * 100).toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col max-h-96">
          <div className="p-4 border-b border-slate-800 sticky top-0 bg-slate-900">
            <h2 className="text-lg font-semibold text-white">Recent Transactions</h2>
          </div>
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/50 text-slate-400 text-xs uppercase tracking-wider">
                  <th className="p-4 font-medium">Date</th>
                  <th className="p-4 font-medium">Symbol</th>
                  <th className="p-4 font-medium">Type</th>
                  <th className="p-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {transactionsData.map((t, i) => (
                  <tr key={i} className="hover:bg-slate-800/50 transition-colors">
                    <td className="p-4 text-slate-400">{t.date.toLocaleDateString()}</td>
                    <td className="p-4 font-medium text-white">{t.symbol}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 text-xs rounded-md font-medium ${
                        t.type === 'Buy' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                      }`}>{t.type}</span>
                    </td>
                    <td className="p-4 text-right text-slate-300">{formatCurrency(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-slate-400">{title}</h3>
        <div className="p-2 bg-slate-800 rounded-lg">{icon}</div>
      </div>
      <h2 className="text-2xl font-bold text-white">{value}</h2>
    </div>
  );
}

function ExportButton({ label, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors border whitespace-nowrap ${
        disabled
          ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
          : 'bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 border-blue-500/20 hover:border-blue-500/40'
      }`}
    >
      <Download size={14} className="mr-2" />
      {disabled ? 'Exporting...' : `Export ${label}`}
    </button>
  );
}
