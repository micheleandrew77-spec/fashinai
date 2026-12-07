import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  FileWarning,
  Image as ImageIcon,
  Layers,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ActiveProject, ColourwaySpec, GarmentStyle, ReferenceImageItem } from '../types/fashion';
import { SectionBanner } from './SectionBanner';
import {
  BATCH_GENERATION_COMMAND,
  buildSingleGenerationCommand,
  DELIVERABLE_SPECS,
} from '../data/commandTemplates';
import { readFileAsDataUrl } from '../utils/styleFactory';

interface ProjectWorkspaceViewProps {
  project: ActiveProject;
  selectedStyle: GarmentStyle;
  onSelectStyle: (styleId: string) => void;
  onUpdateStyle: (styleId: string, updater: (style: GarmentStyle) => GarmentStyle) => void;
  onAddStyleReferenceImage: (styleId: string, image: ReferenceImageItem) => void;
  onDeleteStyle: (styleId: string) => void;
  onOpenAddStyle: () => void;
  onResolveConflict: (styleId: string, conflictId: string, resolutionText: string) => void;
  onConfirmStyleReference: (styleId: string) => void;
  onOpenUpload: () => void;
  onStartSingleWorkflow: (styleId: string) => void;
  onStartBatchWorkflow: () => void;
}

