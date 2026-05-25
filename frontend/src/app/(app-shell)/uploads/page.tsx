"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  FileUp,
  Plus,
  Trash2,
  Info,
  Check,
  Loader2,
  FileText,
  AlertTriangle,
  ScanLine,
  Wand2,
  Wifi,
  WifiOff,
  Download,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { RouteGuard } from "@/components/auth/route-guard";
import { UploadHeader } from "@/components/layout/upload-header";
import { useUploadDocument, useDepartmentsForUpload } from "@/hooks/use-documents";
import { useCategories } from "@/hooks/use-categories";
import { useSettings } from "@/hooks/use-settings";
import { useStorageStatus } from "@/hooks/use-storage-status";
import { AddCategoryDialog } from "@/components/dashboard/add-category-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { CLASSIFICATIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const SCANNER_BRIDGE_URL =
  process.env.NEXT_PUBLIC_SCANNER_BRIDGE_URL || "http://127.0.0.1:4157";

const INTAKE_TEMPLATES = [
  {
    id: "general",
    label: "General record",
    description: "General archive record submitted for review and cataloging.",
    classification: "INTERNAL",
  },
  {
    id: "correspondence",
    label: "Incoming letter",
    description: "Incoming correspondence received for official records.",
    classification: "INTERNAL",
  },
  {
    id: "agreement",
    label: "Agreement",
    description: "Agreement or contract document submitted for secure retention.",
    classification: "RESTRICTED",
  },
  {
    id: "minutes",
    label: "Meeting minutes",
    description: "Meeting minutes submitted for departmental archive records.",
    classification: "INTERNAL",
  },
] as const;

type ScannerDevice = {
  id: string;
  name: string;
  status?: string | null;
};

