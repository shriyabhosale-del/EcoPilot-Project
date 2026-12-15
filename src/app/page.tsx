import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/auth";

export default async function HomePage() {
  const context = await getAuthenticatedContext();
  if (context) {
    redirect("/dashboard");
  }
  redirect("/login");
}
