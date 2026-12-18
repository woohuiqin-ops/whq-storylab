import Image from "next/image";
import Link from "next/link";

/** Full WHQ Learning Hub logo with the StoryLab name, for sign-in pages. */
export function BrandLogo() {
  return (
    <Link href="/" className="flex flex-col items-center gap-2">
      <Image src="/brand/whq-logo.png" alt="WHQ Learning Hub" width={180} height={122} priority />
      <span className="font-serif text-2xl font-semibold text-navy-700">StoryLab</span>
    </Link>
  );
}
