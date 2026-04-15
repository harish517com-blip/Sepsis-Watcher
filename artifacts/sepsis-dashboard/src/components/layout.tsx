import { Link, useLocation } from "wouter";
import { Activity, History, Moon, Sun, AlertTriangle } from "lucide-react";
import { useTheme } from "./theme-provider";
import { Button } from "./ui/button";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 w-full border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-14 items-center max-w-[1400px] mx-auto px-4">
          <div className="flex items-center gap-2 font-bold text-lg text-primary mr-8">
            <Activity className="h-5 w-5" />
            <span>SepsisWatch<span className="text-foreground">Pro</span></span>
          </div>

          <nav className="flex items-center space-x-1 flex-1">
            <Link href="/" className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${location === "/" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"}`}>
              Dashboard
            </Link>
            <Link href="/history" className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${location === "/history" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"}`}>
              History
            </Link>
          </nav>

          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
              <span className="sr-only">Toggle theme</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 container max-w-[1400px] mx-auto p-4 md:p-6 space-y-6">
        {children}
      </main>
    </div>
  );
}
