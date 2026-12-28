"use client";

import { useState } from "react";
import { Navbar } from "@/frontend/components/Navbar";
import { ProjectShowcase } from "@/frontend/components/ProjectShowcase";
import { ChatWindow } from "@/frontend/components/ChatWindow";
import knowledge from "@/shared/knowledge.json";
import type { Project } from "@/shared/types";

const projects: Project[] = knowledge.projects;

export function HomeView() {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    projects[0]?.id ?? null
  );
  const [externalPrompt, setExternalPrompt] = useState<string | null>(null);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
          {/* Swappable 2D Project Showcase slot (ready for future 3D upgrade) */}
          <div className="order-2 lg:order-1 lg:col-span-5">
            <ProjectShowcase
              projects={projects}
              selectedProjectId={selectedProjectId}
              onSelectProject={(project) => setSelectedProjectId(project.id)}
              onAskAboutProject={(prompt) => setExternalPrompt(prompt)}
            />
          </div>

          {/* Primary AI Front Desk Chat Window */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <ChatWindow
              externalPrompt={externalPrompt}
              onExternalPromptConsumed={() => setExternalPrompt(null)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
