/**
 * Learning-path PDF export.
 *
 * Uses jsPDF directly (no html2canvas) so the output is text-based — small file,
 * crisp at any zoom, and accessible to screen readers. The header/footer are
 * drawn from primitives; we don't depend on the DOM, which means the export
 * works headlessly and looks identical regardless of the user's screen size.
 */

import type { jsPDF as JsPdfType } from 'jspdf';
import type { TFunction } from 'i18next';
import type {
  CareerPath,
  ContentBundle,
  LearningModule,
  SkillGapResult,
  UserProfile,
} from '../types/domain';
import { resourcesForSkill } from './content';

interface ExportOptions {
  user: UserProfile | null;
  career: CareerPath;
  result: SkillGapResult;
  modules: LearningModule[];
  bundle: ContentBundle;
  t: TFunction;
  language: 'en' | 'ur';
}

const PAGE_MARGIN = 18;          // mm
const LINE_HEIGHT = 5.5;
const PAGE_HEIGHT = 297;         // A4 portrait
const PAGE_WIDTH = 210;
const CONTENT_WIDTH = PAGE_WIDTH - PAGE_MARGIN * 2;

const PRIMARY = '#3b82f6';
const ACCENT = '#8b5cf6';
const SLATE_900 = '#0f172a';
const SLATE_700 = '#334155';
const SLATE_500 = '#64748b';
const EMERALD = '#059669';
const AMBER = '#d97706';
const ROSE = '#e11d48';

function statusColor(status: LearningModule['status']): string {
  switch (status) {
    case 'completed': return EMERALD;
    case 'in-progress': return AMBER;
    case 'remedial': return ROSE;
    case 'available': return PRIMARY;
    default: return SLATE_500;
  }
}

function statusLabel(t: TFunction, status: LearningModule['status']): string {
  return t(`dashboard.status.${status}`);
}

/**
 * Generates and downloads a PDF roadmap. Call from a click handler.
 *
 * Note on Urdu: JsPdfType's built-in fonts don't support Urdu glyphs. When the
 * locale is `ur`, we still emit the document but in English typography to keep
 * it legible — the data labels that come from i18n stay in the user's language
 * where the encoding allows. A future iteration can register a Noto Nastaliq
 * font with `addFileToVFS` for full Urdu PDFs.
 */
