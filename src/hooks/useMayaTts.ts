import { useCallback, useEffect, useRef, useState } from 'react';

export type MayaTtsVoice = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export const MAYA_TTS_VOICES: { id: MayaTtsVoice; label: string; tone: string }[] = [
  { id: 'Kore', label: 'Kore', tone: 'Warm · Clear' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright · Crisp' },
  { id: 'Puck', label: 'Puck', tone: 'Upbeat · Energetic' },
  { id: 'Charon', label: 'Charon', tone: 'Calm · Informative' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Deep · Authoritative' },
];

export const MAYA_TTS_SPEEDS = [0.9, 1.0, 1.15, 1.3] as const;

/** Converts Markdown & pharmaceutical/GMP symbols into clean, natural spoken prose (EN & FA). */
export function stripMarkdownForSpeech(markdown: string, language?: string): string {
  const isFa = language === 'fa' || /[\u0600-\u06FF]/.test(markdown);
  return markdown
    // Remove fenced chart / code blocks so TTS does not read raw JSON
    .replace(/```[\s\S]*?```/g, isFa ? ' نمودار بصری روی صفحه نمایش داده شده است. ' : ' See the visual chart on screen. ')
    // Strip markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Strip table separator rows
    .replace(/^\|?[\s:-]+\|[\s|:-]*$/gm, ' ')
    // Turn pipe cells into natural pauses
    .replace(/\|/g, '، ')
    // Remove heading markers, bold/italic, backticks, bullets
    .replace(/[#*_`~>]/g, ' ')
    // Expand common engineering/GMP symbols for smooth pronunciation
    .replace(/ΔP/g, isFa ? 'اختلاف فشار' : 'differential pressure')
    .replace(/°C/g, isFa ? ' درجه سانتی‌گراد' : ' degrees Celsius')
    .replace(/±/g, isFa ? ' به اضافه یا منهای ' : ' plus or minus ')
    .replace(/≥/g, isFa ? ' حداقل ' : ' at least ')
    .replace(/≤/g, isFa ? ' حداکثر ' : ' at most ')
    .replace(/µm/g, isFa ? ' میکرون' : ' microns')
    .replace(/%RH/g, isFa ? ' درصد رطوبت نسبی' : ' percent relative humidity')
    .replace(/\s*·\s*/g, isFa ? '، ' : ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Builds a concise, natural spoken briefing script from a structured SOP sample summary (EN & FA). */
export function buildSopSummarySpeechScript(
  summary: {
    docNumber: string;
    title: string;
    executiveOverview: string;
    requiredGowning: string[];
    requiresFullGown: boolean;
    estimatedMinutes: number;
    cpps: { parameter: string; target: string; actionLimit: string }[];
    checklist: string[];
  },
  language: string = 'en'
): string {
  const isFa = language === 'fa' || /[\u0600-\u06FF]/.test(summary.executiveOverview);
  const cleanUnit = (s: string) =>
    s
      .replace(/ΔP/g, isFa ? 'اختلاف فشار' : 'differential pressure')
      .replace(/°C/g, isFa ? ' درجه سانتی‌گراد' : ' degrees Celsius')
      .replace(/±/g, isFa ? 'به اضافه یا منهای ' : 'plus or minus ')
      .replace(/≥/g, isFa ? 'حداقل ' : 'at least ')
      .replace(/≤/g, isFa ? 'حداکثر ' : 'at most ')
      .replace(/µm/g, isFa ? ' میکرون' : ' microns')
      .replace(/%RH/g, isFa ? ' درصد رطوبت نسبی' : ' percent relative humidity');

  if (isFa) {
    const cppSpeech = summary.cpps
      .slice(0, 4)
      .map(
        (c) =>
          `${cleanUnit(c.parameter)}: مقدار هدف ${cleanUnit(c.target)} و حد اقدام ${cleanUnit(c.actionLimit)}`
      )
      .join('. ');

    const stepsSpeech = summary.checklist
      .slice(0, 4)
      .map((step, idx) => `مرحله ${idx + 1}: ${cleanUnit(step)}`)
      .join(' ');

    const gowningNote = summary.requiresFullGown
      ? `پوشیدن لباس کامل اتاق تمیز پیش از ورود الزامی است، شامل ${summary.requiredGowning.join('، ')}.`
      : `تجهیزات حفاظت فردی مورد نیاز شامل ${summary.requiredGowning.join('، ')} است.`;

    return [
      `خلاصه دستورالعمل ${summary.docNumber}، ${summary.title}.`,
      `زمان تقریبی اجرا حدود ${summary.estimatedMinutes} دقیقه است.`,
      cleanUnit(summary.executiveOverview),
      gowningNote,
      `پارامترهای بحرانی فرآیند: ${cppSpeech}.`,
      `مراحل اجرای چک‌لیست: ${stepsSpeech}`,
    ].join(' ');
  }

  const cppSpeech = summary.cpps
    .slice(0, 4)
    .map(
      (c) =>
        `${cleanUnit(c.parameter)}: target ${cleanUnit(c.target)}, action limit ${cleanUnit(c.actionLimit)}`
    )
    .join('. ');

  const stepsSpeech = summary.checklist
    .slice(0, 4)
    .map((step, idx) => `Step ${idx + 1}: ${cleanUnit(step)}`)
    .join(' ');

  const gowningNote = summary.requiresFullGown
    ? `Full cleanroom gowning is mandatory before entry, including ${summary.requiredGowning.join(', ')}.`
    : `Required PPE includes ${summary.requiredGowning.join(', ')}.`;

  return [
    `SOP briefing for ${summary.docNumber}, ${summary.title}.`,
    `Estimated execution time is about ${summary.estimatedMinutes} minutes.`,
    cleanUnit(summary.executiveOverview),
    gowningNote,
    `Key critical process parameters: ${cppSpeech}.`,
    `Execution checklist: ${stepsSpeech}`,
  ].join(' ');
}

function base64ToAudioBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

export interface UseMayaTtsOptions {
  onStartSpeaking?: (label: string) => void;
  onStopSpeaking?: () => void;
  onError?: (message: string) => void;
}

export function useMayaTts(options?: UseMayaTtsOptions) {
  const [voiceName, setVoiceName] = useState<MayaTtsVoice>('Kore');
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const abortRef = useRef<AbortController | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.onended = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onloadedmetadata = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    setLoadingId(null);
    setSpeakingId(null);
    setActiveLabel('');
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentTime(0);
    setDuration(0);
    optionsRef.current?.onStopSpeaking?.();
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      cacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      cacheRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsPaused(false);
        })
        .catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
      setIsPaused(true);
    }
  }, []);

  const seekToRatio = useCallback((ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    audio.currentTime = clamped * audio.duration;
    setCurrentTime(audio.currentTime);
  }, []);

  const speak = useCallback(
    async (params: { id: string; label: string; text: string; style?: string; language?: string }) => {
      const { id, label, text, style, language } = params;
      const cleanedText = text.replace(/\s+/g, ' ').trim();
      if (!cleanedText) return;

      // Clicking the currently active item toggles pause/resume
      if (speakingId === id && audioRef.current) {
        togglePause();
        return;
      }

      // Cancel any prior audio or in-flight request
      abortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      const cacheKey = `${voiceName}::${language || 'auto'}::${cleanedText.slice(0, 1800)}`;
      let blobUrl = cacheRef.current.get(cacheKey);

      setSpeakingId(null);
      setActiveLabel(label);
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentTime(0);
      setDuration(0);

      if (!blobUrl) {
        const controller = new AbortController();
        abortRef.current = controller;
        setLoadingId(id);

        try {
          const res = await fetch('/api/maya/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: cleanedText.slice(0, 1800),
              voiceName,
              style,
              language,
            }),
            signal: controller.signal,
          });

          const data = await res.json();
          if (!res.ok || !data?.audioBase64) {
            throw new Error(data?.error || 'Could not synthesize MAYA voice right now.');
          }

          blobUrl = base64ToAudioBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
          // Keep cache bounded to 18 clips
          if (cacheRef.current.size >= 18) {
            const oldestKey = cacheRef.current.keys().next().value;
            if (oldestKey) {
              const oldUrl = cacheRef.current.get(oldestKey);
              if (oldUrl) URL.revokeObjectURL(oldUrl);
              cacheRef.current.delete(oldestKey);
            }
          }
          cacheRef.current.set(cacheKey, blobUrl);
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
          setLoadingId(null);
          setActiveLabel('');
          optionsRef.current?.onError?.(err?.message || 'Unable to generate MAYA speech audio.');
          return;
        }
      }

      setLoadingId(null);
      const audio = new Audio(blobUrl);
      audio.playbackRate = playbackRate;
      audioRef.current = audio;

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration)) setDuration(audio.duration);
      };
      audio.ontimeupdate = () => {
        setCurrentTime(audio.currentTime);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
        }
      };
      audio.onended = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setSpeakingId(null);
        setActiveLabel('');
        setCurrentTime(0);
        setDuration(0);
        audioRef.current = null;
        optionsRef.current?.onStopSpeaking?.();
      };
      audio.onerror = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setSpeakingId(null);
        setActiveLabel('');
        audioRef.current = null;
        optionsRef.current?.onError?.('Audio playback failed in this browser.');
      };

      setSpeakingId(id);
      optionsRef.current?.onStartSpeaking?.(label);

      try {
        await audio.play();
        setIsPlaying(true);
        setIsPaused(false);
      } catch {
        setIsPlaying(false);
        setIsPaused(true);
        optionsRef.current?.onError?.('Tap Play to start MAYA audio playback.');
      }
    },
    [voiceName, playbackRate, speakingId, togglePause]
  );

  const progressPct = duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;

  return {
    voiceName,
    setVoiceName,
    playbackRate,
    setPlaybackRate,
    loadingId,
    speakingId,
    activeLabel,
    isPlaying,
    isPaused,
    currentTime,
    duration,
    progressPct,
    speak,
    togglePause,
    stop,
    seekToRatio,
  };
}
