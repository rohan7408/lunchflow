"use client";

import { useState } from "react";
import { Download, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

interface BulkUploadModalProps<T> {
  title: string;
  templateFileName: string;
  templateHeaders: string[];
  sampleRows: string[][];
  parseRow: (row: Record<string, string>, getVal: (row: Record<string, string>, ...keys: string[]) => string) => T | null;
  onImport: (items: T[]) => Promise<{ ok?: boolean; error?: string; count?: number }>;
  buttonLabel?: string;
}

export function getRowVal(row: Record<string, string>, ...keys: string[]): string {
  const normalizedKeys = keys.map((k) => k.toLowerCase().replace(/[\s_]+/g, ""));
  for (const [key, val] of Object.entries(row)) {
    const cleanKey = key.toLowerCase().replace(/[\s_]+/g, "");
    if (normalizedKeys.includes(cleanKey)) {
      return val;
    }
  }
  return "";
}

export function BulkUploadModal<T>({
  title,
  templateFileName,
  templateHeaders,
  sampleRows,
  parseRow,
  onImport,
  buttonLabel = "Bulk Upload CSV",
}: BulkUploadModalProps<T>) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<T[]>([]);
  const [rawPreview, setRawPreview] = useState<Record<string, string>[]>([]);
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ error?: string; success?: string }>();

  function downloadTemplate() {
    const csvContent = [
      templateHeaders.join(","),
      ...sampleRows.map((row) =>
        row.map((val) => (val.includes(",") ? `"${val}"` : val)).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", templateFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    setStatus(undefined);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        setStatus({ error: "CSV file must contain a header row and at least 1 data row." });
        return;
      }

      const headers = parseCSVLine(lines[0]);
      setDetectedHeaders(headers);

      const records: Record<string, string>[] = [];
      const validItems: T[] = [];

      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        if (values.length === 0 || (values.length === 1 && !values[0].trim())) continue;

        const record: Record<string, string> = {};
        headers.forEach((h, index) => {
          record[h.trim()] = values[index]?.trim() ?? "";
        });

        records.push(record);
        const parsed = parseRow(record, getRowVal);
        if (parsed) {
          validItems.push(parsed);
        }
      }

      setRawPreview(records);
      setParsedData(validItems);

      if (records.length > 0 && validItems.length === 0) {
        setStatus({
          error: `Parsed ${records.length} rows, but headers didn't match expected fields (${templateHeaders.join(", ")}).`,
        });
      }
    };

    reader.readAsText(uploadedFile);
  }

  async function handleConfirmImport() {
    if (parsedData.length === 0) {
      setStatus({ error: "No valid rows found to import." });
      return;
    }

    setPending(true);
    setStatus(undefined);

    const result = await onImport(parsedData);
    setPending(false);

    if (result.ok) {
      setStatus({ success: `Successfully imported ${result.count ?? parsedData.length} items!` });
      setTimeout(() => {
        setOpen(false);
        setFile(null);
        setParsedData([]);
        setRawPreview([]);
        setDetectedHeaders([]);
        setStatus(undefined);
      }, 1500);
    } else {
      setStatus({ error: result.error ?? "Failed to import items" });
    }
  }

  function resetFile() {
    setFile(null);
    setParsedData([]);
    setRawPreview([]);
    setDetectedHeaders([]);
    setStatus(undefined);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 font-semibold text-xs border-indigo-500/30 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40">
          <Upload className="h-4 w-4" />
          {buttonLabel}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-96 sm:w-[560px] p-5">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-indigo-500" />
              <h4 className="font-heading text-base font-bold">{title}</h4>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={downloadTemplate}
              className="text-xs text-indigo-600 dark:text-indigo-400 gap-1 font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> Download .CSV Template
            </Button>
          </div>

          {/* Upload Area */}
          {!file ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-6 text-center hover:border-indigo-500/50 transition-colors bg-muted/20">
              <Upload className="h-8 w-8 text-indigo-500 mb-2" />
              <p className="text-xs font-semibold text-foreground">
                Select or drag & drop CSV file
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Expected columns: {templateHeaders.join(", ")}
              </p>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="mt-3 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500 cursor-pointer"
              />
            </div>
          ) : (
            <div className="flex items-center justify-between p-3 rounded-xl border border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/30">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <p className="text-xs font-bold text-foreground">{file.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {rawPreview.length} rows parsed &middot; {parsedData.length} valid records
                  </p>
                </div>
              </div>
              <Button type="button" variant="ghost" size="xs" onClick={resetFile} className="text-xs gap-1">
                <RefreshCw className="h-3 w-3" /> Change File
              </Button>
            </div>
          )}

          {/* Status Message */}
          {status?.error && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800 dark:border-rose-900/80 dark:bg-rose-950 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {status.error}
            </div>
          )}

          {status?.success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/80 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {status.success}
            </div>
          )}

          {/* Preview Table */}
          {rawPreview.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Data Preview ({rawPreview.length} Rows Detected)
                </span>
                <Badge variant={parsedData.length > 0 ? "emerald" : "destructive"} className="text-[10px]">
                  {parsedData.length} Valid Records Ready
                </Badge>
              </div>

              <div className="max-h-48 overflow-auto rounded-lg border border-border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {(detectedHeaders.length > 0 ? detectedHeaders : templateHeaders).map((h) => (
                        <TableHead key={h} className="text-[11px] py-1 h-7 font-bold">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rawPreview.slice(0, 10).map((row, idx) => (
                      <TableRow key={idx}>
                        {(detectedHeaders.length > 0 ? detectedHeaders : templateHeaders).map((h) => (
                          <TableCell key={h} className="text-xs py-1.5 font-medium whitespace-nowrap">
                            {row[h] || "-"}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {parsedData.length > 0 && (
                <Button
                  type="button"
                  variant="emerald"
                  size="sm"
                  disabled={pending}
                  onClick={handleConfirmImport}
                  className="w-full font-semibold mt-2"
                >
                  {pending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" /> Importing {parsedData.length} Records...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-1" /> Confirm & Import {parsedData.length} Records
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Utility function to parse CSV line supporting quoted strings with commas
function parseCSVLine(text: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}
