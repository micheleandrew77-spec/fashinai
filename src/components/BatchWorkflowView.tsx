import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Download,
  Loader2,
  Play,
  RotateCcw,
  Square,
  Terminal,
} from 'lucide-react';
import {
  ASPECT_RATIO_SPECS,
  ActiveProject,
  AspectRatioOption,
  AssetCategory,
  BatchTaskItem,
  GeneratedAsset,
  OutputCategory,
  ViewAngle,
  VisualDirection,
} from '../types/fashion';
import { imageUrlToDataUrl, svgMarkupToDataUrl, svgMarkupToPngDataUrl } from '../utils/svgToPng';
import { buildDeliverablesZip } from '../utils/packageZip';
import { SectionBanner } from './SectionBanner';
import { BATCH_GENERATION_COMMAND } from '../data/commandTemplates';

interface BatchWorkflowViewProps {
  project: ActiveProject;
  assets: GeneratedAsset[];
  onSaveAsset: (asset: Omit<GeneratedAsset, 'id' | 'version' | 'createdAt'>) => GeneratedAsset;
  onGoToTechPack: (styleId: string) => void;
}

const OUTPUT_OPTIONS: OutputCategory[] = [
  'Realistic 3D Garment Render',
  'Technical Flats',
  'Fashion Graphics & Print Artwork',
  'Colourway Development',
];

const DIRECTIONS: VisualDirection[] = [
  'Heritage-Inspired Apparel',
  'Premium Minimal Fashion',
  'Contemporary Sportswear',
  'Luxury Casualwear',
  'Modern Commercial Fashion',
  'Technical Performance Apparel',
];

const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = ['16x9', '9x16', '4x4', '1x1', '11x8'];

const VARIATION_ANGLES: ViewAngle[] = [
  'Front View',
  'Back View',
  'Three-Quarter View',
  'Front & Back Composite',
  'Side Profile',
  'Collar & Placket Close-Up',
  'Cuff & Hem Detail',
  'Print & Embroidery Placement',
];

function mapOutputToCategory(out: OutputCategory): AssetCategory {
  if (out === 'Technical Flats') return 'Technical Flat';
  if (out === 'Fashion Graphics & Print Artwork') return 'Graphic Artwork';
  if (out === 'Colourway Development') return 'Colourway Image';
  return 'Final Garment Render';
}

