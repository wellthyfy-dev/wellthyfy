import type { Metadata } from "next";
import CourseShelf from "@/components/home/CourseShelf";
import HomeHero from "@/components/home/HomeHero";
import HowItWorks from "@/components/home/HowItWorks";
import TeachBand from "@/components/home/TeachBand";
import TopicGrid from "@/components/home/TopicGrid";
import ValueStrip from "@/components/home/ValueStrip";
import Testimonials from "@/components/sections/Testimonials";
import OrganizationJsonLd from "@/components/seo/OrganizationJsonLd";
import type { Course } from "@/lib/platform";
import { pageMetadata } from "@/lib/seo";
import { listPublishedCourses } from "@/lib/supabase/public";

/** Re-check published courses every 5 min, so changes made directly in the DB still appear. */
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Wellthyfy Lifestyle Ventures | Official Website, Puducherry",
  absoluteTitle: true,
  description:
    "Wellthyfy Lifestyle Ventures in Puducherry: wellness and yoga programs, financial education, skill development courses and a community that helps you grow.",
  path: "/",
});

export default async function HomePage() {
  const courses = (await listPublishedCourses(8)) as Course[];

  return (
    <>
      <OrganizationJsonLd />
      <HomeHero />
      <ValueStrip />
      {courses.length > 0 && <CourseShelf courses={courses} />}
      <TopicGrid />
      <HowItWorks />
      <Testimonials />
      <TeachBand />
    </>
  );
}
