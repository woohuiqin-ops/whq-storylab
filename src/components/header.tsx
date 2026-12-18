import Image from "next/image";
import Link from "next/link";
import { signOut } from "@/app/actions/auth";

export function Header({ name, role }: { name?: string; role?: "student" | "teacher" }) {
  return (
    <header className="border-b-2 border-gold-500 bg-navy-700 text-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href={role === "teacher" ? "/teacher" : role ? "/student" : "/"} className="flex items-center gap-3">
          <Image src="/brand/whq-emblem.png" alt="" width={44} height={36} priority />
          <span className="leading-tight">
            <span className="block font-serif text-xl font-semibold">StoryLab</span>
            <span className="block text-[10px] uppercase tracking-[0.25em] text-gold-300">WHQ Learning Hub</span>
          </span>
        </Link>
        {name ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-navy-100 sm:inline">
              {name} · {role === "teacher" ? "Teacher" : "Student"}
            </span>
            <form action={signOut}>
              <button className="rounded-lg border border-gold-500 px-3 py-1 text-sm font-semibold text-gold-300 hover:bg-navy-600">
                Sign out
              </button>
            </form>
          </div>
        ) : (
          <Link href="/login" className="rounded-lg border border-gold-500 px-3 py-1 text-sm font-semibold text-gold-300 hover:bg-navy-600">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
