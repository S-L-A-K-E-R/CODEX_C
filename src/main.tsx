import { createRoot } from "react-dom/client";
import { SyntaxProvider } from "./editor/SyntaxSettings.tsx";
import App from "./App.tsx";
import { AppErrorBoundary } from "./components/SiteStatus.tsx";
import "./styles.css";
import { LanguageProvider } from "./i18n/Language.tsx";
import { ThemeProvider } from "./theme/Theme.tsx";
createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <ThemeProvider>
      <AppErrorBoundary>
        <SyntaxProvider>
          <App />
        </SyntaxProvider>
      </AppErrorBoundary>
    </ThemeProvider>
  </LanguageProvider>,
);
