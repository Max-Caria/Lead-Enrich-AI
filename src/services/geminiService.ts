import { GoogleGenAI, Type } from "@google/genai";

export type EnrichmentObjective = 'linkedin' | 'email' | 'sector' | 'all';

export interface Lead {
  id: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  company?: string;
  role?: string;
  email?: string;
  linkedin?: string;
  website?: string;
  notes?: string;
  [key: string]: any;
}

export interface EnrichedData {
  linkedin?: string;
  email?: string;
  website?: string;
  companySector?: string;
  bio?: string;
  confidenceScore?: number;
}

export async function enrichLead(lead: Lead, objective: EnrichmentObjective): Promise<EnrichedData> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  let prompt = `Agisci come un analista di mercato esperto. Utilizzando Google Search, trova informazioni per il seguente contatto professionale:\n`;
  if (lead.firstName || lead.lastName) {
    prompt += `Nome: ${lead.firstName || ''} ${lead.lastName || ''}\n`;
  } else if (lead.name) {
    prompt += `Nome: ${lead.name}\n`;
  }
  if (lead.company) prompt += `Azienda: ${lead.company}\n`;
  if (lead.role) prompt += `Ruolo: ${lead.role}\n`;
  if (lead.email) prompt += `Email attuale: ${lead.email}\n`;
  if (lead.linkedin) prompt += `LinkedIn attuale: ${lead.linkedin}\n`;
  
  prompt += `\nObiettivo della ricerca:\n`;
  switch (objective) {
    case 'linkedin':
      prompt += `- Trova l'URL del profilo LinkedIn personale esatto di questa persona (site:linkedin.com/in).\n- Trova il sito web ufficiale dell'azienda.\n`;
      break;
    case 'email':
      prompt += `- Trova il sito web ufficiale dell'azienda.\n- Identifica il pattern email più probabile per l'azienda (es. nome.cognome@dominio.com) e deduci l'email della persona.\n`;
      break;
    case 'sector':
      prompt += `- Analizza il settore dell'azienda.\n- Estrai una breve bio professionale o gli ultimi progetti dell'azienda.\n`;
      break;
    case 'all':
      prompt += `- Trova l'URL del profilo LinkedIn personale.\n- Trova il sito web ufficiale dell'azienda.\n- Deduci l'email aziendale più probabile.\n- Fornisci una breve bio o contesto aziendale.\n`;
      break;
  }
  
  prompt += `\nRestituisci ESCLUSIVAMENTE un oggetto JSON valido con le informazioni trovate. Se un'informazione non è reperibile, omette il campo o restituisci null.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-09-2025",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            linkedin: { type: Type.STRING, description: "URL del profilo LinkedIn della persona" },
            email: { type: Type.STRING, description: "Indirizzo email dedotto o trovato" },
            website: { type: Type.STRING, description: "Sito web ufficiale dell'azienda" },
            companySector: { type: Type.STRING, description: "Settore in cui opera l'azienda" },
            bio: { type: Type.STRING, description: "Breve bio professionale o contesto sui progetti dell'azienda" },
            confidenceScore: { type: Type.NUMBER, description: "Punteggio da 1 a 100 sulla confidenza dei dati trovati" }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return {};
    return JSON.parse(text) as EnrichedData;
  } catch (e) {
    console.error("Failed to enrich lead", e);
    return {};
  }
}
