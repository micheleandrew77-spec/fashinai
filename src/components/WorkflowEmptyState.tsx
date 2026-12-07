import React from 'react';
import { FolderOpen, Layers, Plus, Trash2, Upload } from 'lucide-react';
import { ActiveProject } from '../types/fashion';
import { SectionBanner } from './SectionBanner';

interface WorkflowEmptyStateProps {
  savedProjects: ActiveProject[];
  onOpenUpload: () => void;
  onOpenCreateProject: () => void;
  onSelectProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
}

const WORKFLOW_STAGES = [
  {
    step: '01',
    title: 'Project Brief & Style Setup',
    desc: 'Upload PPTX, PDF, Word, Excel, or garment photos—or build styles directly with fabric, GSM, colourways, and specs.',
  },
  {
    step: '02',
    title: 'Reference & Conflict Review',
    desc: 'Inspect matched photos, resolve discrepancies between written notes and imagery, and confirm design authority.',
  },
  {
    step: '03',
    title: 'Single & Batch Studio',
    desc: 'Generate 3 concept directions per style or run 1–20 batch renders and technical flats across 16x9, 9x16, 4x4, 1x1, or 11x8.',
  },
  {
    step: '04',
    title: 'Tech Pack, QC & Deliverables',
    desc: 'Edit BOM, POM measurements, sewing operations, and 15-point QC, then export PDF, XLSX, and complete ZIP packages.',
  },
];

export const WorkflowEmptyState: React.FC<WorkflowEmptyStateProps> = ({
  savedProjects,
  onOpenUpload,
  onOpenCreateProject,
  onSelectProject,
  onDeleteProject,
}) => {
  return (
    <div className="space-y-6">
      <SectionBanner
        sectionKicker="FASHION FLOW AI · PRODUCTION WORKSPACE"
        title="Start a Real Fashion Design Workflow"
        subtitle="Upload your buyer line sheet, tech brief, or garment photos—or create a structured collection project manually from scratch."
        imageSrc="/src/assets/images/banner_project_studio_1796632745870.jpg"
        imageAlt="Fashion Flow AI Design Workspace"
        actions={
          <>
            <button
              type="button"
              onClick={onOpenUpload}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Project Files
            </button>
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="btn-neon-ghost inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Blank Project
            </button>
          </>
        }
      />

      {/* Primary Two Real Entry Paths */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-mono text-cyan-300 uppercase tracking-wider">
              Option 1 · Document & Photo Extraction
            </div>
            <h2 className="text-lg font-semibold text-white">
              Upload Line Sheet, Tech Brief or Reference Images
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Attach PowerPoint presentations (.pptx), PDFs, Word briefs (.docx), Excel sheets (.xlsx/.csv), and garment reference photos. Styles, colourways, specs, and conflicts are parsed automatically into your live studio.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenUpload}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg"
            >
              <Upload className="w-4 h-4" />
              Upload & Parse Reference Files
            </button>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-mono text-cyan-300 uppercase tracking-wider">
              Option 2 · Direct Studio Authoring
            </div>
            <h2 className="text-lg font-semibold text-white">
              Create a New Fashion Project & Style Sheet
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Start directly with your collection metadata, style code, garment silhouette, fabric GSM, colour swatches, written construction notes, and optional reference photos. Add more styles anytime.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="btn-neon-ghost inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg"
            >
              <Plus className="w-4 h-4 text-cyan-300" />
              Create Project Manually
            </button>
          </div>
        </div>
      </section>

      {/* Saved Real Projects in Workspace */}
      {savedProjects.length > 0 && (
        <section className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Saved Workspace Projects ({savedProjects.length})
            </h2>
            <span className="text-xs text-slate-400">
              Stored locally in your studio workspace
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedProjects.map((proj) => (
              <div
                key={proj.id}
                className="glass-subpanel rounded-xl p-4 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="text-xs font-mono text-cyan-300">
                    {proj.season} · {proj.revision}
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">{proj.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{proj.collectionName}</div>
                  <div className="text-xs text-slate-300 font-mono mt-2">
                    {proj.styles.length} Style(s) · Updated {proj.uploadedAt}
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => onSelectProject(proj.id)}
                    className="btn-neon-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Open Project
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    className="btn-neon-danger p-1.5 rounded-lg"
                    title="Delete project"
                    aria-label={`Delete ${proj.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4-Step Real Workflow Map */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 uppercase tracking-wider">
          <Layers className="w-4 h-4" />
          End-to-End Apparel Production Workflow
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WORKFLOW_STAGES.map((item) => (
            <div key={item.step} className="glass-subpanel rounded-xl p-4 space-y-1.5">
              <div className="text-xs font-mono font-semibold text-cyan-300">{item.step}.</div>
              <div className="text-sm font-semibold text-white">{item.title}</div>
              <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
