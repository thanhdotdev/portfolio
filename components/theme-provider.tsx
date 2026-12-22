"use client";
import { ThemeProvider as Provider } from "next-themes";
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <Provider
      attribute="class"
      themes={["light", "dark", "paper"]}
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </Provider>
  );
}
