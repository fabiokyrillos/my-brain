import { useState } from "react";
import { Bell } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { notificationsSupported, showDeviceNotification } from "@/lib/deviceNotifications";

export function TipNotificationSettings() {
  const supported = notificationsSupported();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    supported ? Notification.permission : "unsupported",
  );

  const enable = async () => {
    if (window.top !== window.self) {
      toast("Abra o app em uma aba própria ou no app instalado para ativar as notificações.");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      await showDeviceNotification("Notificações ativadas", "Você será avisado quando uma dica for editada ou excluída.");
    } else {
      toast("Permissão negada. Libere as notificações nas configurações do navegador.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="h-4 w-4" /> Notificações de dicas
        </CardTitle>
        <CardDescription>Receba um aviso no celular quando alguém editar ou excluir uma dica.</CardDescription>
      </CardHeader>
      <CardContent>
        {permission === "unsupported" ? (
          <p className="text-sm text-muted-foreground">Este navegador não permite notificações. No iPhone, instale o app na tela inicial primeiro.</p>
        ) : permission === "granted" ? (
          <p className="text-sm text-muted-foreground">Notificações ativadas neste aparelho.</p>
        ) : (
          <Button onClick={enable} size="sm">Ativar notificações</Button>
        )}
      </CardContent>
    </Card>
  );
}
