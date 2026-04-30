import { createContext, useContext } from "react";
import { DocumentPermission } from "@/hooks/use-access-requests";

export interface DocumentContext {
  documentId: string;
  documentTitle: string;
  permission: DocumentPermission;
}

export interface RequestAccessContextType {
  isOpen: boolean;
  context: DocumentContext | null;
  open: (ctx: DocumentContext) => void;
  close: () => void;
}

export const RequestAccessContext = createContext<
  RequestAccessContextType | undefined
>(undefined);

export function useRequestAccess(): RequestAccessContextType {
  const ctx = useContext(RequestAccessContext);
  if (ctx === undefined) {
    throw new Error(
      "useRequestAccess must be used within a RequestAccessProvider"
    );
  }
  return ctx;
}
