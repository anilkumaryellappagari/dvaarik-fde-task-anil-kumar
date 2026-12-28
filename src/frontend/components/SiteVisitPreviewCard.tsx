"use client";

import { useState } from "react";
import { CalendarCheck, CheckCircle2, ExternalLink, MapPin } from "lucide-react";
import knowledge from "@/shared/knowledge.json";
import type { SiteVisit } from "@/shared/types";

interface SiteVisitPreviewCardProps {
  visit: SiteVisit;
}

export function SiteVisitPreviewCard({ visit }: SiteVisitPreviewCardProps) {
  const project = knowledge.projects.find(
    (p) => p.name.toLowerCase() === visit.project.toLowerCase()
  );

  const gallery =
    project?.gallery ?? [
      { src: "/images/model-interior.jpg", caption: "Model Flat Interior" },
      { src: "/images/clubhouse-pool.jpg", caption: "Clubhouse & Infinity Pool" },
    ];

  const [activeIdx, setActiveIdx] = useState(0);
  const currentImg = gallery[activeIdx] ?? gallery[0];

  const mapsQuery = encodeURIComponent(
    `${visit.project} ${project?.location ?? "Hyderabad"}`
  );
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  return (
    <div className="mt-2 overflow-hidden rounded-2xl border border-emerald-200/90 bg-white shadow-md shadow-emerald-900/10">
      {/* Preview Image */}
      <div className="relative h-44 w-full overflow-hidden bg-slate-900 sm:h-48">
        <img
          src={currentImg.src}
          alt={currentImg.caption}
          className="h-full w-full object-cover transition duration-300"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />

        <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white shadow-sm">
          <CheckCircle2 className="h-3 w-3" />
          Visit Confirmed
        </div>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 text-white">
          <div>
            <p className="text-sm font-semibold leading-tight">{visit.project}</p>
            <p className="text-[11px] text-slate-200">{currentImg.caption}</p>
          </div>
          <span className="rounded-md bg-black/50 px-2 py-0.5 font-mono text-[10px] text-teal-200 backdrop-blur-sm">
            {visit.id}
          </span>
        </div>
      </div>

      {/* Thumbnail selector (preview exterior, interior & pool before visiting!) */}
      <div className="flex gap-1.5 border-b border-slate-100 bg-slate-50/80 px-3 py-2">
        {gallery.map((item, idx) => (
          <button
            key={item.src}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className={`relative h-11 flex-1 overflow-hidden rounded-lg border-2 transition ${
              idx === activeIdx
                ? "border-teal-600 ring-2 ring-teal-500/20"
                : "border-transparent opacity-70 hover:opacity-100"
            }`}
          >
            <img
              src={item.src}
              alt={item.caption}
              className="h-full w-full object-cover"
            />
          </button>
        ))}
      </div>

      {/* Visit details & directions */}
      <div className="space-y-2.5 p-3.5 text-xs text-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <CalendarCheck className="h-3.5 w-3.5 text-teal-600" />
            {visit.date} at {visit.time} IST
          </span>
          <span className="text-[11px] text-slate-500">{visit.name}</span>
        </div>

        {project && (
          <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>
              {project.location} · {project.landmark}
            </span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[10px] text-slate-400">
            Tip: Reach 10 mins early with a photo ID for gate entry.
          </span>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-teal-700"
          >
            <span>Open Directions</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
