import React from 'react';
import { Lead, EnrichedData } from '../services/geminiService';
import { CheckCircle2, Circle, Loader2, AlertCircle, ExternalLink, Download } from 'lucide-react';
import { cn } from '../lib/utils';

interface DataTableProps {
  leads: Lead[];
  enrichedData: Record<string, EnrichedData>;
  processingStatus: Record<string, 'pending' | 'processing' | 'completed' | 'error'>;
  onExport: () => void;
}

export function DataTable({ leads, enrichedData, processingStatus, onExport }: DataTableProps) {
  if (leads.length === 0) return null;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'processing': return <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />;
      case 'error': return <AlertCircle className="w-5 h-5 text-red-500" />;
      default: return <Circle className="w-5 h-5 text-slate-300" />;
    }
  };

  return (
    <div className="w-full flex flex-col h-full">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold text-slate-800">
          Risultati ({leads.length} contatti)
        </h2>
        <button
          onClick={onExport}
          className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors"
        >
          <Download className="w-4 h-4" />
          Esporta CSV
        </button>
      </div>

      <div className="flex-1 overflow-auto border border-slate-200 rounded-xl bg-white shadow-sm">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-medium text-slate-500">Stato</th>
              <th className="px-4 py-3 font-medium text-slate-500">Contatto</th>
              <th className="px-4 py-3 font-medium text-slate-500">Azienda</th>
              <th className="px-4 py-3 font-medium text-slate-500">Email</th>
              <th className="px-4 py-3 font-medium text-slate-500">LinkedIn</th>
              <th className="px-4 py-3 font-medium text-slate-500">Settore / Bio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {leads.map((lead) => {
              const status = processingStatus[lead.id] || 'pending';
              const enriched = enrichedData[lead.id] || {};
              
              const displayName = lead.name || [lead.firstName, lead.lastName].filter(Boolean).join(' ') || 'Sconosciuto';
              const displayEmail = enriched.email || lead.email;
              const displayLinkedin = enriched.linkedin || lead.linkedin;
              
              return (
                <tr key={lead.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center w-8">
                      {getStatusIcon(status)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{displayName}</div>
                    {lead.role && <div className="text-xs text-slate-500">{lead.role}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-700">{lead.company || '-'}</div>
                    {enriched.website && (
                      <a href={enriched.website.startsWith('http') ? enriched.website : `https://${enriched.website}`} target="_blank" rel="noreferrer" className="text-xs text-indigo-600 hover:underline flex items-center gap-1 mt-0.5">
                        Sito web <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {displayEmail ? (
                      <span className={cn("text-slate-700", enriched.email && "text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded")}>
                        {displayEmail}
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-3">
                    {displayLinkedin ? (
                      <a href={displayLinkedin.startsWith('http') ? displayLinkedin : `https://${displayLinkedin}`} target="_blank" rel="noreferrer" className={cn("text-indigo-600 hover:underline flex items-center gap-1", enriched.linkedin && "font-medium")}>
                        Profilo <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-3 max-w-xs truncate">
                    {enriched.companySector && (
                      <div className="text-xs font-medium text-slate-700 mb-0.5">{enriched.companySector}</div>
                    )}
                    {enriched.bio ? (
                      <div className="text-xs text-slate-500 truncate" title={enriched.bio}>{enriched.bio}</div>
                    ) : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
