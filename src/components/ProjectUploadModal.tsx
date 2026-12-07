import React, { useState } from 'react';
import { Upload, X, FileText, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react';
import { ActiveProject, GarmentStyle, ReferenceImageItem } from '../types/fashion';
import { createDefaultQcChecks } from '../utils/styleFactory';

interface ProjectUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectActivated: (project: ActiveProject) => void;
}

export const ProjectUploadModal: React.FC<ProjectUploadModalProps> = ({
  isOpen,
  onClose,
  onProjectActivated,
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [projectName, setProjectName] = useState('');
  const [collectionName, setCollectionName] = useState('');
  const [season, setSeason] = useState('');
  const [writtenInstructions, setWrittenInstructions] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...selected].slice(0, 15));
      setErrorMsg(null);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadAndParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0 && !writtenInstructions.trim()) {
      setErrorMsg('Upload at least one reference file or enter written garment instructions.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));
      formData.append('projectName', projectName.trim());
      formData.append('collectionName', collectionName.trim());
      formData.append('season', season.trim());
      formData.append('writtenInstructions', writtenInstructions.trim());

      const res = await fetch('/api/projects/parse', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to parse project files.');
      }

      const extractedImages: Array<{ id: string; name: string; dataUrl: string; sourcePage: string }> =
        data.extractedImages || [];

      const builtStyles: GarmentStyle[] = (data.styles || []).map((raw: Record<string, unknown>, idx: number) => {
        const indices = Array.isArray(raw.matchedImageIndices)
          ? (raw.matchedImageIndices as number[])
          : [];
        const matchedImages: ReferenceImageItem[] = indices
          .map((imgIdx) => extractedImages[imgIdx])
          .filter(Boolean)
          .map((img) => ({
            id: img.id,
            name: img.name,
            dataUrl: img.dataUrl,
            provenance: 'SOURCE SUPPLIED',
            sourcePage: img.sourcePage,
          }));

        const rawCode = String(raw.styleCode || `STYLE-${idx + 1}`).trim();
        const rawColourways = Array.isArray(raw.colourways) ? raw.colourways : [];
        const colourways =
          rawColourways.length > 0
            ? rawColourways.map((cw: Record<string, unknown>, cIdx: number) => ({
                id: `cw_${idx}_${cIdx}`,
                name: String(cw.name || 'Primary Colourway'),
                code: String(cw.code || 'TBD'),
                mainBodyColour: String(cw.mainBodyColour || raw.mainBodyColour || 'TBD'),
                mainBodyHex: String(cw.mainBodyHex || raw.mainBodyHex || '#334155'),
                contrastColour: String(cw.contrastColour || raw.contrastColours || 'None'),
                contrastHex: String(cw.contrastHex || raw.contrastHex || '#E2E8F0'),
                collarColour: String(cw.collarColour || 'Match Body'),
                cuffColour: String(cw.cuffColour || 'Match Body'),
                placketColour: String(cw.placketColour || 'Match Body'),
                stitchingColour: String(cw.stitchingColour || 'DTM'),
                printColours: String(cw.printColours || 'TBD'),
                isVisualEstimate: Boolean(cw.isVisualEstimate ?? true),
              }))
            : [
                {
                  id: `cw_${idx}_0`,
                  name: String(raw.mainBodyColour || 'Primary Colourway'),
                  code: 'Visual Est.',
                  mainBodyColour: String(raw.mainBodyColour || 'TBD'),
                  mainBodyHex: String(raw.mainBodyHex || '#334155'),
                  contrastColour: String(raw.contrastColours || 'None'),
                  contrastHex: String(raw.contrastHex || '#E2E8F0'),
                  collarColour: String(raw.mainBodyColour || 'TBD'),
                  cuffColour: String(raw.mainBodyColour || 'TBD'),
                  placketColour: String(raw.mainBodyColour || 'TBD'),
                  stitchingColour: 'DTM',
                  printColours: 'TBD',
                  isVisualEstimate: true,
                },
              ];

        const rawMeasurements = Array.isArray(raw.suppliedMeasurements) ? raw.suppliedMeasurements : [];
        const measurements =
          rawMeasurements.length > 0
            ? rawMeasurements.map((m: Record<string, unknown>, mIdx: number) => ({
                pomCode: String(m.pomCode || `POM-0${mIdx + 1}`),
                location: String(m.location || 'Measurement Point'),
                sizes: { S: 'TBD', M: 'TBD', L: 'TBD', XL: 'TBD' },
                sampleMeasurement: String(m.sampleMeasurement || 'TBD / TO BE CONFIRMED'),
                tolerance: String(m.tolerance || 'TBD'),
                remarks: 'From source document',
                provenance: 'SOURCE SUPPLIED' as const,
              }))
            : [
                {
                  pomCode: 'POM-01',
                  location: '1/2 Chest Width',
                  sizes: { S: 'TBD', M: 'TBD', L: 'TBD', XL: 'TBD' },
                  sampleMeasurement: 'TBD / TO BE CONFIRMED',
                  tolerance: 'TBD',
                  remarks: 'No measurements supplied in uploaded source',
                  provenance: 'TO BE CONFIRMED' as const,
                },
                {
                  pomCode: 'POM-02',
                  location: 'Center Back Length',
                  sizes: { S: 'TBD', M: 'TBD', L: 'TBD', XL: 'TBD' },
                  sampleMeasurement: 'TBD / TO BE CONFIRMED',
                  tolerance: 'TBD',
                  remarks: 'No measurements supplied in uploaded source',
                  provenance: 'TO BE CONFIRMED' as const,
                },
              ];

        const rawConflicts = Array.isArray(raw.conflicts) ? raw.conflicts : [];
        const conflicts = rawConflicts.map((c: Record<string, unknown>, cIdx: number) => ({
          id: `conf_${idx}_${cIdx}`,
          field: String(c.field || 'Specification Conflict'),
          writtenInstruction: String(c.writtenInstruction || ''),
          visualReferenceDetail: String(c.visualReferenceDetail || ''),
          resolved: false,
        }));

        const validSilhouettes = ['polo', 'hoodie', 'overshirt', 'tee', 'trouser', 'dress', 'jacket'] as const;
        const silRaw = String(raw.silhouetteType || 'tee').toLowerCase();
        const silhouetteType = (validSilhouettes.includes(silRaw as typeof validSilhouettes[number])
          ? silRaw
          : 'tee') as GarmentStyle['silhouetteType'];

        return {
          id: `style_${Date.now()}_${idx}`,
          styleCode: rawCode,
          styleName: String(raw.styleName || rawCode),
          garmentCategory: String(raw.garmentCategory || 'Apparel'),
          silhouetteType,
          sourcePageOrSlide: String(raw.sourcePageOrSlide || 'Uploaded Project Document'),
          referenceImages: matchedImages,
          writtenInstructions: String(raw.writtenInstructions || 'No written notes supplied.'),
          fabricComposition: String(raw.fabricComposition || 'TBD / TO BE CONFIRMED'),
          fabricConstructionGsm: String(raw.fabricConstructionGsm || 'TBD / TO BE CONFIRMED'),
          mainBodyColour: String(raw.mainBodyColour || 'TBD'),
          mainBodyHex: String(raw.mainBodyHex || '#334155'),
          contrastColours: String(raw.contrastColours || 'None'),
          contrastHex: String(raw.contrastHex || '#E2E8F0'),
          collarCuffSpec: String(raw.collarCuffSpec || 'TBD / TO BE CONFIRMED'),
          placketButtonSpec: String(raw.placketButtonSpec || 'None / TBD'),
          printEmbroiderySpec: String(raw.printEmbroiderySpec || 'None / TBD'),
          exactArtworkText: String(raw.exactArtworkText || ''),
          neckTapeInternalSpec: String(raw.neckTapeInternalSpec || 'TBD / TO BE CONFIRMED'),
          specialConstruction: String(raw.specialConstruction || 'Standard assembly'),
          quantity: String(raw.quantity || 'TBD'),
          referenceIdentifiers: String(raw.referenceIdentifiers || rawCode),
          colourways,
          conflicts,
          missingInformation: Array.isArray(raw.missingInformation)
            ? (raw.missingInformation as string[])
            : ['Graded measurements & tolerances', 'Exact Pantone TCX codes'],
          confirmedByUser: false,
          approvedForProduction: false,
          qcChecks: createDefaultQcChecks(),
          bom: [
            {
              component: 'Main Body Fabric',
              materialDescription: String(raw.fabricConstructionGsm || 'TBD'),
              composition: String(raw.fabricComposition || 'TBD'),
              fabricConstruction: String(raw.fabricConstructionGsm || 'TBD'),
              gsm: String(raw.fabricConstructionGsm || 'TBD'),
              colour: String(raw.mainBodyColour || 'TBD'),
              trimDescription: '-',
              supplierRef: 'TBD / TO BE CONFIRMED',
              consumption: 'TBD / TO BE CONFIRMED',
              approvalStatus: 'Pending Lab Dip',
              provenance: 'SOURCE SUPPLIED',
            },
          ],
          measurements,
          labelsBranding: {
            mainLabel: 'Woven main neck label (TBD)',
            sizeLabel: 'Size tab (TBD)',
            careLabel: 'Care & content label (TBD)',
            brandLogo: String(raw.exactArtworkText || 'Not supplied'),
            positioning: 'Interior back neck & left side seam',
            applicationMethod: 'Single-needle stitch (TBD)',
          },
          productionDetails: {
            sampleStatus: 'Proto Sample Development',
            fabricInspectionNotes: 'Inspect fabric weight, shade continuity, and surface defects prior to cutting.',
            relaxationRequirement: 'Relax fabric tension-free prior to marker cutting (confirm exact hours).',
            cuttingNotes: String(raw.cuttingNotes || 'Follow directional grainline specified in source.'),
            stripeOrPatternMatching: String(raw.stripeOrPatternMatching || 'Align stripes/patterns per source reference.'),
            printEmbroideryNotes: String(raw.printEmbroiderySpec || 'Approve strike-off prior to bulk.'),
            sewingSequence: [
              {
                opNo: 'OP-10',
                description: 'Prepare collar, placket & small parts',
                component: 'Trims / Collar',
                machineType: 'SNLS / Overlock [REQUIRES TECHNICAL CONFIRMATION]',
                attachmentFolder: 'Confirm folder spec',
                stitchType: 'ISO 301 / 514 [TO BE CONFIRMED]',
                qualityCheckpoint: 'Symmetric seam alignment',
                remarks: 'Confirm interlining weight',
                requiresConfirmation: true,
              },
              {
                opNo: 'OP-20',
                description: 'Join shoulders, set sleeves, close side seams & hem',
                component: 'Main Body',
                machineType: '4-Thread Overlock + Coverstitch [REQUIRES TECHNICAL CONFIRMATION]',
                attachmentFolder: '-',
                stitchType: 'ISO 514 / 406 [TO BE CONFIRMED]',
                qualityCheckpoint: 'Match seams & check garment measurements',
                remarks: '-',
                requiresConfirmation: true,
              },
            ],
            packingNotes: 'TBD / TO BE CONFIRMED',
            productionRisks: [
              ...(conflicts.length > 0 ? ['Resolve flagged conflicts between written instructions and reference photos.'] : []),
              'Confirm missing measurements, tolerances, and lab dips before bulk cutting.',
            ],
            approvals: {
              Design: 'Pending',
              Fabric: 'To Be Confirmed',
              Colour: 'To Be Confirmed',
              Print: 'Pending',
              Embroidery: 'To Be Confirmed',
              Fit: 'Pending',
              Measurements: 'To Be Confirmed',
              Construction: 'Pending',
              'Final sample': 'Pending',
              'Bulk production authorization': 'Pending',
            },
          },
        };
      });

      if (builtStyles.length === 0) {
        throw new Error(
          'No garment styles could be extracted from the uploaded files. Active project was NOT replaced.'
        );
      }

      const newProject: ActiveProject = {
        id: `proj_${Date.now()}`,
        name: data.projectName || projectName || 'Uploaded Fashion Project',
        collectionName: data.collectionName || collectionName || 'Collection Capsule',
        season: data.season || season || 'TBD',
        revision: 'Rev 1.0',
        uploadedAt: new Date().toISOString().slice(0, 10),
        updatedAt: new Date().toISOString(),
        sourceFiles: data.sourceFiles || [],
        styles: builtStyles,
      };

      onProjectActivated(newProject);
      setFiles([]);
      setWrittenInstructions('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Project upload failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl glass-panel rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-semibold text-white">Upload Fashion Project References</h2>
            <p className="text-xs text-slate-400">
              Supports PPTX, PDF, DOCX, XLSX/CSV, TXT, and garment reference images. Active project stays intact if processing fails.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-neon-ghost p-2 rounded-lg"
            aria-label="Close upload dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleUploadAndParse} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Project Name</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g. EID Men's Capsule"
                className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Collection</label>
              <input
                type="text"
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
                placeholder="e.g. Core Knit Capsule"
                className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Season</label>
              <input
                type="text"
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                placeholder="e.g. SS27"
                className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Project Reference Files (PowerPoint, PDF, Word, Excel, Photos, CAD)
            </label>
            <label className="flex flex-col items-center justify-center border border-dashed border-cyan-400/35 rounded-xl p-6 bg-white/[0.03] hover:bg-white/[0.06] hover:border-cyan-400/70 cursor-pointer transition-all">
              <Upload className="w-6 h-6 text-cyan-300 mb-2" />
              <span className="text-sm font-medium text-white">Click to attach project documents and garment images</span>
              <span className="text-xs text-slate-400 mt-1">.pptx, .pdf, .docx, .xlsx, .csv, .txt, .png, .jpg, .webp (max 15 files)</span>
              <input
                type="file"
                multiple
                accept=".pptx,.pdf,.docx,.xlsx,.xls,.csv,.txt,.md,.png,.jpg,.jpeg,.webp,.mp4,.mov,.webm"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {files.length > 0 && (
              <div className="mt-3 divide-y divide-white/10 border border-white/10 rounded-lg bg-white/[0.02]">
                {files.map((file, i) => (
                  <div key={`${file.name}-${i}`} className="flex items-center justify-between px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-cyan-300 shrink-0" />
                      <span className="font-medium text-slate-100 truncate">{file.name}</span>
                      <span className="text-slate-400 font-mono tabular-nums shrink-0">
                        {(file.size / 1024).toFixed(0)} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="text-slate-400 hover:text-red-400 p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Written Garment Instructions & Style Notes
            </label>
            <textarea
              rows={4}
              value={writtenInstructions}
              onChange={(e) => setWrittenInstructions(e.target.value)}
              placeholder="Paste style codes, fabric GSM, colourways, collar/placket notes, print text, or special cutting instructions..."
              className="w-full px-3 py-2 text-sm text-white bg-white/[0.05] border border-white/15 rounded-lg placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 border border-red-400/40 bg-red-500/15 rounded-lg text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
              Missing dimensions remain marked TBD
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isProcessing}
                className="btn-neon-ghost px-4 py-2 text-xs font-medium rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isProcessing}
                className="btn-neon-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg disabled:opacity-50 whitespace-nowrap"
              >
                {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isProcessing ? 'Analyzing Project...' : 'Analyze & Activate Project'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
