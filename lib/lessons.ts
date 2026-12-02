/** Recorded-course modules (lessons), progress and certificates. */

export type Lesson = {
  id: string;
  course_id: string;
  position: number;
  title: string;
  body_md: string | null;
  video_url: string | null;
  pdf_path: string | null;
  pdf_name: string | null;
  is_preview: boolean;
  created_at: string;
  updated_at: string;
};

/** Public outline row from course_outline(): no content. */
export type OutlineItem = {
  id: string;
  position: number;
  title: string;
  has_text: boolean;
  has_video: boolean;
  has_pdf: boolean;
  is_preview: boolean;
};

export type Certificate = {
  code: string;
  student_name: string;
  course_title: string;
  faculty_name: string | null;
  issued_at: string;
  revoked: boolean;
  course_slug: string | null;
};

export const LESSON_PDF = {
  bucket: "lesson-files",
  maxBytes: 50 * 1024 * 1024,
} as const;

export const LESSON_IMAGE = {
  bucket: "lesson-images",
  maxBytes: 5 * 1024 * 1024,
  types: ["image/jpeg", "image/png", "image/webp", "image/gif"],
} as const;

/** Public URL of an image in the lesson-images bucket. */
export function lessonImageUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${LESSON_IMAGE.bucket}/${path}`;
}

export type VideoEmbed = { kind: "iframe"; src: string } | { kind: "file"; src: string };

/**
 * Turn a pasted video link into something playable. Supports YouTube (use
 * "Unlisted"), Vimeo, Bunny Stream, Google Drive and direct .mp4/.webm files.
 * Returns null for anything else, so the form can reject it.
 */
export function videoEmbed(raw: string | null | undefined): VideoEmbed | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\.|^m\./, "");

  // YouTube: watch?v=, youtu.be/, /shorts/, /embed/, /live/
  if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "youtu.be") {
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
    else if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const m = url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/);
      id = m?.[1] ?? null;
    }
    return id && /^[\w-]{6,}$/.test(id)
      ? { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` }
      : null;
  }

  // Vimeo: vimeo.com/123 or vimeo.com/123/hash (unlisted) or player.vimeo.com/video/123
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = url.pathname.match(/(?:\/video)?\/(\d{5,})(?:\/([\da-f]{6,}))?/);
    if (!m) return null;
    const hash = m[2] ?? url.searchParams.get("h");
    return {
      kind: "iframe",
      src: `https://player.vimeo.com/video/${m[1]}${hash ? `?h=${hash}` : ""}`,
    };
  }

  // Bunny Stream: iframe.mediadelivery.net/embed|play/<library>/<video>
  if (host === "iframe.mediadelivery.net" || host === "player.mediadelivery.net") {
    const m = url.pathname.match(/^\/(?:embed|play)\/(\d+)\/([0-9a-f-]{36})/);
    return m
      ? { kind: "iframe", src: `https://iframe.mediadelivery.net/embed/${m[1]}/${m[2]}?autoplay=false` }
      : null;
  }

  // VideoPress: videopress.com/v/<guid> or /embed/<guid>
  if (host === "videopress.com" || host === "video.wordpress.com") {
    const m = url.pathname.match(/^\/(?:v|embed)\/([a-zA-Z0-9]{6,})/);
    return m
      ? { kind: "iframe", src: `https://videopress.com/embed/${m[1]}?autoPlay=0&controls=1&playsinline=1&preloadContent=metadata` }
      : null;
  }

  // Google Drive: /file/d/<id>/view → /preview
  if (host === "drive.google.com") {
    const m = url.pathname.match(/^\/file\/d\/([\w-]{10,})/);
    return m ? { kind: "iframe", src: `https://drive.google.com/file/d/${m[1]}/preview` } : null;
  }

  if (/\.(mp4|webm)$/i.test(url.pathname)) return { kind: "file", src: url.toString() };
  return null;
}

/** "3 of 8 modules" style percentage, rounded down. */
export function percent(done: number, total: number) {
  return total === 0 ? 0 : Math.floor((done / total) * 100);
}
