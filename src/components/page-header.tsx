import { ThemeToggle } from "@/components/theme-toggle";

export function PageHeader({ title }: { title: string }) {
  return (
    <header className="mb-6 flex items-center justify-between gap-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <ThemeToggle />
    </header>
  );
}