export async function exportLearningPathPdf(opts: ExportOptions): Promise<void> {
  // Lazy-import so jsPDF (and html2canvas) don't bloat the main bundle.
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  let y = PAGE_MARGIN;

  // ─── Header ─────────────────────────────────────────────────────────────
  doc.setFillColor(PRIMARY);
  doc.rect(0, 0, PAGE_WIDTH, 32, 'F');
  doc.setFillColor(ACCENT);
  doc.rect(0, 28, PAGE_WIDTH, 4, 'F');

  doc.setTextColor('#ffffff');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('SkillFlow AI', PAGE_MARGIN, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Personalized Learning Roadmap', PAGE_MARGIN, 21);

  doc.setFontSize(9);
  doc.setTextColor('#dbeafe');
  const generated = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  doc.text(`Generated ${generated}`, PAGE_WIDTH - PAGE_MARGIN, 14, { align: 'right' });
  if (opts.user) doc.text(`for ${opts.user.name}`, PAGE_WIDTH - PAGE_MARGIN, 21, { align: 'right' });

  y = 44;

  // ─── Career & summary ───────────────────────────────────────────────────
  doc.setTextColor(SLATE_900);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`${opts.career.icon}  ${opts.t(opts.career.titleKey)}`, PAGE_MARGIN, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(SLATE_700);
  const description = opts.t(opts.career.descriptionKey);
  const descLines = doc.splitTextToSize(description, CONTENT_WIDTH);
  doc.text(descLines, PAGE_MARGIN, y);
  y += descLines.length * LINE_HEIGHT + 4;

  // Stat boxes.
  const stats = [
    { label: 'Progress',  value: `${Math.round(progressPercent(opts.modules))}%` },
    { label: 'Completed', value: `${opts.modules.filter(m => m.status === 'completed').length} / ${opts.modules.length}` },
    { label: 'Hours',     value: `${opts.result.totalHours}h` },
    { label: 'Modules',   value: `${opts.modules.length}` },
  ];
  drawStatBoxes(doc, stats, PAGE_MARGIN, y, CONTENT_WIDTH);
  y += 22;

  // ─── Module list ────────────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(SLATE_900);
  doc.text('Your Modules', PAGE_MARGIN, y);
  y += 7;

  for (const [idx, mod] of opts.modules.entries()) {
    const skill = opts.bundle.skills[mod.skillId];
    if (!skill) continue;

    const resources = resourcesForSkill(opts.bundle, mod.skillId, opts.language).slice(0, 3);
    const blockLines = 4 + Math.max(1, resources.length);
    const blockHeight = blockLines * LINE_HEIGHT + 6;

    // Page break before a module if we'd overflow the bottom margin.
    if (y + blockHeight > PAGE_HEIGHT - 22) {
      drawFooter(doc);
      doc.addPage();
      y = PAGE_MARGIN;
    }

    // Status bar / number bullet.
    doc.setFillColor(statusColor(mod.status));
    doc.roundedRect(PAGE_MARGIN, y, 8, 8, 1.5, 1.5, 'F');
    doc.setTextColor('#ffffff');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(String(idx + 1), PAGE_MARGIN + 4, y + 5.5, { align: 'center' });

    // Title + meta.
    doc.setTextColor(SLATE_900);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(opts.t(skill.nameKey), PAGE_MARGIN + 12, y + 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(SLATE_500);
    const meta = [
      `Week ${mod.weekNumber}`,
      `${skill.estimatedHours}h`,
      opts.t(`difficulty.${skill.difficulty}`),
      statusLabel(opts.t, mod.status),
    ].join(' · ');
    doc.text(meta, PAGE_MARGIN + 12, y + 10);

    if (mod.quizScore !== undefined) {
      doc.setTextColor(mod.quizScore >= 70 ? EMERALD : ROSE);
      doc.text(`Quiz: ${mod.quizScore}%`, PAGE_WIDTH - PAGE_MARGIN, y + 10, { align: 'right' });
    }

    y += 14;

    // Description.
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(SLATE_700);
    const skillDesc = doc.splitTextToSize(opts.t(skill.descriptionKey), CONTENT_WIDTH - 4);
    doc.text(skillDesc.slice(0, 2), PAGE_MARGIN + 4, y);
    y += skillDesc.slice(0, 2).length * LINE_HEIGHT + 1;

    // Top resources.
    if (resources.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(SLATE_900);
      doc.text('Top resources:', PAGE_MARGIN + 4, y);
      y += 4;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      for (const r of resources) {
        const langTag = r.language === 'ur' ? '[ur]' : r.language === 'multi' ? '[multi]' : '';
        const line = `• ${r.title}  ${langTag}  (${r.provider}, score ${r.qualityScore})`;
        const wrapped = doc.splitTextToSize(line, CONTENT_WIDTH - 8);
        doc.setTextColor(SLATE_700);
        doc.text(wrapped, PAGE_MARGIN + 6, y);
        y += wrapped.length * 4;
        // URL on its own line.
        doc.setTextColor(PRIMARY);
        const urlLines = doc.splitTextToSize(r.url, CONTENT_WIDTH - 10);
        doc.textWithLink(urlLines[0], PAGE_MARGIN + 8, y, { url: r.url });
        y += 4.5;
      }
    }

    // Separator.
    doc.setDrawColor(220);
    doc.setLineWidth(0.2);
    doc.line(PAGE_MARGIN, y + 1, PAGE_WIDTH - PAGE_MARGIN, y + 1);
    y += 5;
  }

  drawFooter(doc);

  const filename = `SkillFlowAI_${slug(opts.t(opts.career.titleKey))}_${stamp()}.pdf`;
  doc.save(filename);
}

function progressPercent(modules: LearningModule[]): number {
  if (modules.length === 0) return 0;
  const completed = modules.filter((m) => m.status === 'completed').length;
  return (completed / modules.length) * 100;
}

function drawStatBoxes(doc: JsPdfType, stats: { label: string; value: string }[], x: number, y: number, totalWidth: number) {
  const gap = 3;
  const w = (totalWidth - gap * (stats.length - 1)) / stats.length;
  for (const [i, s] of stats.entries()) {
    const sx = x + i * (w + gap);
    doc.setFillColor('#f1f5f9');
    doc.roundedRect(sx, y, w, 18, 2, 2, 'F');
    doc.setTextColor(SLATE_500);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(s.label, sx + 3, y + 6);
    doc.setTextColor(SLATE_900);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(s.value, sx + 3, y + 14);
  }
}

function drawFooter(doc: JsPdfType) {
  const page = doc.internal.pages.length - 1;       // 1-based page number
  doc.setTextColor(SLATE_500);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    'SkillFlow AI · CS619 Final Year Project · F25PROJECTAFE2F',
    PAGE_MARGIN,
    PAGE_HEIGHT - 8,
  );
  doc.text(`Page ${page}`, PAGE_WIDTH - PAGE_MARGIN, PAGE_HEIGHT - 8, { align: 'right' });
}

function stamp(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
