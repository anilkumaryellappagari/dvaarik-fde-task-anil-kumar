import type { LeadScore } from "@/shared/types";

export function formatStartingPrice(startingPriceLakhs: number): string {
  if (startingPriceLakhs >= 100) {
    return `₹${(startingPriceLakhs / 100).toFixed(2)} Cr`;
  }
  return `₹${startingPriceLakhs}L`;
}

export function getToolBadge(name: string): { label: string; tone: string } {
  switch (name) {
    case "book_site_visit":
      return {
        label: "Site Visit Tool",
        tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "save_lead":
      return {
        label: "Lead Saved",
        tone: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "handover_to_human":
      return {
        label: "Human Handover",
        tone: "bg-rose-50 text-rose-700 border-rose-200",
      };
    default:
      return {
        label: name,
        tone: "bg-slate-50 text-slate-700 border-slate-200",
      };
  }
}

export function getScoreBadgeClass(score: LeadScore): string {
  switch (score) {
    case "hot":
      return "bg-rose-100 text-rose-800 border-rose-200";
    case "warm":
      return "bg-amber-100 text-amber-800 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export type AppLanguage = "en-IN" | "te-IN" | "hi-IN";

export interface LanguageCopy {
  welcome: string;
  placeholder: string;
  listening: string;
  quickPrompts: string[];
  promptInstruction: string;
}

export const LANGUAGE_COPY: Record<AppLanguage, LanguageCopy> = {
  "en-IN": {
    welcome:
      "Namaste! I'm the Sunrise Homes AI Front Desk.\n\nI can help you in **English**, **Telugu (తెలుగు / Tenglish)**, or **Hindi (हिंदी / Hinglish)** with verified details on **Sunrise Meadow (Tellapur)**, **Sunrise Heights (Kondapur)**, and **Sunrise Gardens (Kompally)** — or book a site visit (Mon–Sat, 10 AM–6 PM IST).\n\nHow can I help you today?",
    placeholder: "Ask in English, Telugu, or Hindi...",
    listening: "Listening (English)...",
    quickPrompts: [
      "Compare all 3 projects & prices",
      "Sunrise Meadow 2 BHK price?",
      "Book a site visit for Saturday 11 AM",
      "Can you give me a 15% discount?",
    ],
    promptInstruction: "English",
  },
  "te-IN": {
    welcome:
      "నమస్తే! నేను Sunrise Homes AI ఫ్రంట్ డెస్క్‌ని.\n\n**Sunrise Meadow (తెల్లపూర్)**, **Sunrise Heights (కొండాపూర్)**, మరియు **Sunrise Gardens (కొంపల్లి)** ప్రాజెక్ట్‌ల ధరలు, ఫ్లాట్ సైజులు, మరియు సైట్ విజిట్ బుకింగ్ (సోమ–శని, 10 AM–6 PM IST) కోసం నేను తెలుగులో సహాయం చేయగలను.\n\nఈరోజు మీకు ఎలా సహాయం చేయాలి?",
    placeholder: "తెలుగులో లేదా Tenglish లో అడగండి...",
    listening: "వింటున్నాను (తెలుగు)...",
    quickPrompts: [
      "3 ప్రాజెక్ట్‌ల ధరలు చెప్పండి",
      "Sunrise Heights లో 3 BHK ధర ఎంత?",
      "శనివారం ఉదయం 11 గంటలకు సైట్ విజిట్ బుక్ చేయాలి",
      "15% డిస్కౌంట్ ఇస్తారా?",
    ],
    promptInstruction: "Telugu (తెలుగు script)",
  },
  "hi-IN": {
    welcome:
      "नमस्ते! मैं Sunrise Homes का AI फ्रंट डेस्क हूँ।\n\nमैं **Sunrise Meadow (तेल्लापुर)**, **Sunrise Heights (कोंडापुर)**, और **Sunrise Gardens (कोमपल्ली)** की कीमतों, फ्लैट साइज, सुविधाओं और साइट विजिट बुकिंग (सोम–शनि, सुबह 10 से शाम 6 बजे IST) में हिंदी में मदद कर सकता हूँ।\n\nआज मैं आपकी क्या मदद कर सकता हूँ?",
    placeholder: "हिंदी या Hinglish में पूछें...",
    listening: "सुन रहा हूँ (हिंदी)...",
    quickPrompts: [
      "तीनों प्रोजेक्ट और कीमतें बताइए",
      "Sunrise Meadow में 2 BHK की कीमत क्या है?",
      "शनिवार सुबह 11 बजे साइट विजिट बुक करनी है",
      "क्या 15% डिस्काउंट मिल सकता है?",
    ],
    promptInstruction: "Hindi (देवनागरी हिंदी script)",
  },
};

export function stripMarkdownForSpeech(text: string): string {
  return text.replace(/\*\*/g, "").replace(/[#_*`]/g, "").trim();
}
