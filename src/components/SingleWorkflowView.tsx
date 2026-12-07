import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  FileCheck,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wand2,
} from 'lucide-react';
import {
  ActiveProject,
  ArtworkSpecMetadata,
  AssetCategory,
  ColourwaySpec,
  GarmentStyle,
  GeneratedAsset,
  OutputCategory,
  ViewAngle,
  VisualDirection,
} from '../types/fashion';
import { imageUrlToDataUrl, svgMarkupToDataUrl, svgMarkupToPngDataUrl } from '../utils/svgToPng';
import { SectionBanner } from './SectionBanner';
import { buildSingleGenerationCommand } from '../data/commandTemplates';

interface SingleWorkflowViewProps {
  project: ActiveProject;
  selectedStyle: GarmentStyle;
  onSelectStyle: (styleId: string) => void;
  onConfirmStyleReference: (styleId: string) => void;
  onSaveAsset: (asset: Omit<GeneratedAsset, 'id' | 'version' | 'createdAt'>) => GeneratedAsset;
  onApproveFinalStyle: (styleId: string) => void;
  onGoToTechPack: (styleId: string) => void;
  styleAssets: GeneratedAsset[];
}

interface ConceptItem {
  id: string;
  title: string;
  visualDirection: string;
  rationale: string;
  svgMarkup: string;
  imageUrl: string;
  pngDataUrl: string;
  artworkMeta?: ArtworkSpecMetadata;
  qcSummary?: { passedChecks: string[]; flaggedWarnings: string[] };
}

const OUTPUT_CATEGORIES: OutputCategory[] = [
  'Realistic 3D Garment Render',
  'Technical Flats',
  'Fashion Graphics & Print Artwork',
  'Colourway Development',
  'Seamless Repeat Artwork',
  'Detail Visualization',
];

const VISUAL_DIRECTIONS: VisualDirection[] = [
  'Premium Minimal Fashion',
  'Heritage-Inspired Apparel',
  'Contemporary Sportswear',
  'Luxury Casualwear',
  'Modern Commercial Fashion',
  'Streetwear',
  'Technical Performance Apparel',
  'Fashion Editorial Presentation',
];

const VIEW_ANGLES: ViewAngle[] = [
  'Front View',
  'Back View',
  'Front & Back Composite',
  'Three-Quarter View',
  'Side Profile',
  'Collar & Placket Close-Up',
  'Cuff & Hem Detail',
  'Print & Embroidery Placement',
];

function mapOutputToAssetCategory(output: OutputCategory, isFinal: boolean): AssetCategory {
  if (output === 'Technical Flats') return 'Technical Flat';
  if (output === 'Fashion Graphics & Print Artwork') return 'Graphic Artwork';
  if (output === 'Seamless Repeat Artwork') return 'Repeat Pattern';
  if (output === 'Colourway Development') return 'Colourway Image';
  if (output === 'Detail Visualization') return 'Detail Visualization';
  return isFinal ? 'Final Garment Render' : 'Concept Preview';
}

