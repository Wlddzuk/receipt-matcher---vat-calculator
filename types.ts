export interface ParsedItem {
  id: string;
  originalName: string; // The raw name found in the file
  normalizedName: string; // The name after cleaning/matching
  itemDescription: string;
  quantity: number;
  cost: number;
  isPaid?: boolean; // New flag to track if item is already paid
}

export interface PersonSummary {
  name: string;
  totalItems: number;
  totalCost: number; // Sum of ALL items (Subtotal)
  totalPaid: number; // Sum of Paid items
  totalCostVat: number; // (Subtotal - Paid) * 1.2
  items: ParsedItem[];
}

export interface MatchConflict {
  id: string;
  primaryName: string;
  potentialMatch: string;
  score: number; // Similarity score 0-1
}

export enum AppStep {
  UPLOAD = 'UPLOAD',
  PARSING = 'PARSING',
  RESOLVE = 'RESOLVE',
  DASHBOARD = 'DASHBOARD',
}

export interface UploadedRow {
  rawText: string;
}