export const BatchWorkflowView: React.FC<BatchWorkflowViewProps> = ({
  project,
  assets,
  onSaveAsset,
  onGoToTechPack,
}) => {
  const [selectedStyleIds, setSelectedStyleIds] = useState<string[]>(() =>
    project.styles.map((s) => s.id)
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [styleCodeSearch, setStyleCodeSearch] = useState('');
  const [selectedOutputs, setSelectedOutputs] = useState<OutputCategory[]>([
    'Realistic 3D Garment Render',
    'Technical Flats',
  ]);
  const [colourwayMode, setColourwayMode] = useState<'primary' | 'all'>('primary');
  const [batchDirection, setBatchDirection] = useState<VisualDirection>('Modern Commercial Fashion');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('16x9');
  const [batchCount, setBatchCount] = useState<number>(8);
  const [sharedPrompt, setSharedPrompt] = useState(BATCH_GENERATION_COMMAND);
  const [styleOverrides, setStyleOverrides] = useState<Record<string, string>>({});
  const [tasks, setTasks] = useState<BatchTaskItem[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  useEffect(() => {
    setSelectedStyleIds(project.styles.map((s) => s.id));
    setTasks([]);
  }, [project.id, project.styles.length]);

  const categories = useMemo(() => {
    const set = new Set(project.styles.map((s) => s.garmentCategory));
    return ['ALL', ...Array.from(set)];
  }, [project.styles]);

  const filteredStyles = useMemo(() => {
    return project.styles.filter((s) => {
      const catMatch = categoryFilter === 'ALL' || s.garmentCategory === categoryFilter;
      const codeMatch =
        !styleCodeSearch.trim() ||
        s.styleCode.toLowerCase().includes(styleCodeSearch.toLowerCase()) ||
        s.styleName.toLowerCase().includes(styleCodeSearch.toLowerCase());
      return catMatch && codeMatch;
    });
  }, [project.styles, categoryFilter, styleCodeSearch]);

  const toggleStyle = (id: string) => {
    setSelectedStyleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredStyles.map((s) => s.id);
    setSelectedStyleIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearSelection = () => {
    setSelectedStyleIds([]);
  };

  const toggleOutput = (out: OutputCategory) => {
    setSelectedOutputs((prev) =>
      prev.includes(out) ? prev.filter((o) => o !== out) : [...prev, out]
    );
  };

  const handleBatchCountChange = (val: number) => {
    const clamped = Math.max(1, Math.min(20, Math.round(val) || 1));
    setBatchCount(clamped);
  };

  const buildQueue = (): BatchTaskItem[] => {
    const chosenStyles = project.styles.filter((s) => selectedStyleIds.includes(s.id));
    if (chosenStyles.length === 0 || selectedOutputs.length === 0) return [];

    const baseCombinations: Array<{
      style: (typeof chosenStyles)[number];
      cw: (typeof chosenStyles)[number]['colourways'][number];
      out: OutputCategory;
    }> = [];

    for (const style of chosenStyles) {
      const cws = colourwayMode === 'all' ? style.colourways : style.colourways.slice(0, 1);
      for (const cw of cws) {
        for (const out of selectedOutputs) {
          baseCombinations.push({ style, cw, out });
        }
      }
    }

    const queue: BatchTaskItem[] = [];
    const totalToGenerate = Math.max(1, Math.min(20, batchCount));

    for (let idx = 0; idx < totalToGenerate; idx++) {
      const combo = baseCombinations[idx % baseCombinations.length];
      const { style, cw, out } = combo;
      const override = styleOverrides[style.id]?.trim() || '';
      const variationNum = Math.floor(idx / baseCombinations.length) + 1;
      const ratioSpec = ASPECT_RATIO_SPECS[aspectRatio];

      const constructedPrompt = [
        `Style ${style.styleCode} (${style.styleName}) — ${style.garmentCategory}`,
        `Aspect Ratio: ${ratioSpec.label} (${ratioSpec.width}x${ratioSpec.height})`,
        `Variation #${idx + 1} of ${totalToGenerate}`,
        `Source: ${style.sourcePageOrSlide}`,
        `Written Specs: ${style.writtenInstructions}`,
        `Fabric & GSM: ${style.fabricComposition} ${style.fabricConstructionGsm}`,
        `Colourway: ${cw.name} (${cw.mainBodyColour} / ${cw.contrastColour})`,
        `Collar & Cuff: ${style.collarCuffSpec}`,
        `Placket: ${style.placketButtonSpec}`,
        override ? `Style Override: ${override}` : '',
        sharedPrompt ? `Supplementary Batch Presentation: ${sharedPrompt}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      queue.push({
        id: `batch_${Date.now()}_${idx}_${style.id}`,
        styleId: style.id,
        styleCode: style.styleCode,
        styleName: style.styleName,
        garmentCategory: style.garmentCategory,
        colourwayName: cw.name,
        outputType: out,
        visualDirection: batchDirection,
        aspectRatio,
        variationNumber: variationNum,
        individualOverridePrompt: override,
        constructedPrompt,
        status: 'Waiting',
      });
    }

    return queue;
  };

  const runQueueTasks = async (initialTasks: BatchTaskItem[], retryOnlyFailed: boolean) => {
    setIsRunning(true);
    const currentTasks = [...initialTasks];

    const indicesToRun = currentTasks
      .map((t, idx) => ({ t, idx }))
      .filter(({ t }) => !retryOnlyFailed || t.status === 'Failed' || t.status === 'Needs review')
      .map(({ idx }) => idx);

    const processSingleIndex = async (i: number) => {
      const task = currentTasks[i];
      const style = project.styles.find((s) => s.id === task.styleId);
      if (!style) {
        currentTasks[i] = { ...task, status: 'Failed', errorMessage: 'Source style missing.' };
        setTasks([...currentTasks]);
        return;
      }

      currentTasks[i] = { ...currentTasks[i], status: 'Preparing references', errorMessage: undefined };
      setTasks([...currentTasks]);

      try {
        const refUrl = style.referenceImages[0]?.dataUrl || '';
        const referenceImageDataUrl = refUrl ? await imageUrlToDataUrl(refUrl) : '';
        const cw = style.colourways.find((c) => c.name === task.colourwayName) || style.colourways[0];
        const ratioSpec = ASPECT_RATIO_SPECS[task.aspectRatio];
        const viewAngle: ViewAngle =
          task.outputType === 'Technical Flats'
            ? 'Front & Back Composite'
            : VARIATION_ANGLES[i % VARIATION_ANGLES.length];

        currentTasks[i] = { ...currentTasks[i], status: 'Generating' };
        setTasks([...currentTasks]);

        const res = await fetch('/api/generate/artwork', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            style,
            finalPrompt: task.constructedPrompt,
            outputType: task.outputType,
            visualDirection: task.visualDirection,
            viewAngle,
            colourway: cw,
            aspectRatio: task.aspectRatio,
            variationNumber: task.variationNumber,
            mode: 'final',
            referenceImageDataUrl,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Generation request failed.');
        const first = data.concepts?.[0];
        if (!first || !first.svgMarkup) {
          throw new Error('Model returned empty artwork.');
        }

        const svgUrl = svgMarkupToDataUrl(first.svgMarkup);
        const pngUrl = await svgMarkupToPngDataUrl(
          first.svgMarkup,
          ratioSpec.width,
          ratioSpec.height
        );
        const cat = mapOutputToCategory(task.outputType);
        const hasOpenConflict = style.conflicts.some((c) => !c.resolved);

        const saved = onSaveAsset({
          projectName: project.name,
          styleId: style.id,
          styleCode: style.styleCode,
          garmentCategory: style.garmentCategory,
          colourway: task.colourwayName,
          assetCategory: cat,
          outputType: task.outputType,
          visualDirection: task.visualDirection,
          viewAngle,
          aspectRatio: task.aspectRatio,
          title: `${style.styleCode} — ${task.outputType} (${task.aspectRatio} · #${i + 1})`,
          filename: `${style.styleCode}_${cat === 'Technical Flat' ? 'TECH-FLAT' : cat === 'Graphic Artwork' ? 'GRAPHIC-ARTWORK' : 'FINAL-RENDER'}_${task.aspectRatio}_${i + 1}.png`,
          imageUrl: svgUrl,
          svgMarkup: first.svgMarkup,
          pngDataUrl: pngUrl,
          prompt: task.constructedPrompt,
          referenceFiles: style.referenceImages.map((r) => r.name),
          modelOrProvider: data.model || 'gemini-4-hydrogen',
          approvalStatus: hasOpenConflict ? 'Needs Revision' : 'Preview Only',
          provenance: 'AI GENERATED',
          artworkMeta: first.artworkMeta,
        });

        currentTasks[i] = {
          ...currentTasks[i],
          status: hasOpenConflict ? 'Needs review' : 'Completed',
          assetId: saved.id,
          previewImageUrl: svgUrl,
        };
        setTasks([...currentTasks]);
      } catch (err) {
        currentTasks[i] = {
          ...currentTasks[i],
          status: 'Failed',
          errorMessage: err instanceof Error ? err.message : 'Batch item error',
        };
        setTasks([...currentTasks]);
      }
    };

    // Process with concurrency of 3 for fast 1-20 batch throughput
    const concurrency = 3;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, indicesToRun.length) }, async () => {
      while (cursor < indicesToRun.length) {
        const nextIndex = indicesToRun[cursor++];
        await processSingleIndex(nextIndex);
      }
    });
    await Promise.all(workers);

    setIsRunning(false);
  };

  const handleGenerateBatch = async () => {
    const queue = buildQueue();
    if (queue.length === 0) return;
    setTasks(queue);
    await runQueueTasks(queue, false);
  };

  const handleRetryFailed = async () => {
    if (tasks.length === 0) return;
    await runQueueTasks(tasks, true);
  };

  const handleDownloadBatchZip = async () => {
    setIsZipping(true);
    try {
      const selectedStyles = project.styles.filter((s) => selectedStyleIds.includes(s.id));
      const blob = await buildDeliverablesZip(project, selectedStyles, assets, {
        includeTechPack: true,
        includeProductionXlsx: true,
        includeProcessSummary: true,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/\s+/g, '_')}_BATCH-PACKAGE.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsZipping(false);
    }
  };

  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const failedCount = tasks.filter((t) => t.status === 'Failed').length;
  const reviewCount = tasks.filter((t) => t.status === 'Needs review').length;
  const unprocessedCount = tasks.filter(
    (t) => t.status === 'Waiting' || t.status === 'Preparing references' || t.status === 'Generating'
  ).length;
  const isBatchFullyComplete =
    tasks.length > 0 && failedCount === 0 && unprocessedCount === 0 && reviewCount === 0;

  return (
    <div className="space-y-6">
      <SectionBanner
        sectionKicker={`BATCH QUEUE · 1–20 IMAGES · ASPECT ${aspectRatio}`}
        title="Batch Queue — Collection Production Runner"
        subtitle="Generate 1 to 20 batch images at a time across 16x9, 9x16, 4x4, 1x1, or 11x8 aspect ratios while preserving each style's independent source construction."
        imageSrc="/src/assets/images/banner_batch_queue_1796632746112.jpg"
        imageAlt="Menswear Capsule Collection Studio Racks"
        actions={
          <>
            <button
              type="button"
              onClick={handleDownloadBatchZip}
              disabled={isZipping || selectedStyleIds.length === 0}
              className="btn-neon-ghost inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              {isZipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Download Package (.ZIP)
            </button>
            <button
              type="button"
              onClick={handleGenerateBatch}
              disabled={isRunning || selectedStyleIds.length === 0 || selectedOutputs.length === 0}
              className="btn-neon-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg ring-1 ring-cyan-300/60 shadow-[0_0_24px_rgba(34,211,238,0.35)] hover:shadow-[0_0_34px_rgba(34,211,238,0.7)] disabled:opacity-50 whitespace-nowrap"
            >
              {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              GENERATE BATCH ({batchCount} {batchCount === 1 ? 'Image' : 'Images'} · {aspectRatio})
            </button>
          </>
        }
      />

      {/* Selection Controls */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        {/* Batch Size (1–20) & Aspect Ratio Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-5 border-b border-white/10">
          <div className="lg:col-span-6 glass-subpanel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                Batch Image Count (1–20 at a time)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={batchCount}
                  onChange={(e) => handleBatchCountChange(Number(e.target.value))}
                  className="w-16 px-2.5 py-1 text-xs font-mono font-semibold text-white text-center bg-black/40 border border-cyan-400/40 rounded-lg tabular-nums"
                />
                <span className="text-xs text-slate-400 font-mono">/ 20 max</span>
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={batchCount}
              onChange={(e) => handleBatchCountChange(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 4, 8, 12, 16, 20].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBatchCount(preset)}
                  className={`px-3 py-1 text-xs font-mono rounded-md transition-all ${
                    batchCount === preset ? 'btn-neon-primary' : 'btn-neon-ghost'
                  }`}
                >
                  {preset} {preset === 1 ? 'Img' : 'Imgs'}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 glass-subpanel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                Output Aspect Ratio
              </label>
              <span className="text-xs font-mono text-slate-300">
                {ASPECT_RATIO_SPECS[aspectRatio].desc}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {ASPECT_RATIO_OPTIONS.map((ratio) => {
                const active = aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`py-2.5 px-2 text-xs font-mono font-semibold rounded-lg transition-all ${
                      active ? 'btn-neon-primary' : 'btn-neon-ghost'
                    }`}
                  >
                    {ratio}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">
              Applies exact canvas framing ({ASPECT_RATIO_SPECS[aspectRatio].width}×{ASPECT_RATIO_SPECS[aspectRatio].height} px PNG & SVG) across all {batchCount} batch items.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="btn-neon-ghost px-3 py-1.5 text-xs font-medium rounded-lg"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="btn-neon-ghost px-3 py-1.5 text-xs font-medium rounded-lg"
                >
                  Clear
                </button>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs text-white bg-[#0F172A] border border-white/15 rounded-lg"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c === 'ALL' ? 'All Categories' : c}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={styleCodeSearch}
                onChange={(e) => setStyleCodeSearch(e.target.value)}
                placeholder="Filter by style code..."
                className="px-3 py-1.5 text-xs text-white bg-white/[0.04] border border-white/15 rounded-lg w-48 placeholder:text-slate-500"
              />
            </div>

            <div className="border border-white/10 rounded-xl divide-y divide-white/10 bg-white/[0.02]">
              {filteredStyles.map((style) => {
                const checked = selectedStyleIds.includes(style.id);
                return (
                  <div key={style.id} className="p-3 space-y-2 hover:bg-white/[0.03]">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleStyle(style.id)}
                        className="flex items-center gap-3 text-left min-w-0"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-cyan-300 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-cyan-300">{style.styleCode}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-white truncate">{style.styleName}</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {style.garmentCategory} · {style.colourways.length} colourway(s) · {style.sourcePageOrSlide}
                          </div>
                        </div>
                      </button>
                      {style.conflicts.some((c) => !c.resolved) && (
                        <span className="text-[11px] font-medium text-amber-300 shrink-0">
                          Conflict Open
                        </span>
                      )}
                    </div>
                    {checked && (
                      <input
                        type="text"
                        value={styleOverrides[style.id] ?? ''}
                        onChange={(e) =>
                          setStyleOverrides((prev) => ({ ...prev, [style.id]: e.target.value }))
                        }
                        placeholder={`Optional override prompt strictly for ${style.styleCode}...`}
                        className="w-full px-3 py-1.5 text-xs text-white bg-black/30 border border-white/15 rounded-lg placeholder:text-slate-500"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Output Types to Include in Batch
              </label>
              <div className="grid grid-cols-1 gap-1.5 border border-white/10 rounded-xl p-3 bg-white/[0.02]">
                {OUTPUT_OPTIONS.map((out) => {
                  const active = selectedOutputs.includes(out);
                  return (
                    <button
                      key={out}
                      type="button"
                      onClick={() => toggleOutput(out)}
                      className="flex items-center gap-2.5 text-left text-xs py-1"
                    >
                      {active ? (
                        <CheckSquare className="w-4 h-4 text-cyan-300 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                      <span className={active ? 'font-medium text-white' : 'text-slate-400'}>{out}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Colourways</label>
                <select
                  value={colourwayMode}
                  onChange={(e) => setColourwayMode(e.target.value as 'primary' | 'all')}
                  className="w-full px-3 py-2 text-xs text-white bg-[#0F172A] border border-white/15 rounded-lg"
                >
                  <option value="primary">Primary Colourway Only</option>
                  <option value="all">All Style Colourways</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Batch Direction</label>
                <select
                  value={batchDirection}
                  onChange={(e) => setBatchDirection(e.target.value as VisualDirection)}
                  className="w-full px-3 py-2 text-xs text-white bg-[#0F172A] border border-white/15 rounded-lg"
                >
                  {DIRECTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-300">
                  Supplementary Shared Batch Prompt
                </label>
                <button
                  type="button"
                  onClick={() => setSharedPrompt(BATCH_GENERATION_COMMAND)}
                  className="btn-neon-ghost inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded"
                >
                  <Terminal className="w-3 h-3 text-cyan-300" />
                  Apply Batch Command
                </button>
              </div>
              <textarea
                rows={4}
                value={sharedPrompt}
                onChange={(e) => setSharedPrompt(e.target.value)}
                className="w-full px-3 py-2 text-xs text-white bg-white/[0.04] border border-white/15 rounded-xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live Batch Queue & Results */}
      {tasks.length > 0 && (
        <section className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h2 className="text-base font-semibold text-white">
                Batch Execution Queue ({completedCount} / {tasks.length} Completed · {aspectRatio})
              </h2>
              <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                {isBatchFullyComplete
                  ? 'All tasks finished without errors.'
                  : `${unprocessedCount} remaining · ${failedCount} failed · ${reviewCount} need review`}
              </div>
            </div>
            {(failedCount > 0 || reviewCount > 0) && !isRunning && (
              <button
                type="button"
                onClick={handleRetryFailed}
                className="btn-neon-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Failed / Unresolved Only
              </button>
            )}
          </div>

          {failedCount > 0 && (
            <div className="flex items-center gap-2 p-3 bg-red-500/15 border border-red-400/40 rounded-lg text-xs text-red-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Batch is NOT complete: {failedCount} job(s) failed. Retry failed jobs without repeating completed items.</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tasks.map((task) => {
              const ratioMeta = ASPECT_RATIO_SPECS[task.aspectRatio] || ASPECT_RATIO_SPECS['16x9'];
              return (
                <div key={task.id} className="glass-subpanel rounded-xl overflow-hidden flex flex-col">
                  <div
                    className={`${ratioMeta.cssAspect} w-full bg-[#ECEFF4] flex items-center justify-center p-2.5 border-b border-white/10`}
                  >
                    {task.previewImageUrl ? (
                      <img
                        src={task.previewImageUrl}
                        alt={`${task.styleCode} ${task.outputType}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="text-center text-xs text-slate-600 space-y-2">
                        {task.status === 'Preparing references' || task.status === 'Generating' ? (
                          <Loader2 className="w-6 h-6 mx-auto animate-spin text-slate-800" />
                        ) : null}
                        <div>{task.status}</div>
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-cyan-300">
                        {task.styleCode} · {task.aspectRatio}
                      </span>
                      <span
                        className={`font-medium ${
                          task.status === 'Completed'
                            ? 'text-emerald-300'
                            : task.status === 'Failed'
                              ? 'text-red-300'
                              : task.status === 'Needs review'
                                ? 'text-amber-300'
                                : 'text-slate-300'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                    <div className="text-white font-medium">
                      {task.outputType} · Var #{task.variationNumber}
                    </div>
                    <div className="text-slate-400">{task.colourwayName}</div>
                    {task.errorMessage && <div className="text-red-300 text-[11px]">{task.errorMessage}</div>}
                    {task.status === 'Completed' && (
                      <button
                        type="button"
                        onClick={() => onGoToTechPack(task.styleId)}
                        className="btn-neon-ghost mt-2 w-full py-1.5 text-xs font-medium rounded-lg"
                      >
                        Open Tech Pack & Production Sheet
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
