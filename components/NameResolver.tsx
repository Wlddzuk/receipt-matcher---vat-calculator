import React from 'react';
import { MatchConflict } from '../types';
import { Check, X, User } from 'lucide-react';

interface NameResolverProps {
  conflicts: MatchConflict[];
  onResolve: (conflict: MatchConflict, isMatch: boolean) => void;
  onFinish: () => void;
}

const NameResolver: React.FC<NameResolverProps> = ({ conflicts, onResolve, onFinish }) => {
  if (conflicts.length === 0) {
    return (
      <div className="text-center p-8">
        <h3 className="text-xl font-semibold text-green-600 mb-2">All Clear!</h3>
        <p className="text-slate-600 mb-6">No ambiguous names found.</p>
        <button
          onClick={onFinish}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          View Results
        </button>
      </div>
    );
  }

  // Show one conflict at a time
  const currentConflict = conflicts[0];

  return (
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-slate-900">Verify Identity</h2>
        <p className="text-slate-500">
            We found some names that look similar. Help us merge duplicates.
        </p>
        <p className="text-sm font-medium text-slate-400 mt-2">
            Remaining: {conflicts.length}
        </p>
      </div>

      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="p-8">
            <div className="flex flex-col md:flex-row items-center justify-center gap-8 mb-8">
                {/* Person A */}
                <div className="flex flex-col items-center p-6 bg-slate-50 rounded-xl border border-slate-100 w-full">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 mb-3">
                        <User size={32} />
                    </div>
                    <span className="text-lg font-bold text-slate-800">{currentConflict.primaryName}</span>
                    <span className="text-xs text-slate-400 uppercase tracking-wider mt-1">Existing Group</span>
                </div>

                <div className="text-slate-400 font-medium">VS</div>

                {/* Person B */}
                <div className="flex flex-col items-center p-6 bg-orange-50 rounded-xl border border-orange-100 w-full">
                    <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center text-orange-600 mb-3">
                        <User size={32} />
                    </div>
                    <span className="text-lg font-bold text-slate-800">{currentConflict.potentialMatch}</span>
                    <span className="text-xs text-slate-400 uppercase tracking-wider mt-1">New Entry</span>
                </div>
            </div>
            
            <div className="text-center mb-8">
                 <p className="text-lg text-slate-700">
                    Is <span className="font-bold text-orange-600">{currentConflict.potentialMatch}</span> actually <span className="font-bold text-blue-600">{currentConflict.primaryName}</span>?
                 </p>
                 <p className="text-sm text-slate-400 mt-1">
                    Similarity Match: {Math.round(currentConflict.score * 100)}%
                 </p>
            </div>

            <div className="flex gap-4 justify-center">
                <button
                    onClick={() => onResolve(currentConflict, false)}
                    className="flex items-center gap-2 px-6 py-3 bg-white border-2 border-slate-200 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all"
                >
                    <X size={20} />
                    No, different people
                </button>
                <button
                    onClick={() => onResolve(currentConflict, true)}
                    className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
                >
                    <Check size={20} />
                    Yes, merge them
                </button>
            </div>
        </div>
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-between items-center text-sm text-slate-500">
            <span>Conflict ID: {currentConflict.id.substring(0, 8)}</span>
            <button onClick={onFinish} className="text-blue-600 hover:underline">
                Skip remaining & View Results
            </button>
        </div>
      </div>
    </div>
  );
};

export default NameResolver;
