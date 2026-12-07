export interface StudentQuestionDetail {
  no: number;
  trackLabel: string;
  pdfNumber: number;
  topic: string;
  studentAnswer: string;
  correctAnswer: string;
  status: 'Benar' | 'Sebagian' | 'Salah' | 'Kosong';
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
  details: StudentQuestionDetail[];
}

const STORAGE_KEY = 'psas_matematika_x_history_v1';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename: string, rows: (string | number)[][]): void {
  const csvBody = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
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
  return `${mins}m ${secs}d`;
}

export function downloadStudentResultCSV(record: StudentResultRecord): void {
  const safeName = record.studentName
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '') || 'siswa';

  const rows: (string | number)[][] = [
    ['LAPORAN HASIL UJIAN MATEMATIKA KELAS X'],
    ['Nama Siswa', record.studentName],
    ['Paket Ujian', record.presetTitle],
    ['Tanggal & Waktu', record.dateFormatted],
    ['Skor Akhir (0-100)', record.score],
    ['Poin Diperoleh', `${record.earnedPoints} / ${record.totalQuestions}`],
    ['Status Kelulusan (KKM 78)', record.status],
    ['Pelanggaran Layar', `${record.violations} / 3`],
    ['Percobaan Ke', record.attemptCount],
    ['Durasi Pengerjaan', formatDuration(record.durationUsedSec)],
    [],
    ['No Soal', 'Sumber Kurikulum', 'No PDF', 'Topik', 'Jawaban Siswa', 'Kunci Benar', 'Status'],
    ...record.details.map((d) => [
      d.no,
      d.trackLabel,
      d.pdfNumber,
      d.topic,
      d.studentAnswer,
      d.correctAnswer,
      d.status,
    ]),
  ];

  triggerCsvDownload(`hasil-ujian-${safeName}.csv`, rows);
}

export function downloadAllStudentsCSV(records: StudentResultRecord[]): void {
  const rows: (string | number)[][] = [
    [
      'No',
      'Tanggal & Waktu',
      'Nama Siswa',
      'Paket Ujian',
      'Skor (0-100)',
      'Poin',
      'Total Soal',
      'Status (KKM 78)',
      'Pelanggaran',
      'Percobaan Ke',
      'Durasi',
    ],
    ...records.map((r, idx) => [
      idx + 1,
      r.dateFormatted,
      r.studentName,
      r.presetTitle,
      r.score,
      r.earnedPoints,
      r.totalQuestions,
      r.status,
      `${r.violations}/3`,
      r.attemptCount,
      formatDuration(r.durationUsedSec),
    ]),
  ];

  const todaySlug = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(`rekap-nilai-siswa-${todaySlug}.csv`, rows);
}
