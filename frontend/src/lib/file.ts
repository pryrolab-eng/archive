import { api } from "./api";
import { Document } from "./types";

/**
 * Reusable utility to download a document from the backend.
 * Handles authentication headers, one-time security tokens, and browser trigger.
 */
export async function downloadDocument(doc: Document, emitToast?: (options: any) => void) {
  try {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
    const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
    
    // 1. Get a one-time download token for security (bypasses IDM auto-capture)
    const tokenRes = await fetch(`${apiBase}/documents/${doc.id}/token`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!tokenRes.ok) {
      throw new Error("Failed to secure download token.");
    }

    const { token: downloadToken } = await tokenRes.json();
    
    // 2. Use the one-time token to get the actual file
    // We append the token to the URL so IDM can't reuse it
    const url = `${apiBase}/documents/${doc.id}/download?token=${downloadToken}`;
    
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Failed to download: ${response.statusText}`);
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    
    const a = window.document.createElement("a");
    a.href = downloadUrl;
    a.download = doc.originalFilename;
    window.document.body.appendChild(a);
    a.click();
    
    // Cleanup
    window.document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    console.error("Error downloading document:", error);
    if (emitToast) {
      emitToast({
        name: "Download Failed",
        message: "Could not retrieve the document. Please ensure you have permission.",
      });
    } else {
      alert("Failed to download the document. Please ensure you have permission.");
    }
  }
}
