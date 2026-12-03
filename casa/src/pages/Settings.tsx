import { useState, useEffect } from "react";
import { ArrowLeft, User, Palette, Bell, LogOut, Moon, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import NotificationSettings from "@/components/NotificationSettings";
import HouseholdMembers from "@/components/HouseholdMembers";
import { CategoryManager } from "@/components/CategoryManager";
import { CacheSettings } from "@/components/CacheSettings";
import { VersionInfo } from "@/components/VersionInfo";

const Settings = () => {
  const [email, setEmail] = useState("");
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setEmail(user.email ?? "");
    });
  }, []);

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

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Sessão encerrada");
  };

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
          <h1 className="text-2xl font-bold">Configurações</h1>
        </div>

        {/* Profile */}
        <Card className="border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center">
                <User className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm">Perfil</h3>
                <p className="text-sm text-muted-foreground truncate">{email || "Carregando..."}</p>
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

        {/* Categories */}
        <CategoryManager />

        {/* Notifications */}
        <NotificationSettings />

        {/* Cache offline */}
        <CacheSettings />

        {/* Versão do app */}
        <VersionInfo />

        {/* Logout */}
        <Button
          variant="outline"
          className="w-full gap-2 border-destructive/40 text-destructive hover:bg-destructive/10"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4" />
          Sair da conta
        </Button>
      </div>
    </div>
  );
};

export default Settings;