export const ProjectWorkspaceView: React.FC<ProjectWorkspaceViewProps> = ({
  project,
  selectedStyle,
  onSelectStyle,
  onUpdateStyle,
  onAddStyleReferenceImage,
  onDeleteStyle,
  onOpenAddStyle,
  onResolveConflict,
  onConfirmStyleReference,
  onOpenUpload,
  onStartSingleWorkflow,
  onStartBatchWorkflow,
}) => {
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isEditingSpecs, setIsEditingSpecs] = useState(false);
  const [specDraft, setSpecDraft] = useState<Partial<GarmentStyle>>({});

  const [showAddColourway, setShowAddColourway] = useState(false);
  const [cwName, setCwName] = useState('');
  const [cwCode, setCwCode] = useState('');
  const [cwBodyHex, setCwBodyHex] = useState('#1E293B');
  const [cwContrastName, setCwContrastName] = useState('');
  const [cwContrastHex, setCwContrastHex] = useState('#E2E8F0');

  const singleCommandText = buildSingleGenerationCommand(selectedStyle.styleCode);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      /* ignore clipboard fallback */
    }
  };

  const startEditSpecs = () => {
    setSpecDraft({
      styleName: selectedStyle.styleName,
      garmentCategory: selectedStyle.garmentCategory,
      sourcePageOrSlide: selectedStyle.sourcePageOrSlide,
      writtenInstructions: selectedStyle.writtenInstructions,
      fabricComposition: selectedStyle.fabricComposition,
      fabricConstructionGsm: selectedStyle.fabricConstructionGsm,
      mainBodyColour: selectedStyle.mainBodyColour,
      mainBodyHex: selectedStyle.mainBodyHex,
      contrastColours: selectedStyle.contrastColours,
      contrastHex: selectedStyle.contrastHex,
      collarCuffSpec: selectedStyle.collarCuffSpec,
      placketButtonSpec: selectedStyle.placketButtonSpec,
      printEmbroiderySpec: selectedStyle.printEmbroiderySpec,
      exactArtworkText: selectedStyle.exactArtworkText,
      neckTapeInternalSpec: selectedStyle.neckTapeInternalSpec,
      specialConstruction: selectedStyle.specialConstruction,
      quantity: selectedStyle.quantity,
      referenceIdentifiers: selectedStyle.referenceIdentifiers,
    });
    setIsEditingSpecs(true);
  };

  const saveSpecEdits = () => {
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      ...specDraft,
      colourways: prev.colourways.map((cw, idx) =>
        idx === 0
          ? {
              ...cw,
              mainBodyColour: specDraft.mainBodyColour ?? cw.mainBodyColour,
              mainBodyHex: specDraft.mainBodyHex ?? cw.mainBodyHex,
              contrastColour: specDraft.contrastColours ?? cw.contrastColour,
              contrastHex: specDraft.contrastHex ?? cw.contrastHex,
            }
          : cw
      ),
    }));
    setIsEditingSpecs(false);
  };

  const handleAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    onAddStyleReferenceImage(selectedStyle.id, {
      id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      dataUrl,
      provenance: 'SOURCE SUPPLIED',
      sourcePage: selectedStyle.sourcePageOrSlide,
    });
    e.target.value = '';
  };

  const handleAddColourway = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cwName.trim()) return;
    const newCw: ColourwaySpec = {
      id: `cw_${Date.now()}`,
      name: cwName.trim(),
      code: cwCode.trim() || 'Confirm Lab Dip',
      mainBodyColour: cwName.trim(),
      mainBodyHex: cwBodyHex,
      contrastColour: cwContrastName.trim() || 'None',
      contrastHex: cwContrastHex,
      collarColour: cwName.trim(),
      cuffColour: cwName.trim(),
      placketColour: cwName.trim(),
      stitchingColour: 'DTM',
      printColours: 'TBD',
      isVisualEstimate: true,
    };
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      colourways: [...prev.colourways, newCw],
    }));
    setCwName('');
    setCwCode('');
    setCwContrastName('');
    setShowAddColourway(false);
  };

  const specRows: Array<[string, string, string]> = [
    ['1. Style Code', `${selectedStyle.styleCode} — ${selectedStyle.styleName}`, 'SOURCE SUPPLIED'],
    ['2. Source Slide / Page', selectedStyle.sourcePageOrSlide, 'SOURCE SUPPLIED'],
    ['3. Garment Category', selectedStyle.garmentCategory, 'SOURCE SUPPLIED'],
    ['4. Fabric Composition', selectedStyle.fabricComposition, 'SOURCE SUPPLIED'],
    ['5. Construction & GSM', selectedStyle.fabricConstructionGsm, 'SOURCE SUPPLIED'],
    ['6. Main Body Colour', selectedStyle.mainBodyColour, 'VISUAL ESTIMATE'],
    ['7. Contrast Colours', selectedStyle.contrastColours, 'VISUAL ESTIMATE'],
    ['8. Collar & Cuff Spec', selectedStyle.collarCuffSpec, 'SOURCE SUPPLIED'],
    [
      '9. Placket & Buttons',
      selectedStyle.placketButtonSpec,
      selectedStyle.conflicts.some((c) => !c.resolved) ? 'CONFLICT FLAGGED' : 'SOURCE SUPPLIED',
    ],
    ['10. Print & Embroidery', selectedStyle.printEmbroiderySpec || 'None specified', 'SOURCE SUPPLIED'],
    ['11. Neck Tape & Internal', selectedStyle.neckTapeInternalSpec, 'SOURCE SUPPLIED'],
    ['12. Special Construction', selectedStyle.specialConstruction, 'SOURCE SUPPLIED'],
    [
      '13. Order Quantity',
      selectedStyle.quantity || 'TBD / TO BE CONFIRMED',
      selectedStyle.quantity && selectedStyle.quantity !== 'TBD / TO BE CONFIRMED'
        ? 'SOURCE SUPPLIED'
        : 'TO BE CONFIRMED',
    ],
    ['14. Reference Identifiers', selectedStyle.referenceIdentifiers, 'SOURCE SUPPLIED'],
  ];

  return (
    <div className="space-y-6">
      {/* Dynamic Section Banner */}
      <SectionBanner
        sectionKicker={`PROJECT STUDIO · ${project.season} · ${project.revision}`}
        title={project.name}
        subtitle={`${project.collectionName} — Source authority workspace grounding all 3D renders, graphics, flats, tech packs, and production workbooks.`}
        imageSrc="/src/assets/images/banner_project_studio_1796632745870.jpg"
        imageAlt="Fashion Flow AI Project Studio 3D Apparel Atelier"
        actions={
          <>
            <button
              type="button"
              onClick={onOpenUpload}
              className="btn-neon-ghost inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Project
            </button>
            <button
              type="button"
              onClick={onStartBatchWorkflow}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg ring-1 ring-cyan-300/60 shadow-[0_0_22px_rgba(34,211,238,0.32)] hover:shadow-[0_0_32px_rgba(34,211,238,0.65)] whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              Batch Studio (1–20 · {project.styles.length} Styles)
            </button>
            <button
              type="button"
              onClick={() => onStartSingleWorkflow(selectedStyle.id)}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Single Image Workflow
            </button>
          </>
        }
      />

      {/* Active Style Directory Strip */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Project Styles ({project.styles.length})
            </h2>
            <span className="text-xs text-slate-400">
              Select a garment style to edit specifications, attach reference photos, or generate artwork
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenAddStyle}
            className="btn-neon-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Style
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {project.styles.map((style) => {
            const isSelected = style.id === selectedStyle.id;
            const openConflicts = style.conflicts.filter((c) => !c.resolved).length;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => {
                  onSelectStyle(style.id);
                  setIsEditingSpecs(false);
                }}
                className={`text-left glass-panel rounded-2xl transition-all overflow-hidden hover:border-cyan-400/50 hover:shadow-[0_0_20px_rgba(34,211,238,0.18)] ${
                  isSelected
                    ? 'border-cyan-400/75 ring-1 ring-cyan-400/50 shadow-[0_0_22px_rgba(34,211,238,0.22)]'
                    : ''
                }`}
              >
                <div className="aspect-[3/4] bg-[#ECEFF4] relative overflow-hidden">
                  {style.referenceImages[0] ? (
                    <img
                      src={style.referenceImages[0].dataUrl}
                      alt={style.styleName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-4 text-center">
                      <ImageIcon className="w-8 h-8 mb-2" />
                      <span className="text-xs">No reference photo yet</span>
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-1">
                    <span className="font-mono font-semibold text-cyan-300">{style.styleCode}</span>
                    <span className="truncate">{style.garmentCategory}</span>
                  </div>
                  <div className="text-sm font-medium text-white line-clamp-1">{style.styleName}</div>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    {openConflicts > 0 ? (
                      <span className="text-amber-300 font-medium">
                        {openConflicts} Conflict Flagged
                      </span>
                    ) : style.approvedForProduction ? (
                      <span className="text-emerald-300 font-medium">Approved</span>
                    ) : style.confirmedByUser ? (
                      <span className="text-emerald-300 font-medium">Reference Confirmed</span>
                    ) : (
                      <span className="text-slate-400">Awaiting Confirmation</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Style Authority Inspector (Editable) */}
      <section className="glass-panel rounded-2xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-mono font-semibold text-cyan-300">{selectedStyle.styleCode}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedStyle.sourcePageOrSlide}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedStyle.confirmedByUser ? 'Confirmed by User' : 'Pending User Confirmation'}</span>
            </div>
            <h2 className="text-xl font-semibold text-white mt-1">{selectedStyle.styleName}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isEditingSpecs ? (
              <button
                type="button"
                onClick={startEditSpecs}
                className="btn-neon-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Specs
              </button>
            ) : (
              <button
                type="button"
                onClick={saveSpecEdits}
                className="btn-neon-emerald inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Save Changes
              </button>
            )}
            <button
              type="button"
              onClick={() => onConfirmStyleReference(selectedStyle.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                selectedStyle.confirmedByUser ? 'btn-neon-emerald' : 'btn-neon-ghost'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {selectedStyle.confirmedByUser ? 'Reference Confirmed' : 'Confirm Reference'}
            </button>
            {project.styles.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteStyle(selectedStyle.id)}
                className="btn-neon-danger inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
                title="Remove style from project"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartSingleWorkflow(selectedStyle.id)}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              Start Single Generation
            </button>
          </div>
        </div>

        {/* Conflict Alert Section */}
        {selectedStyle.conflicts.length > 0 && (
          <div className="space-y-3">
            {selectedStyle.conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className={`p-4 rounded-xl border ${
                  conflict.resolved
                    ? 'border-emerald-400/35 bg-emerald-500/10'
                    : 'border-amber-400/45 bg-amber-500/10'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      conflict.resolved ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-semibold text-white">
                      Source Conflict Flagged: {conflict.field}{' '}
                      <span className="font-normal text-slate-300">
                        ({conflict.resolved ? 'Resolved' : 'Action Required — Do Not Silently Choose'})
                      </span>
                    </div>
                    <p className="text-slate-200">
                      <span className="font-medium text-white">Written Instruction:</span> {conflict.writtenInstruction}
                    </p>
                    <p className="text-slate-200">
                      <span className="font-medium text-white">Visual Reference:</span> {conflict.visualReferenceDetail}
                    </p>
                    {conflict.resolved && conflict.resolutionNote && (
                      <p className="text-emerald-300 font-medium pt-1">
                        Approved Resolution: {conflict.resolutionNote}
                      </p>
                    )}
                  </div>
                </div>

                {!conflict.resolved && (
                  <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pl-6">
                    <input
                      type="text"
                      value={resolutionDrafts[conflict.id] ?? ''}
                      onChange={(e) =>
                        setResolutionDrafts((prev) => ({ ...prev, [conflict.id]: e.target.value }))
                      }
                      placeholder="Enter approved decision (e.g. Follow visual reference)"
                      className="flex-1 px-3 py-1.5 text-xs text-white bg-black/30 border border-amber-400/40 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onResolveConflict(
                          selectedStyle.id,
                          conflict.id,
                          resolutionDrafts[conflict.id]?.trim() || 'Follow visual reference'
                        )
                      }
                      className="btn-neon-primary px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap"
                    >
                      Approve Resolution
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 2-Column Layout: Reference Photo + Editable Specs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-4">
            <div className="border border-white/15 rounded-xl overflow-hidden bg-white/[0.03]">
              <div className="aspect-[3/4] w-full overflow-hidden bg-[#ECEFF4]">
                {selectedStyle.referenceImages[0] ? (
                  <img
                    src={selectedStyle.referenceImages[0].dataUrl}
                    alt={selectedStyle.styleName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-6 text-center">
                    <ImageIcon className="w-10 h-10 mb-2" />
                    <span className="text-xs">No reference photo attached yet</span>
                  </div>
                )}
              </div>
              <div className="p-3 border-t border-white/10 text-xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-white truncate">
                    {selectedStyle.referenceImages[0]?.name || 'No Reference File'}
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    {selectedStyle.referenceImages.length} Reference Image(s)
                  </div>
                </div>
                <label className="btn-neon-ghost inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg cursor-pointer shrink-0">
                  <Upload className="w-3 h-3 text-cyan-300" />
                  <span>Attach</span>
                  <input type="file" accept="image/*" onChange={handleAttachPhoto} className="hidden" />
                </label>
              </div>
            </div>

            <div className="glass-subpanel rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                  Colourways ({selectedStyle.colourways.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddColourway((v) => !v)}
                  className="btn-neon-ghost inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>

              {showAddColourway && (
                <form onSubmit={handleAddColourway} className="p-3 rounded-lg bg-black/30 border border-white/10 space-y-2 text-xs">
                  <input
                    type="text"
                    value={cwName}
                    onChange={(e) => setCwName(e.target.value)}
                    placeholder="Body colour name (e.g. Forest Pine)"
                    className="w-full px-2.5 py-1.5 text-white bg-white/[0.05] border border-white/15 rounded"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={cwBodyHex}
                      onChange={(e) => setCwBodyHex(e.target.value)}
                      className="w-8 h-7 rounded border border-white/20 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={cwCode}
                      onChange={(e) => setCwCode(e.target.value)}
                      placeholder="Code / Pantone (optional)"
                      className="flex-1 px-2.5 py-1.5 text-white bg-white/[0.05] border border-white/15 rounded"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={cwContrastHex}
                      onChange={(e) => setCwContrastHex(e.target.value)}
                      className="w-8 h-7 rounded border border-white/20 bg-transparent cursor-pointer"
                    />
                    <input
                      type="text"
                      value={cwContrastName}
                      onChange={(e) => setCwContrastName(e.target.value)}
                      placeholder="Contrast trim (optional)"
                      className="flex-1 px-2.5 py-1.5 text-white bg-white/[0.05] border border-white/15 rounded"
                    />
                  </div>
                  <button type="submit" className="btn-neon-primary w-full py-1.5 rounded font-medium">
                    Save Colourway
                  </button>
                </form>
              )}

              {selectedStyle.colourways.map((cw) => (
                <div key={cw.id} className="flex items-start gap-3 text-xs pb-2.5 border-b border-white/10 last:border-b-0 last:pb-0">
                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    <span
                      className="w-5 h-5 rounded border border-white/25"
                      style={{ backgroundColor: cw.mainBodyHex }}
                      title={cw.mainBodyColour}
                    />
                    <span
                      className="w-5 h-5 rounded border border-white/25"
                      style={{ backgroundColor: cw.contrastHex }}
                      title={cw.contrastColour}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-white">{cw.name}</div>
                    <div className="text-slate-400 font-mono text-[11px]">{cw.code}</div>
                    {cw.isVisualEstimate && (
                      <div className="text-amber-300 text-[11px] mt-0.5">
                        Visual estimate — physical lab-dip required
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-5">
            {isEditingSpecs ? (
              <div className="glass-subpanel rounded-xl p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-sm font-semibold text-white">Edit Garment Specifications</h3>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setIsEditingSpecs(false)} className="btn-neon-ghost px-3 py-1.5 rounded-lg">
                      Cancel
                    </button>
                    <button type="button" onClick={saveSpecEdits} className="btn-neon-emerald px-3.5 py-1.5 rounded-lg font-medium">
                      Save Specifications
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">Written Garment Instructions</label>
                  <textarea
                    rows={3}
                    value={specDraft.writtenInstructions ?? ''}
                    onChange={(e) => setSpecDraft((p) => ({ ...p, writtenInstructions: e.target.value }))}
                    className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">Style Name</label>
                    <input
                      type="text"
                      value={specDraft.styleName ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, styleName: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Category</label>
                    <input
                      type="text"
                      value={specDraft.garmentCategory ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, garmentCategory: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Fabric Composition</label>
                    <input
                      type="text"
                      value={specDraft.fabricComposition ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, fabricComposition: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Construction & GSM</label>
                    <input
                      type="text"
                      value={specDraft.fabricConstructionGsm ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, fabricConstructionGsm: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Main Body Colour</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={specDraft.mainBodyHex ?? '#1E293B'}
                        onChange={(e) => setSpecDraft((p) => ({ ...p, mainBodyHex: e.target.value }))}
                        className="w-9 h-8 rounded border border-white/20 bg-transparent"
                      />
                      <input
                        type="text"
                        value={specDraft.mainBodyColour ?? ''}
                        onChange={(e) => setSpecDraft((p) => ({ ...p, mainBodyColour: e.target.value }))}
                        className="flex-1 px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Contrast Colours</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={specDraft.contrastHex ?? '#E2E8F0'}
                        onChange={(e) => setSpecDraft((p) => ({ ...p, contrastHex: e.target.value }))}
                        className="w-9 h-8 rounded border border-white/20 bg-transparent"
                      />
                      <input
                        type="text"
                        value={specDraft.contrastColours ?? ''}
                        onChange={(e) => setSpecDraft((p) => ({ ...p, contrastColours: e.target.value }))}
                        className="flex-1 px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Collar & Cuff Spec</label>
                    <input
                      type="text"
                      value={specDraft.collarCuffSpec ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, collarCuffSpec: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Placket & Buttons</label>
                    <input
                      type="text"
                      value={specDraft.placketButtonSpec ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, placketButtonSpec: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Print & Embroidery</label>
                    <input
                      type="text"
                      value={specDraft.printEmbroiderySpec ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, printEmbroiderySpec: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Exact Artwork Text</label>
                    <input
                      type="text"
                      value={specDraft.exactArtworkText ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, exactArtworkText: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Neck Tape & Internal</label>
                    <input
                      type="text"
                      value={specDraft.neckTapeInternalSpec ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, neckTapeInternalSpec: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Special Construction</label>
                    <input
                      type="text"
                      value={specDraft.specialConstruction ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, specialConstruction: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Order Quantity</label>
                    <input
                      type="text"
                      value={specDraft.quantity ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, quantity: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Reference Identifiers</label>
                    <input
                      type="text"
                      value={specDraft.referenceIdentifiers ?? ''}
                      onChange={(e) => setSpecDraft((p) => ({ ...p, referenceIdentifiers: e.target.value }))}
                      className="w-full px-3 py-2 text-white bg-black/30 border border-white/15 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider mb-2">
                    Written Garment Instructions (Source Authority)
                  </h3>
                  <p className="text-sm text-slate-200 leading-relaxed p-4 glass-subpanel rounded-xl">
                    {selectedStyle.writtenInstructions}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider mb-2">
                    Associated Technical Attributes
                  </h3>
                  <div className="border border-white/10 rounded-xl overflow-hidden bg-white/[0.02]">
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-white/10">
                        {specRows.map(([label, val, prov]) => (
                          <tr key={label} className="hover:bg-white/[0.04]">
                            <td className="px-4 py-2.5 font-medium text-slate-300 w-48 bg-white/[0.03]">
                              {label}
                            </td>
                            <td className="px-4 py-2.5 text-white">{val}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-[11px] text-cyan-300/80 whitespace-nowrap">
                              {prov}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {selectedStyle.missingInformation.length > 0 && (
              <div className="glass-subpanel rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 mb-2">
                  <FileWarning className="w-4 h-4" />
                  <span>Missing Technical Data (Marked TBD / TO BE CONFIRMED)</span>
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                  {selectedStyle.missingInformation.map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Source Files & Workflow Command Launchers */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider mb-3">
              Project Source Files
            </h2>
            <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-white/[0.02]">
              {project.sourceFiles.map((file) => (
                <div key={file.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{file.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{file.summary}</div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      file.parseStatus === 'Analyzed'
                        ? 'text-emerald-300'
                        : file.parseStatus === 'Partial'
                          ? 'text-amber-300'
                          : 'text-red-300'
                    }`}
                  >
                    {file.parseStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
              Quick Command Launchers
            </h2>
            <div className="glass-subpanel rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Single Studio ({selectedStyle.styleCode})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('single', singleCommandText)}
                    className="btn-neon-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-md"
                  >
                    {copiedId === 'single' ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                    {copiedId === 'single' ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartSingleWorkflow(selectedStyle.id)}
                    className="btn-neon-primary px-2.5 py-1 text-[11px] font-medium rounded-md"
                  >
                    Open Single
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-xs font-semibold text-white">
                  Batch Queue ({project.styles.length} Styles)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('batch', BATCH_GENERATION_COMMAND)}
                    className="btn-neon-ghost inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-md"
                  >
                    {copiedId === 'batch' ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                    {copiedId === 'batch' ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={onStartBatchWorkflow}
                    className="btn-neon-primary px-2.5 py-1 text-[11px] font-medium rounded-md"
                  >
                    Open Batch
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {DELIVERABLE_SPECS.map((d) => (
                <div key={d.title} className="glass-subpanel rounded-xl p-3">
                  <div className="text-xs font-semibold text-white">{d.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{d.summary}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
