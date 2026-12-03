import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bell, Check, Loader2 } from "lucide-react";
import { useUserSettings, useUpsertUserSettings } from "@/hooks/useUserSettings";
import { toast } from "sonner";

const NotificationSettings = () => {
  const { data: settings, isLoading } = useUserSettings();
  const upsert = useUpsertUserSettings();
  const currentHour = settings?.notification_hour ?? 9;

  const handleChange = (value: string) => {
    const hour = parseInt(value);
    upsert.mutate({ notification_hour: hour }, {
      onSuccess: () => toast.success(`Notificações configuradas para ${hour}h`),
      onError: () => toast.error("Erro ao salvar configuração"),
    });
  };

  if (isLoading) {
    return (
      <Card className="border-border">
        <CardContent className="p-4 flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Carregando...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Bell className="h-4 w-4 text-primary flex-shrink-0" />
            <div className="min-w-0">
              <h3 className="font-medium text-sm">Notificações diárias</h3>
              <p className="text-xs text-muted-foreground">Horário do envio automático (BRT)</p>
            </div>
          </div>
          <Select value={String(currentHour)} onValueChange={handleChange} disabled={upsert.isPending}>
            <SelectTrigger className="w-[90px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 24 }, (_, i) => (
                <SelectItem key={i} value={String(i)}>
                  {String(i).padStart(2, "0")}:00
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
};

export default NotificationSettings;
