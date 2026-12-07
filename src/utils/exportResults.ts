export interface StudentQuestionDetail {
  no: number;
  trackLabel: string;
  pdfNumber: number;
  topic: string;
  prompt: string;
  studentAnswer: string;
  correctAnswer: string;
  status: 'Benar' | 'Sebagian' | 'Salah' | 'Kosong';
  pointEarned?: number;
  teacherCorrected?: boolean;
}

export interface StudentResultRecord {
  id: string;
  timestampIso: string;
  dateFormatted: string;
  studentName: string;
  presetTitle: string;
  score: number;
  earnedPoints: number;
  totalQuestions: number;
  status: 'LULUS' | 'BELUM LULUS' | 'DISKUALIFIKASI';
  violations: number;
  attemptCount: number;
  durationUsedSec: number;
  teacherEdited?: boolean;
  details: StudentQuestionDetail[];
}

const STORAGE_KEY = 'psas_matematika_x_history_v1';

function escapeHtml(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerHtmlDownload(filename: string, htmlContent: string): void {
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function loadResultHistory(): StudentResultRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveResultToHistory(record: StudentResultRecord): StudentResultRecord[] {
  const existing = loadResultHistory();
  const updated = [record, ...existing].slice(0, 200);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function updateRecordInHistory(updatedRecord: StudentResultRecord): StudentResultRecord[] {
  const existing = loadResultHistory();
  const idx = existing.findIndex((r) => r.id === updatedRecord.id);
  const next =
    idx >= 0
      ? existing.map((r) => (r.id === updatedRecord.id ? updatedRecord : r))
      : [updatedRecord, ...existing].slice(0, 200);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearResultHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins} menit ${secs} detik`;
}

export function downloadStudentResultHTML(record: StudentResultRecord): void {
  const safeName =
    record.studentName
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '') || 'siswa';

  const benarCount = record.details.filter((d) => d.status === 'Benar').length;
  const sebagianCount = record.details.filter((d) => d.status === 'Sebagian').length;
  const salahCount = record.details.filter((d) => d.status === 'Salah').length;
  const kosongCount = record.details.filter((d) => d.status === 'Kosong').length;

  const statusBadgeColor =
    record.status === 'LULUS'
      ? '#047857;background:#D1FAE5;border-color:#6EE7B7'
      : record.status === 'DISKUALIFIKASI'
      ? '#BE123C;background:#FFE4E6;border-color:#FDA4AF'
      : '#B45309;background:#FEF3C7;border-color:#FCD34D';

  const rowsHtml = record.details
    .map((d) => {
      const rowColor =
        d.status === 'Benar'
          ? '#047857;background:#ECFDF5'
          : d.status === 'Sebagian'
          ? '#B45309;background:#FFFBEB'
          : '#BE123C;background:#FFF1F2';
      return `
        <tr>
          <td style="text-align:center;font-weight:700;">${d.no}</td>
          <td>${escapeHtml(d.trackLabel)} #${d.pdfNumber}<br><small style="color:#64748B;">${escapeHtml(d.topic)}</small></td>
          <td>${escapeHtml(d.prompt || '-')}</td>
          <td>${escapeHtml(d.studentAnswer)}</td>
          <td style="color:#065F46;font-weight:600;">${escapeHtml(d.correctAnswer)}</td>
          <td style="text-align:center;"><span style="display:inline-block;padding:4px 10px;border-radius:10px;font-weight:700;font-size:12px;color:${rowColor};">${escapeHtml(d.status)}</span></td>
        </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hasil Ujian Matematika - ${escapeHtml(record.studentName)}</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; background:#EEF6FC; color:#0B2545; margin:0; padding:24px 16px; }
    .wrap { max-width:960px; margin:0 auto; background:#FFFFFF; border:2px solid #BAE6FD; border-radius:24px; padding:28px; box-shadow:0 12px 30px -16px rgba(3,105,161,0.2); }
    h1 { margin:0 0 6px; font-size:24px; color:#0B2545; }
    .meta { color:#4B6B8A; font-size:14px; margin-bottom:20px; }
    .summary { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:12px; margin-bottom:24px; }
    .box { background:#F0F7FF; border:1.5px solid #BAE6FD; border-radius:16px; padding:14px; }
    .box small { display:block; color:#0369A1; font-size:12px; margin-bottom:4px; font-weight:600; }
    .box strong { font-size:18px; color:#0B2545; }
    table { width:100%; border-collapse:collapse; font-size:13.5px; margin-top:12px; }
    th, td { border:1px solid #CBE4FA; padding:10px 10px; text-align:left; vertical-align:top; }
    th { background:#E0F2FE; font-size:12px; text-transform:uppercase; color:#075985; }
    .print-btn { margin-top:18px; padding:10px 18px; border-radius:12px; border:0; background:#0284C7; color:#FFFFFF; font-weight:700; cursor:pointer; }
    @media print { .print-btn { display:none; } body { background:#FFF; padding:0; } .wrap { border:0; box-shadow:none; padding:0; } }
  </style>
</head>
<body>
  <div class="wrap">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
      <div>
        <h1>Laporan Hasil Ujian Matematika Kelas X</h1>
        <div class="meta">${escapeHtml(record.presetTitle)} · ${escapeHtml(record.dateFormatted)}</div>
      </div>
      <div style="padding:8px 16px;border-radius:14px;border:2px solid;font-weight:800;color:${statusBadgeColor};">
        ${escapeHtml(record.status)} (KKM 78)
      </div>
    </div>

    <div class="summary">
      <div class="box"><small>Nama Siswa</small><strong>${escapeHtml(record.studentName)}</strong></div>
      <div class="box"><small>Skor Akhir</small><strong>${record.score} / 100</strong></div>
      <div class="box"><small>Poin Benar</small><strong>${record.earnedPoints} / ${record.totalQuestions}</strong></div>
      <div class="box"><small>Rincian Soal</small><strong>${benarCount} Benar${sebagianCount ? ` · ${sebagianCount} Sebagian` : ''} · ${salahCount} Salah · ${kosongCount} Kosong</strong></div>
      <div class="box"><small>Pelanggaran Layar</small><strong>${record.violations} / 3</strong></div>
      <div class="box"><small>Durasi Pengerjaan</small><strong>${escapeHtml(formatDuration(record.durationUsedSec))}</strong></div>
    </div>

    <h2 style="font-size:18px;margin:0 0 8px;">Rincian Jawaban Per Soal</h2>
    <table>
      <thead>
        <tr>
          <th style="width:45px;text-align:center;">No</th>
          <th style="width:160px;">Kurikulum &amp; Topik</th>
          <th>Pertanyaan</th>
          <th style="width:170px;">Jawaban Siswa</th>
          <th style="width:170px;">Kunci Benar</th>
          <th style="width:95px;text-align:center;">Status</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF Halaman Ini</button>
  </div>
</body>
</html>`;

  triggerHtmlDownload(`hasil-ujian-${safeName}.html`, html);
}

export function downloadAllStudentsHTML(records: StudentResultRecord[]): void {
  const rowsHtml = records
    .map(
      (r, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${escapeHtml(r.studentName)}</strong></td>
        <td>${escapeHtml(r.presetTitle)}</td>
        <td style="text-align:center;font-weight:700;">${r.score} / 100</td>
        <td style="text-align:center;">${r.earnedPoints} / ${r.totalQuestions}</td>
        <td style="text-align:center;font-weight:700;color:${
          r.status === 'LULUS' ? '#047857' : r.status === 'DISKUALIFIKASI' ? '#BE123C' : '#B45309'
        };">${escapeHtml(r.status)}</td>
        <td style="text-align:center;">${r.violations}/3</td>
        <td>${escapeHtml(formatDuration(r.durationUsedSec))}</td>
        <td>${escapeHtml(r.dateFormatted)}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Rekap Hasil Semua Siswa - Ujian Matematika Kelas X</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; background:#EEF6FC; color:#0B2545; margin:0; padding:24px 16px; }
    .wrap { max-width:1040px; margin:0 auto; background:#FFFFFF; border:2px solid #BAE6FD; border-radius:24px; padding:28px; box-shadow:0 12px 30px -16px rgba(3,105,161,0.2); }
    h1 { margin:0 0 6px; font-size:24px; color:#0B2545; }
    table { width:100%; border-collapse:collapse; font-size:13.5px; margin-top:16px; }
    th, td { border:1px solid #CBE4FA; padding:10px; text-align:left; }
    th { background:#E0F2FE; font-size:12px; text-transform:uppercase; color:#075985; }
    .print-btn { margin-top:18px; padding:10px 18px; border-radius:12px; border:0; background:#0284C7; color:#FFFFFF; font-weight:700; cursor:pointer; }
    @media print { .print-btn { display:none; } body { background:#FFF; padding:0; } .wrap { border:0; box-shadow:none; padding:0; } }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Rekap Hasil Ujian Matematika Kelas X (${records.length} Siswa)</h1>
    <div style="color:#64748B;font-size:14px;">Dicetak pada ${escapeHtml(
      new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(new Date())
    )}</div>
    <table>
      <thead>
        <tr>
          <th style="width:40px;text-align:center;">No</th>
          <th>Nama Siswa</th>
          <th>Paket Ujian</th>
          <th style="text-align:center;">Skor</th>
          <th style="text-align:center;">Poin</th>
          <th style="text-align:center;">Status (KKM 78)</th>
          <th style="text-align:center;">Pelanggaran</th>
          <th>Durasi</th>
          <th>Tanggal</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF Rekap Ini</button>
  </div>
</body>
</html>`;

  const todaySlug = new Date().toISOString().slice(0, 10);
  triggerHtmlDownload(`rekap-hasil-siswa-${todaySlug}.html`, html);
}
