import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  ActiveProject,
  BomLineItem,
  GarmentStyle,
  GeneratedAsset,
  MeasurementRow,
  QCCheckItem,
  SewingOperationRow,
} from '../types/fashion';
import { buildProcessSummaryPdfBlob, buildTechPackPdfBlob } from '../utils/techPackPdf';
import { buildProductionDetailsXlsxBlob } from '../utils/productionXlsx';
import { imageUrlToDataUrl } from '../utils/svgToPng';
import { SectionBanner } from './SectionBanner';

interface TechPackAndProductionViewProps {
  project: ActiveProject;
  selectedStyle: GarmentStyle;
  onSelectStyle: (styleId: string) => void;
  onUpdateStyle: (styleId: string, updater: (style: GarmentStyle) => GarmentStyle) => void;
  styleAssets: GeneratedAsset[];
  onUpdateQcChecks: (styleId: string, checks: QCCheckItem[]) => void;
  onToggleApprovalGate: (styleId: string, gate: string) => void;
}

const TECH_PACK_PAGES = [
  '1. Cover',
  '2. Design Overview',
  '3. Technical Flats',
  '4. Bill of Materials',
  '5. Colourways',
  '6. Artwork & Placement',
  '7. Construction Details',
  '8. Measurements (POM)',
  '9. Labels & Branding',
  '10. Quality & Approval',
];