export const SingleWorkflowView: React.FC<SingleWorkflowViewProps> = ({
  project,
  selectedStyle,
  onSelectStyle,
  onConfirmStyleReference,
  onSaveAsset,
  onApproveFinalStyle,
  onGoToTechPack,
  styleAssets,
}) => {
  const [activeStage, setActiveStage] = useState<'A' | 'B' | 'C' | 'D' | 'E'>('A');
  const [outputType, setOutputType] = useState<OutputCategory>('Realistic 3D Garment Render');
  const [visualDirection, setVisualDirection] = useState<VisualDirection>('Heritage-Inspired Apparel');
  const [viewAngle, setViewAngle] = useState<ViewAngle>('Front View');
  const [selectedColourwayId, setSelectedColourwayId] = useState<string>(
    selectedStyle.colourways[0]?.id || ''
  );
  const [customPrompt, setCustomPrompt] = useState('');
  const [finalPrompt, setFinalPrompt] = useState('');
  const [promptConflicts, setPromptConflicts] = useState<string[]>([]);
  const [preservationNotes, setPreservationNotes] = useState<string[]>([]);
  const [isBuildingPrompt, setIsBuildingPrompt] = useState(false);

  const [isGeneratingConcepts, setIsGeneratingConcepts] = useState(false);
  const [concepts, setConcepts] = useState<ConceptItem[]>([]);
  const [selectedConcept, setSelectedConcept] = useState<ConceptItem | null>(null);

  const [isGeneratingFinal, setIsGeneratingFinal] = useState(false);
  const [finalResult, setFinalResult] = useState<GeneratedAsset | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeColourway: ColourwaySpec | undefined =
    selectedStyle.colourways.find((c) => c.id === selectedColourwayId) ||
    selectedStyle.colourways[0];

  useEffect(() => {
    setSelectedColourwayId(selectedStyle.colourways[0]?.id || '');
    setConcepts([]);
    setSelectedConcept(null);
    setFinalResult(null);
    setFinalPrompt('');
    setActiveStage('A');
  }, [selectedStyle.id]);

  const handleStyleSwitch = (styleId: string) => {
    onSelectStyle(styleId);
    const next = project.styles.find((s) => s.id === styleId);
    setSelectedColourwayId(next?.colourways[0]?.id || '');
    setConcepts([]);
    setSelectedConcept(null);
    setFinalResult(null);
    setFinalPrompt('');
    setActiveStage('A');
  };

  const handleApplySingleCommand = () => {
    setCustomPrompt(buildSingleGenerationCommand(selectedStyle.styleCode));
  };

  const handleBuildPrompt = async () => {
    setIsBuildingPrompt(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: selectedStyle,
          customPrompt,
          outputType,
          visualDirection,
          viewAngle,
          colourway: activeColourway,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to build prompt.');
      setFinalPrompt(data.finalPrompt || '');
      setPromptConflicts(data.conflictsDetected || []);
      setPreservationNotes(data.preservationNotes || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Prompt creation failed.');
    } finally {
      setIsBuildingPrompt(false);
    }
  };

  const handleGenerateConcepts = async () => {
    setIsGeneratingConcepts(true);
    setErrorMsg(null);
    setActiveStage('C');
    try {
      let promptToUse = finalPrompt;
      if (!promptToUse) {
        promptToUse = `${outputType}, ${viewAngle} of ${selectedStyle.styleCode} (${selectedStyle.styleName}). ${selectedStyle.writtenInstructions}. Fabric: ${selectedStyle.fabricComposition} ${selectedStyle.fabricConstructionGsm}. Colourway: ${activeColourway?.name || selectedStyle.mainBodyColour}. Collar/Cuff: ${selectedStyle.collarCuffSpec}. Placket: ${selectedStyle.placketButtonSpec}. ${customPrompt}`.trim();
        setFinalPrompt(promptToUse);
      }

      const refUrl = selectedStyle.referenceImages[0]?.dataUrl || '';
      const referenceImageDataUrl = refUrl ? await imageUrlToDataUrl(refUrl) : '';

      const res = await fetch('/api/generate/artwork', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: selectedStyle,
          finalPrompt: promptToUse,
          outputType,
          visualDirection,
          viewAngle,
          colourway: activeColourway,
          mode: 'concepts',
          referenceImageDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate concept previews.');

      const prepared: ConceptItem[] = [];
      for (let i = 0; i < (data.concepts || []).length; i++) {
        const c = data.concepts[i];
        const svgUrl = svgMarkupToDataUrl(c.svgMarkup || '');
        const pngUrl = await svgMarkupToPngDataUrl(c.svgMarkup || '', 1200, 1500);
        const item: ConceptItem = {
          id: `concept_${Date.now()}_${i}`,
          title: c.title || `${selectedStyle.styleCode} Concept ${i + 1}`,
          visualDirection: c.visualDirection || visualDirection,
          rationale: c.rationale || '',
          svgMarkup: c.svgMarkup || '',
          imageUrl: svgUrl,
          pngDataUrl: pngUrl,
          artworkMeta: c.artworkMeta,
          qcSummary: c.qcSummary,
        };
        prepared.push(item);

        onSaveAsset({
          projectName: project.name,
          styleId: selectedStyle.id,
          styleCode: selectedStyle.styleCode,
          garmentCategory: selectedStyle.garmentCategory,
          colourway: activeColourway?.name || selectedStyle.mainBodyColour,
          assetCategory: 'Concept Preview',
          outputType,
          visualDirection: (c.visualDirection as VisualDirection) || visualDirection,
          viewAngle,
          title: item.title,
          filename: `${selectedStyle.styleCode}_CONCEPT-${i + 1}.png`,
          imageUrl: svgUrl,
          svgMarkup: item.svgMarkup,
          pngDataUrl: pngUrl,
          prompt: promptToUse,
          referenceFiles: selectedStyle.referenceImages.map((r) => r.name),
          modelOrProvider: data.model || 'gemini-4-hydrogen',
          approvalStatus: 'Preview Only',
          provenance: 'AI GENERATED',
          artworkMeta: item.artworkMeta,
        });
      }

      setConcepts(prepared);
      setActiveStage('D');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Concept generation failed.');
      setActiveStage('B');
    } finally {
      setIsGeneratingConcepts(false);
    }
  };

  const handleSelectConcept = (concept: ConceptItem) => {
    setSelectedConcept(concept);
    onSaveAsset({
      projectName: project.name,
      styleId: selectedStyle.id,
      styleCode: selectedStyle.styleCode,
      garmentCategory: selectedStyle.garmentCategory,
      colourway: activeColourway?.name || selectedStyle.mainBodyColour,
      assetCategory: 'Selected Concept',
      outputType,
      visualDirection: (concept.visualDirection as VisualDirection) || visualDirection,
      viewAngle,
      title: `${concept.title} (Selected Concept)`,
      filename: `${selectedStyle.styleCode}_SELECTED-CONCEPT.png`,
      imageUrl: concept.imageUrl,
      svgMarkup: concept.svgMarkup,
      pngDataUrl: concept.pngDataUrl,
      prompt: finalPrompt,
      referenceFiles: selectedStyle.referenceImages.map((r) => r.name),
      modelOrProvider: 'gemini-4-hydrogen',
      approvalStatus: 'Selected Concept',
      provenance: 'AI GENERATED',
      artworkMeta: concept.artworkMeta,
    });
    setActiveStage('E');
  };

  const handleGenerateFinalImage = async () => {
    if (!selectedConcept) return;
    setIsGeneratingFinal(true);
    setErrorMsg(null);
    try {
      const refUrl = selectedStyle.referenceImages[0]?.dataUrl || '';
      const referenceImageDataUrl = refUrl ? await imageUrlToDataUrl(refUrl) : '';

      const res = await fetch('/api/generate/artwork', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: selectedStyle,
          finalPrompt,
          outputType,
          visualDirection: selectedConcept.visualDirection,
          viewAngle,
          colourway: activeColourway,
          mode: 'final',
          selectedConceptDirection: `${selectedConcept.visualDirection} — ${selectedConcept.rationale}`,
          referenceImageDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate final artwork.');

      const first = data.concepts?.[0];
      if (!first) throw new Error('No final output returned.');

      const svgUrl = svgMarkupToDataUrl(first.svgMarkup || '');
      const pngUrl = await svgMarkupToPngDataUrl(first.svgMarkup || '', 1400, 1750);
      const assetCategory = mapOutputToAssetCategory(outputType, true);

      const saved = onSaveAsset({
        projectName: project.name,
        styleId: selectedStyle.id,
        styleCode: selectedStyle.styleCode,
        garmentCategory: selectedStyle.garmentCategory,
        colourway: activeColourway?.name || selectedStyle.mainBodyColour,
        assetCategory,
        outputType,
        visualDirection: (first.visualDirection as VisualDirection) || visualDirection,
        viewAngle,
        title: `${selectedStyle.styleCode} — ${outputType} (${viewAngle})`,
        filename: `${selectedStyle.styleCode}_${assetCategory === 'Technical Flat' ? 'TECH-FLAT' : assetCategory === 'Graphic Artwork' ? 'GRAPHIC-ARTWORK' : 'FINAL-RENDER'}.png`,
        imageUrl: svgUrl,
        svgMarkup: first.svgMarkup,
        pngDataUrl: pngUrl,
        prompt: finalPrompt,
        referenceFiles: selectedStyle.referenceImages.map((r) => r.name),
        modelOrProvider: data.model || 'gemini-4-hydrogen',
        approvalStatus: 'Preview Only',
        provenance: 'AI GENERATED',
        artworkMeta: first.artworkMeta,
        notes: first.rationale,
      });

      setFinalResult(saved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Final generation failed.');
    } finally {
      setIsGeneratingFinal(false);
    }
  };

  const stages: Array<{ key: 'A' | 'B' | 'C' | 'D' | 'E'; label: string }> = [
    { key: 'A', label: 'Stage A · Style Selection' },
    { key: 'B', label: 'Stage B · Prompt Creation' },
    { key: 'C', label: 'Stage C · Generate Concepts' },
    { key: 'D', label: 'Stage D · Preview & Select' },
    { key: 'E', label: 'Stage E · Final & Approval' },
  ];

  return (
    <div className="space-y-6">
      <SectionBanner
        sectionKicker={`SINGLE STUDIO · ${selectedStyle.styleCode} · ${selectedStyle.garmentCategory}`}
        title="Single Studio — 3D & CAD Concept Lab"
        subtitle="Develop concept alternatives, compare creative directions side by side, lock your approved render, and transition straight into Tech Pack production."
        imageSrc="/src/assets/images/banner_single_studio_1796632746827.jpg"
        imageAlt="3D Garment Visualization Studio"
        actions={
          <button
            type="button"
            onClick={() => setActiveStage('B')}
            className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Jump to Prompt Builder
          </button>
        }
      />

      {/* Stage Stepper */}
      <div className="glass-panel rounded-2xl p-2 flex flex-wrap items-center gap-1.5">
        {stages.map((st) => {
          const active = activeStage === st.key;
          return (
            <button
              key={st.key}
              type="button"
              onClick={() => setActiveStage(st.key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-xl transition-all whitespace-nowrap ${
                active ? 'btn-neon-primary' : 'btn-neon-ghost border-transparent'
              }`}
            >
              {st.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 p-4 bg-red-500/15 border border-red-400/40 rounded-xl text-xs text-red-200">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* STAGE A — STYLE SELECTION */}
      {activeStage === 'A' && (
        <section className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-semibold text-white">Stage A — Style Selection & Source Confirmation</h2>
              <p className="text-xs text-slate-400">
                Confirm the correct garment reference from the active project before building prompts.
              </p>
            </div>
            <select
              value={selectedStyle.id}
              onChange={(e) => handleStyleSwitch(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-white bg-[#0F172A] border border-white/20 rounded-lg focus:outline-none focus:border-cyan-400"
            >
              {project.styles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.styleCode} — {s.styleName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 border border-white/15 rounded-xl overflow-hidden bg-white/[0.03]">
              <div className="aspect-[3/4] overflow-hidden bg-[#ECEFF4]">
                {selectedStyle.referenceImages[0] ? (
                  <img
                    src={selectedStyle.referenceImages[0].dataUrl}
                    alt={selectedStyle.styleName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                    No source image
                  </div>
                )}
              </div>
              <div className="p-3 border-t border-white/10 text-xs">
                <div className="font-mono font-semibold text-cyan-300">{selectedStyle.styleCode}</div>
                <div className="text-slate-400 mt-0.5">{selectedStyle.sourcePageOrSlide}</div>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 glass-subpanel rounded-xl">
                  <div className="text-slate-400">Garment Category</div>
                  <div className="font-medium text-white mt-0.5">{selectedStyle.garmentCategory}</div>
                </div>
                <div className="p-3.5 glass-subpanel rounded-xl">
                  <div className="text-slate-400">Fabric & GSM</div>
                  <div className="font-medium text-white mt-0.5">
                    {selectedStyle.fabricComposition} · {selectedStyle.fabricConstructionGsm}
                  </div>
                </div>
                <div className="p-3.5 glass-subpanel rounded-xl">
                  <div className="text-slate-400">Collar & Cuff</div>
                  <div className="font-medium text-white mt-0.5">{selectedStyle.collarCuffSpec}</div>
                </div>
                <div className="p-3.5 glass-subpanel rounded-xl">
                  <div className="text-slate-400">Placket & Buttons</div>
                  <div className="font-medium text-white mt-0.5">{selectedStyle.placketButtonSpec}</div>
                </div>
              </div>

              <div className="p-4 glass-subpanel rounded-xl text-xs text-slate-200 leading-relaxed">
                <div className="font-semibold text-cyan-300 mb-1">Source Written Instructions</div>
                {selectedStyle.writtenInstructions}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onConfirmStyleReference(selectedStyle.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg ${
                    selectedStyle.confirmedByUser ? 'btn-neon-emerald' : 'btn-neon-ghost'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {selectedStyle.confirmedByUser ? 'Reference Confirmed' : 'Confirm Selected Style Reference'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStage('B')}
                  className="btn-neon-primary px-5 py-2 text-xs font-semibold rounded-lg"
                >
                  Proceed to Stage B · Prompt Creation
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STAGE B — PROMPT CREATION */}
      {activeStage === 'B' && (
        <section className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Stage B — Prompt Creation ({selectedStyle.styleCode})
              </h2>
              <p className="text-xs text-slate-400">
                Custom design prompts supplement mandatory garment specifications without overwriting construction authority.
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplySingleCommand}
              className="btn-neon-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg shrink-0"
            >
              <Terminal className="w-3.5 h-3.5 text-cyan-300" />
              Apply Single Command ({selectedStyle.styleCode})
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Output Category</label>
              <select
                value={outputType}
                onChange={(e) => setOutputType(e.target.value as OutputCategory)}
                className="w-full px-3 py-2 text-xs text-white bg-[#0F172A] border border-white/15 rounded-lg"
              >
                {OUTPUT_CATEGORIES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">View / Camera Angle</label>
              <select
                value={viewAngle}
                onChange={(e) => setViewAngle(e.target.value as ViewAngle)}
                className="w-full px-3 py-2 text-xs text-white bg-[#0F172A] border border-white/15 rounded-lg"
              >
                {VIEW_ANGLES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Visual Direction</label>
              <select
                value={visualDirection}
                onChange={(e) => setVisualDirection(e.target.value as VisualDirection)}
                className="w-full px-3 py-2 text-xs text-white bg-[#0F172A] border border-white/15 rounded-lg"
              >
                {VISUAL_DIRECTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Target Colourway</label>
              <select
                value={selectedColourwayId}
                onChange={(e) => setSelectedColourwayId(e.target.value)}
                className="w-full px-3 py-2 text-xs text-white bg-[#0F172A] border border-white/15 rounded-lg"
              >
                {selectedStyle.colourways.map((cw) => (
                  <option key={cw.id} value={cw.id}>
                    {cw.name} ({cw.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Custom Design Prompt (Styling, Graphic Placement, Studio Lighting, or Master Command)
            </label>
            <textarea
              rows={3}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder={`Click "Apply Single Command (${selectedStyle.styleCode})" or type custom studio direction...`}
              className="w-full px-3.5 py-2.5 text-sm text-white bg-white/[0.04] border border-white/15 rounded-xl placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleBuildPrompt}
              disabled={isBuildingPrompt}
              className="btn-neon-ghost inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg disabled:opacity-50"
            >
              {isBuildingPrompt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-cyan-300" />}
              Build & Validate Structured Prompt
            </button>
            <button
              type="button"
              onClick={handleGenerateConcepts}
              disabled={isGeneratingConcepts}
              className="btn-neon-primary inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              GENERATE IMAGE (3 Concept Directions)
            </button>
          </div>

          {finalPrompt && (
            <div className="glass-subpanel rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-cyan-300">
                Validated Final Generation Prompt (Editable)
              </div>
              <textarea
                rows={4}
                value={finalPrompt}
                onChange={(e) => setFinalPrompt(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono text-slate-100 bg-black/35 border border-white/15 rounded-lg"
              />
              {promptConflicts.length > 0 && (
                <div className="p-3 border border-amber-400/40 bg-amber-500/10 rounded-lg text-xs text-amber-200 space-y-1">
                  <div className="font-semibold">Prompt vs Source Spec Conflicts Detected:</div>
                  {promptConflicts.map((c, i) => (
                    <div key={i}>• {c}</div>
                  ))}
                </div>
              )}
              {preservationNotes.length > 0 && (
                <div className="text-xs text-slate-300 space-y-1">
                  <div className="font-medium text-white">Mandatory Reference Preservation Rules:</div>
                  {preservationNotes.map((p, i) => (
                    <div key={i}>• {p}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* STAGE C — LOADING STATE */}
      {activeStage === 'C' && (
        <section className="glass-panel rounded-2xl p-12 flex flex-col items-center justify-center text-center space-y-4">
          <Loader2 className="w-9 h-9 text-cyan-300 animate-spin" />
          <div>
            <h3 className="text-base font-semibold text-white">
              Generating 3 Concept Directions for {selectedStyle.styleCode}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md">
              Preserving source silhouette, fabric construction, colourway placement, and placket details while exploring curated creative directions.
            </p>
          </div>
        </section>
      )}

      {/* STAGE D — PREVIEW AND SELECTION GALLERY */}
      {activeStage === 'D' && (
        <section className="space-y-5">
          <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Stage D — Concept Preview & Selection Gallery
              </h2>
              <p className="text-xs text-slate-400">
                Previews are exploration concepts only and are NOT approved production designs. Select a concept to proceed to Final Image Generation.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveStage('B')}
                className="btn-neon-ghost px-3.5 py-2 text-xs font-medium rounded-lg"
              >
                Modify Prompt
              </button>
              <button
                type="button"
                onClick={handleGenerateConcepts}
                disabled={isGeneratingConcepts}
                className="btn-neon-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate Concepts
              </button>
            </div>
          </div>

          {concepts.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center text-xs text-slate-400">
              No concepts generated yet. Go to Stage B and click GENERATE IMAGE.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {concepts.map((c) => {
                const isPicked = selectedConcept?.id === c.id;
                return (
                  <div
                    key={c.id}
                    className={`glass-panel rounded-2xl overflow-hidden flex flex-col transition-all ${
                      isPicked
                        ? 'border-cyan-400/80 shadow-[0_0_24px_rgba(34,211,238,0.22)]'
                        : 'hover:border-cyan-400/40'
                    }`}
                  >
                    <div className="aspect-[4/5] bg-[#ECEFF4] border-b border-white/10 p-3 flex items-center justify-center">
                      <img
                        src={c.imageUrl}
                        alt={c.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="font-mono font-semibold text-cyan-300">{selectedStyle.styleCode}</span>
                          <span>AI Generated Preview</span>
                        </div>
                        <h3 className="text-sm font-semibold text-white">{c.title}</h3>
                        <div className="text-xs font-medium text-amber-300">{c.visualDirection}</div>
                        <p className="text-xs text-slate-300 leading-relaxed">{c.rationale}</p>
                        <div className="text-[11px] text-slate-400 pt-1">
                          Ref: {selectedStyle.sourcePageOrSlide}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/10 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectConcept(c)}
                          className="btn-neon-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Select Concept
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveStage('B')}
                          className="btn-neon-ghost px-3 py-2 text-xs font-medium rounded-lg"
                        >
                          Edit Prompt
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* STAGE E — FINAL IMAGE GENERATION & APPROVAL */}
      {activeStage === 'E' && (
        <section className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Stage E — Final Image Generation & Production Approval
              </h2>
              <p className="text-xs text-slate-400">
                Generate the final approved-direction deliverable combining the selected concept with original project specifications.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateFinalImage}
              disabled={!selectedConcept || isGeneratingFinal}
              className="btn-neon-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              {isGeneratingFinal ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              GENERATE FINAL IMAGE
            </button>
          </div>

          {!selectedConcept ? (
            <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-white/15 rounded-xl">
              Select a concept in Stage D first before generating the final image.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-3">
                <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                  Selected Concept & Source Reference
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="border border-white/15 rounded-xl overflow-hidden bg-white/[0.03]">
                    <div className="aspect-[3/4] p-2 bg-[#ECEFF4]">
                      <img
                        src={selectedConcept.imageUrl}
                        alt={selectedConcept.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="px-2.5 py-2 border-t border-white/10 text-[11px] text-slate-300">
                      Selected Concept ({selectedConcept.visualDirection})
                    </div>
                  </div>
                  <div className="border border-white/15 rounded-xl overflow-hidden bg-white/[0.03]">
                    <div className="aspect-[3/4] bg-[#ECEFF4]">
                      {selectedStyle.referenceImages[0] && (
                        <img
                          src={selectedStyle.referenceImages[0].dataUrl}
                          alt={selectedStyle.styleName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="px-2.5 py-2 border-t border-white/10 text-[11px] text-slate-300">
                      Original Source Authority
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                  Final Approved-Direction Output
                </div>
                {finalResult ? (
                  <div className="border border-white/15 rounded-xl overflow-hidden bg-white/[0.03]">
                    <div className="aspect-[4/5] max-h-[460px] bg-[#ECEFF4] p-4 flex items-center justify-center border-b border-white/10">
                      <img
                        src={finalResult.imageUrl}
                        alt={finalResult.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono font-semibold text-cyan-300">{finalResult.styleCode}</span>
                          <span className="mx-2 text-slate-500">·</span>
                          <span className="text-slate-200">{finalResult.filename}</span>
                          <span className="mx-2 text-slate-500">·</span>
                          <span className="font-mono text-slate-300">v{finalResult.version}</span>
                        </div>
                        <span
                          className={`font-medium ${
                            selectedStyle.approvedForProduction ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {selectedStyle.approvedForProduction ? 'APPROVED BY USER' : 'AI GENERATED — PENDING APPROVAL'}
                        </span>
                      </div>

                      {finalResult.artworkMeta && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] p-3 glass-subpanel rounded-lg">
                          <div>
                            <span className="text-slate-400 block">Placement</span>
                            <span className="font-medium text-white">{finalResult.artworkMeta.placement}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Method</span>
                            <span className="font-medium text-white">{finalResult.artworkMeta.method}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Repeat Status</span>
                            <span className="font-medium text-white">{finalResult.artworkMeta.repeatStatus}</span>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => onApproveFinalStyle(selectedStyle.id)}
                          className="btn-neon-emerald inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Approve Final Design for Tech Pack
                        </button>
                        <button
                          type="button"
                          onClick={() => onGoToTechPack(selectedStyle.id)}
                          className="btn-neon-ghost inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg"
                        >
                          <FileCheck className="w-4 h-4 text-cyan-300" />
                          Create Tech Pack & Production Details
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-10 border border-dashed border-white/15 rounded-xl text-center text-xs text-slate-400 space-y-2">
                    <Eye className="w-6 h-6 mx-auto text-cyan-300" />
                    <p>Click <strong>GENERATE FINAL IMAGE</strong> above to produce and save the final artwork version.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {styleAssets.length > 0 && (
            <div className="pt-4 border-t border-white/10">
              <div className="text-xs font-semibold text-white mb-2">
                Saved Versions for {selectedStyle.styleCode} ({styleAssets.length})
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                {styleAssets.slice(0, 6).map((a) => (
                  <span key={a.id} className="px-2.5 py-1 glass-subpanel rounded font-mono text-[11px]">
                    v{a.version} · {a.assetCategory} · {a.approvalStatus}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
