import JSZip from 'jszip';
import { ActiveProject, GarmentStyle, GeneratedAsset } from '../types/fashion';
import { buildTechPackPdfBlob, buildProcessSummaryPdfBlob } from './techPackPdf';
import { buildProductionDetailsXlsxBlob } from './productionXlsx';
import { dataUrlToUint8Array, imageUrlToDataUrl } from './svgToPng';

function safeSlug(val: string): string {
  return val.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

export async function buildDeliverablesZip(
  project: ActiveProject,
  styles: GarmentStyle[],
  assets: GeneratedAsset[],
  options: { includeTechPack: boolean; includeProductionXlsx: boolean; includeProcessSummary: boolean }
): Promise<Blob> {
  const zip = new JSZip();

  for (const style of styles) {
    const categoryFolder = safeSlug(style.garmentCategory || 'Apparel');
    const styleFolder = `${categoryFolder}/${safeSlug(style.styleCode)}`;
    const styleAssets = assets.filter((a) => a.styleId === style.id);

    // Save original references
    for (const ref of style.referenceImages) {
      const dataUrl = await imageUrlToDataUrl(ref.dataUrl);
      if (dataUrl.startsWith('data:')) {
        const ext = dataUrl.includes('image/png') ? 'png' : 'jpg';
        zip.file(`${styleFolder}/00_SOURCE-REFERENCE_${safeSlug(ref.name)}.${ext}`, dataUrlToUint8Array(dataUrl));
      }
    }

    // Save generated visual assets with clear naming
    for (const asset of styleAssets) {
      const baseCode = safeSlug(style.styleCode);
      let suffix = 'ASSET';
      if (asset.assetCategory === 'Final Garment Render') suffix = 'FINAL-RENDER';
      else if (asset.assetCategory === 'Front & Back View') suffix = 'FRONT-BACK';
      else if (asset.assetCategory === 'Technical Flat') suffix = 'TECH-FLAT';
      else if (asset.assetCategory === 'Graphic Artwork') suffix = 'GRAPHIC-ARTWORK';
      else if (asset.assetCategory === 'Repeat Pattern') suffix = 'REPEAT-PATTERN';
      else if (asset.assetCategory === 'Detail Visualization') suffix = 'DETAIL-VIEW';
      else if (asset.assetCategory === 'Colourway Image') suffix = `COLOURWAY_${safeSlug(asset.colourway)}`;
      else if (asset.assetCategory === 'Concept Preview' || asset.assetCategory === 'Selected Concept') {
        suffix = `CONCEPT_V${asset.version}`;
      }

      if (asset.pngDataUrl || asset.imageUrl) {
        const pngData = asset.pngDataUrl || (await imageUrlToDataUrl(asset.imageUrl || ''));
        if (pngData.startsWith('data:')) {
          zip.file(`${styleFolder}/${baseCode}_${suffix}_v${asset.version}.png`, dataUrlToUint8Array(pngData));
        }
      }
      if (asset.svgMarkup) {
        zip.file(`${styleFolder}/${baseCode}_${suffix}_v${asset.version}.svg`, asset.svgMarkup);
      }
    }

    if (options.includeTechPack) {
      const pdfBlob = await buildTechPackPdfBlob(project, style, styleAssets);
      zip.file(`${styleFolder}/${safeSlug(style.styleCode)}_TECH-PACK.pdf`, pdfBlob);
    }

    if (options.includeProductionXlsx) {
      const xlsxBlob = buildProductionDetailsXlsxBlob(project, style);
      zip.file(`${styleFolder}/${safeSlug(style.styleCode)}_PRODUCTION-DETAILS.xlsx`, xlsxBlob);
    }

    if (options.includeProcessSummary) {
      const summaryPdf = buildProcessSummaryPdfBlob(project, style);
      zip.file(`${styleFolder}/${safeSlug(style.styleCode)}_PROCESS-SUMMARY.pdf`, summaryPdf);
    }

    // Source & generation history JSON
    zip.file(
      `${styleFolder}/${safeSlug(style.styleCode)}_SOURCE-AND-HISTORY.json`,
      JSON.stringify(
        {
          project: project.name,
          styleCode: style.styleCode,
          sourcePageOrSlide: style.sourcePageOrSlide,
          confirmedByUser: style.confirmedByUser,
          approvedForProduction: style.approvedForProduction,
          conflicts: style.conflicts,
          missingInformation: style.missingInformation,
          generatedAssets: styleAssets.map((a) => ({
            id: a.id,
            title: a.title,
            category: a.assetCategory,
            direction: a.visualDirection,
            colourway: a.colourway,
            version: a.version,
            approvalStatus: a.approvalStatus,
            provenance: a.provenance,
            prompt: a.prompt,
            createdAt: a.createdAt,
          })),
        },
        null,
        2
      )
    );
  }

  return zip.generateAsync({ type: 'blob' });
}
