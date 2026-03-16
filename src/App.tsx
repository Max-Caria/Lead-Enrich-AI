import React, { useState, useRef } from 'react';
import { FileUpload } from './components/FileUpload';
import { DataTable } from './components/DataTable';
import { Lead, EnrichedData, EnrichmentObjective, enrichLead } from './services/geminiService';
import { Database, Search, Settings, Play, Pause, AlertTriangle, ShieldCheck } from 'lucide-react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { cn } from './lib/utils';

export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [enrichedData, setEnrichedData] = useState<Record<string, EnrichedData>>({});
  const [processingStatus, setProcessingStatus] = useState<Record<string, 'pending' | 'processing' | 'completed' | 'error'>>({});
  const [objective, setObjective] = useState<EnrichmentObjective>('all');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleLeadsLoaded = (newLeads: Lead[]) => {
    setLeads(newLeads);
    setEnrichedData({});
    const initialStatus: Record<string, 'pending'> = {};
    newLeads.forEach(l => initialStatus[l.id] = 'pending');
    setProcessingStatus(initialStatus);
    setProgress(0);
    setIsProcessing(false);
  };

  const startProcessing = async () => {
    if (leads.length === 0 || isProcessing) return;
    
    setIsProcessing(true);
    abortControllerRef.current = new AbortController();
    
    const pendingLeads = leads.filter(l => processingStatus[l.id] !== 'completed');
    let completedCount = leads.length - pendingLeads.length;

    for (const lead of pendingLeads) {
      if (abortControllerRef.current.signal.aborted) break;

      setProcessingStatus(prev => ({ ...prev, [lead.id]: 'processing' }));
      
      try {
        const result = await enrichLead(lead, objective);
        setEnrichedData(prev => ({ ...prev, [lead.id]: result }));
        setProcessingStatus(prev => ({ ...prev, [lead.id]: 'completed' }));
      } catch (error) {
        setProcessingStatus(prev => ({ ...prev, [lead.id]: 'error' }));
      }
      
      completedCount++;
      setProgress(Math.round((completedCount / leads.length) * 100));
      
      // Small delay to avoid rate limits
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    setIsProcessing(false);
  };

  const stopProcessing = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsProcessing(false);
  };

  const exportData = () => {
    const exportRows = leads.map(lead => {
      const enriched = enrichedData[lead.id] || {};
      return {
        ...lead,
        'Email (Enriched)': enriched.email || lead.email || '',
        'LinkedIn (Enriched)': enriched.linkedin || lead.linkedin || '',
        'Website (Enriched)': enriched.website || lead.website || '',
        'Sector (Enriched)': enriched.companySector || '',
        'Bio (Enriched)': enriched.bio || '',
        'Confidence Score': enriched.confidenceScore || ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(data, `LeadEnrich_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-sm">
              <Database className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">LeadEnrich AI</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>GDPR Compliant</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Config & Input */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Input Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <h2 className="text-base font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <Database className="w-5 h-5 text-indigo-500" />
                1. Sorgente Dati
              </h2>
              <FileUpload onLeadsLoaded={handleLeadsLoaded} />
            </section>

            {/* Config Section */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <h2 className="text-base font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-500" />
                2. Configurazione
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Obiettivo di Ricerca
                  </label>
                  <select
                    value={objective}
                    onChange={(e) => setObjective(e.target.value as EnrichmentObjective)}
                    disabled={isProcessing}
                    className="w-full border-slate-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm py-2 px-3 border disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    <option value="all">Arricchimento Completo (Consigliato)</option>
                    <option value="linkedin">Trova Profili LinkedIn</option>
                    <option value="email">Trova Email Aziendali</option>
                    <option value="sector">Analizza Settore e Bio</option>
                  </select>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button
                    onClick={isProcessing ? stopProcessing : startProcessing}
                    disabled={leads.length === 0}
                    className={cn(
                      "w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all shadow-sm",
                      leads.length === 0 
                        ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                        : isProcessing
                          ? "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200"
                          : "bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md"
                    )}
                  >
                    {isProcessing ? (
                      <>
                        <Pause className="w-5 h-5" />
                        Ferma Elaborazione
                      </>
                    ) : (
                      <>
                        <Play className="w-5 h-5" />
                        Avvia Arricchimento
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Disclaimer */}
            <section className="bg-amber-50 rounded-xl p-4 border border-amber-200">
              <div className="flex gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <div className="text-sm text-amber-800">
                  <p className="font-medium mb-1">Uso Responsabile dei Dati</p>
                  <p className="opacity-90">
                    L'applicazione tratta solo dati pubblici reperibili sul web. Nessun dato sensibile viene memorizzato permanentemente sui server. Assicurati di utilizzare i contatti nel rispetto delle normative GDPR vigenti.
                  </p>
                </div>
              </div>
            </section>

          </div>

          {/* Right Column: Results */}
          <div className="lg:col-span-8 flex flex-col h-[calc(100vh-8rem)]">
            {leads.length > 0 ? (
              <>
                {/* Progress Bar */}
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 mb-6 flex items-center gap-4">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-indigo-500 transition-all duration-500 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium text-slate-600 tabular-nums w-12 text-right">
                    {progress}%
                  </span>
                </div>

                {/* Table */}
                <DataTable 
                  leads={leads} 
                  enrichedData={enrichedData} 
                  processingStatus={processingStatus}
                  onExport={exportData}
                />
              </>
            ) : (
              <div className="flex-1 bg-white rounded-2xl border border-slate-200 border-dashed flex flex-col items-center justify-center text-center p-8">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-slate-300" />
                </div>
                <h3 className="text-lg font-medium text-slate-900 mb-2">Nessun dato caricato</h3>
                <p className="text-slate-500 max-w-md">
                  Carica un file CSV/Excel o incolla una lista di contatti nella colonna di sinistra per iniziare l'arricchimento.
                </p>
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
