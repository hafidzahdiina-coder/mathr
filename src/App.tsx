import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Maximize2,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  ALL_PDF_QUESTIONS,
  EXAM_PRESETS,
  ExamPresetId,
  getQuestionsForPreset,
  PresetCategory,
  QuestionItem,
  shuffleArray,
} from './data/questions';
import { MathText } from './components/MathText';
import { MathGraph } from './components/MathGraph';
import { Mascot, MascotMood } from './components/Mascot';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { soundFX } from './utils/sound';
import {
  clearResultHistory,
  downloadAllStudentsHTML,
  downloadStudentResultHTML,
  formatDuration,
  loadResultHistory,
  saveResultToHistory,
  StudentQuestionDetail,
  StudentResultRecord,
} from './utils/exportResults';

type Phase = 'welcome' | 'exam' | 'result' | 'disqualified';

interface ActiveQuestion extends QuestionItem {
  shuffledOptions: QuestionItem['options'];
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];
const KKM = 78;
const MAX_VIOLATIONS = 3;

const TRACK_LABELS: Record<QuestionItem['track'], string> = {
  akademik: 'Kelas X Akademik',
  cambridge: 'Kelas X Cambridge',
  timur_tengah: 'Kelas X Timur Tengah',
};

function prepareQuestions(presetId: ExamPresetId, shouldShuffle: boolean): ActiveQuestion[] {
  const base = getQuestionsForPreset(presetId);

  const ordered = shouldShuffle ? shuffleArray(base) : base;

  return ordered.map((q) => ({
    ...q,
    shuffledOptions: shouldShuffle && q.type !== 'benar_salah' ? shuffleArray(q.options) : [...q.options],
  }));
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('welcome');
  const [studentName, setStudentName] = useState('');
  const [nameError, setNameError] = useState('');
  const [presetTab, setPresetTab] = useState<PresetCategory>('ujian_psas');
  const [selectedPreset, setSelectedPreset] = useState<ExamPresetId>('gabungan_15');
  const [questions, setQuestions] = useState<ActiveQuestion[]>(() =>
    prepareQuestions('gabungan_15', false)
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const [violations, setViolations] = useState(0);
  const [warningReason, setWarningReason] = useState('');
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [limitHint, setLimitHint] = useState('');
  const [muted, setMuted] = useState(false);
  const [attemptCount, setAttemptCount] = useState(1);
  const [resultHistory, setResultHistory] = useState<StudentResultRecord[]>(() =>
    loadResultHistory()
  );
  const [latestRecord, setLatestRecord] = useState<StudentResultRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<StudentResultRecord | null>(null);

  const lastViolationAtRef = useRef(0);
  const graceUntilRef = useRef(0);
  const wasFullscreenRef = useRef(false);
  const savedAttemptRef = useRef(false);

  const activePresetObj = useMemo(
    () => EXAM_PRESETS.find((p) => p.id === selectedPreset) ?? EXAM_PRESETS[0],
    [selectedPreset]
  );

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFX.muted = next;
  };

  const enterFullscreen = useCallback(async () => {
    graceUntilRef.current = Date.now() + 900;
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        wasFullscreenRef.current = true;
      }
    } catch {
      // Fallback safely when embedded iframe restricts fullscreen
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
    wasFullscreenRef.current = false;
  }, []);

  const computeScore = useCallback(() => {
    let earned = 0;
    questions.forEach((q) => {
      const picked = answers[q.uid] ?? [];
      if (q.type === 'pg_kompleks') {
        const hasWrong = picked.some((id) => !q.correctOptionIds.includes(id));
        if (!hasWrong && picked.length > 0) {
          const correctHits = picked.filter((id) => q.correctOptionIds.includes(id)).length;
          earned += correctHits / q.correctOptionIds.length;
        }
      } else {
        if (picked.length === 1 && picked[0] === q.correctOptionIds[0]) {
          earned += 1;
        }
      }
    });
    const pct = questions.length > 0 ? Math.round((earned / questions.length) * 100) : 0;
    return {
      score: pct,
      earnedPoints: Number(earned.toFixed(2)),
    };
  }, [answers, questions]);

  const finishExam = useCallback(() => {
    exitFullscreen();
    setShowWarningModal(false);
    setPhase('result');
  }, [exitFullscreen]);

  const buildCurrentRecord = useCallback(
    (statusOverride?: 'DISKUALIFIKASI', finalViolations?: number): StudentResultRecord => {
      const { score: finalScore, earnedPoints: finalEarned } = computeScore();
      const totalSeconds = questions.length * 2 * 60;
      const usedSec = Math.max(0, totalSeconds - secondsLeft);
      const now = new Date();
      const dateStr = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(now);

      const details: StudentQuestionDetail[] = questions.map((q, idx) => {
        const picked = answers[q.uid] ?? [];
        const pickedText =
          picked.length === 0
            ? '(Kosong)'
            : picked.map((id) => q.options.find((o) => o.id === id)?.text ?? id).join(' | ');
        const correctText = q.correctOptionIds
          .map((id) => q.options.find((o) => o.id === id)?.text ?? id)
          .join(' | ');

        let status: StudentQuestionDetail['status'] = 'Salah';
        if (picked.length === 0) {
          status = 'Kosong';
        } else if (q.type === 'pg_kompleks') {
          const hasWrong = picked.some((id) => !q.correctOptionIds.includes(id));
          if (!hasWrong) {
            status = picked.length === q.correctOptionIds.length ? 'Benar' : 'Sebagian';
          }
        } else if (picked[0] === q.correctOptionIds[0]) {
          status = 'Benar';
        }

        return {
          no: idx + 1,
          trackLabel: TRACK_LABELS[q.track],
          pdfNumber: q.pdfNumber,
          topic: q.topic,
          prompt: q.prompt,
          studentAnswer: pickedText,
          correctAnswer: correctText,
          status,
        };
      });

      const computedStatus: StudentResultRecord['status'] =
        statusOverride ?? (finalScore >= KKM ? 'LULUS' : 'BELUM LULUS');

      return {
        id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
        timestampIso: now.toISOString(),
        dateFormatted: dateStr,
        studentName: studentName.trim(),
        presetTitle: activePresetObj.title,
        score: statusOverride ? 0 : finalScore,
        earnedPoints: statusOverride ? 0 : finalEarned,
        totalQuestions: questions.length,
        status: computedStatus,
        violations: finalViolations ?? violations,
        attemptCount,
        durationUsedSec: usedSec,
        details,
      };
    },
    [
      computeScore,
      questions,
      secondsLeft,
      answers,
      studentName,
      activePresetObj.title,
      violations,
      attemptCount,
    ]
  );

  // Play outcome audio & persist result once when entering result/disqualified phase
  useEffect(() => {
    if (phase === 'result') {
      const { score: finalScore } = computeScore();
      if (finalScore >= KKM) {
        soundFX.playVictoryFanfare();
      } else {
        soundFX.playSadTrombone();
      }
      if (!savedAttemptRef.current) {
        savedAttemptRef.current = true;
        const rec = buildCurrentRecord();
        setLatestRecord(rec);
        setResultHistory(saveResultToHistory(rec));
      }
    } else if (phase === 'disqualified') {
      soundFX.playSadTrombone();
      if (!savedAttemptRef.current) {
        savedAttemptRef.current = true;
        const rec = buildCurrentRecord('DISKUALIFIKASI', Math.max(violations, MAX_VIOLATIONS + 1));
        setLatestRecord(rec);
        setResultHistory(saveResultToHistory(rec));
      }
    }
  }, [phase, computeScore, buildCurrentRecord, violations]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'exam') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          finishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, finishExam]);

  // Anti-cheat listeners
  const triggerViolation = useCallback(
    (reason: string) => {
      if (phase !== 'exam') return;
      const now = Date.now();
      if (now < graceUntilRef.current) return;
      if (now - lastViolationAtRef.current < 1300) return;

      lastViolationAtRef.current = now;
      setViolations((prev) => {
        const next = prev + 1;
        if (next > MAX_VIOLATIONS) {
          exitFullscreen();
          setShowWarningModal(false);
          setPhase('disqualified');
        } else {
          soundFX.playSiren();
          setWarningReason(reason);
          setShowWarningModal(true);
        }
        return next;
      });
    },
    [phase, exitFullscreen]
  );

  useEffect(() => {
    if (phase !== 'exam') return;

    const onVisibility = () => {
      if (document.hidden) {
        triggerViolation('Ketahuan pindah tab atau sembunyi di aplikasi lain!');
      }
    };

    const onBlur = () => {
      triggerViolation('Layar ujian kehilangan fokus — jangan lirik catatan ya!');
    };

    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        wasFullscreenRef.current = true;
      } else if (wasFullscreenRef.current) {
        triggerViolation('Kamu keluar dari mode Layar Penuh (Fullscreen)!');
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      triggerViolation('Klik kanan dilarang keras selama ujian berlangsung!');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isForbiddenCombo =
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'u', 's', 'p'].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key));

      if (isForbiddenCombo) {
        e.preventDefault();
        triggerViolation(`Tombol terlarang (${e.key.toUpperCase()}) terdeteksi oleh Radar Anti-Nyontek!`);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, triggerViolation]);

  const startNewExam = async (shuffleOnStart: boolean) => {
    const trimmed = studentName.trim();
    if (!trimmed) {
      setNameError('Isi nama lengkapmu dulu ya biar sertifikatnya gak kosong melompong!');
      return;
    }
    setNameError('');
    const prepared = prepareQuestions(selectedPreset, shuffleOnStart);
    setQuestions(prepared);
    setCurrentIndex(0);
    setAnswers({});
    setViolations(0);
    setShowWarningModal(false);
    setViewingRecord(null);
    setLimitHint('');
    setSecondsLeft(prepared.length * 2 * 60);
    wasFullscreenRef.current = false;
    savedAttemptRef.current = false;
    setLatestRecord(null);
    soundFX.playPop();
    await enterFullscreen();
    setPhase('exam');
  };

  const handleRetryShuffled = async () => {
    setAttemptCount((c) => c + 1);
    await startNewExam(true);
  };

  const handleSelectOption = (q: ActiveQuestion, optionId: string) => {
    setLimitHint('');
    soundFX.playTing();
    setAnswers((prev) => {
      const current = prev[q.uid] ?? [];
      if (q.type === 'pg_kompleks') {
        if (current.includes(optionId)) {
          return { ...prev, [q.uid]: current.filter((x) => x !== optionId) };
        }
        if (current.length >= q.selectCount) {
          setLimitHint(
            `Eits, soal ini cukup pilih ${q.selectCount} jawaban aja! Hapus salah satu dulu kalau mau ganti.`
          );
          return prev;
        }
        return { ...prev, [q.uid]: [...current, optionId] };
      }
      return { ...prev, [q.uid]: [optionId] };
    });
  };

  const currentQuestion = questions[currentIndex];
  const answeredCount = useMemo(
    () =>
      questions.filter((q) => {
        const ans = answers[q.uid] ?? [];
        return ans.length > 0;
      }).length,
    [questions, answers]
  );

  const { score, earnedPoints } = useMemo(() => computeScore(), [computeScore]);
  const passed = score >= KKM;

  const formattedDate = useMemo(() => {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  }, []);

  const examMascotMood: MascotMood = showWarningModal
    ? 'panic'
    : answeredCount === questions.length
    ? 'excited'
    : 'happy';

  const examMascotCaption = showWarningModal
    ? 'Lho kok keluar?! Balik ke layar penuh sekarang!'
    : currentQuestion?.type === 'pg_kompleks'
    ? `Awas jebakan! Pilih tepat ${currentQuestion.selectCount} jawaban benar ya!`
    : answeredCount === questions.length
    ? 'Mantap jiwa! Semua soal udah keisi, tinggal cek ulang & kumpulkan!'
    : 'Pelan-pelan tapi pasti, hitung yang teliti ya!';

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-slate-800 flex flex-col">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur border-b-2 border-amber-200 px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl select-none" aria-hidden="true">🧮</span>
            <span className="font-display font-bold text-lg sm:text-xl text-slate-900 whitespace-nowrap truncate">
              Ujian Matematika Seru X
            </span>
          </div>

          {phase === 'exam' ? (
            <div className="flex items-center gap-3 sm:gap-5 shrink-0">
              <div
                className={`flex items-center gap-1.5 font-mono-num font-semibold text-sm sm:text-base px-3 py-1.5 rounded-xl border-2 ${
                  secondsLeft <= 180
                    ? 'bg-rose-100 border-rose-300 text-rose-700'
                    : 'bg-sky-100 border-sky-300 text-sky-800'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-100 border-2 border-amber-300 text-amber-900 font-mono-num">
                <ShieldAlert className="w-4 h-4 text-amber-700" />
                <span>Pelanggaran: {violations}/{MAX_VIOLATIONS}</span>
              </div>

              <button
                type="button"
                onClick={toggleMute}
                className="bouncy-btn p-2 rounded-xl bg-pink-100 border-2 border-pink-200 text-pink-700 cursor-pointer"
                aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
                title={muted ? 'Nyalakan suara' : 'Matikan suara'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="/ujian-matematika-kelas10.html"
                download="ujian-matematika-kelas10.html"
                className="bouncy-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-100 border-2 border-emerald-300 text-emerald-900 text-xs sm:text-sm font-bold whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Unduh 1-File HTML</span>
              </a>
              <button
                type="button"
                onClick={toggleMute}
                className="bouncy-btn p-2 rounded-xl bg-pink-100 border-2 border-pink-200 text-pink-700 cursor-pointer"
                aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
                title={muted ? 'Nyalakan suara' : 'Matikan suara'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-6 py-6 sm:py-8">
        <div className="max-w-5xl mx-auto">
          {/* ==================== PHASE 1: WELCOME ==================== */}
          {phase === 'welcome' && (
            <div className="animate-pop space-y-8">
              <div className="bg-gradient-to-br from-amber-50 via-sky-50 to-pink-50 border-3 border-amber-200 rounded-3xl p-6 sm:p-8 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-center">
                  <div className="space-y-3">
                    <div className="text-xs sm:text-sm font-bold text-sky-700">
                      PSAS Matematika Kelas 10 · Akademik · Cambridge · Timur Tengah
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight">
                      Ayo Taklukkan Ujian Matematika Tanpa Ngantuk!
                    </h1>
                    <p className="text-slate-600 text-sm sm:text-base max-w-2xl leading-relaxed">
                      Sudah siap adu ketangkasan sama eksponen, logaritma, bentuk akar, dan pertidaksamaan?
                      Target KKM-nya <strong className="text-emerald-700">78</strong> ya! Kucing Mochi bakal nemenin kamu dari awal sampai dapet sertifikat kece.
                    </p>
                  </div>
                  <div className="flex justify-center">
                    <Mascot
                      mood="excited"
                      size="lg"
                      caption="Jangan coba-coba lirik tab sebelah, aku awasin lho! 👀"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Form & Track Selection */}
                <div className="lg:col-span-7 bg-white border-2 border-slate-200 rounded-3xl p-6 space-y-6">
                  <div>
                    <label
                      htmlFor="student-name"
                      className="block font-display font-bold text-base text-slate-900 mb-2"
                    >
                      1. Siapa Nama Kece Kamu?
                    </label>
                    <input
                      id="student-name"
                      type="text"
                      value={studentName}
                      onChange={(e) => {
                        setStudentName(e.target.value);
                        if (nameError) setNameError('');
                      }}
                      placeholder="Contoh: Ahmad Al-Fatih / Zahra Cambridge"
                      className="w-full px-4 py-3 rounded-2xl border-2 border-sky-200 bg-sky-50/40 focus:bg-white focus:border-sky-400 focus:outline-none text-slate-900 font-medium transition-colors"
                    />
                    {nameError && (
                      <p className="mt-2 text-xs font-bold text-rose-600">{nameError}</p>
                    )}
                  </div>

                  <div>
                    <div className="font-display font-bold text-base text-slate-900 mb-2.5">
                      2. Pilih Mode &amp; Tipe Soal Kelas 10
                    </div>

                    {/* Separated Tabs: Ujian PSAS vs Latihan Per Materi */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl border-2 border-slate-200 mb-3">
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playPop();
                          setPresetTab('ujian_psas');
                          const firstPsas = EXAM_PRESETS.find((p) => p.category === 'ujian_psas');
                          if (firstPsas) setSelectedPreset(firstPsas.id);
                        }}
                        className={`py-2.5 px-3 rounded-xl font-display font-bold text-sm transition-all cursor-pointer ${
                          presetTab === 'ujian_psas'
                            ? 'bg-white text-slate-900 shadow-xs border-2 border-amber-300'
                            : 'text-slate-600 hover:text-slate-900 border-2 border-transparent'
                        }`}
                      >
                        📝 Ujian PSAS (Kurikulum)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playPop();
                          setPresetTab('latihan_materi');
                          const firstMateri = EXAM_PRESETS.find(
                            (p) => p.category === 'latihan_materi'
                          );
                          if (firstMateri) setSelectedPreset(firstMateri.id);
                        }}
                        className={`py-2.5 px-3 rounded-xl font-display font-bold text-sm transition-all cursor-pointer ${
                          presetTab === 'latihan_materi'
                            ? 'bg-white text-emerald-900 shadow-xs border-2 border-emerald-300'
                            : 'text-slate-600 hover:text-slate-900 border-2 border-transparent'
                        }`}
                      >
                        📚 Tugas Tambahan Per Materi
                      </button>
                    </div>

                    {presetTab === 'latihan_materi' && (
                      <div className="mb-3 px-4 py-3 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-xs sm:text-sm text-emerald-950 leading-relaxed">
                        <strong>Mode Pelengkap Nilai Tugas:</strong> Pilih materi yang masih kurang nilainya di bawah ini. Tiap materi berisi <strong>10 soal latihan terfokus</strong> (PG, PG Kompleks &amp; Benar/Salah) dengan KKM 78!
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {EXAM_PRESETS.filter((p) => p.category === presetTab).map((preset) => {
                        const active = selectedPreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              soundFX.playPop();
                              setSelectedPreset(preset.id);
                            }}
                            className={`w-full text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start justify-between gap-3 ${
                              active
                                ? `${preset.accentBg} ${preset.accentBorder} shadow-xs scale-[1.01]`
                                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div>
                              <div className="font-bold text-slate-900 text-sm sm:text-base">
                                {preset.title}
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5">{preset.subtitle}</div>
                            </div>
                            <span className="text-xs font-mono-num font-bold text-slate-700 whitespace-nowrap shrink-0 mt-0.5">
                              {preset.badgeText}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startNewExam(false)}
                    className="bouncy-btn w-full py-4 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-900 font-display font-bold text-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Maximize2 className="w-5 h-5" />
                    <span>
                      {presetTab === 'latihan_materi'
                        ? 'Mulai Tugas Tambahan (Layar Penuh!)'
                        : 'Mulai Ujian (Gas Pol Layar Penuh!)'}
                    </span>
                  </button>
                </div>

                {/* Rules & Info Panel */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-pink-50 border-2 border-pink-200 rounded-3xl p-5 space-y-3">
                    <h2 className="font-display font-bold text-lg text-rose-900 flex items-center gap-2">
                      <ShieldAlert className="w-5 h-5 text-rose-600" />
                      <span>Aturan Main Anti-Nyontek</span>
                    </h2>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li>• Begitu mulai, layar otomatis masuk mode <strong>Fullscreen</strong>.</li>
                      <li>• Dilarang pindah tab, buka app lain, klik kanan, atau tekan Ctrl+C / Ctrl+V / F12.</li>
                      <li>• Maksimal pelanggaran cuma <strong>3 kali</strong>. Pelanggaran ke-4 langsung auto <strong>DISKUALIFIKASI! 🚓</strong></li>
                      <li>• Kalau nilai masih di bawah <strong>KKM 78</strong>, urutan soal & pilihan A-E bakal diacak ulang biar nggak modal hafalan!</li>
                    </ul>
                  </div>

                  <div className="bg-emerald-50 border-2 border-emerald-200 rounded-3xl p-5 space-y-2">
                    <h2 className="font-display font-bold text-lg text-emerald-900 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-emerald-600" />
                      <span>Isi Bank Soal &amp; Tugas Tambahan</span>
                    </h2>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      Tersedia <strong>{ALL_PDF_QUESTIONS.length} soal PSAS</strong> (Akademik, Cambridge, Timur Tengah) serta <strong>6 paket latihan terpisah per materi</strong> untuk melengkapi nilai tugas siswa yang masih kurang!
                    </p>
                  </div>
                </div>
              </div>

              {resultHistory.length > 0 && (
                <div className="bg-white border-2 border-sky-200 rounded-3xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
                        <FileText className="w-5 h-5 text-sky-600" />
                        <span>Rekap Hasil Siswa ({resultHistory.length} Catatan)</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Hasil lengkap tersimpan otomatis di halaman ini dan bisa diunduh dalam bentuk halaman web (.HTML) atau dicetak PDF.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playPop();
                          downloadAllStudentsHTML(resultHistory);
                        }}
                        className="bouncy-btn px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 border-b-3 border-emerald-600 text-slate-950 font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Unduh Rekap 1 Halaman (.HTML)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          clearResultHistory();
                          setResultHistory([]);
                        }}
                        className="bouncy-btn p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-700 cursor-pointer"
                        title="Hapus semua riwayat nilai"
                        aria-label="Hapus semua riwayat nilai"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="border-b-2 border-slate-100 text-xs text-slate-500">
                          <th className="py-2 pr-3">Siswa</th>
                          <th className="py-2 pr-3">Paket</th>
                          <th className="py-2 pr-3">Skor</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 pr-3">Tanggal</th>
                          <th className="py-2 text-right">Halaman Hasil</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {resultHistory.slice(0, 10).map((rec) => (
                          <tr key={rec.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 pr-3 font-bold text-slate-900">{rec.studentName}</td>
                            <td className="py-2.5 pr-3 text-xs text-slate-600">{rec.presetTitle}</td>
                            <td className="py-2.5 pr-3 font-mono-num font-bold text-slate-900">
                              {rec.score}/100
                            </td>
                            <td className="py-2.5 pr-3 text-xs font-bold">
                              <span
                                className={
                                  rec.status === 'LULUS'
                                    ? 'text-emerald-700'
                                    : rec.status === 'DISKUALIFIKASI'
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                                }
                              >
                                {rec.status}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-xs text-slate-500 whitespace-nowrap">
                              {rec.dateFormatted}
                            </td>
                            <td className="py-2.5 text-right space-x-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  soundFX.playPop();
                                  setViewingRecord(rec);
                                  setPhase('result');
                                }}
                                className="text-xs font-bold text-sky-700 hover:underline cursor-pointer"
                              >
                                Buka Hasil
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadStudentResultHTML(rec)}
                                className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                              >
                                Unduh HTML
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== PHASE 2: EXAM ==================== */}
          {phase === 'exam' && currentQuestion && (
            <div className="animate-pop grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Question Stage */}
              <div className="lg:col-span-8 bg-white border-2 border-sky-200 rounded-3xl p-5 sm:p-7 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-slate-100">
                  <div className="text-xs sm:text-sm font-bold text-slate-500">
                    <span>Soal {currentIndex + 1} dari {questions.length}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="text-sky-700">{TRACK_LABELS[currentQuestion.track]}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="text-pink-600">{currentQuestion.topic}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-600">
                    {currentQuestion.type === 'pg_kompleks'
                      ? `Pilihan Ganda Kompleks (${(answers[currentQuestion.uid] ?? []).length}/${currentQuestion.selectCount})`
                      : currentQuestion.type === 'benar_salah'
                      ? 'Benar / Salah'
                      : 'Pilihan Ganda'}
                  </div>
                </div>

                {/* Question Prompt */}
                <div className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed select-none">
                  <MathText text={currentQuestion.prompt} />
                </div>

                {/* Optional SVG Graph */}
                {currentQuestion.graph && (
                  <div className="py-1">
                    <MathGraph spec={currentQuestion.graph} />
                  </div>
                )}

                {limitHint && (
                  <div className="bg-amber-100 border-2 border-amber-300 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-900">
                    {limitHint}
                  </div>
                )}

                {/* Answer Options */}
                <div className="space-y-3">
                  {currentQuestion.shuffledOptions.map((opt, idx) => {
                    const selectedIds = answers[currentQuestion.uid] ?? [];
                    const isSelected = selectedIds.includes(opt.id);
                    const letter = OPTION_LETTERS[idx] ?? opt.id;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectOption(currentQuestion, opt.id)}
                        className={`bouncy-btn w-full text-left p-4 rounded-2xl border-2 flex items-center gap-3.5 cursor-pointer select-none ${
                          isSelected
                            ? 'bg-sky-100 border-sky-400 text-slate-900 shadow-xs'
                            : 'bg-slate-50 hover:bg-amber-50/70 border-slate-200 text-slate-800'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-xl font-display font-bold text-sm flex items-center justify-center shrink-0 border-2 ${
                            isSelected
                              ? 'bg-sky-500 border-sky-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="text-sm sm:text-base font-medium flex-1">
                          <MathText text={opt.text} />
                        </span>
                        {currentQuestion.type === 'pg_kompleks' && (
                          <span
                            className={`w-5 h-5 rounded-md border-2 flex items-center justify-center text-xs font-bold shrink-0 ${
                              isSelected
                                ? 'bg-sky-500 border-sky-600 text-white'
                                : 'bg-white border-slate-300'
                            }`}
                          >
                            {isSelected ? '✓' : ''}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Prev / Next Navigation */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t-2 border-slate-100">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => {
                      soundFX.playPop();
                      setLimitHint('');
                      setCurrentIndex((i) => Math.max(0, i - 1));
                    }}
                    className="bouncy-btn px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Sebelumnya</span>
                  </button>

                  {currentIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playPop();
                        setLimitHint('');
                        setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                      }}
                      className="bouncy-btn px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 border-b-3 border-sky-600 text-slate-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Lanjut Soal Berikutnya</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={finishExam}
                      className="bouncy-btn px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 border-b-3 border-emerald-600 text-slate-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Kumpulkan Ujian!</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Sidebar: Mascot + Question Grid */}
              <div className="lg:col-span-4 space-y-5">
                <div className="bg-amber-50 border-2 border-amber-200 rounded-3xl p-5 flex flex-col items-center">
                  <Mascot mood={examMascotMood} size="md" caption={examMascotCaption} />
                  <div className="mt-3 text-xs font-semibold text-slate-600 text-center">
                    Peserta: <span className="font-bold text-slate-900">{studentName}</span> · Percobaan ke-{attemptCount}
                  </div>
                </div>

                <div className="bg-white border-2 border-slate-200 rounded-3xl p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                    <span>Peta Nomor Soal</span>
                    <span className="font-mono-num">
                      {answeredCount}/{questions.length} Terisi
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2 max-h-60 overflow-y-auto pr-1">
                    {questions.map((q, idx) => {
                      const isCurrent = idx === currentIndex;
                      const isDone = (answers[q.uid] ?? []).length > 0;
                      return (
                        <button
                          key={q.uid}
                          type="button"
                          onClick={() => {
                            soundFX.playPop();
                            setLimitHint('');
                            setCurrentIndex(idx);
                          }}
                          className={`bouncy-btn h-10 rounded-xl font-mono-num font-bold text-sm border-2 cursor-pointer ${
                            isCurrent
                              ? 'bg-amber-300 border-amber-500 text-slate-900'
                              : isDone
                              ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={finishExam}
                    className="bouncy-btn w-full py-3 px-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 border-b-4 border-emerald-600 text-slate-950 font-display font-bold text-sm cursor-pointer"
                  >
                    Selesai & Hitung Nilai Sekarang
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== PHASE 3: RESULT (1 HALAMAN LENGKAP) ==================== */}
          {phase === 'result' && (() => {
            const activeRec = viewingRecord ?? latestRecord ?? buildCurrentRecord();
            const recScore = activeRec.score;
            const recPassed = recScore >= KKM && activeRec.status !== 'DISKUALIFIKASI';
            const benarCount = activeRec.details.filter((d) => d.status === 'Benar').length;
            const sebagianCount = activeRec.details.filter((d) => d.status === 'Sebagian').length;
            const salahCount = activeRec.details.filter((d) => d.status === 'Salah').length;
            const kosongCount = activeRec.details.filter((d) => d.status === 'Kosong').length;

            return (
              <div className="animate-pop space-y-6">
                <ConfettiCanvas active={recPassed && !viewingRecord} />

                {recPassed ? (
                  <div className="space-y-6">
                    <div className="no-print bg-gradient-to-br from-emerald-50 via-amber-50 to-sky-50 border-3 border-emerald-300 rounded-3xl p-6 sm:p-8 text-center space-y-4">
                      <div className="flex justify-center">
                        <Mascot
                          mood="party"
                          size="lg"
                          caption="Aseeeek! Kucing Mochi ikut joget dangdut!"
                        />
                      </div>
                      <h1 className="font-display text-3xl sm:text-4xl font-bold text-emerald-900">
                        GOKIL! Nilaimu {recScore}! Otakmu memang encer bagaikan air es! 🥳🎉
                      </h1>
                      <p className="text-slate-700 text-sm sm:text-base max-w-xl mx-auto">
                        Mantap betul, {activeRec.studentName}! Kamu berhasil menembus KKM {KKM} dengan skor{' '}
                        <strong className="font-mono-num">{recScore}/100</strong> ({activeRec.earnedPoints} dari{' '}
                        {activeRec.totalQuestions} poin penuh). Semua hasil &amp; pembahasan ada lengkap di satu halaman ini!
                      </p>
                    </div>

                    {/* Graduation Certificate Card */}
                    <div className="bg-white border-4 border-amber-300 rounded-3xl p-6 sm:p-10 shadow-sm relative overflow-hidden">
                      <div className="border-2 border-dashed border-sky-300 rounded-2xl p-6 sm:p-8 text-center space-y-5 bg-gradient-to-b from-amber-50/40 to-white">
                        <div className="flex justify-center">
                          <div className="w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center text-amber-600">
                            <Award className="w-9 h-9" />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-bold tracking-widest uppercase text-sky-700">
                            Sertifikat Kelulusan Resmi Anti-Nyontek
                          </div>
                          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                            Sertifikat Juara Matematika Kelas X
                          </h2>
                        </div>

                        <div className="py-2">
                          <div className="text-sm text-slate-500">Diberikan dengan penuh hormat kepada:</div>
                          <div className="font-display text-2xl sm:text-4xl font-bold text-pink-600 mt-1">
                            {activeRec.studentName}
                          </div>
                        </div>

                        <p className="text-sm sm:text-base text-slate-700 max-w-lg mx-auto">
                          Telah menaklukkan <strong>{activeRec.presetTitle}</strong> dengan penuh kejujuran
                          (pelanggaran: {activeRec.violations}/{MAX_VIOLATIONS}) dan meraih predikat{' '}
                          <strong>{recScore >= 90 ? 'Sangat Jenius (Cum Laude!)' : 'Lulus KKM Dengan Keren'}</strong>.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-lg mx-auto pt-3 border-t border-slate-200 text-sm">
                          <div>
                            <div className="text-xs text-slate-500">Skor Akhir</div>
                            <div className="font-display font-bold text-2xl text-emerald-700 font-mono-num">
                              {recScore} / 100
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-slate-500">Tanggal Ujian</div>
                            <div className="font-bold text-slate-800 mt-1">{activeRec.dateFormatted || formattedDate}</div>
                          </div>
                          <div>
                            <div className="text-xs text-slate-500">Pengesahan</div>
                            <div className="font-bold text-slate-800 mt-1">Kucing Mochi 🐾</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gradient-to-br from-rose-50 via-amber-50 to-sky-50 border-3 border-rose-200 rounded-3xl p-6 sm:p-10 text-center space-y-6">
                    <div className="flex justify-center">
                      <Mascot
                        mood="crying"
                        size="lg"
                        caption="Huaaa jangan sedih, Mochi temenin ngulang ya! 😿"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm font-bold text-rose-600 font-mono-num">
                        SKOR KAMU: {recScore} / 100 · TARGET KKM: {KKM} · STATUS: {activeRec.status}
                      </div>
                      <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900">
                        {activeRec.status === 'DISKUALIFIKASI'
                          ? 'DISKUALIFIKASI KARENA KEBANYAKAN JALAN-JALAN! 🚓'
                          : `Waduh, nilaimu ${recScore}. Kurang dikit lagi padahal KKM-nya 78! Yuk jangan nyerah, coba lagi sampai tembus! 😂`}
                      </h1>
                      <p className="text-slate-600 text-sm sm:text-base max-w-xl mx-auto">
                        Tenang {activeRec.studentName}, kegagalan itu cuma kemenangan yang ketunda sebentar!
                        Cek rincian jawabanmu langsung di bawah ini, lalu klik tombol ulang supaya soal &amp; opsi A-E diacak baru!
                      </p>
                    </div>

                    {!viewingRecord && (
                      <div className="no-print flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={handleRetryShuffled}
                          className="bouncy-btn px-7 py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-950 font-display font-bold text-lg flex items-center gap-2 cursor-pointer"
                        >
                          <RotateCcw className="w-5 h-5" />
                          <span>Kerjakan Ulang (Demi Harga Diri!)</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Action Bar */}
                <div className="no-print flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="bouncy-btn px-5 py-3 rounded-2xl bg-sky-400 hover:bg-sky-300 border-b-4 border-sky-600 text-slate-950 font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-5 h-5" />
                    <span>Cetak / Simpan PDF Halaman Ini</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playPop();
                      downloadStudentResultHTML(activeRec);
                    }}
                    className="bouncy-btn px-5 py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 border-b-4 border-emerald-600 text-slate-950 font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-5 h-5" />
                    <span>Unduh Halaman Hasil (.HTML)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewingRecord(null);
                      setPhase('welcome');
                    }}
                    className="bouncy-btn px-5 py-3 rounded-2xl bg-amber-300 hover:bg-amber-200 border-b-4 border-amber-500 text-slate-900 font-display font-bold text-sm sm:text-base cursor-pointer"
                  >
                    Kembali ke Beranda
                  </button>
                </div>

                {/* Ringkasan & Rincian Lengkap Langsung Dalam Satu Halaman */}
                <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-100 pb-4">
                    <div>
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900">
                        Laporan Lengkap Hasil Ujian — {activeRec.studentName}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                        {activeRec.presetTitle} · {activeRec.dateFormatted} · Percobaan ke-{activeRec.attemptCount}
                      </p>
                    </div>
                    <div
                      className={`px-4 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-bold ${
                        recPassed
                          ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                          : 'bg-rose-100 border-rose-300 text-rose-900'
                      }`}
                    >
                      {activeRec.status} (KKM {KKM})
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                      <div className="text-xs text-slate-500">Skor Akhir</div>
                      <div className="font-display font-bold text-2xl text-slate-900 font-mono-num">
                        {recScore}/100
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                      <div className="text-xs text-slate-500">Poin Total</div>
                      <div className="font-display font-bold text-xl text-slate-900 font-mono-num">
                        {activeRec.earnedPoints}/{activeRec.totalQuestions}
                      </div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5">
                      <div className="text-xs text-emerald-700">Benar Sempurna</div>
                      <div className="font-display font-bold text-2xl text-emerald-800 font-mono-num">
                        {benarCount}{sebagianCount > 0 ? ` (+${sebagianCount})` : ''}
                      </div>
                    </div>
                    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5">
                      <div className="text-xs text-rose-700">Salah / Kosong</div>
                      <div className="font-display font-bold text-2xl text-rose-800 font-mono-num">
                        {salahCount} / {kosongCount}
                      </div>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5">
                      <div className="text-xs text-amber-800">Pelanggaran</div>
                      <div className="font-display font-bold text-2xl text-amber-900 font-mono-num">
                        {activeRec.violations}/{MAX_VIOLATIONS}
                      </div>
                    </div>
                    <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3.5">
                      <div className="text-xs text-sky-800">Durasi</div>
                      <div className="font-bold text-sm text-sky-900 mt-1">
                        {formatDuration(activeRec.durationUsedSec)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-display font-bold text-lg text-slate-900">
                      Rincian Jawaban &amp; Kunci Benar ({activeRec.details.length} Soal)
                    </h4>
                    <div className="space-y-3">
                      {activeRec.details.map((d) => {
                        const isPerfect = d.status === 'Benar';
                        const isPartial = d.status === 'Sebagian';
                        return (
                          <div
                            key={d.no}
                            className={`p-4 rounded-2xl border-2 space-y-2 ${
                              isPerfect
                                ? 'bg-emerald-50/50 border-emerald-200'
                                : isPartial
                                ? 'bg-amber-50/60 border-amber-200'
                                : 'bg-rose-50/50 border-rose-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-bold">
                              <span className="text-slate-600">
                                Soal {d.no} · {d.trackLabel} #{d.pdfNumber} · {d.topic}
                              </span>
                              <span
                                className={
                                  isPerfect
                                    ? 'text-emerald-700'
                                    : isPartial
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                                }
                              >
                                {d.status}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-slate-900">
                              <MathText text={d.prompt} />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
                              <div>
                                <strong>Jawaban Siswa:</strong>{' '}
                                <MathText text={d.studentAnswer} />
                              </div>
                              <div className="text-emerald-800">
                                <strong>Kunci Benar:</strong>{' '}
                                <MathText text={d.correctAnswer} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ==================== PHASE 4: DISQUALIFIED ==================== */}
          {phase === 'disqualified' && (() => {
            const dqRec = latestRecord ?? buildCurrentRecord('DISKUALIFIKASI', violations);
            return (
              <div className="animate-pop space-y-6">
                <div className="bg-rose-50 border-4 border-rose-300 rounded-3xl p-7 sm:p-10 text-center space-y-6 max-w-3xl mx-auto">
                  <div className="flex justify-center">
                    <Mascot
                      mood="crying"
                      size="lg"
                      caption="Waduh, sirene bunyi terus! Kamu diangkut mobil patroli! 🚓"
                    />
                  </div>
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 text-rose-700 font-bold text-sm">
                      <XCircle className="w-5 h-5" />
                      <span>BATAS PELANGGARAN TERLAMPAUI ({violations}/{MAX_VIOLATIONS})</span>
                    </div>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-rose-900">
                      DISKUALIFIKASI KARENA KEBANYAKAN JALAN-JALAN! 🚓
                    </h1>
                    <p className="text-slate-700 text-sm sm:text-base">
                      Aduh {studentName}, kamu keluar layar/tab lebih dari 3 kali nih. Ujian otomatis dihentikan oleh Sistem Keamanan Kucing Mochi!
                    </p>
                  </div>

                  <div className="no-print flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleRetryShuffled}
                      className="bouncy-btn px-7 py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 border-b-4 border-amber-600 text-slate-950 font-display font-bold text-lg inline-flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-5 h-5" />
                      <span>Mulai Ulang (Janji Gak Kabur Lagi!)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playPop();
                        downloadStudentResultHTML(dqRec);
                      }}
                      className="bouncy-btn px-5 py-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 border-b-4 border-emerald-600 text-slate-950 font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-5 h-5" />
                      <span>Unduh Berita Acara (.HTML)</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </main>

      {/* ==================== ANTI-CHEAT POP-UP MODAL ==================== */}
      {showWarningModal && phase === 'exam' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="anticheat-title"
        >
          <div className="animate-pop bg-white border-4 border-rose-400 rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center space-y-5 shadow-2xl">
            <div className="flex justify-center">
              <Mascot mood="panic" size="lg" />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-rose-600 font-mono-num">
                PELANGGARAN KE-{violations} DARI MAKSIMAL {MAX_VIOLATIONS}
              </div>
              <h2 id="anticheat-title" className="font-display text-2xl sm:text-3xl font-bold text-rose-900">
                HEH MAU KE MANA?! JANGAN NYONTEK YA! Balik ke layar penuh sekarang atau kucing ini menangis! 😿
              </h2>
              <p className="text-sm text-slate-600 font-medium">{warningReason}</p>
            </div>

            <button
              type="button"
              onClick={async () => {
                soundFX.playPop();
                await enterFullscreen();
                setShowWarningModal(false);
              }}
              className="bouncy-btn w-full py-4 px-5 rounded-2xl bg-rose-500 hover:bg-rose-400 border-b-4 border-rose-700 text-white font-display font-bold text-base sm:text-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Maximize2 className="w-5 h-5" />
              <span>Ampun! Balik ke Layar Penuh Sekarang!</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
