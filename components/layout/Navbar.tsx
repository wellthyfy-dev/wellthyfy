"use client";

import { ChevronDown, Menu, Phone } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import CourseSearch from "@/components/layout/CourseSearch";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/ui/Logo";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { canUseFacultyArea } from "@/lib/faculty";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { navLinks, siteConfig } from "@/lib/site";

/** Course areas shown under "Explore"; each anchors to its section on /courses. */
const EXPLORE = [
  { label: "Wellness", href: "/courses#wellness", hint: "Nutrition, yoga, stress" },
  { label: "Wealth", href: "/courses#wealth", hint: "Money, investing, business" },
  { label: "Happiness", href: "/courses#happiness", hint: "Mindset, relationships" },
  { label: "Career skills", href: "/courses#professional", hint: "Beautician, yoga, marketing" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [account, setAccount] = useState<{ label: string; href: string } | null>(null);
  const [open, setOpen] = useState(false);

  // Read auth in the browser rather than in the layout: touching cookies
  // server-side would make every marketing page render dynamically.
  useEffect(() => {
    const supabase = createClient();
    let alive = true;

    const load = async (userId: string | undefined) => {
      if (!userId) {
        if (alive) setAccount(null);
        return;
      }
      if (alive) setAccount((a) => a ?? { label: "My learning", href: "/dashboard" });
      const { data } = await supabase
        .from("profiles")
        .select("role, is_admin, email")
        .eq("id", userId)
        .maybeSingle();
      if (!alive) return;
      if (data?.is_admin) setAccount({ label: "Admin", href: "/admin" });
      // Same rule as /dashboard: faculty role AND a @wellthyfy.in address.
      else if (data && canUseFacultyArea(data)) setAccount({ label: "Faculty dashboard", href: "/dashboard" });
      else setAccount({ label: "My learning", href: "/dashboard" });
    };

    supabase.auth.getUser().then(({ data }) => load(data.user?.id));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        load(session?.user?.id);
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  // "Home" is the logo; "Courses" lives under Explore.
  const links = navLinks.filter((l) => l.href !== "/" && l.href !== "/courses");

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-white">
      <nav
        aria-label="Primary"
        className="container-page flex h-[4.5rem] items-center gap-3 lg:h-20 lg:gap-5"
      >
        <Link href="/" className="shrink-0" aria-label={`${siteConfig.name} home`}>
          <Logo variant="header" priority />
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="hidden items-center gap-1 rounded-md px-2 py-2 text-sm text-ink hover:text-well-700 lg:inline-flex"
              />
            }
          >
            Explore
            <ChevronDown className="size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {EXPLORE.map((item) => (
              <DropdownMenuItem
                key={item.href}
                render={<Link href={item.href} />}
                className="flex-col items-start gap-0.5 py-2"
              >
                <span className="font-medium text-ink">{item.label}</span>
                <span className="text-xs text-ink-soft">{item.hint}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/courses" />} className="font-medium">
              Browse all courses
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <CourseSearch className="hidden flex-1 md:block" />

        <ul className="hidden items-center xl:flex">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-2 text-sm transition-colors hover:text-well-700",
                  isActive(link.href) ? "font-medium text-well-700" : "text-ink",
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/become-a-faculty"
              className="rounded-md px-3 py-2 text-sm text-ink transition-colors hover:text-well-700"
            >
              Teach on Wellthyfy
            </Link>
          </li>
        </ul>

        <div className="ml-auto hidden items-center gap-2 lg:flex">
          {account ? (
            <Link href={account.href} className={cn(buttonVariants(), "h-10 px-4 text-sm font-semibold")}>
              {account.label}
            </Link>
          ) : (
            <>
              <Link
                href="/student"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-10 border-ink px-4 text-sm font-semibold text-ink",
                )}
              >
                Log in
              </Link>
              <Link
                href="/signup?role=student"
                className={cn(buttonVariants(), "h-10 bg-ink px-4 text-sm font-semibold hover:bg-ink/85")}
              >
                Sign up
              </Link>
            </>
          )}
        </div>

        {/* Mobile */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                className="ml-auto lg:hidden"
                aria-label="Open menu"
              />
            }
          >
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent side="right" className="w-[85vw] max-w-sm gap-0 p-0">
            <SheetTitle className="border-b border-border px-5 py-4 text-base">Menu</SheetTitle>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <CourseSearch onDone={() => setOpen(false)} />

              <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Explore
              </p>
              <ul className="mt-2">
                {EXPLORE.map((item) => (
                  <li key={item.href}>
                    <SheetClose
                      render={<Link href={item.href} />}
                      className="block rounded-md py-2.5 text-sm text-ink hover:text-well-700"
                    >
                      {item.label}
                    </SheetClose>
                  </li>
                ))}
              </ul>

              <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Wellthyfy
              </p>
              <ul className="mt-2">
                {[...navLinks, { label: "Teach on Wellthyfy", href: "/become-a-faculty" }].map(
                  (link) => (
                    <li key={link.href}>
                      <SheetClose
                        render={<Link href={link.href} />}
                        className={cn(
                          "block rounded-md py-2.5 text-sm hover:text-well-700",
                          isActive(link.href) ? "font-medium text-well-700" : "text-ink",
                        )}
                      >
                        {link.label}
                      </SheetClose>
                    </li>
                  ),
                )}
              </ul>
            </div>

            <div className="grid gap-2 border-t border-border p-5">
              {account ? (
                <SheetClose
                  render={<Link href={account.href} />}
                  className={cn(buttonVariants(), "h-11 text-sm font-semibold")}
                >
                  {account.label}
                </SheetClose>
              ) : (
                <>
                  <SheetClose
                    render={<Link href="/signup?role=student" />}
                    className={cn(buttonVariants(), "h-11 bg-ink text-sm font-semibold hover:bg-ink/85")}
                  >
                    Sign up
                  </SheetClose>
                  <SheetClose
                    render={<Link href="/student" />}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-11 border-ink text-sm font-semibold text-ink",
                    )}
                  >
                    Log in
                  </SheetClose>
                </>
              )}
              <a
                href={siteConfig.phoneHref}
                className="mt-1 flex items-center justify-center gap-2 py-2 text-sm text-ink-soft hover:text-ink"
              >
                <Phone className="size-4" />
                {siteConfig.phone}
              </a>
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </header>
  );
}
