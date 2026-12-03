import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { usePendingInvites, useAcceptInvite } from "@/hooks/useHousehold";
import { toast } from "sonner";
import { Users } from "lucide-react";

const PendingInviteChecker = () => {
  const { data: invites = [] } = usePendingInvites();
  const acceptInvite = useAcceptInvite();
  const [open, setOpen] = useState(false);
  const [currentInvite, setCurrentInvite] = useState<any>(null);

  useEffect(() => {
    if (invites.length > 0 && !currentInvite) {
      setCurrentInvite(invites[0]);
      setOpen(true);
    }
  }, [invites, currentInvite]);

  const handleAccept = async () => {
    if (!currentInvite) return;
    try {
      await acceptInvite.mutateAsync(currentInvite.id);
      toast.success("Convite aceito! Agora vocês compartilham os dados.");
      setOpen(false);
      setCurrentInvite(null);
    } catch (error: any) {
      toast.error(error.message || "Erro ao aceitar convite");
    }
  };

  const handleDecline = () => {
    setOpen(false);
    setCurrentInvite(null);
  };

  if (!currentInvite) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Convite para compartilhar dados
          </DialogTitle>
          <DialogDescription>
            Você foi convidado(a) para o grupo "{currentInvite.households?.name || 'Minha Casa'}". 
            Ao aceitar, vocês compartilharão finanças, viagens e organização da casa.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 justify-end pt-2">
          <Button variant="outline" onClick={handleDecline}>Recusar</Button>
          <Button onClick={handleAccept} disabled={acceptInvite.isPending}>
            {acceptInvite.isPending ? "Aceitando..." : "Aceitar convite"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PendingInviteChecker;