export default function UploadPage() {
  const { user, isAdmin, hasPermission } = useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: storageStatus } = useStorageStatus();

  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadBatch, setUploadBatch] = useState({ current: 0, total: 0 });
  const [description, setDescription] = useState("");
  const [classification, setClassification] = useState<string>("INTERNAL");
  const [categories, setCategories] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [departmentId, setDepartmentId] = useState("");
  const [scannerBridge, setScannerBridge] = useState<{
    status: "checking" | "available" | "unavailable";
    scanners: ScannerDevice[];
  }>({ status: "checking", scanners: [] });
  const [selectedScannerId, setSelectedScannerId] = useState("");
  const [isScanning, setIsScanning] = useState(false);

  const { data: uploadDepts = [], isLoading: deptsLoading } = useDepartmentsForUpload();
  const canPickAnyDept = isAdmin || hasPermission("DOCUMENT_VIEW_ALL");

  useEffect(() => {
    if (departmentId) return;
    if (user?.departmentId) setDepartmentId(user.departmentId);
  }, [user?.departmentId, departmentId]);

  useEffect(() => {
    if (departmentId) return;
    if (uploadDepts.length === 1) setDepartmentId(uploadDepts[0]!.id);
  }, [uploadDepts, departmentId]);

  const cannotUpload = !deptsLoading && uploadDepts.length === 0;

  const { data: dynamicCategories = [] } = useCategories();

  const { data: settings, isLoading: settingsLoading } = useSettings();

  const uploadMutation = useUploadDocument();
  const [uploadProgress, setUploadProgress] = useState(0);

  const maxSizeMB = settings?.MAX_UPLOAD_SIZE_MB ? parseInt(settings.MAX_UPLOAD_SIZE_MB.value, 10) : 50;
  const allowedMimes = settings?.ALLOWED_MIME_TYPES ? (settings.ALLOWED_MIME_TYPES.value as string[]) : ["application/pdf"];
  const DESCRIPTION_MIN_LEN = 3;
  const totalFileSizeMB = files.reduce((total, file) => total + file.size, 0) / 1024 / 1024;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 1200);

    async function detectScannerBridge() {
      try {
        const health = await fetch(`${SCANNER_BRIDGE_URL}/health`, {
          signal: controller.signal,
        });
        if (!health.ok) throw new Error("Scanner bridge is not healthy");

        let scanners: ScannerDevice[] = [];
        try {
          const response = await fetch(`${SCANNER_BRIDGE_URL}/scanners`, {
            signal: controller.signal,
          });
          if (response.ok) {
            const data = await response.json();
            scanners = Array.isArray(data?.scanners)
              ? data.scanners
                  .map((scanner: any, index: number) => {
                    const name =
                      typeof scanner === "string" ? scanner : scanner?.name;
                    if (!name) return null;
                    return {
                      id: scanner?.id || name || `scanner-${index + 1}`,
                      name,
                      status: scanner?.status ?? null,
                    };
                  })
                  .filter(Boolean) as ScannerDevice[]
              : [];
          }
        } catch {
          scanners = [];
        }

        setScannerBridge({ status: "available", scanners });
        setSelectedScannerId((current) => current || scanners[0]?.id || "");
      } catch {
        setScannerBridge({ status: "unavailable", scanners: [] });
      } finally {
        window.clearTimeout(timeout);
      }
    }

    detectScannerBridge();

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  const addFilesFromArray = (incoming: File[]) => {
    if (!incoming.length) return 0;
    const rejected: string[] = [];
    const accepted: File[] = [];
    for (const f of incoming) {
      if (!allowedMimes.includes(f.type)) {
        rejected.push(`${f.name}: type not allowed`);
        continue;
      }
      if (f.size > maxSizeMB * 1024 * 1024) {
        rejected.push(`${f.name}: over ${maxSizeMB}MB`);
        continue;
      }
      accepted.push(f);
    }
    if (accepted.length) {
      setFiles((prev) => [...prev, ...accepted]);
      setError("");
    }
    if (rejected.length) {
      const sample = rejected.slice(0, 3).join(" · ");
      const more =
        rejected.length > 3 ? ` (+${rejected.length - 3} more skipped)` : "";
      setError(
        accepted.length
          ? `Some files were skipped: ${sample}${more}`
          : `No files added: ${sample}${more}`,
      );
    }
    return accepted.length;
  };

  const addFilesFromFileList = (fileList: FileList | null) => {
    if (!fileList?.length) return;
    addFilesFromArray(Array.from(fileList));
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    addFilesFromFileList(e.dataTransfer.files);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFilesFromFileList(e.target.files);
    e.target.value = "";
  };

  const removeFileAt = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const clearAllFiles = () => {
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const createFileFromBase64 = (
    base64: string,
    fileName: string,
    mimeType: string,
  ) => {
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], fileName, { type: mimeType });
  };

  const handleScanPage = async () => {
    setError("");
    setIsScanning(true);
    try {
      const response = await fetch(`${SCANNER_BRIDGE_URL}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scannerId: selectedScannerId || undefined,
          format: "jpeg",
          dpi: 300,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.message || "Scanner did not return a page.");
      }

      const scannedFile = createFileFromBase64(
        data.base64,
        data.fileName || `scan-${Date.now()}.jpg`,
        data.mimeType || "image/jpeg",
      );
      const addedCount = addFilesFromArray([scannedFile]);
      if (addedCount === 0) {
        setError(
          `Scanned page was captured, but ${scannedFile.type || "that file type"} is not allowed by the current upload settings.`,
        );
      }
    } catch (err: any) {
      setError(
        err?.message ||
          "Scan failed. Check that the scanner is connected and try again.",
      );
    } finally {
      setIsScanning(false);
    }
  };

  const toggleCategory = (catId: string) => {
    setCategories((prev) =>
      prev.includes(catId) ? prev.filter((c) => c !== catId) : [...prev, catId]
    );
  };

  const applyTemplate = (template: (typeof INTAKE_TEMPLATES)[number]) => {
    setDescription(template.description);
    setClassification(template.classification);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (files.length === 0) {
      setError("Please add at least one file to upload.");
      return;
    }
    const descTrimmed = description.trim();
    if (descTrimmed.length < DESCRIPTION_MIN_LEN) {
      setError(
        `Description must be at least ${DESCRIPTION_MIN_LEN} characters.`,
      );
      return;
    }
    if (categories.length === 0) {
      setError("Select at least one category.");
      return;
    }
    if (!departmentId.trim()) {
      setError("Select a department for these documents.");
      return;
    }
    if (!deptsLoading && uploadDepts.length === 0) {
      setError(
        canPickAnyDept
          ? "No departments are configured yet. Create a department before uploading."
          : "You must be assigned to a department before uploading. Ask an administrator to add you to a department.",
      );
      return;
    }

    setUploadProgress(0);
    setUploadBatch({ current: 0, total: files.length });

    try {
      const total = files.length;
      for (let i = 0; i < total; i++) {
        const f = files[i]!;
        setUploadBatch({ current: i + 1, total });
        const formData = new FormData();
        formData.append("file", f);
        formData.append("title", f.name.replace(/\.[^/.]+$/, ""));
        formData.append("description", descTrimmed);
        formData.append("classification", classification);
        formData.append("categoryIds", JSON.stringify(categories));
        formData.append("departmentId", departmentId.trim());

        await uploadMutation.mutateAsync({
          formData,
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / total) * 100);
            setUploadProgress(overall);
          },
        });
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/documents");
      }, 1500);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Upload failed partway through. Fix the issue and try again.",
      );
    }
  };

  return (
    <RouteGuard permission="DOCUMENT_CREATE">
    <div className="mx-auto flex w-full max-w-5xl flex-col bg-zinc-50/50 pb-20 shadow-sm ring-1 ring-zinc-200">
      <UploadHeader title="Upload documents" />

      {/* Storage not configured warning */}
      {cannotUpload && (
        <div className="mx-3 mt-4 flex items-start gap-3 border border-amber-200 bg-amber-50 px-4 py-3 sm:mx-6">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Department required</p>
            <p className="text-xs text-amber-700 mt-0.5">
              {canPickAnyDept
                ? "Create at least one department (Settings / admin) before documents can be uploaded."
                : "Your account is not linked to a department yet. An administrator must assign you before you can upload."}
            </p>
          </div>
        </div>
      )}

      {storageStatus && !storageStatus.configured && (
        <div className="mx-3 mt-4 flex items-start gap-3 border border-amber-200 bg-amber-50 px-4 py-3 sm:mx-6">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Storage not configured</p>
            <p className="text-xs text-amber-700 mt-0.5">
              {storageStatus.message || "Document uploads will fail until storage is configured."}{" "}
              <a href="/settings" className="underline font-bold">Configure in Settings → System</a>
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6 p-3 sm:p-6">
        {/* Drop Zone */}
        <div
          onDragOver={(e: React.DragEvent) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => files.length === 0 && fileInputRef.current?.click()}
          className={cn(
            "group relative flex min-h-[250px] flex-col items-center justify-center border-2 border-dashed border-zinc-200 bg-white transition-all duration-200 hover:border-zinc-400",
            files.length === 0 && "cursor-pointer",
            isDragging && "border-primary bg-zinc-50",
            files.length > 0 && "cursor-default border-solid border-zinc-200",
          )}
        >
          <input
            type="file"
            multiple
            accept={allowedMimes.join(",")}
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileChange}
          />

          {files.length === 0 ? (
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center bg-zinc-50 group-hover:bg-zinc-100">
                <FileUp className="h-6 w-6 text-zinc-400 group-hover:text-zinc-600" />
              </div>
              <p className="text-base font-medium text-zinc-900">No files selected</p>
              <p className="mt-1 text-sm text-zinc-500">Drag and drop files, or click to select (multiple allowed)</p>

              <div className="mt-6 flex flex-col items-center gap-4">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded border-zinc-200"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  disabled={settingsLoading}
                >
                  <FileUp className="mr-2 h-4 w-4" /> Select files
                </Button>
              </div>

              <p className="mt-6 text-[11px] font-semibold italic uppercase tracking-widest text-zinc-400">
                Supported: {settingsLoading ? "Loading..." : allowedMimes.map((m: string) => m.split("/")[1]?.toUpperCase() || m).join(', ')} • Max {maxSizeMB}MB each
              </p>
            </div>
          ) : (
            <div className="w-full space-y-2 p-3 sm:p-4">
              <div className="flex flex-col gap-2 border-b border-zinc-100 pb-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-zinc-600">
                  {files.length} file{files.length !== 1 ? "s" : ""} selected
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 rounded border-zinc-200 text-xs"
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add files
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs text-zinc-500 hover:text-red-600"
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                      clearAllFiles();
                    }}
                  >
                    Clear all
                  </Button>
                </div>
              </div>
              <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
                {files.map((f, index) => (
                  <div
                    key={`${f.name}-${f.size}-${index}`}
                    className="flex items-center justify-between border border-zinc-200 bg-zinc-50/50 px-3 py-2"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-red-50 text-red-600">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-medium text-zinc-700">{f.name}</span>
                        <p className="text-xs text-zinc-400">
                          {(f.size / 1024 / 1024).toFixed(2)} MB · {f.type.split("/")[1]?.toUpperCase() || f.type}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={(e: React.MouseEvent) => {
                        e.stopPropagation();
                        removeFileAt(index);
                      }}
                      className="h-8 w-8 shrink-0 text-zinc-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {uploadMutation.isPending && uploadBatch.total > 0 && (
                <div className="space-y-1 pt-1">
                  <p className="text-[11px] text-zinc-500">
                    Uploading file {uploadBatch.current} of {uploadBatch.total}
                  </p>
                  <div className="h-1.5 w-full overflow-hidden bg-zinc-100">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-right text-[11px] text-zinc-400">{uploadProgress}%</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fast Intake Tools */}
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="border border-zinc-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-zinc-500" />
              <h2 className="text-sm font-semibold text-zinc-900">
                Quick intake templates
              </h2>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {INTAKE_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => applyTemplate(template)}
                  className={cn(
                    "border px-3 py-2 text-left text-xs transition-colors",
                    description === template.description
                      ? "border-primary bg-blue-50 text-zinc-950"
                      : "border-zinc-200 bg-zinc-50/50 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50",
                  )}
                >
                  <span className="block font-bold">{template.label}</span>
                  <span className="mt-0.5 block text-[11px] text-zinc-500">
                    {template.classification.replace("_", " ")}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border border-zinc-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ScanLine className="h-4 w-4 text-zinc-500" />
                <h2 className="text-sm font-semibold text-zinc-900">
                  Scanner bridge
                </h2>
              </div>
              {scannerBridge.status === "available" ? (
                <Wifi className="h-4 w-4 text-emerald-600" />
              ) : scannerBridge.status === "checking" ? (
                <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
              ) : (
                <WifiOff className="h-4 w-4 text-zinc-400" />
              )}
            </div>
            <p className="text-xs text-zinc-500">
              {scannerBridge.status === "checking"
                ? "Checking this laptop for the local scanner bridge..."
                : scannerBridge.status === "available"
                  ? scannerBridge.scanners.length > 0
                    ? `${scannerBridge.scanners.length} scanner${scannerBridge.scanners.length === 1 ? "" : "s"} detected.`
                    : "Scanner bridge is running. No scanner was reported yet."
                  : "Scanner bridge is not installed or not running. File upload still works normally."}
            </p>
            {scannerBridge.status === "unavailable" && (
              <a
                href="/downloads/ubumwe-scanner-bridge-windows.zip"
                download
                className="mt-4 inline-flex h-9 w-full items-center justify-center rounded border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
              >
                <Download className="mr-2 h-3.5 w-3.5" />
                Install scanner bridge
              </a>
            )}
            {scannerBridge.status === "available" && scannerBridge.scanners.length > 0 && (
              <div className="mt-4 space-y-3">
                <select
                  className="flex h-9 w-full rounded border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-950 focus:ring-offset-2"
                  value={selectedScannerId}
                  onChange={(e) => setSelectedScannerId(e.target.value)}
                  disabled={isScanning}
                >
                  {scannerBridge.scanners.map((scanner) => (
                    <option key={scanner.id} value={scanner.id}>
                      {scanner.name}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full rounded border-zinc-200 text-xs"
                  onClick={handleScanPage}
                  disabled={isScanning}
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      Scanning page
                    </>
                  ) : (
                    <>
                      <ScanLine className="mr-2 h-3.5 w-3.5" />
                      Scan page to batch
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Details Accordion */}
        <Accordion type="single" collapsible defaultValue="details" className="w-full">
          <AccordionItem value="details" className="border border-zinc-200 bg-white px-4">
            <AccordionTrigger className="hover:no-underline">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-zinc-400" />
                <span className="text-sm font-semibold uppercase tracking-wider">Details</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="grid grid-cols-1 gap-6 pt-4 md:grid-cols-12 md:gap-8">
              <div className="space-y-6 md:col-span-12 lg:col-span-7">
                <div className="space-y-2">
                  <Label className="text-[12px] font-bold uppercase text-zinc-500">
                    Description *
                  </Label>
                  <Textarea
                    placeholder="Provide a description of the document (at least 3 characters)…"
                    className="min-h-[120px] rounded border-zinc-200 focus-visible:ring-primary"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                  <p className="text-[11px] text-zinc-400">
                    At least {DESCRIPTION_MIN_LEN} characters. Same description is applied to every file in this batch.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className="text-[12px] font-bold uppercase text-zinc-500">
                    Department *
                  </Label>
                  {deptsLoading ? (
                    <p className="text-xs text-zinc-500">Loading departments…</p>
                  ) : uploadDepts.length === 0 ? (
                    <p className="text-xs text-zinc-500 italic">
                      No department available for your account.
                    </p>
                  ) : uploadDepts.length === 1 ? (
                    <Input
                      readOnly
                      value={uploadDepts[0]!.name}
                      className="rounded border-zinc-200 bg-zinc-50 font-medium"
                    />
                  ) : (
                    <select
                      required
                      className="flex h-10 w-full rounded border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-950 focus:ring-offset-2"
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                    >
                      <option value="">Select department…</option>
                      {uploadDepts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <p className="text-[11px] text-zinc-400">
                    Documents are visible to users in this department (unless they have cross-department access).
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label className="text-[12px] font-bold uppercase text-zinc-500">
                      Categories *
                    </Label>
                    <AddCategoryDialog onAdd={(cat: any) => toggleCategory(cat.id)} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {dynamicCategories.length === 0 ? (
                      <p className="text-xs text-zinc-500 italic">No categories available.</p>
                    ) : (
                      dynamicCategories.map((cat: any) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          className={cn(
                            "inline-flex items-center border px-3 py-1 text-xs font-medium transition-colors",
                            categories.includes(cat.id)
                              ? "border-primary bg-primary text-white"
                              : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100",
                          )}
                        >
                          {cat.name}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-4 pt-2">
                  <Label className="text-[12px] font-bold uppercase text-zinc-500">
                    Security Classification
                  </Label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {CLASSIFICATIONS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setClassification(c.id)}
                        className={cn(
                          "flex flex-col items-start gap-2 border p-4 text-left transition-all",
                          classification === c.id
                            ? "border-primary ring-1 ring-primary"
                            : "border-zinc-200 hover:border-zinc-400",
                        )}
                      >
                        <c.icon className={cn("h-5 w-5", c.color)} />
                        <div className="space-y-1">
                          <span className="text-sm font-bold">{c.label}</span>
                          <p className="text-[10px] uppercase tracking-tighter text-zinc-500">
                            {c.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-6 border-zinc-100 pt-6 md:col-span-12 lg:col-span-5 lg:mt-0 lg:border-l lg:pl-8 lg:pt-0">
                <div className="space-y-2">
                  <Label className="text-[12px] font-bold uppercase text-zinc-500">Notes</Label>
                  <Textarea
                    placeholder="Add additional context about this specific document..."
                    className="min-h-[120px] rounded border-zinc-200 focus-visible:ring-primary"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-[12px] font-bold uppercase text-zinc-500">Owner</Label>
                  <Input
                    disabled
                    value={user?.name ?? user?.email ?? "Current User"}
                    className="rounded border-zinc-200 bg-zinc-50 font-medium disabled:opacity-100"
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>


        </Accordion>

        {/* Error / Success Messages */}
        {files.length > 0 && (
          <div className="grid gap-3 border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600 sm:grid-cols-3">
            <div>
              <span className="block text-[10px] font-bold uppercase text-zinc-400">
                Batch
              </span>
              <span className="font-semibold text-zinc-900">
                {files.length} file{files.length === 1 ? "" : "s"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-zinc-400">
                Total size
              </span>
              <span className="font-semibold text-zinc-900">
                {totalFileSizeMB.toFixed(2)} MB
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-zinc-400">
                Metadata
              </span>
              <span className="font-semibold text-zinc-900">
                {description.trim().length >= DESCRIPTION_MIN_LEN &&
                categories.length > 0 &&
                departmentId.trim()
                  ? "Ready"
                  : "Needs details"}
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-100 px-4 py-3">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-100 px-4 py-3">
            <Check className="h-4 w-4 shrink-0" />
            {files.length === 1
              ? "Document uploaded successfully! Redirecting to documents…"
              : `${files.length} documents uploaded successfully! Redirecting to documents…`}
          </div>
        )}

        {/* Submit */}
        <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-6 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="rounded"
            onClick={() => router.back()}
            disabled={uploadMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              uploadMutation.isPending ||
              files.length === 0 ||
              success ||
              cannotUpload ||
              !departmentId.trim()
            }
            className="rounded bg-primary px-6 text-white hover:bg-[#0070d9] sm:px-8"
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading {uploadProgress}%
              </>
            ) : (
              <>
                <FileUp className="mr-2 h-4 w-4" />
                {files.length <= 1
                  ? "Submit for review"
                  : `Submit ${files.length} files for review`}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
    </RouteGuard>
  );
}
