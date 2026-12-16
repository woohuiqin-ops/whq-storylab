import Link from "next/link";
import { signOut } from "@/app/actions/auth";

export function Header({ name, role }: { name?: string; role?: "student" | "teacher" }) {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href={role === "teacher" ? "/teacher" : role ? "/student" : "/"} className="text-lg font-bold text-indigo-700">
          StoryLab <span className="font-normal text-stone-500">by WHQ</span>
        </Link>
        {name && (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-stone-600">
              {name} · {role === "teacher" ? "Teacher" : "Student"}
            </span>
            <form action={signOut}>
              <button className="btn-secondary !py-1">Sign out</button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
