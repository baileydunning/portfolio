import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { projects } from '@/data/projects';
import { useSeo } from '@/lib/seo';
import { ArrowLeft, ExternalLink, Github, Code, Maximize2 } from 'lucide-react';

/**
 * An embedded project preview that expands to full screen when clicked.
 *
 * The frame is cross-origin, so a click *inside* it is invisible to us — the
 * only way to catch one is an overlay on top. The overlay covers the preview
 * until it goes full screen, then gets out of the way so the project is
 * actually usable; leaving full screen brings it back.
 */
function ProjectPreview({
  url,
  title,
  portrait = false,
}: {
  url: string;
  title: string;
  portrait?: boolean;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => {
      const active =
        document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element })
          .webkitFullscreenElement;
      setIsFullscreen(active === frameRef.current);
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const expand = () => {
    const el = frameRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> })
      | null;
    if (!el) return;

    const request = el.requestFullscreen
      ? () => el.requestFullscreen()
      : el.webkitRequestFullscreen
        ? () => el.webkitRequestFullscreen!()
        : null;

    if (!request) {
      // iOS Safari can't full-screen an arbitrary element — open the project
      // in a new tab rather than swallowing the click.
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    request().catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  };

  return (
    <div
      ref={frameRef}
      className={`relative bg-secondary overflow-hidden ${
        isFullscreen
          ? 'w-screen h-screen'
          : `rounded-lg border border-border ${
              portrait ? 'aspect-[3/4] max-w-md mx-auto' : 'aspect-[4/3]'
            }`
      }`}
    >
      <iframe
        src={url}
        className="w-full h-full"
        title={`${title} preview`}
        loading="lazy"
        allow="fullscreen; autoplay; gamepad"
        sandbox="allow-scripts allow-same-origin"
      />

      {!isFullscreen && (
        <button
          type="button"
          onClick={expand}
          aria-label={`Open ${title} full screen`}
          className="absolute inset-0 flex items-end justify-center pb-4 bg-transparent hover:bg-background/20 transition-colors group"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-small text-foreground border border-border opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
            <Maximize2 size={14} className="text-accent" />
            Click to open full screen
          </span>
        </button>
      )}
    </div>
  );
}

export default function SoftwarePage() {
  const software = projects.filter((p) => p.type === 'software');

  useSeo({
    title: 'Software',
    description:
      'Software projects by Bailey Dunning, including the Wild Willows nature-restoration game, Pinpoint, Yahtzee, and a Mandarin phrasebook.',
    path: '/software',
  });

  return (
    <main className="min-h-screen pt-14">
      <div className="container-main py-12 space-y-10">
        <div className="space-y-4">
          <Link to="/" className="inline-flex items-center gap-2 text-small link-subtle">
            <ArrowLeft size={14} />
            Back
          </Link>
          <div className="flex items-center gap-3">
            <Code size={20} className="text-accent" />
            <h1 className="text-h1 text-foreground">Software</h1>
          </div>
        </div>

        <div className="space-y-6">
          {software.map((project) => {
            // The preview frame defaults to the live site, but a project can
            // point its embed elsewhere via embedUrl — Wild Willows frames the
            // playable demo while its Live button still goes to the landing page.
            const previewUrl =
              project.embedUrl ?? project.links?.find((l) => l.label === 'live')?.url;

            return (
              <article key={project.id} className="card-hover space-y-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <h2 className="text-h2 text-foreground">{project.title}</h2>
                  <div className="flex gap-4">
                    {project.links?.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-small link-subtle"
                      >
                        {link.label === 'live' ? <ExternalLink size={14} /> : <Github size={14} />}
                        {link.label === 'live' ? 'Live' : 'Code'}
                      </a>
                    ))}
                  </div>
                </div>

                <p className="text-body text-muted-foreground">{project.description}</p>

                {project.tech && (
                  <div className="flex flex-wrap gap-2">
                    {project.tech.map((t) => (
                      <span key={t} className="tag">{t}</span>
                    ))}
                  </div>
                )}

                {previewUrl && (
                  <div className="pt-2">
                    <ProjectPreview
                      url={previewUrl}
                      title={project.title}
                      portrait={project.title === 'Yahtzee'}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