export const TechPackAndProductionView: React.FC<TechPackAndProductionViewProps> = ({
  project,
  selectedStyle,
  onSelectStyle,
  onUpdateStyle,
  styleAssets,
  onUpdateQcChecks,
  onToggleApprovalGate,
}) => {
  const [activeTab, setActiveTab] = useState<'techpack' | 'production' | 'qc'>('techpack');
  const [tpPage, setTpPage] = useState(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isRunningQc, setIsRunningQc] = useState(false);
  const [qcError, setQcError] = useState<string | null>(null);

  const [editingBom, setEditingBom] = useState(false);
  const [editingPom, setEditingPom] = useState(false);
  const [editingOps, setEditingOps] = useState(false);

  const primaryRender =
    styleAssets.find((a) => a.assetCategory === 'Final Garment Render' && a.approvalStatus === 'Approved') ||
    styleAssets.find((a) => a.assetCategory === 'Final Garment Render') ||
    styleAssets.find((a) => a.assetCategory === 'Selected Concept');

  const techFlat = styleAssets.find((a) => a.assetCategory === 'Technical Flat');
  const graphicArt = styleAssets.find(
    (a) => a.assetCategory === 'Graphic Artwork' || a.assetCategory === 'Repeat Pattern'
  );

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTechPackPdf = async () => {
    setIsExportingPdf(true);
    try {
      const blob = await buildTechPackPdfBlob(project, selectedStyle, styleAssets);
      triggerDownload(blob, `${selectedStyle.styleCode}_TECH-PACK.pdf`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadProductionXlsx = () => {
    const blob = buildProductionDetailsXlsxBlob(project, selectedStyle);
    triggerDownload(blob, `TECHNICAL PRODUCTION DETAILS — ${selectedStyle.styleCode}.xlsx`);
  };

  const handleDownloadProcessSummaryPdf = () => {
    const blob = buildProcessSummaryPdfBlob(project, selectedStyle);
    triggerDownload(blob, `${selectedStyle.styleCode}_PROCESS-SUMMARY.pdf`);
  };

  const handleRunQcAudit = async () => {
    setIsRunningQc(true);
    setQcError(null);
    try {
      const refUrl = selectedStyle.referenceImages[0]?.dataUrl || '';
      const referenceImageDataUrl = refUrl ? await imageUrlToDataUrl(refUrl) : '';
      const res = await fetch('/api/qc/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: selectedStyle,
          assetPrompt: primaryRender?.prompt || selectedStyle.writtenInstructions,
          assetDescription: primaryRender?.notes || primaryRender?.title || 'Source baseline review',
          referenceImageDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'QC Audit failed.');
      if (Array.isArray(data.checks) && data.checks.length > 0) {
        onUpdateQcChecks(selectedStyle.id, data.checks);
      }
    } catch (err) {
      setQcError(err instanceof Error ? err.message : 'QC audit failed.');
    } finally {
      setIsRunningQc(false);
    }
  };

  const handleAddBomRow = () => {
    const nextRow: BomLineItem = {
      component: 'New Trim / Component',
      materialDescription: 'TBD / TO BE CONFIRMED',
      composition: 'TBD',
      fabricConstruction: '-',
      gsm: '-',
      colour: 'TBD',
      trimDescription: '-',
      supplierRef: 'TBD / TO BE CONFIRMED',
      consumption: 'TBD / TO BE CONFIRMED',
      approvalStatus: 'Pending',
      provenance: 'SOURCE SUPPLIED',
    };
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      bom: [...prev.bom, nextRow],
    }));
    setEditingBom(true);
  };

  const handleBomFieldChange = (index: number, field: keyof BomLineItem, val: string) => {
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      bom: prev.bom.map((row, idx) => (idx === index ? { ...row, [field]: val } : row)),
    }));
  };

  const handleAddPomRow = () => {
    const nextNum = selectedStyle.measurements.length + 1;
    const nextRow: MeasurementRow = {
      pomCode: `POM-${String(nextNum).padStart(2, '0')}`,
      location: 'New Measurement Point',
      sizes: { S: 'TBD', M: 'TBD', L: 'TBD', XL: 'TBD' },
      sampleMeasurement: 'TBD / TO BE CONFIRMED',
      tolerance: 'TBD',
      remarks: '',
      provenance: 'SOURCE SUPPLIED',
    };
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      measurements: [...prev.measurements, nextRow],
    }));
    setEditingPom(true);
  };

  const handlePomSizeChange = (index: number, sizeKey: 'S' | 'M' | 'L' | 'XL', val: string) => {
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      measurements: prev.measurements.map((row, idx) =>
        idx === index
          ? {
              ...row,
              sizes: { ...row.sizes, [sizeKey]: val || 'TBD' },
              provenance: 'SOURCE SUPPLIED',
            }
          : row
      ),
    }));
  };

  const handlePomFieldChange = (index: number, field: 'location' | 'sampleMeasurement' | 'tolerance', val: string) => {
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      measurements: prev.measurements.map((row, idx) =>
        idx === index ? { ...row, [field]: val, provenance: 'SOURCE SUPPLIED' } : row
      ),
    }));
  };

  const handleAddSewingOp = () => {
    const nextOpNum = (selectedStyle.productionDetails.sewingSequence.length + 1) * 10;
    const nextOp: SewingOperationRow = {
      opNo: `OP-${nextOpNum}`,
      description: 'New sewing operation',
      component: 'Body',
      machineType: 'SNLS [CONFIRM]',
      attachmentFolder: '-',
      stitchType: 'ISO 301 [CONFIRM]',
      qualityCheckpoint: 'Inspect seam alignment',
      remarks: '-',
      requiresConfirmation: true,
    };
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      productionDetails: {
        ...prev.productionDetails,
        sewingSequence: [...prev.productionDetails.sewingSequence, nextOp],
      },
    }));
    setEditingOps(true);
  };

  const handleOpFieldChange = (index: number, field: keyof SewingOperationRow, val: string) => {
    onUpdateStyle(selectedStyle.id, (prev) => ({
      ...prev,
      productionDetails: {
        ...prev.productionDetails,
        sewingSequence: prev.productionDetails.sewingSequence.map((op, idx) =>
          idx === index ? { ...op, [field]: val } : op
        ),
      },
    }));
  };

  const handleCycleQcStatus = (checkId: number) => {
    const order: Array<QCCheckItem['status']> = ['Pending Review', 'Verified', 'Revision Required'];
    const updated = selectedStyle.qcChecks.map((item) => {
      if (item.id !== checkId) return item;
      const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
      return { ...item, status: nextStatus };
    });
    onUpdateQcChecks(selectedStyle.id, updated);
  };

  return (
    <div className="space-y-6">
      <SectionBanner
        sectionKicker={`TECH PACK & PROD · ${selectedStyle.styleCode} · ${selectedStyle.sourcePageOrSlide}`}
        title="Tech Pack & Production Engineering"
        subtitle="Edit BOM, graded POM measurements, sewing breakdown, and 15-point QC, then export your 10-page Tech Pack PDF and Excel production workbook."
        imageSrc="/src/assets/images/banner_tech_pack_1796632746388.jpg"
        imageAlt="Technical Fashion Designer Blueprint Workstation"
        actions={
          <>
            <button
              type="button"
              onClick={handleDownloadTechPackPdf}
              disabled={isExportingPdf}
              className="btn-neon-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap"
            >
              {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              Export Tech Pack (.PDF)
            </button>
            <button
              type="button"
              onClick={handleDownloadProductionXlsx}
              className="btn-neon-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-cyan-300" />
              Export Production (.XLSX)
            </button>
            <button
              type="button"
              onClick={handleDownloadProcessSummaryPdf}
              className="btn-neon-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Process Summary
            </button>
          </>
        }
      />

      {/* Mode Switcher & Style Selector */}
      <section className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('techpack')}
            className={`px-4 py-2 text-xs font-medium rounded-lg ${
              activeTab === 'techpack' ? 'btn-neon-primary' : 'btn-neon-ghost'
            }`}
          >
            Garment Tech Pack (10-Page PDF Spec)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('production')}
            className={`px-4 py-2 text-xs font-medium rounded-lg ${
              activeTab === 'production' ? 'btn-neon-primary' : 'btn-neon-ghost'
            }`}
          >
            Separate Technical Production Details (XLSX Spec)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('qc')}
            className={`px-4 py-2 text-xs font-medium rounded-lg ${
              activeTab === 'qc' ? 'btn-neon-primary' : 'btn-neon-ghost'
            }`}
          >
            15-Point Design Consistency & QC
          </button>
        </div>

        <select
          value={selectedStyle.id}
          onChange={(e) => onSelectStyle(e.target.value)}
          className="px-3 py-2 text-xs font-medium text-white bg-[#0F172A] border border-white/20 rounded-lg shrink-0"
        >
          {project.styles.map((s) => (
            <option key={s.id} value={s.id}>
              {s.styleCode} — {s.styleName}
            </option>
          ))}
        </select>
      </section>

      {/* TAB 1: 10-PAGE TECH PACK PREVIEW */}
      {activeTab === 'techpack' && (
        <section className="glass-panel rounded-2xl overflow-hidden">
          <div className="border-b border-white/10 p-3 bg-white/[0.03] flex flex-wrap gap-1.5">
            {TECH_PACK_PAGES.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setTpPage(idx)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  tpPage === idx ? 'btn-neon-primary' : 'btn-neon-ghost border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {tpPage === 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 border border-white/10 rounded-xl overflow-hidden bg-white/[0.02]">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-white/10">
                      <tr>
                        <td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300 w-44">Brand / Project</td>
                        <td className="px-4 py-2.5 font-medium text-white">{project.name}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Collection</td>
                        <td className="px-4 py-2.5 text-slate-200">{project.collectionName}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Style Code</td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-cyan-300">{selectedStyle.styleCode}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Category</td>
                        <td className="px-4 py-2.5 text-slate-200">{selectedStyle.garmentCategory}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Season & Revision</td>
                        <td className="px-4 py-2.5 font-mono text-slate-200">{project.season} · {project.revision}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Document Status</td>
                        <td className="px-4 py-2.5 font-medium text-amber-300">
                          {selectedStyle.approvedForProduction ? 'APPROVED BY USER' : 'PRE-PRODUCTION DRAFT · TO BE CONFIRMED'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="lg:col-span-5 border border-white/15 rounded-xl overflow-hidden bg-white/[0.03]">
                  <div className="aspect-[3/4] p-3 bg-[#ECEFF4] flex items-center justify-center">
                    {primaryRender?.imageUrl || selectedStyle.referenceImages[0]?.dataUrl ? (
                      <img
                        src={primaryRender?.imageUrl || selectedStyle.referenceImages[0]?.dataUrl || ''}
                        alt={selectedStyle.styleName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-slate-600">No artwork or photo attached yet</span>
                    )}
                  </div>
                  <div className="px-3 py-2 border-t border-white/10 text-xs text-slate-300">
                    {primaryRender ? `${primaryRender.title} (${primaryRender.provenance})` : 'Source Reference Image'}
                  </div>
                </div>
              </div>
            )}

            {tpPage === 1 && (
              <div className="space-y-4 text-xs">
                <h3 className="text-sm font-semibold text-white">Design Overview & Source Alignment</h3>
                <p className="p-4 glass-subpanel rounded-xl text-slate-200 leading-relaxed">
                  {selectedStyle.writtenInstructions}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="glass-subpanel rounded-xl p-3">
                    <div className="font-medium text-slate-300 mb-2">Original Source Reference</div>
                    <div className="aspect-[3/4] bg-[#ECEFF4] rounded-lg overflow-hidden flex items-center justify-center text-slate-500">
                      {selectedStyle.referenceImages[0] ? (
                        <img
                          src={selectedStyle.referenceImages[0].dataUrl}
                          alt="Source"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span>Attach a reference photo in Project Studio</span>
                      )}
                    </div>
                  </div>
                  <div className="glass-subpanel rounded-xl p-3">
                    <div className="font-medium text-slate-300 mb-2">Approved / Current Garment Render</div>
                    <div className="aspect-[3/4] bg-[#ECEFF4] rounded-lg overflow-hidden flex items-center justify-center text-slate-500">
                      {primaryRender?.imageUrl ? (
                        <img
                          src={primaryRender.imageUrl}
                          alt="Approved Render"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span>Generate a render in Single or Batch Studio</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tpPage === 2 && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white">Technical Flats & Seam Callouts</h3>
                <div className="border border-white/15 rounded-xl bg-[#ECEFF4] p-4 min-h-[340px] flex items-center justify-center">
                  {techFlat?.imageUrl ? (
                    <img
                      src={techFlat.imageUrl}
                      alt="Technical Flat"
                      referrerPolicy="no-referrer"
                      className="max-h-[420px] object-contain"
                    />
                  ) : (
                    <span className="text-xs text-slate-600">
                      No Technical Flat generated yet. Select "Technical Flats" in Single or Batch Studio.
                    </span>
                  )}
                </div>
              </div>
            )}

            {tpPage === 3 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Bill of Materials (BOM)</h3>
                    <span className="text-xs text-amber-300">Unconfirmed supplier codes & consumption stay marked TBD</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingBom((v) => !v)}
                      className="btn-neon-ghost inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg"
                    >
                      {editingBom ? <Save className="w-3.5 h-3.5 text-emerald-300" /> : <Edit3 className="w-3.5 h-3.5" />}
                      {editingBom ? 'Done Editing' : 'Edit BOM'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddBomRow}
                      className="btn-neon-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add BOM Row
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto border border-white/10 rounded-xl bg-white/[0.02]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.04] border-b border-white/10 text-slate-300">
                      <tr>
                        <th className="px-3 py-2.5">Component</th>
                        <th className="px-3 py-2.5">Material</th>
                        <th className="px-3 py-2.5">Composition</th>
                        <th className="px-3 py-2.5">GSM</th>
                        <th className="px-3 py-2.5">Colour</th>
                        <th className="px-3 py-2.5">Supplier Ref</th>
                        <th className="px-3 py-2.5">Consumption</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {selectedStyle.bom.map((b, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 font-medium text-white">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.component}
                                onChange={(e) => handleBomFieldChange(i, 'component', e.target.value)}
                                className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.component
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-200">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.materialDescription}
                                onChange={(e) => handleBomFieldChange(i, 'materialDescription', e.target.value)}
                                className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.materialDescription
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-200">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.composition}
                                onChange={(e) => handleBomFieldChange(i, 'composition', e.target.value)}
                                className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.composition
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-300">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.gsm}
                                onChange={(e) => handleBomFieldChange(i, 'gsm', e.target.value)}
                                className="w-24 px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.gsm
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-200">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.colour}
                                onChange={(e) => handleBomFieldChange(i, 'colour', e.target.value)}
                                className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.colour
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-300">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.supplierRef}
                                onChange={(e) => handleBomFieldChange(i, 'supplierRef', e.target.value)}
                                className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.supplierRef
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-300">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.consumption}
                                onChange={(e) => handleBomFieldChange(i, 'consumption', e.target.value)}
                                className="w-28 px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.consumption
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-cyan-300">
                            {editingBom ? (
                              <input
                                type="text"
                                value={b.approvalStatus}
                                onChange={(e) => handleBomFieldChange(i, 'approvalStatus', e.target.value)}
                                className="w-28 px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              b.approvalStatus
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tpPage === 4 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Colourway Specifications</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedStyle.colourways.map((cw) => (
                    <div key={cw.id} className="glass-subpanel rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{cw.name}</span>
                        <span className="font-mono text-cyan-300">{cw.code}</span>
                      </div>
                      {cw.isVisualEstimate && (
                        <div className="text-amber-300">
                          Visual estimate — physical lab-dip approval required (no Pantone code supplied)
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <span className="w-8 h-8 rounded border border-white/25" style={{ backgroundColor: cw.mainBodyHex }} />
                        <span className="w-8 h-8 rounded border border-white/25" style={{ backgroundColor: cw.contrastHex }} />
                        <div className="text-slate-200">
                          <div>Body: {cw.mainBodyColour}</div>
                          <div>Contrast: {cw.contrastColour}</div>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-white/10 text-slate-300 space-y-1">
                        <div>Collar: {cw.collarColour} · Cuff: {cw.cuffColour}</div>
                        <div>Placket: {cw.placketColour} · Stitching: {cw.stitchingColour}</div>
                        <div>Print/Embroidery: {cw.printColours}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tpPage === 5 && (
              <div className="space-y-4 text-xs">
                <h3 className="text-sm font-semibold text-white">Artwork & Placement</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 glass-subpanel rounded-xl space-y-2 text-slate-200">
                    <div><strong className="text-white">Print/Embroidery Spec:</strong> {selectedStyle.printEmbroiderySpec || 'None / TBD'}</div>
                    <div><strong className="text-white">Exact Supplied Text:</strong> {selectedStyle.exactArtworkText || 'None supplied'}</div>
                    <div><strong className="text-white">Placement:</strong> {graphicArt?.artworkMeta?.placement || 'TBD / TO BE CONFIRMED'}</div>
                    <div><strong className="text-white">Method:</strong> {graphicArt?.artworkMeta?.method || 'TBD / TO BE CONFIRMED'}</div>
                    <div><strong className="text-white">Dimensions:</strong> {graphicArt?.artworkMeta?.dimensions || 'TBD / TO BE CONFIRMED'}</div>
                  </div>
                  <div className="border border-white/15 rounded-xl p-4 bg-[#ECEFF4] flex items-center justify-center min-h-[240px]">
                    {graphicArt?.imageUrl ? (
                      <img
                        src={graphicArt.imageUrl}
                        alt="Graphic Artwork"
                        referrerPolicy="no-referrer"
                        className="max-h-[260px] object-contain"
                      />
                    ) : (
                      <span className="text-slate-600">No separated graphic artwork generated yet.</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tpPage === 6 && (
              <div className="border border-white/10 rounded-xl overflow-hidden bg-white/[0.02]">
                <table className="w-full text-xs text-left">
                  <tbody className="divide-y divide-white/10">
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300 w-48">Collar & Cuff</td><td className="px-4 py-2.5 text-white">{selectedStyle.collarCuffSpec}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Placket & Buttons</td><td className="px-4 py-2.5 text-white">{selectedStyle.placketButtonSpec}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Neck Tape & Internal</td><td className="px-4 py-2.5 text-white">{selectedStyle.neckTapeInternalSpec}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Special Construction</td><td className="px-4 py-2.5 text-white">{selectedStyle.specialConstruction}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Stitch Density / Thread</td><td className="px-4 py-2.5 font-mono text-amber-300">TBD / TO BE CONFIRMED</td></tr>
                  </tbody>
                </table>
              </div>
            )}

            {tpPage === 7 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Measurement Specification (POM)</h3>
                    <span className="text-amber-300 font-medium">Enter confirmed pattern dimensions or leave as TBD</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingPom((v) => !v)}
                      className="btn-neon-ghost inline-flex items-center gap-1 px-3 py-1.5 rounded-lg"
                    >
                      {editingPom ? <Save className="w-3.5 h-3.5 text-emerald-300" /> : <Edit3 className="w-3.5 h-3.5" />}
                      {editingPom ? 'Done Editing' : 'Edit Measurements'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddPomRow}
                      className="btn-neon-primary inline-flex items-center gap-1 px-3 py-1.5 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add POM Row
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto border border-white/10 rounded-xl bg-white/[0.02]">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-white/[0.04] border-b border-white/10 text-slate-300">
                      <tr>
                        <th className="px-3 py-2.5">POM</th>
                        <th className="px-3 py-2.5">Location</th>
                        <th className="px-3 py-2.5">S</th>
                        <th className="px-3 py-2.5">M</th>
                        <th className="px-3 py-2.5">L</th>
                        <th className="px-3 py-2.5">XL</th>
                        <th className="px-3 py-2.5">Sample</th>
                        <th className="px-3 py-2.5">Tol.</th>
                        <th className="px-3 py-2.5">Provenance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {selectedStyle.measurements.map((m, idx) => (
                        <tr key={`${m.pomCode}_${idx}`}>
                          <td className="px-3 py-2 font-mono font-semibold text-cyan-300">{m.pomCode}</td>
                          <td className="px-3 py-2 text-white">
                            {editingPom ? (
                              <input
                                type="text"
                                value={m.location}
                                onChange={(e) => handlePomFieldChange(idx, 'location', e.target.value)}
                                className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              m.location
                            )}
                          </td>
                          {(['S', 'M', 'L', 'XL'] as const).map((sz) => (
                            <td key={sz} className="px-3 py-2 font-mono text-slate-300">
                              {editingPom ? (
                                <input
                                  type="text"
                                  value={m.sizes[sz] || ''}
                                  onChange={(e) => handlePomSizeChange(idx, sz, e.target.value)}
                                  className="w-14 px-1.5 py-1 bg-black/35 border border-white/15 rounded text-white"
                                />
                              ) : (
                                m.sizes[sz] || 'TBD'
                              )}
                            </td>
                          ))}
                          <td className="px-3 py-2 font-mono text-slate-300">
                            {editingPom ? (
                              <input
                                type="text"
                                value={m.sampleMeasurement}
                                onChange={(e) => handlePomFieldChange(idx, 'sampleMeasurement', e.target.value)}
                                className="w-24 px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              m.sampleMeasurement
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-300">
                            {editingPom ? (
                              <input
                                type="text"
                                value={m.tolerance}
                                onChange={(e) => handlePomFieldChange(idx, 'tolerance', e.target.value)}
                                className="w-16 px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                              />
                            ) : (
                              m.tolerance
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-amber-300">{m.provenance}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tpPage === 8 && (
              <div className="border border-white/10 rounded-xl overflow-hidden bg-white/[0.02]">
                <table className="w-full text-xs text-left">
                  <tbody className="divide-y divide-white/10">
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300 w-48">Main Label</td><td className="px-4 py-2.5 text-white">{selectedStyle.labelsBranding.mainLabel}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Size Label</td><td className="px-4 py-2.5 text-white">{selectedStyle.labelsBranding.sizeLabel}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Care Label</td><td className="px-4 py-2.5 text-white">{selectedStyle.labelsBranding.careLabel}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Brand Logo</td><td className="px-4 py-2.5 text-white">{selectedStyle.labelsBranding.brandLogo}</td></tr>
                    <tr><td className="px-4 py-2.5 bg-white/[0.03] font-medium text-slate-300">Positioning</td><td className="px-4 py-2.5 text-white">{selectedStyle.labelsBranding.positioning}</td></tr>
                  </tbody>
                </table>
              </div>
            )}

            {tpPage === 9 && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white">Quality & Approval Sign-Off Checklist (Click to Update)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Object.entries(selectedStyle.productionDetails.approvals).map(([gate, status]) => (
                    <button
                      key={gate}
                      type="button"
                      onClick={() => onToggleApprovalGate(selectedStyle.id, gate)}
                      className="btn-neon-ghost flex items-center justify-between p-3 rounded-xl text-xs text-left"
                    >
                      <span className="font-medium text-white">{gate}</span>
                      <span
                        className={`font-mono text-[11px] font-medium ${
                          status === 'Approved'
                            ? 'text-emerald-300'
                            : status === 'To Be Confirmed'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {status}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: SEPARATE TECHNICAL PRODUCTION DETAILS */}
      {activeTab === 'production' && (
        <section className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-base font-semibold text-white">
                TECHNICAL PRODUCTION DETAILS — {selectedStyle.styleCode}
              </h2>
              <p className="text-xs text-slate-400">
                Separate editable manufacturing workbook (.xlsx). Machine parameters, test limits, and curing settings are never invented.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadProductionXlsx}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Download Editable Excel (.XLSX)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="glass-subpanel rounded-xl p-4 space-y-2">
              <div className="font-semibold text-cyan-300">Section B & C — Fabric Prep & Cutting Rules</div>
              <p className="text-slate-200"><strong className="text-white">Inspection:</strong> {selectedStyle.productionDetails.fabricInspectionNotes}</p>
              <p className="text-slate-200"><strong className="text-white">Relaxation:</strong> {selectedStyle.productionDetails.relaxationRequirement}</p>
              <p className="text-white font-medium"><strong>Cutting Direction:</strong> {selectedStyle.productionDetails.cuttingNotes}</p>
              <p className="text-slate-200"><strong className="text-white">Pattern Matching:</strong> {selectedStyle.productionDetails.stripeOrPatternMatching}</p>
            </div>

            <div className="glass-subpanel rounded-xl p-4 space-y-2">
              <div className="font-semibold text-cyan-300">Section H & I — Packing & Production Risks</div>
              <p className="text-slate-200"><strong className="text-white">Packing Spec:</strong> {selectedStyle.productionDetails.packingNotes}</p>
              <div className="font-medium text-amber-300 pt-1">Identified Risks & Open Points:</div>
              <ul className="space-y-1 text-slate-300">
                {selectedStyle.productionDetails.productionRisks.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                Section E — Sewing Operation Breakdown
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingOps((v) => !v)}
                  className="btn-neon-ghost inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg"
                >
                  {editingOps ? <Save className="w-3.5 h-3.5 text-emerald-300" /> : <Edit3 className="w-3.5 h-3.5" />}
                  {editingOps ? 'Done Editing' : 'Edit Operations'}
                </button>
                <button
                  type="button"
                  onClick={handleAddSewingOp}
                  className="btn-neon-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Operation
                </button>
              </div>
            </div>
            <div className="overflow-x-auto border border-white/10 rounded-xl bg-white/[0.02]">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.04] border-b border-white/10 text-slate-300">
                  <tr>
                    <th className="px-3 py-2.5">Op #</th>
                    <th className="px-3 py-2.5">Operation</th>
                    <th className="px-3 py-2.5">Component</th>
                    <th className="px-3 py-2.5">Machine (Confirm)</th>
                    <th className="px-3 py-2.5">Stitch</th>
                    <th className="px-3 py-2.5">QC Checkpoint</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {selectedStyle.productionDetails.sewingSequence.map((op, idx) => (
                    <tr key={`${op.opNo}_${idx}`}>
                      <td className="px-3 py-2 font-mono font-semibold text-cyan-300">{op.opNo}</td>
                      <td className="px-3 py-2 font-medium text-white">
                        {editingOps ? (
                          <input
                            type="text"
                            value={op.description}
                            onChange={(e) => handleOpFieldChange(idx, 'description', e.target.value)}
                            className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                          />
                        ) : (
                          op.description
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {editingOps ? (
                          <input
                            type="text"
                            value={op.component}
                            onChange={(e) => handleOpFieldChange(idx, 'component', e.target.value)}
                            className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                          />
                        ) : (
                          op.component
                        )}
                      </td>
                      <td className="px-3 py-2 text-amber-300">
                        {editingOps ? (
                          <input
                            type="text"
                            value={op.machineType}
                            onChange={(e) => handleOpFieldChange(idx, 'machineType', e.target.value)}
                            className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                          />
                        ) : (
                          op.machineType
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-300">
                        {editingOps ? (
                          <input
                            type="text"
                            value={op.stitchType}
                            onChange={(e) => handleOpFieldChange(idx, 'stitchType', e.target.value)}
                            className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                          />
                        ) : (
                          op.stitchType
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-200">
                        {editingOps ? (
                          <input
                            type="text"
                            value={op.qualityCheckpoint}
                            onChange={(e) => handleOpFieldChange(idx, 'qualityCheckpoint', e.target.value)}
                            className="w-full px-2 py-1 bg-black/35 border border-white/15 rounded text-white"
                          />
                        ) : (
                          op.qualityCheckpoint
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: 15-POINT DESIGN CONSISTENCY & QC */}
      {activeTab === 'qc' && (
        <section className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-base font-semibold text-white">
                15-Point Design Consistency & Source Verification
              </h2>
              <p className="text-xs text-slate-400">
                Click any status to verify manually, or run the AI Consistency Audit against your uploaded references.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunQcAudit}
              disabled={isRunningQc}
              className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-50 shrink-0"
            >
              {isRunningQc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              Run AI Source Consistency Audit
            </button>
          </div>

          {qcError && (
            <div className="flex items-center gap-2 p-3 bg-red-500/15 border border-red-400/40 rounded-lg text-xs text-red-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{qcError}</span>
            </div>
          )}

          <div className="border border-white/10 rounded-xl overflow-hidden bg-white/[0.02]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] border-b border-white/10 text-slate-300">
                <tr>
                  <th className="px-3 py-2.5 w-12">#</th>
                  <th className="px-3 py-2.5">Consistency Checkpoint</th>
                  <th className="px-3 py-2.5 w-40">Status (Click to Toggle)</th>
                  <th className="px-3 py-2.5">Technical Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {selectedStyle.qcChecks.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5 font-mono text-slate-400">{item.id}</td>
                    <td className="px-3 py-2.5 font-medium text-white">{item.criterion}</td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleCycleQcStatus(item.id)}
                        className={`inline-flex items-center gap-1 font-medium hover:underline ${
                          item.status === 'Verified'
                            ? 'text-emerald-300'
                            : item.status === 'Revision Required'
                              ? 'text-red-300'
                              : 'text-amber-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {item.status}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
