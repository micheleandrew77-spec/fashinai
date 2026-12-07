import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FolderPlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ActiveProject,
  GarmentStyle,
  GeneratedAsset,
  QCCheckItem,
  ReferenceImageItem,
} from './types/fashion';
import { ProjectUploadModal } from './components/ProjectUploadModal';
import { CreateProjectModal } from './components/CreateProjectModal';
import { WorkflowEmptyState } from './components/WorkflowEmptyState';
import { ProjectWorkspaceView } from './components/ProjectWorkspaceView';
import { SingleWorkflowView } from './components/SingleWorkflowView';
import { BatchWorkflowView } from './components/BatchWorkflowView';
import { TechPackAndProductionView } from './components/TechPackAndProductionView';
import { AssetLibraryView } from './components/AssetLibraryView';
import {
  loadWorkspaceSnapshot,
  persistAsset,
  persistAssetsBatch,
  persistProject,
  persistSelectionPrefs,
  removeAssetFromDb,
  removeAssetsForProjectFromDb,
  removeProjectFromDb,
} from './utils/workspaceDb';

type StudioRoute = 'project' | 'single' | 'batch' | 'techpack' | 'assets';

function buildInitialAssetsFromProject(project: ActiveProject): GeneratedAsset[] {
  const list: GeneratedAsset[] = [];
  for (const style of project.styles) {
    for (const ref of style.referenceImages) {
      list.push({
        id: `orig_${project.id}_${style.id}_${ref.id}`,
        projectId: project.id,
        projectName: project.name,
        styleId: style.id,
        styleCode: style.styleCode,
        garmentCategory: style.garmentCategory,
        colourway: style.mainBodyColour,
        assetCategory: 'Original Reference',
        title: ref.name,
        filename: ref.name,
        imageUrl: ref.dataUrl,
        prompt: `Original uploaded reference for ${style.styleCode} (${style.sourcePageOrSlide})`,
        referenceFiles: [ref.name],
        modelOrProvider: 'Source Upload',
        version: 1,
        approvalStatus: 'Source Authority',
        provenance: 'SOURCE SUPPLIED',
        createdAt: project.uploadedAt,
      });
    }
  }
  return list;
}

