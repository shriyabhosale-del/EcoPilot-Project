import React from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/auth";
import { Sidebar } from "@/components/Sidebar";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await getAuthenticatedContext();
  if (!context) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      <Sidebar business={context.business} user={context.user} />
      <main className="flex-1 overflow-x-hidden">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
