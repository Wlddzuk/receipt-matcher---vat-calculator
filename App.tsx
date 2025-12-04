import React, { useState, useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import FileUpload from './components/FileUpload';
import NameResolver from './components/NameResolver';
import Dashboard from './components/Dashboard';
import { parseReceiptData } from './services/geminiService';
import { getSimilarity } from './utils/fuzzy';
import { AppStep, ParsedItem, MatchConflict, PersonSummary } from './types';
import { SIMILARITY_THRESHOLD_AUTO, SIMILARITY_THRESHOLD_ASK, VAT_RATE } from './constants';

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.UPLOAD);
  const [items, setItems] = useState<ParsedItem[]>([]);
  const [conflicts, setConflicts] = useState<MatchConflict[]>([]);
  const [summaryData, setSummaryData] = useState<PersonSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // --- Logic: Process File ---
  const handleFileLoaded = async (rawLines: string[]) => {
    setLoading(true);
    try {
      // 1. Parse Data using Gemini or Fallback
      const parsedData = await parseReceiptData(rawLines);
      
      // Add IDs
      const dataWithIds: ParsedItem[] = parsedData.map((d: any) => ({
        id: uuidv4(),
        originalName: d.originalName,
        normalizedName: d.originalName.trim(), // Initial normalization is just trim
        itemDescription: d.itemDescription,
        quantity: d.quantity,
        cost: d.cost,
        isPaid: d.isPaid || false
      }));

      setItems(dataWithIds);
      
      // 2. Initial Fuzzy Match Scan
      const { newConflicts, autoResolvedItems } = scanForConflicts(dataWithIds);
      
      setItems(autoResolvedItems);
      setConflicts(newConflicts);

      setLoading(false);
      setStep(newConflicts.length > 0 ? AppStep.RESOLVE : AppStep.DASHBOARD);
      
      if (newConflicts.length === 0) {
        generateSummary(autoResolvedItems);
      }

    } catch (error) {
      console.error("Processing failed", error);
      setLoading(false);
      alert("Error processing file. Please check the console or try again.");
    }
  };

  // --- Logic: Fuzzy Scanning ---
  const scanForConflicts = (currentItems: ParsedItem[]) => {
    const uniqueNames = Array.from(new Set(currentItems.map(i => i.normalizedName)));
    const processedNames = new Set<string>();
    const foundConflicts: MatchConflict[] = [];
    const nameMap = new Map<string, string>(); // Map original/typo -> Target Name

    // Iterate names to find similarities
    for (const name of uniqueNames) {
      if (processedNames.has(name)) continue;

      // Check this name against all other unprocessed names
      for (const otherName of uniqueNames) {
        if (name === otherName || processedNames.has(otherName)) continue;

        const similarity = getSimilarity(name, otherName);

        if (similarity >= SIMILARITY_THRESHOLD_AUTO) {
          // Auto Merge: Map otherName to name
          nameMap.set(otherName, name);
          processedNames.add(otherName);
        } else if (similarity >= SIMILARITY_THRESHOLD_ASK) {
          // Potential Conflict
          foundConflicts.push({
            id: uuidv4(),
            primaryName: name, // The one we keep
            potentialMatch: otherName, // The one that might be merged
            score: similarity
          });
          // Mark as processed so we don't ask A vs B and then B vs A
          processedNames.add(otherName); 
        }
      }
      processedNames.add(name);
    }

    // Apply Auto Merges immediately
    const updatedItems = currentItems.map(item => ({
      ...item,
      normalizedName: nameMap.get(item.normalizedName) || item.normalizedName
    }));

    return { newConflicts: foundConflicts, autoResolvedItems: updatedItems };
  };

  // --- Logic: Resolve Conflict ---
  const handleResolve = (conflict: MatchConflict, shouldMerge: boolean) => {
    if (shouldMerge) {
      // Merge: Update all items with 'potentialMatch' to be 'primaryName'
      const updatedItems = items.map(item => {
        if (item.normalizedName === conflict.potentialMatch) {
          return { ...item, normalizedName: conflict.primaryName };
        }
        return item;
      });
      setItems(updatedItems);
    }
    
    // Remove processed conflict
    const remaining = conflicts.filter(c => c.id !== conflict.id);
    setConflicts(remaining);

    // If no more conflicts, go to dashboard
    if (remaining.length === 0) {
        // We need to regenerate summary with latest state
        // We do this in a useEffect or just explicitly call it here.
        // Important: We need to use the 'updatedItems' from this scope if we merged.
        const currentItems = shouldMerge 
            ? items.map(item => item.normalizedName === conflict.potentialMatch ? { ...item, normalizedName: conflict.primaryName } : item)
            : items;
            
        generateSummary(currentItems);
    }
  };

  const finishResolution = () => {
    generateSummary(items);
    setStep(AppStep.DASHBOARD);
  };

  // --- Logic: Aggregate ---
  const generateSummary = (finalItems: ParsedItem[]) => {
    const grouped: { [key: string]: PersonSummary } = {};

    finalItems.forEach(item => {
        const name = item.normalizedName; // Capitalize or format nicely if needed
        if (!grouped[name]) {
            grouped[name] = {
                name,
                totalItems: 0,
                totalCost: 0,
                totalPaid: 0,
                totalCostVat: 0,
                items: []
            };
        }
        grouped[name].items.push(item);
        grouped[name].totalItems += item.quantity;
        
        // Always add to Subtotal (Total Cost)
        grouped[name].totalCost += item.cost;

        // If paid, track specifically
        if (item.isPaid) {
            grouped[name].totalPaid += item.cost;
        }
    });

    const summaryArray = Object.values(grouped).map(group => {
        // The amount left to pay is (Subtotal - Paid)
        // Then we add VAT to that remaining amount
        const remainingCost = group.totalCost - group.totalPaid;
        const finalOwed = remainingCost > 0 ? remainingCost * (1 + VAT_RATE) : 0;

        return {
            ...group,
            totalCostVat: finalOwed
        };
    });

    setSummaryData(summaryArray);
    setStep(AppStep.DASHBOARD);
  };

  const resetApp = () => {
    setItems([]);
    setConflicts([]);
    setSummaryData([]);
    setStep(AppStep.UPLOAD);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">R</div>
                <h1 className="font-bold text-slate-800 tracking-tight">Receipt Matcher</h1>
            </div>
            {step !== AppStep.UPLOAD && (
                <div className="text-sm text-slate-500 font-medium">
                    {step === AppStep.RESOLVE && "Reviewing Matches"}
                    {step === AppStep.DASHBOARD && "Final Report"}
                </div>
            )}
        </div>
      </header>

      <main className="flex-grow bg-slate-50 p-4 md:p-8">
        {step === AppStep.UPLOAD && (
            <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)]">
                <div className="text-center mb-8">
                    <h2 className="text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
                        Split expenses effortlessly.
                    </h2>
                    <p className="text-lg text-slate-500 max-w-2xl mx-auto">
                        Upload your messy Excel receipt logs. We'll use AI to normalize names, group purchases, and calculate VAT automatically.
                    </p>
                </div>
                <FileUpload onFileLoaded={handleFileLoaded} isLoading={loading} />
            </div>
        )}

        {step === AppStep.RESOLVE && (
             <div className="py-10">
                <NameResolver 
                    conflicts={conflicts} 
                    onResolve={handleResolve} 
                    onFinish={finishResolution} 
                />
             </div>
        )}

        {step === AppStep.DASHBOARD && (
            <Dashboard data={summaryData} onReset={resetApp} />
        )}
      </main>
    </div>
  );
};

export default App;