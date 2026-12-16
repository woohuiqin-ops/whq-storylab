import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  full_name: string;
  role: "student" | "teacher";
};

/** The signed-in user's profile, or a redirect to /login. */
export async function requireProfile(role?: Profile["role"]): Promise<Profile> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .single();
  if (!profile) redirect("/login");

  if (role && profile.role !== role) {
    redirect(profile.role === "teacher" ? "/teacher" : "/student");
  }
  return profile as Profile;
}
