import React, { useMemo } from 'react';
import { useCubeQuery } from '@cubejs-client/react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../AppContext';
import { Users, DollarSign, ArrowUpRight, TrendingUp, PieChart } from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell
} from 'recharts';

// Helper to format currency
const formatCurrency = (val) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(val || 0);
};

export default function RmDashboard() {
  const { rmId } = useAppContext();
  const navigate = useNavigate();

  // Query 1: Client list and their holding value
  const { resultSet: clientsResultSet, isLoading: isClientsLoading, error: clientsError } = useCubeQuery({
    measures: ['Holding.totalValue'],
    dimensions: ['User.id', 'User.name'],
    filters: [
      {
        member: 'RmMapping.rmId',
        operator: 'equals',
        values: [rmId.toString()]
      }
    ]
  });

  const clientsData = useMemo(() => {
    if (!clientsResultSet) return [];
    return clientsResultSet.tablePivot().map(row => {
      const investedValue = parseFloat(row['Holding.totalValue'] || 0);
      const currentMarketValue = investedValue * 1.15; // 15% uniform mock return
      const profitLoss = currentMarketValue - investedValue;
      return {
        id: row['User.id'],
        name: row['User.name'],
        investedValue,
        currentMarketValue,
        profitLoss,
      };
    });
  }, [clientsResultSet]);

  const stats = useMemo(() => {
    const totalClients = clientsData.length;
    const totalInvested = clientsData.reduce((acc, curr) => acc + curr.investedValue, 0);
    const totalMarketValue = clientsData.reduce((acc, curr) => acc + curr.currentMarketValue, 0);
    const totalProfit = totalMarketValue - totalInvested;
    return { totalClients, totalInvested, totalMarketValue, totalProfit };
  }, [clientsData]);

  if (isClientsLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (clientsError) {
    return (
      <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 rounded-lg">
        Error loading dashboard: {clientsError.message}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-white">Overview</h1>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Total Clients" 
          value={stats.totalClients} 
          icon={<Users size={20} className="text-blue-400" />} 
        />
        <StatCard 
          title="Total Invested Value" 
          value={formatCurrency(stats.totalInvested)} 
          icon={<DollarSign size={20} className="text-indigo-400" />} 
        />
        <StatCard 
          title="Total Market Value" 
          value={formatCurrency(stats.totalMarketValue)} 
          icon={<PieChart size={20} className="text-purple-400" />} 
        />
        <StatCard 
          title="Total Profit/Loss" 
          value={formatCurrency(stats.totalProfit)} 
          icon={<TrendingUp size={20} className={stats.totalProfit >= 0 ? "text-emerald-400" : "text-red-400"} />} 
          trend={stats.totalInvested > 0 ? ((stats.totalProfit / stats.totalInvested) * 100).toFixed(2) + "%" : "0%"}
          trendUp={stats.totalProfit >= 0}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-white mb-6">Client AUM Distribution</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clientsData} margin={{ top: 10, right: 10, left: 20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis 
                  dataKey="name" 
                  stroke="#94a3b8" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false}
                  angle={-45}
                  textAnchor="end"
                />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => `₹${(val / 10000000).toFixed(1)}Cr`}
                />
                <Tooltip 
                  cursor={{fill: '#1e293b'}}
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px' }}
                  formatter={(value) => formatCurrency(value)}
                />
                <Bar dataKey="currentMarketValue" name="AUM (Market Value)" radius={[4, 4, 0, 0]}>
                  {clientsData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill="#3b82f6" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Client List */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col">
          <div className="p-6 border-b border-slate-800">
            <h2 className="text-lg font-semibold text-white">Your Clients</h2>
          </div>
          <div className="flex-1 overflow-auto p-2">
            {clientsData.map(client => (
              <div 
                key={client.id}
                onClick={() => navigate(`/client/${client.id}`)}
                className="group flex items-center justify-between p-4 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
              >
                <div>
                  <div className="font-medium text-white group-hover:text-blue-400 transition-colors">{client.name}</div>
                  <div className="text-sm text-slate-400 mt-1">{formatCurrency(client.currentMarketValue)}</div>
                </div>
                <div className="flex items-center text-slate-500 group-hover:text-blue-400 transition-colors">
                  <ArrowUpRight size={18} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, trend, trendUp }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm relative overflow-hidden group">
      <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-2 -translate-y-2 group-hover:scale-110 transition-transform duration-300">
        {React.cloneElement(icon, { size: 64 })}
      </div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-slate-400">{title}</h3>
        <div className="p-2 bg-slate-800 rounded-lg">
          {icon}
        </div>
      </div>
      <div className="flex items-baseline space-x-2">
        <h2 className="text-2xl font-bold text-white">{value}</h2>
        {trend && (
          <span className={`text-sm font-medium ${trendUp ? 'text-emerald-400' : 'text-red-400'}`}>
            {trendUp ? '+' : ''}{trend}
          </span>
        )}
      </div>
    </div>
  );
}
