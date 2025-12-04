import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, Loader2, Search, ArrowRight, Grid, Table2 } from 'lucide-react';

interface FileUploadProps {
  onFileLoaded: (data: string[]) => void;
  isLoading: boolean;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileLoaded, isLoading }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rowIdentifier, setRowIdentifier] = useState<string>("");
  const [sheetNameInput, setSheetNameInput] = useState<string>("");
  
  // Sheet Selection State (for fallback if no name provided)
  const [sheets, setSheets] = useState<string[]>([]);
  const [showSheetSelection, setShowSheetSelection] = useState(false);
  const workbookRef = useRef<any>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processSheet = (sheetName: string) => {
      const workbook = workbookRef.current;
      if (!workbook) return;

      const XLSX = (window as any).XLSX;
      const sheet = workbook.Sheets[sheetName];
      const collectedRawLines: string[] = [];
      const normalizedInput = rowIdentifier.trim();
      const rowNumberMatch = normalizedInput.match(/^(?:row\s*:?\s*)?(\d+)$/i);
      
      let targetRowIndex = -1;
      let isRowNumber = false;

      // Statistics for debugging
      let totalCommentsInSheet = 0;
      let foundCommentsOnRows = new Set<number>();

      if (rowNumberMatch) {
          isRowNumber = true;
          targetRowIndex = parseInt(rowNumberMatch[1], 10) - 1; // 0-based index
      }

      // Get all keys (cells) in the sheet. Filter out system keys (!ref, !margins, etc)
      const keys = Object.keys(sheet).filter(k => !k.startsWith('!'));

      keys.forEach(key => {
          const cell = sheet[key];
          
          // Track stats
          if (cell && cell.c && cell.c.length > 0) {
              const { r } = XLSX.utils.decode_cell(key);
              totalCommentsInSheet++;
              foundCommentsOnRows.add(r + 1); // Store as 1-based for user display
          }

          // LOGIC: Check if this cell matches our criteria
          if (isRowNumber) {
              const { r, c } = XLSX.utils.decode_cell(key);
              
              // Match Row Index
              if (r === targetRowIndex) {
                  // Match Column Index (C=2 to I=8)
                  if (c >= 2 && c <= 8) {
                       if (cell && cell.c && Array.isArray(cell.c)) {
                          cell.c.forEach((comment: any) => {
                              if (comment.t) collectedRawLines.push(comment.t.trim());
                          });
                       }
                  }
              }
          } else {
              // Search Logic (fallback if user didn't enter a number)
              const searchKey = normalizedInput.toLowerCase();
              const cellValue = cell?.v ? String(cell.v).toLowerCase() : "";
              if (cellValue.includes(searchKey)) {
                  // If we find the text, grab comments from THAT row
                  const { r: foundRowIndex } = XLSX.utils.decode_cell(key);
                  // Scan this row now
                   keys.forEach(subKey => {
                       const { r: subR } = XLSX.utils.decode_cell(subKey);
                       if (subR === foundRowIndex) {
                           const subCell = sheet[subKey];
                           if (subCell && subCell.c && Array.isArray(subCell.c)) {
                               subCell.c.forEach((comment: any) => {
                                   if (comment.t) collectedRawLines.push(comment.t.trim());
                               });
                           }
                       }
                   });
              }
          }
      });

      if (collectedRawLines.length === 0) {
          let errorMsg = `No comments found in sheet "${sheetName}".\nChecked Row #${targetRowIndex + 1} (Columns C-I).`;
          
          if (totalCommentsInSheet > 0) {
              const nearby = Array.from(foundCommentsOnRows)
                                  .filter(r => Math.abs(r - (targetRowIndex + 1)) < 5)
                                  .sort((a,b) => a - b);
              
              if (nearby.length > 0) {
                  errorMsg += `\n\nDiagnostic: Found comments on nearby rows: ${nearby.join(', ')}. Did you mean one of these?`;
              } else {
                  errorMsg += `\n\nDiagnostic: Found comments on rows: ${Array.from(foundCommentsOnRows).slice(0, 5).join(', ')}...`;
              }
          } else {
              errorMsg += `\n\nDiagnostic: No comments found ANYWHERE in this sheet. Please ensure the file has Excel Comments (red triangles).`;
          }

          setError(errorMsg);
          return;
      }

      onFileLoaded(collectedRawLines);
  };

  const processFile = (file: File) => {
    setError(null);
    setSheets([]);
    setShowSheetSelection(false);
    workbookRef.current = null;

    if (!file) return;

    if (!rowIdentifier.trim()) {
        setError("Please enter the row number or text identifier before uploading.");
        return;
    }

    const XLSX = (window as any).XLSX;
    if (!XLSX) {
      setError("Excel parser not loaded. Please refresh the page.");
      return;
    }

    const reader = new FileReader();
    
    reader.readAsArrayBuffer(file);

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        
        const workbook = XLSX.read(data, { 
            type: 'array', 
            cellComments: true, 
            sheetStubs: true 
        });
        
        workbookRef.current = workbook;

        if (workbook.SheetNames.length === 0) {
            setError("The Excel file contains no sheets.");
            return;
        }

        // Logic Step 1: Check if user provided a specific sheet name
        const userSheetName = sheetNameInput.trim();
        if (userSheetName) {
            if (workbook.SheetNames.includes(userSheetName)) {
                 processSheet(userSheetName);
                 return;
            } else {
                setError(`Sheet "${userSheetName}" not found in file. Available sheets: ${workbook.SheetNames.join(", ")}`);
                return;
            }
        }

        // Logic Step 2: Fallback to auto-detection
        if (workbook.SheetNames.length === 1) {
            // Auto-process the single sheet
            processSheet(workbook.SheetNames[0]);
        } else {
            // Show selection UI
            setSheets(workbook.SheetNames);
            setShowSheetSelection(true);
        }

      } catch (err) {
        console.error(err);
        setError("Failed to parse Excel file. Ensure it is a valid .xlsx file.");
      }
    };
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const resetUpload = () => {
    setShowSheetSelection(false);
    setSheets([]);
    setError(null);
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-6">
      
      {/* Configuration Steps */}
      <div className={`bg-white p-6 rounded-xl shadow-sm border border-slate-200 transition-opacity space-y-4 ${showSheetSelection ? 'opacity-50 pointer-events-none' : ''}`}>
        
        {/* Row Config */}
        <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
                1. Which row contains the comments?
            </label>
            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-slate-400" />
                </div>
                <input
                    type="text"
                    value={rowIdentifier}
                    onChange={(e) => setRowIdentifier(e.target.value)}
                    placeholder='e.g. "93"'
                    className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-shadow"
                />
            </div>
            <p className="mt-2 text-xs text-slate-500">
                The app will scan <strong>Columns C through I</strong> on this row.
            </p>
        </div>

        {/* Sheet Config (Optional) */}
        <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
                2. Sheet Name (Optional)
            </label>
            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Table2 className="h-5 w-5 text-slate-400" />
                </div>
                <input
                    type="text"
                    value={sheetNameInput}
                    onChange={(e) => setSheetNameInput(e.target.value)}
                    placeholder='e.g. "23.11"'
                    className="block w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-shadow"
                />
            </div>
            <p className="mt-2 text-xs text-slate-500">
                Leave blank to choose from a list after uploading.
            </p>
        </div>

      </div>

      {/* Sheet Selection UI (replaces upload box when active) */}
      {showSheetSelection ? (
        <div className="bg-white p-6 rounded-2xl shadow-lg border border-blue-100 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-slate-800">
                    Select Sheet
                </h3>
                <button 
                    onClick={resetUpload}
                    className="text-xs text-slate-500 hover:text-slate-700 underline"
                >
                    Change File
                </button>
            </div>
            <p className="text-slate-500 text-sm mb-4">
                Multiple sheets found. Which one should we process?
            </p>
            <div className="max-h-60 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                {sheets.map((sheet) => (
                    <button
                        key={sheet}
                        onClick={() => processSheet(sheet)}
                        className="w-full text-left px-4 py-3 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition-all flex items-center justify-between group"
                    >
                        <div className="flex items-center gap-3">
                            <Grid size={18} className="text-slate-400 group-hover:text-blue-500" />
                            <span className="font-medium text-slate-700 group-hover:text-blue-700">{sheet}</span>
                        </div>
                        <ArrowRight size={16} className="text-slate-300 group-hover:text-blue-500" />
                    </button>
                ))}
            </div>
        </div>
      ) : (
        /* Upload Step */
        <div
            className={`relative flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-2xl transition-all duration-300 ${
            dragActive
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-300 bg-white hover:border-slate-400'
            } ${!rowIdentifier.trim() ? 'opacity-50 cursor-not-allowed' : ''}`}
            onDragEnter={rowIdentifier.trim() ? handleDrag : undefined}
            onDragLeave={rowIdentifier.trim() ? handleDrag : undefined}
            onDragOver={rowIdentifier.trim() ? handleDrag : undefined}
            onDrop={rowIdentifier.trim() ? handleDrop : undefined}
        >
            <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".xlsx, .xls, .csv"
                onChange={handleChange}
                disabled={isLoading || !rowIdentifier.trim()}
            />

            {isLoading ? (
                <div className="flex flex-col items-center animate-pulse">
                    <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
                    <p className="text-slate-600 font-medium">Parsing with Gemini AI...</p>
                    <p className="text-slate-400 text-sm mt-2">Extracting names, items, and costs</p>
                </div>
            ) : (
                <>
                    <div className="p-4 bg-blue-100 rounded-full mb-4 text-blue-600">
                        <FileSpreadsheet size={32} />
                    </div>
                    <h3 className="text-xl font-semibold text-slate-800 mb-2">
                        3. Upload Spreadsheet
                    </h3>
                    <p className="text-slate-500 text-center mb-6">
                        Drag & drop your .xlsx file here, or click to browse.
                    </p>
                    <button
                        onClick={() => rowIdentifier.trim() ? fileInputRef.current?.click() : setError("Please complete step 1 first.")}
                        className={`px-6 py-2.5 font-medium rounded-lg transition-colors flex items-center gap-2 ${
                            rowIdentifier.trim() 
                            ? 'bg-slate-900 hover:bg-slate-800 text-white' 
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                    >
                        <Upload size={18} />
                        Choose File
                    </button>
                </>
            )}
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 text-red-600 rounded-lg text-sm text-center border border-red-100 animate-in fade-in slide-in-from-top-2 whitespace-pre-line">
            {error}
        </div>
      )}
    </div>
  );
};

export default FileUpload;