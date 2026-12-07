import { jsPDF } from 'jspdf';
import { ActiveProject, GarmentStyle, GeneratedAsset } from '../types/fashion';
import { imageUrlToDataUrl } from './svgToPng';

function addHeader(doc: jsPDF, project: ActiveProject, style: GarmentStyle, pageTitle: string, pageNum: number) {
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, 210, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`GARMENT TECH PACK  |  ${style.styleCode} — ${style.styleName}`, 12, 11.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`PAGE ${pageNum} OF 10  ·  ${project.revision}`, 198, 11.5, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(pageTitle, 12, 29);

  doc.setDrawColor(226, 232, 240);
  doc.line(12, 32, 198, 32);

  // Footer provenance reminder
  doc.setDrawColor(226, 232, 240);
  doc.line(12, 282, 198, 282);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Project: ${project.name} · Source: ${style.sourcePageOrSlide} · AI outputs require physical sample & lab-dip verification`,
    12,
    287
  );
}

function writeWrappedRows(
  doc: jsPDF,
  rows: Array<[string, string, string?]>,
  startY: number
): number {
  let y = startY;
  for (const [label, value, provenance] of rows) {
    if (y > 268) break;
    doc.setFillColor(248, 250, 252);
    doc.rect(12, y - 4, 52, 9, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(12, y - 4, 186, 9);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(label.slice(0, 28), 14, y + 1.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const valLines = doc.splitTextToSize(value || 'TBD / TO BE CONFIRMED', 100);
    doc.text(valLines[0] || 'TBD / TO BE CONFIRMED', 67, y + 1.5);

    if (provenance) {
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(provenance, 196, y + 1.5, { align: 'right' });
    }
    y += 10;
  }
  return y;
}

export async function buildTechPackPdfBlob(
  project: ActiveProject,
  style: GarmentStyle,
  styleAssets: GeneratedAsset[]
): Promise<Blob> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const today = new Date().toISOString().slice(0, 10);

  const approvedRender =
    styleAssets.find((a) => a.assetCategory === 'Final Garment Render' && a.approvalStatus === 'Approved') ||
    styleAssets.find((a) => a.assetCategory === 'Final Garment Render') ||
    styleAssets.find((a) => a.assetCategory === 'Selected Concept');

  const techFlatAsset = styleAssets.find((a) => a.assetCategory === 'Technical Flat');
  const graphicAsset = styleAssets.find(
    (a) => a.assetCategory === 'Graphic Artwork' || a.assetCategory === 'Repeat Pattern'
  );

  const mainImageSource =
    approvedRender?.pngDataUrl ||
    approvedRender?.imageUrl ||
    style.referenceImages[0]?.dataUrl ||
    '';
  const mainImagePng = mainImageSource ? await imageUrlToDataUrl(mainImageSource) : '';
  const flatImagePng = techFlatAsset?.pngDataUrl || (techFlatAsset?.imageUrl ? await imageUrlToDataUrl(techFlatAsset.imageUrl) : '');
  const graphicImagePng = graphicAsset?.pngDataUrl || (graphicAsset?.imageUrl ? await imageUrlToDataUrl(graphicAsset.imageUrl) : '');
  const refImagePng = style.referenceImages[0]?.dataUrl ? await imageUrlToDataUrl(style.referenceImages[0].dataUrl) : '';

  // PAGE 1 — COVER
  addHeader(doc, project, style, 'Page 1 — Technical Specification Cover', 1);
  writeWrappedRows(
    doc,
    [
      ['Brand / Project Name', project.name, 'SOURCE SUPPLIED'],
      ['Collection Name', project.collectionName, 'SOURCE SUPPLIED'],
      ['Style Code', style.styleCode, 'SOURCE SUPPLIED'],
      ['Style Title', style.styleName, 'SOURCE SUPPLIED'],
      ['Garment Category', style.garmentCategory, 'SOURCE SUPPLIED'],
      ['Season', project.season || 'TBD', project.season ? 'SOURCE SUPPLIED' : 'TO BE CONFIRMED'],
      ['Revision Number', project.revision, 'SOURCE SUPPLIED'],
      ['Document Date', today, 'AI GENERATED'],
      [
        'Document Status',
        style.approvedForProduction ? 'APPROVED BY USER (Sample Development)' : 'PRE-PRODUCTION DRAFT / PENDING APPROVAL',
        style.approvedForProduction ? 'APPROVED BY USER' : 'TO BE CONFIRMED',
      ],
    ],
    40
  );

  if (mainImagePng) {
    try {
      doc.setDrawColor(226, 232, 240);
      doc.rect(55, 138, 100, 125);
      doc.addImage(mainImagePng, 'PNG', 57, 140, 96, 121);
    } catch {
      doc.setFontSize(9);
      doc.text('Garment visualization preview attached in Asset Library.', 60, 180);
    }
  } else {
    doc.setDrawColor(226, 232, 240);
    doc.rect(55, 138, 100, 125);
    doc.setFontSize(9);
    doc.text('No approved render yet — see Reference Materials.', 65, 195);
  }
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    approvedRender
      ? `Primary Visual: ${approvedRender.title} (${approvedRender.provenance})`
      : 'Primary Visual: Original Source Reference Image (SOURCE SUPPLIED)',
    105,
    270,
    { align: 'center' }
  );

  // PAGE 2 — DESIGN OVERVIEW
  doc.addPage();
  addHeader(doc, project, style, 'Page 2 — Design Overview & Source Alignment', 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Garment Description & Source Instructions (SOURCE SUPPLIED)', 12, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const descLines = doc.splitTextToSize(style.writtenInstructions || 'TBD', 184);
  doc.text(descLines, 12, 48);

  let p2y = 50 + descLines.length * 4.5 + 6;
  p2y = writeWrappedRows(
    doc,
    [
      ['Source Reference Page', style.sourcePageOrSlide, 'SOURCE SUPPLIED'],
      ['Fabric Composition', style.fabricComposition, 'SOURCE SUPPLIED'],
      ['Fabric Construction & GSM', style.fabricConstructionGsm, 'SOURCE SUPPLIED'],
      ['Main Construction Features', style.specialConstruction || 'TBD', 'SOURCE SUPPLIED'],
      ['Order Quantity', style.quantity || 'TBD / TO BE CONFIRMED', style.quantity ? 'SOURCE SUPPLIED' : 'TO BE CONFIRMED'],
    ],
    p2y
  );

  if (refImagePng) {
    try {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Original Reference', 14, p2y + 8);
      doc.rect(12, p2y + 11, 85, 106);
      doc.addImage(refImagePng, 'PNG', 14, p2y + 13, 81, 102);
    } catch { /* skip */ }
  }
  if (mainImagePng) {
    try {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Approved / Current Render', 112, p2y + 8);
      doc.rect(110, p2y + 11, 85, 106);
      doc.addImage(mainImagePng, 'PNG', 112, p2y + 13, 81, 102);
    } catch { /* skip */ }
  }

  // PAGE 3 — TECHNICAL FLATS
  doc.addPage();
  addHeader(doc, project, style, 'Page 3 — Technical Flats & Construction Callouts', 3);
  if (flatImagePng) {
    try {
      doc.setDrawColor(226, 232, 240);
      doc.rect(12, 38, 186, 175);
      doc.addImage(flatImagePng, 'PNG', 30, 40, 150, 171);
    } catch { /* skip */ }
  } else {
    doc.setDrawColor(226, 232, 240);
    doc.rect(12, 38, 186, 110);
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Technical Flat artwork not yet generated for this style. Generate "Technical Flats" in Single or Batch Studio.',
      105,
      92,
      { align: 'center' }
    );
  }
  writeWrappedRows(
    doc,
    [
      ['Collar & Cuff Callout', style.collarCuffSpec, 'SOURCE SUPPLIED'],
      ['Placket & Button Callout', style.placketButtonSpec, 'SOURCE SUPPLIED'],
      ['Stitch & Seam Callouts', style.specialConstruction || 'TBD', 'SOURCE SUPPLIED'],
      ['Print / Embroidery Placement', style.printEmbroiderySpec || 'None / TBD', 'SOURCE SUPPLIED'],
    ],
    flatImagePng ? 222 : 160
  );

  // PAGE 4 — BILL OF MATERIALS
  doc.addPage();
  addHeader(doc, project, style, 'Page 4 — Bill of Materials (BOM)', 4);
  let bomY = 42;
  doc.setFillColor(241, 245, 249);
  doc.rect(12, bomY - 5, 186, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('Component', 14, bomY);
  doc.text('Material / Construction', 50, bomY);
  doc.text('GSM', 102, bomY);
  doc.text('Colour', 120, bomY);
  doc.text('Supplier / Cons.', 152, bomY);
  doc.text('Status', 180, bomY);
  bomY += 7;

  for (const item of style.bom) {
    doc.setDrawColor(226, 232, 240);
    doc.rect(12, bomY - 4, 186, 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(item.component.slice(0, 20), 14, bomY + 1);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(`${item.materialDescription}`.slice(0, 32), 50, bomY + 1);
    doc.text(`${item.composition}`.slice(0, 32), 50, bomY + 5);
    doc.text((item.gsm || 'TBD').slice(0, 10), 102, bomY + 1);
    doc.text((item.colour || 'TBD').slice(0, 18), 120, bomY + 1);
    doc.text(`${item.supplierRef}`.slice(0, 16), 152, bomY + 1);
    doc.text(`${item.consumption}`.slice(0, 16), 152, bomY + 5);
    doc.text((item.approvalStatus || 'TBD').slice(0, 14), 180, bomY + 1);
    bomY += 14;
    if (bomY > 265) break;
  }

  // PAGE 5 — COLOURWAY SPECIFICATIONS
  doc.addPage();
  addHeader(doc, project, style, 'Page 5 — Colourway Specifications', 5);
  let cwY = 42;
  for (const cw of style.colourways) {
    doc.setDrawColor(203, 213, 225);
    doc.rect(12, cwY, 186, 56);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`${cw.name}  (${cw.code})`, 16, cwY + 7);
    if (cw.isVisualEstimate) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(180, 83, 9);
      doc.text('Visual Estimate — Physical Lab-Dip Approval Required (Pantone Not Supplied)', 16, cwY + 12.5);
      doc.setTextColor(15, 23, 42);
    }

    // Swatch boxes
    doc.setFillColor(cw.mainBodyHex || '#334155');
    doc.rect(16, cwY + 17, 14, 14, 'F');
    doc.setFillColor(cw.contrastHex || '#E2E8F0');
    doc.rect(34, cwY + 17, 14, 14, 'F');

    doc.setFontSize(7.5);
    doc.text(`Main Body: ${cw.mainBodyColour}`, 54, cwY + 21);
    doc.text(`Contrast: ${cw.contrastColour}`, 54, cwY + 26);
    doc.text(`Collar: ${cw.collarColour}  |  Cuff: ${cw.cuffColour}`, 54, cwY + 31);
    doc.text(`Placket: ${cw.placketColour}  |  Stitching: ${cw.stitchingColour}`, 54, cwY + 36);
    doc.text(`Print / Embroidery Colours: ${cw.printColours}`, 54, cwY + 41);
    cwY += 62;
    if (cwY > 235) break;
  }

  // PAGE 6 — ARTWORK AND PLACEMENT
  doc.addPage();
  addHeader(doc, project, style, 'Page 6 — Artwork and Placement', 6);
  writeWrappedRows(
    doc,
    [
      ['Print / Embroidery Spec', style.printEmbroiderySpec || 'None / TBD', 'SOURCE SUPPLIED'],
      ['Exact Artwork Text', style.exactArtworkText || 'None supplied', 'SOURCE SUPPLIED'],
      ['Artwork Name', graphicAsset?.artworkMeta?.artworkName || 'TBD / TO BE CONFIRMED', graphicAsset ? 'AI GENERATED' : 'TO BE CONFIRMED'],
      ['Placement', graphicAsset?.artworkMeta?.placement || 'TBD / TO BE CONFIRMED', graphicAsset ? 'AI GENERATED' : 'TO BE CONFIRMED'],
      ['Print / Embroidery Method', graphicAsset?.artworkMeta?.method || 'TBD / TO BE CONFIRMED', graphicAsset ? 'AI GENERATED' : 'TO BE CONFIRMED'],
      ['Dimensions / Scale', graphicAsset?.artworkMeta?.dimensions || 'TBD / TO BE CONFIRMED', 'TO BE CONFIRMED'],
    ],
    40
  );
  if (graphicImagePng) {
    try {
      doc.setDrawColor(226, 232, 240);
      doc.rect(40, 115, 130, 150);
      doc.addImage(graphicImagePng, 'PNG', 43, 118, 124, 144);
    } catch { /* skip */ }
  }

  // PAGE 7 — CONSTRUCTION DETAILS
  doc.addPage();
  addHeader(doc, project, style, 'Page 7 — Construction Details', 7);
  writeWrappedRows(
    doc,
    [
      ['Collar Construction', style.collarCuffSpec, 'SOURCE SUPPLIED'],
      ['Cuff Construction', style.collarCuffSpec, 'SOURCE SUPPLIED'],
      ['Placket Construction', style.placketButtonSpec, 'SOURCE SUPPLIED'],
      ['Button Configuration', style.placketButtonSpec, style.conflicts.length > 0 ? 'TO BE CONFIRMED' : 'SOURCE SUPPLIED'],
      ['Neck Tape & Internal', style.neckTapeInternalSpec, 'SOURCE SUPPLIED'],
      ['Shoulder Construction', 'Reinforced seam per category standard — confirm spec', 'TO BE CONFIRMED'],
      ['Sleeve Joining', 'Set-in / Dropped shoulder per block — confirm ease', 'TO BE CONFIRMED'],
      ['Side Seam Construction', style.specialConstruction || 'Standard overlock', 'SOURCE SUPPLIED'],
      ['Hem Construction', 'Twin-needle / rib per garment type — confirm height', 'TO BE CONFIRMED'],
      ['Special Finishing', style.specialConstruction || 'None supplied', 'SOURCE SUPPLIED'],
    ],
    40
  );

  // PAGE 8 — MEASUREMENT SPECIFICATION
  doc.addPage();
  addHeader(doc, project, style, 'Page 8 — Measurement Specification (POM)', 8);
  doc.setFontSize(8);
  doc.setTextColor(180, 83, 9);
  doc.text(
    'NOTE: Missing measurements & tolerances are marked TBD / TO BE CONFIRMED. No dimensions have been invented.',
    12,
    40
  );
  doc.setTextColor(15, 23, 42);
  let mY = 48;
  doc.setFillColor(241, 245, 249);
  doc.rect(12, mY - 5, 186, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('POM', 14, mY);
  doc.text('Measurement Location', 32, mY);
  doc.text('S / M / L / XL', 105, mY);
  doc.text('Sample', 142, mY);
  doc.text('Tolerance', 166, mY);
  doc.text('Provenance', 184, mY);
  mY += 7;

  for (const m of style.measurements) {
    doc.setDrawColor(226, 232, 240);
    doc.rect(12, mY - 4, 186, 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(m.pomCode, 14, mY + 1);
    doc.setFont('helvetica', 'normal');
    doc.text(m.location.slice(0, 42), 32, mY + 1);
    doc.text(`${m.sizes.S || 'TBD'}/${m.sizes.M || 'TBD'}/${m.sizes.L || 'TBD'}/${m.sizes.XL || 'TBD'}`, 105, mY + 1);
    doc.text((m.sampleMeasurement || 'TBD').slice(0, 12), 142, mY + 1);
    doc.text(m.tolerance || 'TBD', 166, mY + 1);
    doc.text(m.provenance.slice(0, 10), 184, mY + 1);
    mY += 11;
    if (mY > 265) break;
  }

  // PAGE 9 — LABELS AND BRANDING
  doc.addPage();
  addHeader(doc, project, style, 'Page 9 — Labels and Branding', 9);
  writeWrappedRows(
    doc,
    [
      ['Main Label', style.labelsBranding.mainLabel, 'TO BE CONFIRMED'],
      ['Size Label', style.labelsBranding.sizeLabel, 'TO BE CONFIRMED'],
      ['Care & Content Label', style.labelsBranding.careLabel, 'TO BE CONFIRMED'],
      ['Brand Logo', style.labelsBranding.brandLogo, 'SOURCE SUPPLIED'],
      ['Label Positioning', style.labelsBranding.positioning, 'TO BE CONFIRMED'],
      ['Application Method', style.labelsBranding.applicationMethod, 'TO BE CONFIRMED'],
    ],
    42
  );

  // PAGE 10 — QUALITY AND APPROVAL
  doc.addPage();
  addHeader(doc, project, style, 'Page 10 — Quality, Approvals & Open Questions', 10);
  const approvalRows: Array<[string, string, string?]> = Object.entries(style.productionDetails.approvals).map(
    ([gate, status]) => [gate + ' Approval', status, status === 'Approved' ? 'APPROVED BY USER' : 'TO BE CONFIRMED']
  );
  let p10Y = writeWrappedRows(doc, approvalRows, 40);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Outstanding Conflicts & Missing Information', 12, p10Y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  let qY = p10Y + 14;
  for (const c of style.conflicts) {
    const txt = `[CONFLICT - ${c.resolved ? 'RESOLVED' : 'OPEN'}] ${c.field}: Written="${c.writtenInstruction}" vs Visual="${c.visualReferenceDetail}"`;
    const lines = doc.splitTextToSize(txt, 184);
    doc.text(lines, 12, qY);
    qY += lines.length * 4.5 + 2;
  }
  for (const miss of style.missingInformation.slice(0, 8)) {
    doc.text(`• [TO BE CONFIRMED] ${miss}`, 12, qY);
    qY += 5;
  }

  return doc.output('blob');
}

export function buildProcessSummaryPdfBlob(project: ActiveProject, style: GarmentStyle): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, 210, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`PRODUCTION PROCESS SUMMARY — ${style.styleCode}`, 12, 11.5);

  doc.setTextColor(15, 23, 42);
  let y = 28;
  const sections: Array<[string, string]> = [
    ['Project / Category', `${project.name} · ${style.garmentCategory}`],
    ['Fabric & GSM', `${style.fabricComposition} · ${style.fabricConstructionGsm}`],
    ['Fabric Relaxation', style.productionDetails.relaxationRequirement],
    ['Cutting Preparation', style.productionDetails.cuttingNotes],
    ['Stripe / Pattern Matching', style.productionDetails.stripeOrPatternMatching],
    ['Print & Embroidery', style.productionDetails.printEmbroideryNotes],
    ['Packing Notes', style.productionDetails.packingNotes],
  ];

  for (const [k, v] of sections) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(k, 12, y);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(v || 'TBD', 184);
    doc.text(lines, 12, y + 4.5);
    y += 6 + lines.length * 4.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Proposed Sewing Sequence (Machine & Stitch Require Technical Confirmation)', 12, y + 4);
  y += 10;
  for (const op of style.productionDetails.sewingSequence) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(`${op.opNo} · ${op.component} — ${op.description}`, 12, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(`Machine: ${op.machineType} | Stitch: ${op.stitchType} | QC: ${op.qualityCheckpoint}`, 14, y + 4);
    y += 10;
    if (y > 270) break;
  }

  return doc.output('blob');
}
