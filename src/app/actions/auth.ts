"use server";

import { redirect } from "next/navigation";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string } | undefined;

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const teacherCode = String(formData.get("teacher_code") ?? "").trim();
  const isTeacher = formData.get("role") === "teacher";

  if (!fullName || !email) return { error: "Please enter your name and email." };
  if (password.length < 8) return { error: "Your password needs at least 8 characters." };
  if (isTeacher && teacherCode !== process.env.TEACHER_SIGNUP_CODE) {
    return { error: "That teacher code is not right. Ask WHQ Learning Hub for the code." };
  }

  // Accounts are created on the server so students don't need to confirm an email.
  const admin = createAdminClient();
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
    app_metadata: { role: isTeacher ? "teacher" : "student" },
  });
  if (error) {
    return {
      error: /already/i.test(error.message)
        ? "An account with this email already exists. Try signing in."
        : "We couldn't create your account. Please try again.",
    };
  }

  // Supabase adds app_metadata after the sign-up trigger has already created the
  // profile, so set the name and role here with the service key.
  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ id: created.user.id, full_name: fullName, role: isTeacher ? "teacher" : "student" });
  if (profileError) return { error: "Your account was created, but setting it up failed. Please contact WHQ Learning Hub." };

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) return { error: "Account created. Please sign in." };
  redirect(isTeacher ? "/teacher" : "/student");
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: "Email or password is not right." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();
  redirect(profile?.role === "teacher" ? "/teacher" : "/student");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