export default function App() {
  const [projects, setProjects] = useState<ActiveProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [activeRoute, setActiveRoute] = useState<StudioRoute>('project');
  const [assets, setAssets] = useState<GeneratedAsset[]>([]);
  const [isWorkspaceLoaded, setIsWorkspaceLoaded] = useState(false);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [createModalMode, setCreateModalMode] = useState<'project' | 'style' | null>(null);

  useEffect(() => {
    let mounted = true;
    loadWorkspaceSnapshot()
      .then((snap) => {
        if (!mounted) return;
        setProjects(snap.projects);
        setAssets(snap.assets);
        const matchedProj =
          snap.projects.find((p) => p.id === snap.activeProjectId) || snap.projects[0] || null;
        setActiveProjectId(matchedProj?.id ?? null);
        const matchedStyle =
          matchedProj?.styles.find((s) => s.id === snap.selectedStyleId) ||
          matchedProj?.styles[0];
        setSelectedStyleId(matchedStyle?.id ?? '');
      })
      .finally(() => {
        if (mounted) setIsWorkspaceLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isWorkspaceLoaded) return;
    persistSelectionPrefs(activeProjectId, selectedStyleId || null).catch(() => {});
  }, [activeProjectId, selectedStyleId, isWorkspaceLoaded]);

  const project: ActiveProject | null = useMemo(() => {
    if (!activeProjectId) return null;
    return projects.find((p) => p.id === activeProjectId) || null;
  }, [projects, activeProjectId]);

  const selectedStyle: GarmentStyle | null = useMemo(() => {
    if (!project || project.styles.length === 0) return null;
    return project.styles.find((s) => s.id === selectedStyleId) || project.styles[0];
  }, [project, selectedStyleId]);

  const projectAssets = useMemo(() => {
    if (!project) return [];
    return assets.filter((a) => !a.projectId || a.projectId === project.id);
  }, [assets, project]);

  const selectedStyleAssets = useMemo(() => {
    if (!selectedStyle) return [];
    return projectAssets.filter((a) => a.styleId === selectedStyle.id);
  }, [projectAssets, selectedStyle]);

  const updateActiveProject = (updater: (prev: ActiveProject) => ActiveProject) => {
    if (!activeProjectId) return;
    setProjects((prevList) =>
      prevList.map((p) => {
        if (p.id !== activeProjectId) return p;
        const updated = { ...updater(p), updatedAt: new Date().toISOString() };
        persistProject(updated).catch(() => {});
        return updated;
      })
    );
  };

  const handleProjectActivated = (newProject: ActiveProject) => {
    const initialOriginals = buildInitialAssetsFromProject(newProject);
    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(newProject.id);
    setSelectedStyleId(newProject.styles[0]?.id || '');
    setAssets((prev) => [...initialOriginals, ...prev]);
    persistProject(newProject).catch(() => {});
    persistAssetsBatch(initialOriginals).catch(() => {});
    setActiveRoute('project');
  };

  const handleSelectSavedProject = (projId: string) => {
    const found = projects.find((p) => p.id === projId);
    if (!found) return;
    setActiveProjectId(found.id);
    setSelectedStyleId(found.styles[0]?.id || '');
    setActiveRoute('project');
  };

  const handleDeleteProject = (projId: string) => {
    const remaining = projects.filter((p) => p.id !== projId);
    setProjects(remaining);
    setAssets((prev) => prev.filter((a) => a.projectId !== projId));
    removeProjectFromDb(projId).catch(() => {});
    removeAssetsForProjectFromDb(projId, assets).catch(() => {});
    if (activeProjectId === projId) {
      const nextProj = remaining[0] || null;
      setActiveProjectId(nextProj?.id ?? null);
      setSelectedStyleId(nextProj?.styles[0]?.id ?? '');
    }
  };

  const handleUpdateStyle = (
    styleId: string,
    updater: (style: GarmentStyle) => GarmentStyle
  ) => {
    updateActiveProject((prev) => ({
      ...prev,
      styles: prev.styles.map((s) => (s.id === styleId ? updater(s) : s)),
    }));
  };

  const handleAddStyleToProject = (newStyle: GarmentStyle) => {
    if (!project) return;
    updateActiveProject((prev) => ({
      ...prev,
      styles: [...prev.styles, newStyle],
    }));
    setSelectedStyleId(newStyle.id);

    if (newStyle.referenceImages.length > 0) {
      const refAssets: GeneratedAsset[] = newStyle.referenceImages.map((ref) => ({
        id: `orig_${project.id}_${newStyle.id}_${ref.id}`,
        projectId: project.id,
        projectName: project.name,
        styleId: newStyle.id,
        styleCode: newStyle.styleCode,
        garmentCategory: newStyle.garmentCategory,
        colourway: newStyle.mainBodyColour,
        assetCategory: 'Original Reference',
        title: ref.name,
        filename: ref.name,
        imageUrl: ref.dataUrl,
        prompt: `Uploaded source reference for ${newStyle.styleCode}`,
        referenceFiles: [ref.name],
        modelOrProvider: 'Source Upload',
        version: 1,
        approvalStatus: 'Source Authority',
        provenance: 'SOURCE SUPPLIED',
        createdAt: new Date().toISOString().slice(0, 10),
      }));
      setAssets((prev) => [...refAssets, ...prev]);
      persistAssetsBatch(refAssets).catch(() => {});
    }
  };

  const handleAddStyleReferenceImage = (styleId: string, image: ReferenceImageItem) => {
    if (!project) return;
    const style = project.styles.find((s) => s.id === styleId);
    handleUpdateStyle(styleId, (s) => ({
      ...s,
      referenceImages: [...s.referenceImages, image],
    }));
    if (style) {
      const refAsset: GeneratedAsset = {
        id: `orig_${project.id}_${style.id}_${image.id}`,
        projectId: project.id,
        projectName: project.name,
        styleId: style.id,
        styleCode: style.styleCode,
        garmentCategory: style.garmentCategory,
        colourway: style.mainBodyColour,
        assetCategory: 'Original Reference',
        title: image.name,
        filename: image.name,
        imageUrl: image.dataUrl,
        prompt: `Uploaded source reference for ${style.styleCode}`,
        referenceFiles: [image.name],
        modelOrProvider: 'Source Upload',
        version: 1,
        approvalStatus: 'Source Authority',
        provenance: 'SOURCE SUPPLIED',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setAssets((prev) => [refAsset, ...prev]);
      persistAsset(refAsset).catch(() => {});
    }
  };

  const handleDeleteStyle = (styleId: string) => {
    if (!project || project.styles.length <= 1) return;
    const nextStyles = project.styles.filter((s) => s.id !== styleId);
    updateActiveProject((prev) => ({ ...prev, styles: nextStyles }));
    if (selectedStyleId === styleId) {
      setSelectedStyleId(nextStyles[0]?.id || '');
    }
  };

  const handleConfirmStyleReference = (styleId: string) => {
    handleUpdateStyle(styleId, (s) => ({ ...s, confirmedByUser: !s.confirmedByUser }));
  };

  const handleResolveConflict = (
    styleId: string,
    conflictId: string,
    resolutionText: string
  ) => {
    handleUpdateStyle(styleId, (s) => ({
      ...s,
      conflicts: s.conflicts.map((c) =>
        c.id === conflictId ? { ...c, resolved: true, resolutionNote: resolutionText } : c
      ),
      placketButtonSpec: `${s.placketButtonSpec} [RESOLVED: ${resolutionText}]`,
    }));
  };

  const handleSaveAsset = (
    draft: Omit<GeneratedAsset, 'id' | 'version' | 'createdAt'>
  ): GeneratedAsset => {
    const existingCount = projectAssets.filter(
      (a) => a.styleId === draft.styleId && a.assetCategory === draft.assetCategory
    ).length;
    const saved: GeneratedAsset = {
      ...draft,
      projectId: project?.id ?? draft.projectId,
      id: `asset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      version: existingCount + 1,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setAssets((prev) => [saved, ...prev]);
    persistAsset(saved).catch(() => {});
    return saved;
  };

  const handleApproveFinalStyle = (styleId: string) => {
    handleUpdateStyle(styleId, (s) => ({
      ...s,
      approvedForProduction: true,
      productionDetails: {
        ...s.productionDetails,
        approvals: { ...s.productionDetails.approvals, Design: 'Approved' },
      },
    }));
    setAssets((prev) =>
      prev.map((a) => {
        if (
          a.styleId === styleId &&
          (a.assetCategory === 'Final Garment Render' ||
            a.assetCategory === 'Technical Flat' ||
            a.assetCategory === 'Graphic Artwork')
        ) {
          const updated: GeneratedAsset = {
            ...a,
            approvalStatus: 'Approved',
            provenance: 'APPROVED BY USER',
          };
          persistAsset(updated).catch(() => {});
          return updated;
        }
        return a;
      })
    );
  };

  const handleApproveAsset = (assetId: string) => {
    setAssets((prev) =>
      prev.map((a) => {
        if (a.id !== assetId) return a;
        const updated: GeneratedAsset = {
          ...a,
          approvalStatus: 'Approved',
          provenance: 'APPROVED BY USER',
        };
        persistAsset(updated).catch(() => {});
        return updated;
      })
    );
  };

  const handleRenameAsset = (assetId: string, newTitle: string) => {
    setAssets((prev) =>
      prev.map((a) => {
        if (a.id !== assetId) return a;
        const updated = { ...a, title: newTitle };
        persistAsset(updated).catch(() => {});
        return updated;
      })
    );
  };

  const handleDeleteAsset = (assetId: string) => {
    setAssets((prev) => prev.filter((a) => a.id !== assetId));
    removeAssetFromDb(assetId).catch(() => {});
  };

  const handleUpdateQcChecks = (styleId: string, checks: QCCheckItem[]) => {
    handleUpdateStyle(styleId, (s) => ({ ...s, qcChecks: checks }));
  };

  const handleToggleApprovalGate = (styleId: string, gate: string) => {
    const cycle: Record<'Pending' | 'Approved' | 'To Be Confirmed', 'Pending' | 'Approved' | 'To Be Confirmed'> = {
      Pending: 'Approved',
      Approved: 'To Be Confirmed',
      'To Be Confirmed': 'Pending',
    };
    handleUpdateStyle(styleId, (s) => {
      const curr = s.productionDetails.approvals[gate] || 'Pending';
      return {
        ...s,
        productionDetails: {
          ...s.productionDetails,
          approvals: {
            ...s.productionDetails.approvals,
            [gate]: cycle[curr],
          },
        },
      };
    });
  };

  const navItems: Array<{ key: StudioRoute; label: string }> = [
    { key: 'project', label: 'Project Studio' },
    { key: 'single', label: 'Single Studio' },
    { key: 'batch', label: 'Batch Queue' },
    { key: 'techpack', label: 'Tech Pack & Prod' },
    { key: 'assets', label: 'Asset Library' },
  ];

  const routeNames: Record<StudioRoute, string> = {
    project: 'Project Reference Authority',
    single: 'Single Image Generation',
    batch: 'Batch Image Generation',
    techpack: 'Tech Pack & Production Details',
    assets: 'Asset Library',
  };

  // Live 5-stage workflow telemetry derived strictly from real project state
  const styleHasGeneratedAsset = selectedStyleAssets.some((a) => a.assetCategory !== 'Original Reference');
  const styleHasVerifiedQc =
    selectedStyle?.qcChecks.some((q) => q.status === 'Verified') ?? false;
  const workflowMilestones = selectedStyle
    ? [
        { label: '1. Project & Specs', done: true, route: 'project' as StudioRoute },
        { label: '2. Source Confirmed', done: selectedStyle.confirmedByUser, route: 'project' as StudioRoute },
        { label: '3. Artwork Generated', done: styleHasGeneratedAsset, route: 'single' as StudioRoute },
        { label: '4. QC & Tech Pack', done: styleHasVerifiedQc, route: 'techpack' as StudioRoute },
        { label: '5. Approved', done: selectedStyle.approvedForProduction, route: 'techpack' as StudioRoute },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col studio-canvas text-[#F8FAFC]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#07090E]/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveRoute('project')}
            className="font-display text-lg font-bold tracking-tight text-white hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            Fashion Flow AI
          </button>

          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeRoute === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveRoute(item.key)}
                  className={`text-sm font-medium py-1.5 transition-all whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-white border-cyan-400'
                      : 'text-slate-400 border-transparent hover:text-cyan-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCreateModalMode('project')}
              className="btn-neon-ghost hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
            >
              <FolderPlus className="w-3.5 h-3.5 text-cyan-300" />
              New Project
            </button>
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Project
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-white/10 px-4 py-2 flex items-center gap-4 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveRoute(item.key)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                activeRoute === item.key ? 'text-cyan-300 underline underline-offset-4' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Studio Shell */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-[268px] shrink-0 glass-panel rounded-2xl p-4 space-y-4">
          {project ? (
            <>
              <div className="pb-3 border-b border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-medium text-cyan-300/80 uppercase tracking-wider">
                    Active Project
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteProject(project.id)}
                    className="text-slate-400 hover:text-red-400 p-1"
                    title="Delete active project"
                    aria-label="Delete active project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {projects.length > 1 ? (
                  <select
                    value={project.id}
                    onChange={(e) => handleSelectSavedProject(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F172A] border border-white/20 rounded-lg"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.season})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-sm font-semibold text-white leading-snug">
                    {project.name}
                  </div>
                )}

                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  {project.season} · {project.styles.length} Style(s) · {projectAssets.length} Asset(s)
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    Project Style Codes
                  </span>
                  <button
                    type="button"
                    onClick={() => setCreateModalMode('style')}
                    className="text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 font-medium"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>
                {project.styles.map((style) => {
                  const active = style.id === selectedStyle?.id;
                  const openConflicts = style.conflicts.filter((c) => !c.resolved).length;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setSelectedStyleId(style.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl transition-all border ${
                        active
                          ? 'bg-cyan-500/15 text-white border-cyan-400/50 shadow-[0_0_16px_rgba(34,211,238,0.18)]'
                          : 'bg-white/[0.02] text-slate-200 border-white/5 hover:border-cyan-400/35 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-white">{style.styleCode}</span>
                        <span
                          className={`text-[11px] ${
                            openConflicts > 0
                              ? 'text-amber-300'
                              : style.approvedForProduction
                                ? 'text-emerald-300'
                                : active
                                  ? 'text-cyan-200'
                                  : 'text-slate-400'
                          }`}
                        >
                          {openConflicts > 0
                            ? 'Conflict'
                            : style.approvedForProduction
                              ? 'Approved'
                              : style.confirmedByUser
                                ? 'Confirmed'
                                : 'Pending'}
                        </span>
                      </div>
                      <div className="text-xs truncate mt-0.5 text-slate-300">
                        {style.styleName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="text-[11px] font-medium text-cyan-300/80 uppercase tracking-wider">
                Workspace
              </div>
              <div className="text-sm font-semibold text-white">No Active Project</div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Upload a fashion line sheet, brief, or photos—or create a new project manually to begin designing.
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(true)}
                  className="btn-neon-primary w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Reference Files
                </button>
                <button
                  type="button"
                  onClick={() => setCreateModalMode('project')}
                  className="btn-neon-ghost w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5 text-cyan-300" />
                  New Manual Project
                </button>
              </div>
            </div>
          )}
        </aside>

        <main className="flex-1 min-w-0 space-y-5 w-full">
          {!isWorkspaceLoaded ? (
            <div className="glass-panel rounded-2xl p-12 flex items-center justify-center gap-3 text-xs text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
              <span>Loading workspace...</span>
            </div>
          ) : !project || !selectedStyle ? (
            <WorkflowEmptyState
              savedProjects={projects}
              onOpenUpload={() => setUploadModalOpen(true)}
              onOpenCreateProject={() => setCreateModalMode('project')}
              onSelectProject={handleSelectSavedProject}
              onDeleteProject={handleDeleteProject}
            />
          ) : (
            <>
              {/* Contextual Breadcrumb + Live Workflow Pipeline */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="text-white font-medium">{project.name}</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-mono font-medium text-cyan-300">
                    {selectedStyle.styleCode}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span className="text-slate-200 font-medium">{routeNames[activeRoute]}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {workflowMilestones.map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => setActiveRoute(m.route)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border transition-colors ${
                        m.done
                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                          : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <CheckCircle2 className={`w-3 h-3 ${m.done ? 'text-emerald-300' : 'text-slate-500'}`} />
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {activeRoute === 'project' && (
                <ProjectWorkspaceView
                  project={project}
                  selectedStyle={selectedStyle}
                  onSelectStyle={setSelectedStyleId}
                  onUpdateStyle={handleUpdateStyle}
                  onAddStyleReferenceImage={handleAddStyleReferenceImage}
                  onDeleteStyle={handleDeleteStyle}
                  onOpenAddStyle={() => setCreateModalMode('style')}
                  onResolveConflict={handleResolveConflict}
                  onConfirmStyleReference={handleConfirmStyleReference}
                  onOpenUpload={() => setUploadModalOpen(true)}
                  onStartSingleWorkflow={(id) => {
                    setSelectedStyleId(id);
                    setActiveRoute('single');
                  }}
                  onStartBatchWorkflow={() => setActiveRoute('batch')}
                />
              )}

              {activeRoute === 'single' && (
                <SingleWorkflowView
                  project={project}
                  selectedStyle={selectedStyle}
                  onSelectStyle={setSelectedStyleId}
                  onConfirmStyleReference={handleConfirmStyleReference}
                  onSaveAsset={handleSaveAsset}
                  onApproveFinalStyle={handleApproveFinalStyle}
                  onGoToTechPack={(id) => {
                    setSelectedStyleId(id);
                    setActiveRoute('techpack');
                  }}
                  styleAssets={selectedStyleAssets}
                />
              )}

              {activeRoute === 'batch' && (
                <BatchWorkflowView
                  project={project}
                  assets={projectAssets}
                  onSaveAsset={handleSaveAsset}
                  onGoToTechPack={(id) => {
                    setSelectedStyleId(id);
                    setActiveRoute('techpack');
                  }}
                />
              )}

              {activeRoute === 'techpack' && (
                <TechPackAndProductionView
                  project={project}
                  selectedStyle={selectedStyle}
                  onSelectStyle={setSelectedStyleId}
                  onUpdateStyle={handleUpdateStyle}
                  styleAssets={selectedStyleAssets}
                  onUpdateQcChecks={handleUpdateQcChecks}
                  onToggleApprovalGate={handleToggleApprovalGate}
                />
              )}

              {activeRoute === 'assets' && (
                <AssetLibraryView
                  project={project}
                  assets={projectAssets}
                  onSaveAsset={handleSaveAsset}
                  onRenameAsset={handleRenameAsset}
                  onDeleteAsset={handleDeleteAsset}
                  onApproveAsset={handleApproveAsset}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ProjectUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onProjectActivated={handleProjectActivated}
      />

      <CreateProjectModal
        isOpen={createModalMode !== null}
        mode={createModalMode ?? 'project'}
        onClose={() => setCreateModalMode(null)}
        onProjectCreated={handleProjectActivated}
        onStyleAdded={handleAddStyleToProject}
      />
    </div>
  );
}
