"use client";

import {
  AlertCircle,
  Bold,
  CheckCircle2,
  FileText,
  FileUp,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Quote,
  Save,
  X,
} from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { saveLesson, type LessonFormState } from "@/app/dashboard/faculty/courses/[id]/modules/actions";
import { cn } from "@/lib/accents";
import { LESSON_IMAGE, LESSON_PDF, lessonImageUrl, videoEmbed, type Lesson } from "@/lib/lessons";
import { createClient } from "@/lib/supabase/client";
import { fieldClass, labelClass } from "./AuthForm";
import Markdown from "./Markdown";
import VideoPlayer from "./VideoPlayer";

const initial: LessonFormState = { error: null, saved: false };

const toolBtn =
  "grid size-9 place-items-center rounded-lg text-navy-800 transition-colors hover:bg-navy-50 disabled:opacity-40";

/** Faculty editor for one module: text (Markdown + images), video link, PDF. */
export default function LessonEditor({ lesson, courseSlug }: { lesson: Lesson; courseSlug: string }) {
  const [state, action, pending] = useActionState(saveLesson, initial);
  const [body, setBody] = useState(lesson.body_md ?? "");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [video, setVideo] = useState(lesson.video_url ?? "");
  const [pdfPath, setPdfPath] = useState(lesson.pdf_path ?? "");
  const [pdfName, setPdfName] = useState(lesson.pdf_name ?? "");
  const [busy, setBusy] = useState<null | "image" | "pdf">(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  /** Wrap the selection (or insert at the cursor) in the textarea. */
  function surround(before: string, after = "", placeholder = "") {
    const el = textRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = body.slice(s, e) || placeholder;
    const next = body.slice(0, s) + before + selected + after + body.slice(e);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  }

  /** Prefix every selected line (lists, headings, quotes). */
  function prefixLines(prefix: (i: number) => string) {
    const el = textRef.current;
    if (!el) return;
    const start = body.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const end = el.selectionEnd;
    const block = body.slice(start, end) || "";
    const lines = (block || "").split("\n").map((line, i) => prefix(i) + line);
    setBody(body.slice(0, start) + lines.join("\n") + body.slice(end));
    requestAnimationFrame(() => el.focus());
  }

  async function uploadImage(file: File) {
    setUploadError(null);
    if (!(LESSON_IMAGE.types as readonly string[]).includes(file.type)) {
      setUploadError("Images must be JPG, PNG, WebP or GIF.");
      return;
    }
    if (file.size > LESSON_IMAGE.maxBytes) {
      setUploadError("Images must be under 5 MB.");
      return;
    }
    if (!userId) {
      setUploadError("Still signing you in — try again in a moment.");
      return;
    }
    setBusy("image");
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await createClient()
      .storage.from(LESSON_IMAGE.bucket)
      .upload(path, file, { upsert: false, contentType: file.type });
    setBusy(null);
    if (error) {
      setUploadError(`Could not upload the image: ${error.message}`);
      return;
    }
    const alt = file.name.replace(/\.[^.]+$/, "").replace(/[[\]]/g, "");
    surround(`\n\n![${alt}](${lessonImageUrl(path)})\n\n`);
  }

  async function uploadPdf(file: File) {
    setUploadError(null);
    if (file.type !== "application/pdf") {
      setUploadError("Upload the notes as a PDF.");
      return;
    }
    if (file.size > LESSON_PDF.maxBytes) {
      setUploadError("The PDF must be under 50 MB.");
      return;
    }
    setBusy("pdf");
    // First folder must be the course id — the storage policy keys on it.
    const path = `${lesson.course_id}/${lesson.id}/${Date.now()}.pdf`;
    const { error } = await createClient()
      .storage.from(LESSON_PDF.bucket)
      .upload(path, file, { upsert: false, contentType: "application/pdf" });
    setBusy(null);
    if (error) {
      setUploadError(`Could not upload the PDF: ${error.message}`);
      return;
    }
    setPdfPath(path);
    setPdfName(file.name.slice(0, 200));
  }

  const embed = videoEmbed(video);

  return (
    <form action={action} className="mt-8 grid gap-7">
      <input type="hidden" name="course_id" value={lesson.course_id} />
      <input type="hidden" name="lesson_id" value={lesson.id} />
      <input type="hidden" name="pdf_path" value={pdfPath} />
      <input type="hidden" name="pdf_name" value={pdfName} />
      <input type="hidden" name="body_md" value={body} />

      <section className="rounded-3xl border border-navy-900/7 bg-white/85 p-6 shadow-soft backdrop-blur-sm sm:p-8">
        <label htmlFor="title" className={labelClass}>
          Module title
        </label>
        <input
          id="title"
          name="title"
          required
          minLength={2}
          maxLength={160}
          defaultValue={lesson.title}
          className={fieldClass}
        />

        <label className="mt-5 flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            name="is_preview"
            defaultChecked={lesson.is_preview}
            className="mt-0.5 size-4 accent-well-600"
          />
          <span>
            <span className="font-semibold">Free preview</span>
            <span className="block text-xs text-ink-soft">
              Anyone can read this module from the course page before buying — good for the first one.
            </span>
          </span>
        </label>
      </section>

      {/* Text */}
      <section className="rounded-3xl border border-navy-900/7 bg-white/85 p-6 shadow-soft backdrop-blur-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Content</h2>
          <div className="flex rounded-full border border-navy-900/10 bg-white p-1 text-xs font-semibold">
            {(["write", "preview"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 capitalize transition-colors",
                  tab === t ? "bg-navy-800 text-white" : "text-ink-soft hover:text-navy-800",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {tab === "write" ? (
          <div className="mt-4 overflow-hidden rounded-2xl border border-navy-900/10 bg-white focus-within:border-well-400 focus-within:ring-4 focus-within:ring-well-500/12">
            <div className="flex flex-wrap items-center gap-0.5 border-b border-navy-900/8 bg-navy-50/40 px-2 py-1.5">
              <button type="button" title="Heading" className={toolBtn} onClick={() => prefixLines(() => "## ")}>
                <Heading2 className="size-4" />
              </button>
              <button type="button" title="Bold" className={toolBtn} onClick={() => surround("**", "**", "bold text")}>
                <Bold className="size-4" />
              </button>
              <button type="button" title="Italic" className={toolBtn} onClick={() => surround("_", "_", "italic text")}>
                <Italic className="size-4" />
              </button>
              <button type="button" title="Bulleted list" className={toolBtn} onClick={() => prefixLines(() => "- ")}>
                <List className="size-4" />
              </button>
              <button
                type="button"
                title="Numbered list"
                className={toolBtn}
                onClick={() => prefixLines((i) => `${i + 1}. `)}
              >
                <ListOrdered className="size-4" />
              </button>
              <button type="button" title="Quote" className={toolBtn} onClick={() => prefixLines(() => "> ")}>
                <Quote className="size-4" />
              </button>
              <button
                type="button"
                title="Link"
                className={toolBtn}
                onClick={() => surround("[", "](https://)", "link text")}
              >
                <Link2 className="size-4" />
              </button>
              <span className="mx-1 h-5 w-px bg-navy-900/10" />
              <button
                type="button"
                title="Insert image"
                disabled={busy !== null}
                className={cn(toolBtn, "w-auto gap-1.5 px-2.5 text-xs font-semibold")}
                onClick={() => imageRef.current?.click()}
              >
                {busy === "image" ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                Image
              </button>
              <input
                ref={imageRef}
                type="file"
                accept={LESSON_IMAGE.types.join(",")}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadImage(f);
                  e.target.value = "";
                }}
              />
            </div>
            <textarea
              ref={textRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={18}
              placeholder={"Write the module here.\n\n## A heading\n\nA paragraph with **bold** words.\n\n- A bullet point"}
              className="block w-full resize-y px-4 py-3 font-mono text-[0.9rem] leading-relaxed text-ink outline-none"
            />
          </div>
        ) : (
          <div className="mt-4 min-h-40 rounded-2xl border border-navy-900/10 bg-white px-5 py-6">
            {body.trim() ? <Markdown>{body}</Markdown> : <p className="text-sm text-ink-soft">Nothing written yet.</p>}
          </div>
        )}
        <p className="mt-2 text-xs text-ink-soft">
          Use the toolbar for headings, bold text, lists and images. Images go where your cursor is.
        </p>
      </section>

      {/* Video */}
      <section className="rounded-3xl border border-navy-900/7 bg-white/85 p-6 shadow-soft backdrop-blur-sm sm:p-8">
        <h2 className="text-lg font-semibold">Video (optional)</h2>
        <label htmlFor="video_url" className={cn(labelClass, "mt-4")}>
          Video link
        </label>
        <input
          id="video_url"
          name="video_url"
          type="url"
          value={video}
          onChange={(e) => setVideo(e.target.value)}
          placeholder="https://youtu.be/… or https://vimeo.com/…"
          className={fieldClass}
        />
        <p className="mt-2 text-xs leading-relaxed text-ink-soft">
          Upload the video to YouTube as <strong>Unlisted</strong> (not Public), Vimeo, Bunny Stream or
          Google Drive (shared as &ldquo;Anyone with the link&rdquo;), then paste the link here.
        </p>
        {video && !embed && (
          <p className="mt-2 text-xs font-semibold text-red-700">This link can&apos;t be played. Check it.</p>
        )}
        {embed && (
          <div className="mt-4">
            <VideoPlayer url={video} title="Preview" />
          </div>
        )}
      </section>

      {/* PDF */}
      <section className="rounded-3xl border border-navy-900/7 bg-white/85 p-6 shadow-soft backdrop-blur-sm sm:p-8">
        <h2 className="text-lg font-semibold">PDF notes (optional)</h2>
        <p className="mt-1 text-xs text-ink-soft">Students can download it. Only enrolled students can open it.</p>
        {pdfPath ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-well-200 bg-well-50/60 px-4 py-3.5">
            <FileText className="size-5 shrink-0 text-well-700" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy-800">
              {pdfName || "Module notes.pdf"}
            </span>
            <button
              type="button"
              onClick={() => {
                setPdfPath("");
                setPdfName("");
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-navy-50"
            >
              <X className="size-3.5" />
              Remove
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => pdfRef.current?.click()}
            className="mt-4 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-navy-900/20 bg-white px-4 py-8 text-center transition-colors hover:border-well-400 hover:bg-well-50/50 disabled:opacity-70"
          >
            {busy === "pdf" ? (
              <Loader2 className="size-6 animate-spin text-navy-600" />
            ) : (
              <FileUp className="size-6 text-navy-600" />
            )}
            <span className="text-sm font-semibold text-ink">{busy === "pdf" ? "Uploading…" : "Upload a PDF"}</span>
            <span className="text-xs text-ink-soft">PDF only · max 50 MB</span>
          </button>
        )}
        <input
          ref={pdfRef}
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) uploadPdf(f);
            e.target.value = "";
          }}
        />
      </section>

      {(uploadError || state.error) && (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 size-4.5 shrink-0 text-red-600" />
          {uploadError ?? state.error}
        </p>
      )}
      {state.saved && !state.error && !pending && (
        <p
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-well-200 bg-well-50 px-4 py-3 text-sm font-medium text-well-900"
        >
          <CheckCircle2 className="size-4.5 shrink-0 text-well-600" />
          Module saved.{" "}
          <Link href={`/learn/${courseSlug}/${lesson.id}`} className="font-semibold underline">
            See it as a student
          </Link>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending || busy !== null}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-well-600 to-navy-700 px-6 py-3 text-sm font-semibold text-white shadow-glow-green transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-70"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save module
        </button>
        <Link
          href={`/dashboard/faculty/courses/${lesson.course_id}/modules`}
          className="text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-navy-800"
        >
          Back to all modules
        </Link>
      </div>
    </form>
  );
}
