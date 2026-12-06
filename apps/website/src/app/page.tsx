import { Navbar } from "@/components/navbar";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <h1 className="text-4xl font-medium tracking-tight">DocFlow</h1>
        <p className="mt-3 text-muted-foreground">Website content goes here.</p>
      </main>
    </>
  );
}
