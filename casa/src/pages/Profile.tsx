import { useState, useEffect, useRef } from "react";
import { ArrowLeft, Camera, Moon, Sun, Bell, User } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useProfile, useUpsertProfile, useUploadAvatar } from "@/hooks/useProfile";
import NotificationSettings from "@/components/NotificationSettings";
import { CacheSettings } from "@/components/CacheSettings";
import { TipNotificationSettings } from "@/components/TipNotificationSettings";
import { VersionInfo } from "@/components/VersionInfo";
import HouseholdMembers from "@/components/HouseholdMembers";

const Profile = () => {
  const { data: profile, isLoading } = useProfile();
  const upsertProfile = useUpsertProfile();
  const uploadAvatar = useUploadAvatar();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [darkMode, setDarkMode] = useState(true);
  const [nameEdited, setNameEdited] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setEmail(user.email ?? "");
    });
  }, []);

  useEffect(() => {
    if (profile?.display_name && !nameEdited) {
      setDisplayName(profile.display_name);
    }
  }, [profile, nameEdited]);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    setDarkMode(saved !== "light");
  }, []);

  const toggleTheme = () => {
    const next = darkMode ? "light" : "dark";
    setDarkMode(!darkMode);
    localStorage.setItem("theme", next);
    document.documentElement.classList.toggle("light", next === "light");
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const handleSaveName = async () => {
    if (!displayName.trim()) return;
    try {
      await upsertProfile.mutateAsync({ display_name: displayName.trim() });
      toast.success("Nome atualizado!");
      setNameEdited(false);
    } catch {
      toast.error("Erro ao salvar nome");
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Imagem deve ter no máximo 2MB");
      return;
    }
    try {
      await uploadAvatar.mutateAsync(file);
      toast.success("Foto atualizada!");
    } catch {
      toast.error("Erro ao enviar foto");
    }
  };

  const initials = displayName
    ? displayName.slice(0, 2).toUpperCase()
    : email
      ? email.slice(0, 2).toUpperCase()
      : "U";

  return (
    <div className="flex-1 p-4 md:p-6 pb-24 md:pb-6 overflow-x-hidden overflow-y-auto">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link to="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-2xl font-bold">Perfil</h1>
        </div>

        {/* Avatar + Name */}
        <Card className="border-border">
          <CardContent className="p-6">
            <div className="flex flex-col items-center gap-4">
              {/* Avatar */}
              <div className="relative group">
                <Avatar className="h-24 w-24">
                  {profile?.avatar_url ? (
                    <AvatarImage src={profile.avatar_url} alt="Avatar" />
                  ) : null}
                  <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 flex items-center justify-center bg-background/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Camera className="h-6 w-6 text-foreground" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
              </div>

              {/* Display Name */}
              <div className="w-full space-y-2">
                <Label htmlFor="displayName">Nome de exibição</Label>
                <div className="flex gap-2">
                  <Input
                    id="displayName"
                    placeholder="Seu nome"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      setNameEdited(true);
                    }}
                  />
                  {nameEdited && displayName.trim() && (
                    <Button onClick={handleSaveName} disabled={upsertProfile.isPending}>
                      Salvar
                    </Button>
                  )}
                </div>
              </div>

              {/* Email (read-only) */}
              <div className="w-full space-y-2">
                <Label>E-mail</Label>
                <Input value={email} disabled className="opacity-60" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Theme */}
        <Card className="border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {darkMode ? (
                  <Moon className="h-4 w-4 text-primary flex-shrink-0" />
                ) : (
                  <Sun className="h-4 w-4 text-primary flex-shrink-0" />
                )}
                <div>
                  <h3 className="font-medium text-sm">Tema</h3>
                  <p className="text-xs text-muted-foreground">
                    {darkMode ? "Modo escuro ativo" : "Modo claro ativo"}
                  </p>
                </div>
              </div>
              <Switch checked={darkMode} onCheckedChange={toggleTheme} />
            </div>
          </CardContent>
        </Card>

        {/* Household Members */}
        <HouseholdMembers />

        {/* Notifications */}
        <NotificationSettings />

        {/* Cache offline */}
        <TipNotificationSettings />
        <CacheSettings />

        {/* Versão do app */}
        <VersionInfo />
      </div>
    </div>
  );
};

export default Profile;
