import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, FileText, X } from 'lucide-react';
import { cn } from '../lib/utils';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { Lead } from '../services/geminiService';

interface FileUploadProps {
  onLeadsLoaded: (leads: Lead[]) => void;
}

export function FileUpload({ onLeadsLoaded }: FileUploadProps) {
  const [error, setError] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [isPasting, setIsPasting] = useState(false);

  const processData = (data: any[]) => {
    if (!data || data.length === 0) {
      setError("Il file è vuoto o non valido.");
      return;
    }

    // Try to map columns to Lead interface
    const leads: Lead[] = data.map((row, index) => {
      const getVal = (keys: string[]) => {
        const key = Object.keys(row).find(k => keys.includes(k.toLowerCase().trim()));
        return key ? row[key] : undefined;
      };

      return {
        id: `lead-${Date.now()}-${index}`,
        firstName: getVal(['first name', 'firstname', 'nome']),
        lastName: getVal(['last name', 'lastname', 'cognome']),
        name: getVal(['name', 'nome completo', 'full name']),
        company: getVal(['company', 'azienda', 'organization']),
        role: getVal(['role', 'ruolo', 'title', 'job title']),
        email: getVal(['email', 'e-mail', 'mail']),
        linkedin: getVal(['linkedin', 'profilo linkedin', 'linkedin url']),
        website: getVal(['website', 'sito web', 'sito']),
        ...row // Keep original data
      };
    });

    onLeadsLoaded(leads);
    setError(null);
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setError(null);

    const fileExt = file.name.split('.').pop()?.toLowerCase();

    if (fileExt === 'csv') {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          processData(results.data);
        },
        error: (err: any) => {
          setError(`Errore durante la lettura del CSV: ${err.message}`);
        }
      });
    } else if (fileExt === 'xlsx' || fileExt === 'xls') {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json(worksheet);
          processData(json);
        } catch (err) {
          setError("Errore durante la lettura del file Excel.");
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      setError("Formato file non supportato. Usa CSV o Excel.");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls']
    },
    maxFiles: 1
  } as any);

  const handlePasteSubmit = () => {
    if (!pasteText.trim()) return;
    
    // Parse pasted text as CSV (tab or comma separated)
    Papa.parse(pasteText, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.data.length > 0) {
          processData(results.data);
          setPasteText('');
          setIsPasting(false);
        } else {
          // If no header, try to parse as list of names/companies
          const lines = pasteText.split('\n').filter((l: string) => l.trim());
          const leads = lines.map((line: string, index: number) => {
            const parts = line.split(/[\t,;]/);
            return {
              id: `lead-${Date.now()}-${index}`,
              name: parts[0]?.trim(),
              company: parts[1]?.trim(),
              role: parts[2]?.trim(),
              email: parts[3]?.trim(),
            };
          });
          onLeadsLoaded(leads);
          setPasteText('');
          setIsPasting(false);
        }
      }
    });
  };

  return (
    <div className="w-full">
      {!isPasting ? (
        <div className="space-y-4">
          <div
            {...getRootProps()}
            className={cn(
              "border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors duration-200",
              isDragActive ? "border-indigo-500 bg-indigo-50/50" : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50"
            )}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="p-4 bg-indigo-100 rounded-full text-indigo-600">
                <UploadCloud className="w-8 h-8" />
              </div>
              <div>
                <p className="text-lg font-medium text-slate-700">
                  {isDragActive ? "Rilascia il file qui..." : "Trascina un file CSV o Excel"}
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  oppure clicca per selezionare dal computer
                </p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-center space-x-4">
            <div className="h-px bg-slate-200 flex-1"></div>
            <span className="text-sm text-slate-400 font-medium">OPPURE</span>
            <div className="h-px bg-slate-200 flex-1"></div>
          </div>

          <button
            onClick={() => setIsPasting(true)}
            className="w-full py-3 px-4 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
          >
            <FileText className="w-5 h-5" />
            Incolla lista contatti
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-sm font-medium text-slate-700">Incolla i tuoi dati (con intestazioni)</h3>
            <button onClick={() => setIsPasting(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Nome, Cognome, Azienda, Ruolo&#10;Mario, Rossi, Acme Corp, CEO"
            className="w-full h-48 p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none font-mono text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsPasting(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Annulla
            </button>
            <button
              onClick={handlePasteSubmit}
              disabled={!pasteText.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Elabora Dati
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
