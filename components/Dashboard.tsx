import React, { useState } from 'react';
import { PersonSummary } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Download, RefreshCw, DollarSign, GlassWater } from 'lucide-react';
import { VAT_RATE } from '../constants';

interface DashboardProps {
  data: PersonSummary[];
  onReset: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ data, onReset }) => {
  const [useVat, setUseVat] = useState(true);

  // Sort by final amount owed (Left to Pay)
  const sortedData = [...data].sort((a, b) => b.totalCostVat - a.totalCostVat);

  const totalSpent = data.reduce((acc, curr) => acc + curr.totalCost, 0); // Gross Total
  const totalPaid = data.reduce((acc, curr) => acc + curr.totalPaid, 0); // Gross Paid
  const totalOwedWithVat = data.reduce((acc, curr) => acc + curr.totalCostVat, 0); // Final Owed
  
  const totalItems = data.reduce((acc, curr) => acc + curr.totalItems, 0);

  const formatCurrency = (amount: number) => `£${amount.toFixed(2)}`;

  const getItemsString = (items: PersonSummary['items']) => {
    return items.map(i => {
        const desc = i.quantity > 1 ? `${i.itemDescription} (x${i.quantity})` : i.itemDescription;
        return i.isPaid ? `~${desc} (Paid)~` : desc; // Markdown style strikethrough attempt for text, but visually we use CSS in table
    }).join(', ');
  };

  const downloadCSV = () => {
    const headers = ['Name', 'Items', 'Subtotal', 'Paid', 'Left to Pay (+20% VAT)'];
    
    const escapeCsv = (val: string | number) => {
        const str = String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const rows = sortedData.map(p => {
      // Clean item string for CSV
      const itemsString = p.items.map(i => 
          i.quantity > 1 
            ? `${i.itemDescription} (x${i.quantity})${i.isPaid ? ' [PAID]' : ''}`
            : `${i.itemDescription}${i.isPaid ? ' [PAID]' : ''}`
      ).join(', ');

      return [
        p.name,
        itemsString,
        p.totalCost.toFixed(2),
        p.totalPaid.toFixed(2),
        p.totalCostVat.toFixed(2)
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(escapeCsv).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'receipt_split_breakdown.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-slate-200 shadow-lg rounded-lg">
          <p className="font-semibold text-slate-800">{label}</p>
          <p className="text-blue-600">
            Left to Pay: {formatCurrency(payload[0].value)}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full max-w-6xl mx-auto pb-20">
      
      {/* Header Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
            <h2 className="text-3xl font-bold text-slate-900">Spending Report</h2>
            <p className="text-slate-500">Aggregated breakdown by person</p>
        </div>
        <div className="flex gap-3">
            <button
                onClick={onReset}
                className="px-4 py-2 text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-2"
            >
                <RefreshCw size={16} />
                Start Over
            </button>
            <button
                onClick={downloadCSV}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 shadow-sm transition-colors flex items-center gap-2"
            >
                <Download size={16} />
                Export CSV
            </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
                    <DollarSign size={24} />
                </div>
                <div>
                    <p className="text-sm text-slate-500 font-medium">Total Left to Pay (+VAT)</p>
                    <h3 className="text-2xl font-bold text-slate-900">
                        {formatCurrency(totalOwedWithVat)}
                    </h3>
                </div>
            </div>
        </div>
        
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-100 text-purple-600 rounded-lg">
                    <GlassWater size={24} />
                </div>
                <div>
                    <p className="text-sm text-slate-500 font-medium">Total Items</p>
                    <h3 className="text-2xl font-bold text-slate-900">{totalItems}</h3>
                </div>
            </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between">
            <div>
                 <p className="text-sm text-slate-500 font-medium">VAT Mode (20%)</p>
                 <p className="text-xs text-slate-400 mt-1">{useVat ? 'Currently Enabled' : 'Currently Disabled'}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={useVat} onChange={() => setUseVat(!useVat)} className="sr-only peer" />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8 h-80">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">Left to Pay Distribution</h3>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={sortedData}>
            <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `£${value}`} />
            <Tooltip content={<CustomTooltip />} cursor={{fill: '#f1f5f9'}} />
            <Bar dataKey="totalCostVat" radius={[4, 4, 0, 0]}>
              {sortedData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={index === 0 ? '#3b82f6' : '#94a3b8'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                        <th className="px-6 py-4 w-[20%]">Name</th>
                        <th className="px-6 py-4 w-[35%]">Items</th>
                        <th className="px-6 py-4 text-right">Subtotal</th>
                        <th className="px-6 py-4 text-right text-orange-600">Paid</th>
                        <th className="px-6 py-4 text-right text-blue-600 font-bold">Left to Pay (+VAT)</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {sortedData.map((person) => (
                        <tr key={person.name} className="hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-4 align-top">
                                <div className="font-medium text-slate-900">{person.name}</div>
                            </td>
                            <td className="px-6 py-4 text-slate-600 text-sm align-top">
                                {person.items.map((item, idx) => (
                                    <span key={idx} className={item.isPaid ? "line-through text-slate-400 mr-2" : "mr-2"}>
                                        {item.quantity > 1 ? `${item.itemDescription} (x${item.quantity})` : item.itemDescription}
                                        {item.isPaid && <span className="no-underline text-xs text-orange-500 ml-1">(Paid)</span>}
                                        {idx < person.items.length - 1 && ", "}
                                    </span>
                                ))}
                            </td>
                            <td className="px-6 py-4 text-right text-slate-600 align-top">
                                {formatCurrency(person.totalCost)}
                            </td>
                             <td className="px-6 py-4 text-right text-orange-600 align-top">
                                {person.totalPaid > 0 ? formatCurrency(person.totalPaid) : '-'}
                            </td>
                            <td className="px-6 py-4 text-right font-bold text-blue-600 align-top">
                                {formatCurrency(person.totalCostVat)}
                            </td>
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                     <tr className="bg-slate-50 font-bold text-slate-800">
                        <td className="px-6 py-4">Total</td>
                        <td className="px-6 py-4 text-sm font-normal text-slate-500">{totalItems} items</td>
                        <td className="px-6 py-4 text-right">{formatCurrency(totalSpent)}</td>
                        <td className="px-6 py-4 text-right text-orange-600">{formatCurrency(totalPaid)}</td>
                        <td className="px-6 py-4 text-right text-blue-700">{formatCurrency(totalOwedWithVat)}</td>
                     </tr>
                </tfoot>
            </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;