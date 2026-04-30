"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ShieldCheck, FileText, CheckCircle2 } from "lucide-react";
import { useNotificationPreferences, useUpdateNotificationPreference } from "@/hooks/use-notification-preferences";
import type { NotificationType } from "@/lib/types";

const PREFERENCE_CONFIG: {
  type: NotificationType;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    type: "ACCESS_REQUEST_SUBMITTED",
    label: "New Access Requests",
    description: "Get notified when a user submits a request to access a document you can review.",
    icon: <ShieldCheck className="h-5 w-5 text-zinc-500" />,
  },
  {
    type: "DOCUMENT_PENDING_APPROVAL",
    label: "Documents Pending Approval",
    description: "Get notified when a new document is uploaded and awaiting your approval.",
    icon: <FileText className="h-5 w-5 text-zinc-500" />,
  },
  {
    type: "ACCESS_REQUEST_RESOLVED",
    label: "Access Request Updates",
    description: "Get notified when one of your access requests is approved or rejected.",
    icon: <CheckCircle2 className="h-5 w-5 text-zinc-500" />,
  },
];

export function NotificationsSettings() {
  const { data: preferences = [], isLoading } = useNotificationPreferences();
  const updatePref = useUpdateNotificationPreference();

  const getEnabled = (type: NotificationType) => {
    const pref = preferences.find((p) => p.type === type);
    return pref ? pref.enabled : true; // default enabled
  };

  const handleToggle = (type: NotificationType, current: boolean) => {
    updatePref.mutate({ type, enabled: !current });
  };

  return (
    <Card className="rounded border-zinc-200">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Notification Preferences</CardTitle>
        <CardDescription>
          Choose which events you want to be notified about. You can always change these later.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
          </div>
        ) : (
          <div className="space-y-0 divide-y divide-zinc-100">
            {PREFERENCE_CONFIG.map(({ type, label, description, icon }) => {
              const enabled = getEnabled(type);
              const isPending = updatePref.isPending && updatePref.variables?.type === type;

              return (
                <div key={type} className="flex items-start justify-between gap-6 py-5">
                  <div className="flex items-start gap-4">
                    <div className="mt-0.5 shrink-0">{icon}</div>
                    <div>
                      <p className="text-sm font-medium text-zinc-900">{label}</p>
                      <p className="text-xs text-zinc-500 mt-0.5 max-w-sm">{description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    disabled={isPending}
                    onClick={() => handleToggle(type, enabled)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none disabled:opacity-50 ${
                      enabled ? "bg-primary" : "bg-zinc-200"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                        enabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
