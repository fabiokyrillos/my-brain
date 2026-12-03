import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Users, UserPlus, Mail, Clock, X } from "lucide-react";
import { useHouseholdMembers, useHouseholdInvites, useSendInvite, useDeleteInvite } from "@/hooks/useHousehold";
import { toast } from "sonner";

const HouseholdMembers = () => {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const { data: members = [] } = useHouseholdMembers();
  const { data: invites = [] } = useHouseholdInvites();
  const sendInvite = useSendInvite();
  const deleteInvite = useDeleteInvite();

  const handleInvite = async () => {
    if (!email.trim()) return;
    try {
      await sendInvite.mutateAsync({ email, displayName: displayName.trim() || undefined });
      toast.success("Convite enviado!");
      setEmail("");
      setDisplayName("");
    } catch (error: any) {
      toast.error(error.message || "Erro ao enviar convite");
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    try {
      await deleteInvite.mutateAsync(inviteId);
      toast.success("Convite removido");
    } catch {
      toast.error("Erro ao remover convite");
    }
  };

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          Membros da Casa
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current members */}
        <div className="space-y-2">
          {members.map((member: any) => (
            <div key={member.id} className="flex items-center gap-3 p-2 rounded-lg bg-muted/50">
              <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-medium text-primary">
                {(member.profiles?.display_name || "U")[0].toUpperCase()}
              </div>
              <span className="text-sm font-medium flex-1">
                {member.profiles?.display_name || "Sem nome"}
              </span>
              <Badge variant="secondary" className="text-xs">Ativo</Badge>
            </div>
          ))}
        </div>

        {/* Pending invites */}
        {invites.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" /> Convites pendentes
            </p>
            {invites.map((invite: any) => (
              <div key={invite.id} className="flex items-center gap-3 p-2 rounded-lg bg-muted/30">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1 min-w-0">
                  {invite.display_name && (
                    <span className="text-sm font-medium block truncate">{invite.display_name}</span>
                  )}
                  <span className="text-sm text-muted-foreground truncate block">{invite.invited_email}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0"
                  onClick={() => handleDeleteInvite(invite.id)}
                  disabled={deleteInvite.isPending}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Invite form */}
        <div className="space-y-2">
          <Input
            placeholder="Nome do convidado"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="text-sm"
          />
          <div className="flex gap-2">
            <Input
              placeholder="Email do convidado"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleInvite()}
              className="text-sm"
            />
            <Button
              size="sm"
              onClick={handleInvite}
              disabled={sendInvite.isPending || !email.trim()}
              className="gap-1 shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Convidar
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default HouseholdMembers;
