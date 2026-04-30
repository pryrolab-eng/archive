import { Injectable } from '@nestjs/common';
import { Response } from 'express';

export interface DocumentUploadedEvent {
  type: 'document.uploaded';
  documentId: string;
  title: string;
  uploadedBy: string;
  classification: string;
  createdAt: string;
}

export type AppEvent = DocumentUploadedEvent;

@Injectable()
export class EventsService {
  private clients = new Map<string, Response>();

  addClient(res: Response): string {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.clients.set(id, res);
    return id;
  }

  removeClient(id: string) {
    this.clients.delete(id);
  }

  emit(event: AppEvent) {
    const data = `data: ${JSON.stringify(event)}\n\n`;
    this.clients.forEach((res) => {
      try {
        res.write(data);
      } catch {
        // client disconnected
      }
    });
  }
}
