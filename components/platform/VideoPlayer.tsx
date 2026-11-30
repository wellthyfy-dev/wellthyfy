import { videoEmbed } from "@/lib/lessons";

/** 16:9 player for a module's video link. Renders nothing for unsupported links. */
export default function VideoPlayer({ url, title }: { url: string; title: string }) {
  const embed = videoEmbed(url);
  if (!embed) return null;

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-navy-900/10 bg-black shadow-lift">
      {embed.kind === "iframe" ? (
        <iframe
          src={embed.src}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full"
        />
      ) : (
        <video
          src={embed.src}
          controls
          controlsList="nodownload"
          preload="metadata"
          className="absolute inset-0 size-full"
        />
      )}
    </div>
  );
}
