"use client";

import { useState } from "react";
import { ArrowUpRight, CalendarCheck, Images, MapPin, Sparkles, X } from "lucide-react";
import type { Project } from "@/shared/types";
import { formatStartingPrice } from "@/frontend/lib/ui-helpers";

const ALL_SITE_GALLERY = [
  { src: "/images/sunrise-meadow.jpg", caption: "Sunrise Meadow · Tellapur Exterior" },
  { src: "/images/sunrise-heights.jpg", caption: "Sunrise Heights · Kondapur Twin Towers" },
  { src: "/images/sunrise-gardens.jpg", caption: "Sunrise Gardens · Kompally Courtyard" },
  { src: "/images/model-interior.jpg", caption: "Model 3 BHK Living & Balcony Interior" },
  { src: "/images/clubhouse-pool.jpg", caption: "Clubhouse & Rooftop Infinity Pool" },
];

interface ProjectShowcaseProps {
  projects: Project[];
  selectedProjectId: string | null;
  onSelectProject: (project: Project) => void;
  onAskAboutProject: (prompt: string) => void;
}

/**
 * Clean 2D Project Showcase panel designed as a swappable slot
 * so an interactive 3D campus canvas can replace or toggle into it later.
 */
export function ProjectShowcase({
  projects,
  selectedProjectId,
  onSelectProject,
  onAskAboutProject,
}: ProjectShowcaseProps) {
  const [lightboxItem, setLightboxItem] = useState<{ src: string; caption: string } | null>(
    null
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/40 bg-gradient-to-br from-[#0b1220] via-[#0f2940] to-[#0f5c5c] p-5 text-white shadow-xl shadow-slate-900/15">
        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-teal-400/20 blur-3xl" />

        <div className="relative">
          <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span>English · తెలుగు / Tenglish · हिंदी / Hinglish</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Find your dream home in{" "}
            <span className="bg-gradient-to-r from-amber-300 to-teal-300 bg-clip-text text-transparent">
              Hyderabad.
            </span>
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            Ask about prices, flat sizes, payment plans, or book a guided site visit
            with our AI front desk — answers come strictly from verified project sheets.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/10 bg-white/10 px-2 py-2.5 backdrop-blur-md">
              <div className="text-base font-semibold text-amber-300">3</div>
              <div className="text-[11px] text-slate-200">RERA Projects</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/10 px-2 py-2.5 backdrop-blur-md">
              <div className="text-base font-semibold text-teal-300">₹62L+</div>
              <div className="text-[11px] text-slate-200">Starting Price</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/10 px-2 py-2.5 backdrop-blur-md">
              <div className="text-base font-semibold text-sky-300">10–6</div>
              <div className="text-[11px] text-slate-200">Mon–Sat IST</div>
            </div>
          </div>
        </div>
      </div>

      {/* 5-Photo Site & Amenities Gallery Strip */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-3 shadow-sm backdrop-blur-sm">
        <div className="mb-2 flex items-center justify-between px-0.5">
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <Images className="h-3.5 w-3.5 text-teal-600" />
            Site Preview Gallery (5)
          </h2>
          <span className="text-[10px] text-slate-400">Tap to enlarge</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {ALL_SITE_GALLERY.map((photo) => (
            <button
              key={photo.src}
              type="button"
              onClick={() => setLightboxItem(photo)}
              title={photo.caption}
              className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <img
                src={photo.src}
                alt={photo.caption}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
              />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Hyderabad Projects
          </h2>
          <span className="text-[11px] text-slate-400">Tap a card to ask AI</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
          {projects.map((project) => {
            const isSelected = selectedProjectId === project.id;
            return (
              <div
                key={project.id}
                onClick={() => onSelectProject(project)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelectProject(project);
                }}
                className={`group cursor-pointer overflow-hidden rounded-2xl border bg-white/95 backdrop-blur-sm transition duration-200 ${
                  isSelected
                    ? "border-teal-500/70 ring-2 ring-teal-500/15 shadow-md shadow-teal-900/5"
                    : "border-slate-200/90 hover:border-teal-300 hover:shadow-md hover:shadow-slate-900/5"
                }`}
              >
                {project.image && (
                  <div className="relative h-32 w-full overflow-hidden bg-slate-900">
                    <img
                      src={project.image}
                      alt={project.name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 shadow-sm">
                      From {formatStartingPrice(project.startingPriceLakhs)}
                    </span>
                  </div>
                )}

                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full ring-4 ring-slate-100"
                          style={{ backgroundColor: project.accent }}
                        />
                        <h3 className="text-sm font-semibold text-slate-900">
                          {project.name}
                        </h3>
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3 shrink-0 text-amber-500" />
                        <span>{project.location}</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {project.configurations.map((c) => (
                      <span
                        key={c.type}
                        className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {c.type} · {c.sizeSqFt.split("–")[0].trim()}+
                      </span>
                    ))}
                    <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200/70">
                      {project.status.split("/")[0].trim()}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <span className="flex items-center gap-1 text-[11px] text-slate-500">
                      <CalendarCheck className="h-3.5 w-3.5 text-teal-600" />
                      <span>{project.possession.split("|")[0].trim()}</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAskAboutProject(
                          `Tell me the prices, flat sizes, amenities, and possession for ${project.name}.`
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900/5 px-2.5 py-1 text-xs font-medium text-teal-700 transition hover:bg-gradient-to-r hover:from-teal-600 hover:to-sky-600 hover:text-white"
                    >
                      <span>Ask AI</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Simple Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close image preview"
              onClick={() => setLightboxItem(null)}
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxItem.src}
              alt={lightboxItem.caption}
              className="max-h-[75vh] w-full object-cover"
            />
            <div className="px-4 py-3 text-sm font-medium text-white">
              {lightboxItem.caption}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
