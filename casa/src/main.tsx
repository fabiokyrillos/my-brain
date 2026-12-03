import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { adoptLegacySession } from "@/integrations/supabase/client";

// Render only once a session saved by the previous client has been carried
// over, so the first screen is never a sign-in page for a signed-in person.
adoptLegacySession().finally(() => {
  createRoot(document.getElementById("root")!).render(<App />);
});
