import * as XLSX from 'xlsx';
import { ActiveProject, GarmentStyle } from '../types/fashion';

export function buildProductionDetailsXlsxBlob(project: ActiveProject, style: GarmentStyle): Blob {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Section A - Production Information
  const sheetA = XLSX.utils.aoa_to_sheet([
    [`TECHNICAL PRODUCTION DETAILS — ${style.styleCode}`],
    ['Document Rule', 'Separate from Visual Tech Pack PDF. Missing values are explicitly marked TBD / TO BE CONFIRMED.'],
    [],
    ['SECTION A: PRODUCTION INFORMATION', 'Value', 'Provenance'],
    ['Project Name', project.name, 'SOURCE SUPPLIED'],
    ['Collection', project.collectionName, 'SOURCE SUPPLIED'],
    ['Style Code', style.styleCode, 'SOURCE SUPPLIED'],
    ['Style Title', style.styleName, 'SOURCE SUPPLIED'],
    ['Garment Category', style.garmentCategory, 'SOURCE SUPPLIED'],
    ['Source Page / Slide', style.sourcePageOrSlide, 'SOURCE SUPPLIED'],
    ['Fabric Description', style.fabricConstructionGsm, 'SOURCE SUPPLIED'],
    ['Composition', style.fabricComposition, 'SOURCE SUPPLIED'],
    ['Colourways', style.colourways.map((c) => `${c.name} (${c.code})`).join(' | '), 'SOURCE SUPPLIED / ESTIMATE'],
    ['Order Quantity', style.quantity || 'TBD / TO BE CONFIRMED', style.quantity ? 'SOURCE SUPPLIED' : 'TO BE CONFIRMED'],
    ['Sample Development Status', style.productionDetails.sampleStatus, 'AI GENERATED / UPDATE REQUIRED'],
  ]);
  sheetA['!cols'] = [{ wch: 32 }, { wch: 58 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, sheetA, 'A_Production_Info');

  // Sheet 2: Section B & C - Fabric & Cutting Preparation
  const sheetBC = XLSX.utils.aoa_to_sheet([
    ['SECTION B: FABRIC AND MATERIAL PREPARATION'],
    ['Checkpoint', 'Requirement / Instruction', 'Acceptance Limit / Notes'],
    ['Fabric Inspection', style.productionDetails.fabricInspectionNotes, 'Inspect per buyer 4-point standard (Confirm threshold)'],
    ['Composition Verification', `Verify lab test against ${style.fabricComposition}`, 'TBD — Mill certificate required'],
    ['GSM Verification', `Verify cuttable GSM against ${style.fabricConstructionGsm}`, 'TBD — Supplier tolerance required'],
    ['Shade Checking', 'Check center-to-selvedge & roll-to-roll shade continuity under D65', 'Physical lab-dip & shade band approval required'],
    ['Shrinkage & Dimensional Stability', 'Perform wash/steam shrinkage test prior to bulk marker', 'Do NOT invent test limits — record mill test report'],
    ['Fabric Relaxation', style.productionDetails.relaxationRequirement, 'TO BE CONFIRMED with production mill'],
    ['Fabric Storage & Handling', 'Store rolls horizontally off floor, tension-free, moisture protected', 'Standard mill handling'],
    ['Print / Special Prep', style.productionDetails.printEmbroideryNotes, 'Confirm strike-off & wash test'],
    [],
    ['SECTION C: CUTTING PREPARATION'],
    ['Operation', 'Instruction', 'Verification'],
    ['Marker Planning', 'Optimize efficiency while locking directional grain & pattern orientation', 'Supervisor sign-off'],
    ['Fabric Spreading', 'Tension-free spreading matching ply count to fabric weight', 'Confirm max ply height for fabric'],
    ['Grainline Direction', style.productionDetails.cuttingNotes, 'MANDATORY SOURCE INSTRUCTION'],
    ['Stripe / Pattern Matching', style.productionDetails.stripeOrPatternMatching, 'Match across CF placket / seams'],
    ['Print Placement', style.printEmbroiderySpec || 'N/A / TBD', 'Use cutting notches / laser alignment if applicable'],
    ['Panel & Bundle Identification', 'Number every ply/bundle consecutively per shade lot & size', 'Prevent shade mixing'],
    ['Cutting Method', 'Straight-knife / automated CNC cutter (confirm per fabric stability)', 'TO BE CONFIRMED'],
  ]);
  sheetBC['!cols'] = [{ wch: 30 }, { wch: 62 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, sheetBC, 'B_Fabric_C_Cutting');

  // Sheet 3: Section D & E - Print/Embroidery & Sewing Operation Breakdown
  const sewingRows = style.productionDetails.sewingSequence.map((op) => [
    op.opNo,
    op.description,
    op.component,
    op.machineType,
    op.attachmentFolder,
    op.stitchType,
    op.qualityCheckpoint,
    op.remarks,
  ]);
  const sheetDE = XLSX.utils.aoa_to_sheet([
    ['SECTION D: PRINTING AND EMBROIDERY PROCESS'],
    ['Note', 'Machine temperature, pressure, and curing times are NOT invented. Use approved supplier specifications.'],
    ['Artwork Reference', style.printEmbroiderySpec || 'None / TBD'],
    ['Exact Artwork Text', style.exactArtworkText || 'None supplied'],
    ['Placement & Alignment', 'Verify placement template & strike-off approval prior to bulk run', ''],
    ['Colour Separation / Thread', 'Confirm Pantone / thread shade card against approved lab dip', ''],
    ['Production Sample Approval', 'Pre-production strike-off & wash durability sign-off mandatory', ''],
    [],
    ['SECTION E: SEWING OPERATION BREAKDOWN (PROPOSED — CONFIRM WITH INDUSTRIAL ENGINEER)'],
    ['Op #', 'Operation Description', 'Component', 'Machine Type', 'Attachment / Folder', 'Stitch Type', 'Quality Checkpoint', 'Remarks'],
    ...sewingRows,
  ]);
  sheetDE['!cols'] = [
    { wch: 10 },
    { wch: 42 },
    { wch: 18 },
    { wch: 34 },
    { wch: 22 },
    { wch: 24 },
    { wch: 36 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, sheetDE, 'D_Print_E_Sewing');

  // Sheet 4: Section F & G - Assembly, Finishing & Quality Control
  const qcCheckpoints = [
    ['Fabric defects', 'Zero major yarn/hole/dye defects on face', 'Per approved AQL & 4-point standard (TBD)'],
    ['Shade variation', 'No panel-to-panel or trim-to-body mismatch', 'Approved shade band required'],
    ['Cutting accuracy', 'Panel profile matches pattern template', 'Confirm cutting tolerance'],
    ['Pattern placement', 'Symmetrical pocket/panel placement', 'Verify per Tech Pack'],
    ['Stripe matching', style.productionDetails.stripeOrPatternMatching, 'Inspect CF & underarm'],
    ['Print alignment', 'Centered/leveled per placement diagram', 'TBD if applicable'],
    ['Embroidery quality', 'Clean tension, no bird-nesting or puckering', 'TBD if applicable'],
    ['Stitch consistency', 'Even SPI, no skipped stitches or broken threads', 'Supplier SPI spec TBD'],
    ['Collar and cuff appearance', style.collarCuffSpec, 'Flat lie, symmetric points'],
    ['Button / closure alignment', style.placketButtonSpec, 'Pull-test & vertical alignment'],
    ['Measurement compliance', 'All POMs within approved buyer tolerance', 'Graded measurements TBD'],
    ['Final garment appearance', 'Pressed, trimmed, metal-detected, clean', 'Final AQL inspection'],
  ];

  const sheetFG = XLSX.utils.aoa_to_sheet([
    ['SECTION F: ASSEMBLY AND FINISHING SEQUENCE'],
    ['Stage', 'Applicability to Style', 'Notes'],
    ['Collar / Hood Preparation', style.collarCuffSpec, 'Check symmetry & interlining'],
    ['Cuff / Hem Preparation', style.collarCuffSpec, 'Check rib recovery / coverstitch'],
    ['Placket / Closure Preparation', style.placketButtonSpec, 'Confirm button/snap count'],
    ['Shoulder Joining & Neck Tape', style.neckTapeInternalSpec, 'Confirm reinforcement tape'],
    ['Sleeve Setting & Side Seam', style.specialConstruction || 'Standard assembly', 'Align stripes/seams'],
    ['Thread Trimming, Pressing & Final Finishing', 'Clean all loose threads; steam/press per fabric care spec', 'Use protective cloth on synthetics/trims'],
    [],
    ['SECTION G: QUALITY CONTROL CHECKPOINTS'],
    ['Inspection Area', 'Verification Focus', 'Acceptance Standard'],
    ...qcCheckpoints,
  ]);
  sheetFG['!cols'] = [{ wch: 30 }, { wch: 48 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, sheetFG, 'F_Assembly_G_QC');

  // Sheet 5: Section H, I, J - Packing, Risks, Approvals
  const approvalRows = Object.entries(style.productionDetails.approvals).map(([k, v]) => [k, v, '']);
  const riskRows = style.productionDetails.productionRisks.map((r, i) => [`Risk #${i + 1}`, r, 'Open']);
  const conflictRows = style.conflicts.map((c) => [
    `CONFLICT: ${c.field}`,
    `Written: ${c.writtenInstruction} | Visual: ${c.visualReferenceDetail}`,
    c.resolved ? 'Resolved' : 'OPEN — REQUIRES REVIEW',
  ]);

  const sheetHIJ = XLSX.utils.aoa_to_sheet([
    ['SECTION H: PACKING AND SHIPMENT PREPARATION'],
    ['Field', 'Specification', 'Status'],
    ['Folding Method', style.productionDetails.packingNotes, 'TBD / TO BE CONFIRMED'],
    ['Polybag Details', 'TBD / TO BE CONFIRMED (Confirm thickness & suffocation warning)', 'TO BE CONFIRMED'],
    ['Hangtags & Barcode Labels', 'TBD / TO BE CONFIRMED', 'TO BE CONFIRMED'],
    ['Carton Specifications', 'TBD / TO BE CONFIRMED', 'TO BE CONFIRMED'],
    ['Size Assortment & Qty/Carton', 'TBD / TO BE CONFIRMED', 'TO BE CONFIRMED'],
    ['Shipping Marks', 'TBD / TO BE CONFIRMED', 'TO BE CONFIRMED'],
    [],
    ['SECTION I: PRODUCTION RISKS, CONFLICTS & OPEN POINTS'],
    ['Type', 'Description', 'Status'],
    ...conflictRows,
    ...riskRows,
    ...style.missingInformation.map((m) => ['Missing Information', m, 'TO BE CONFIRMED']),
    [],
    ['SECTION J: APPROVAL CHECKLIST'],
    ['Approval Gate', 'Current Status', 'Approver Sign-off / Date'],
    ...approvalRows,
  ]);
  sheetHIJ['!cols'] = [{ wch: 32 }, { wch: 62 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, sheetHIJ, 'H_Pack_I_Risk_J_Approve');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
