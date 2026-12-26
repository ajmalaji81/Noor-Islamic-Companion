/**
 * Prayer Alarm Engine
 * Schedules and triggers audio + browser notifications based on the active place's prayer times.
 */

import { PRAYER_LABELS, getZonedParts } from './prayer-calc.js';

// Bundled copies first (work offline), live CDN as a last resort
const ADHAN_AUDIO_URLS = {
  short: [
    'audio/adhan/a1.mp3',
    'audio/adhan/a4.mp3',
    'https://cdn.aladhan.com/audio/adhans/a1.mp3'
  ],
  long: [
    'audio/adhan/a4.mp3',
    'audio/adhan/a1.mp3',
    'https://cdn.aladhan.com/audio/adhans/a4.mp3'
  ]
};

class PrayerAlarmEngine {
  constructor() {
    this.audioCtx = null;
    this.activeMasterGain = null;
    this.activeOscillators = [];
    this.adhanAudio = null;
    this.shortStopTimer = null;
    this.shortFadeTimer = null;
    this.triggeredToday = new Set();
    this.activeAlert = null;
    this.snoozedUntil = null;
    this.onTriggerCallback = null;
  }

  stopSound() {
    if (this.shortStopTimer) {
      clearTimeout(this.shortStopTimer);
      this.shortStopTimer = null;
    }
    if (this.shortFadeTimer) {
      clearInterval(this.shortFadeTimer);
      this.shortFadeTimer = null;
    }
    if (this.adhanAudio) {
      try {
        this.adhanAudio.pause();
        this.adhanAudio.currentTime = 0;
        this.adhanAudio.onended = null;
        this.adhanAudio.onerror = null;
      } catch {
        // Ignore
      }
    }
    for (const osc of this.activeOscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.activeOscillators = [];
    if (this.activeMasterGain) {
      try {
        this.activeMasterGain.disconnect();
      } catch {
        // Ignore
      }
      this.activeMasterGain = null;
    }
  }

  ensureAudioContext() {
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  /**
   * Plays real human-voice Adhan (Short or Long) when online, with automatic offline Web Audio fallback.
   */
  playSound(preset = 'azaan-short') {
    this.stopSound();

    if (preset === 'azaan-short' || preset === 'adhan-short' || preset === 'azaan-long' || preset === 'adhan-long') {
      const isShort = preset === 'azaan-short' || preset === 'adhan-short';
      const urls = isShort ? ADHAN_AUDIO_URLS.short : ADHAN_AUDIO_URLS.long;
      this.playRealAdhanAudio(urls, isShort, preset);
      return;
    }

    this.playSynthFallback(preset);
  }

  playRealAdhanAudio(urls, isShort, fallbackPreset, idx = 0) {
    if (typeof Audio === 'undefined' || idx >= urls.length) {
      this.playSynthFallback(fallbackPreset);
      return;
    }

    if (!this.adhanAudio) {
      this.adhanAudio = new Audio();
    }

    const audio = this.adhanAudio;
    audio.volume = 1;
    audio.src = urls[idx];

    audio.onerror = () => {
      this.playRealAdhanAudio(urls, isShort, fallbackPreset, idx + 1);
    };

    audio.onended = () => {
      this.stopSound();
    };

    audio.play().then(() => {
      if (isShort) {
        // Fade out gently around 14s and stop at 15.5s for Adhan Short
        this.shortStopTimer = setTimeout(() => {
          this.shortFadeTimer = setInterval(() => {
            if (!this.adhanAudio || this.adhanAudio.volume <= 0.08) {
              this.stopSound();
            } else {
              this.adhanAudio.volume = Math.max(0, this.adhanAudio.volume - 0.12);
            }
          }, 120);
        }, 14000);
      }
    }).catch(() => {
      // Offline or blocked -> fall back to next URL or Web Audio synth
      this.playRealAdhanAudio(urls, isShort, fallbackPreset, idx + 1);
    });
  }

  playSynthFallback(preset = 'azaan-short') {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.95, now);
    masterGain.connect(ctx.destination);
    this.activeMasterGain = masterGain;

    const playNote = (freq, startOffset, duration, gainPeak = 0.22, type = 'sine') => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now + startOffset);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      const subGain = ctx.createGain();
      subGain.gain.value = 0.16;

      osc.connect(filter);
      osc2.connect(subGain);
      subGain.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      osc.start(now + startOffset);
      osc2.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.05);
      osc2.stop(now + startOffset + duration + 0.05);
      this.activeOscillators.push(osc, osc2);
    };

    const scheduleSequence = (notes, offsetSec = 0) => {
      for (const [freq, start, dur, amp] of notes) {
        playNote(freq, offsetSec + start, dur, amp, 'sine');
      }
    };

    if (preset === 'soft-bell') {
      playNote(523.25, 0, 1.4, 0.2);
      playNote(659.25, 0.35, 1.5, 0.18);
      playNote(783.99, 0.7, 2.0, 0.2);
    } else if (preset === 'gentle-pulse') {
      playNote(440, 0, 1.0, 0.18);
      playNote(554.37, 0.45, 1.2, 0.18);
      playNote(440, 1.0, 1.4, 0.16);
    } else if (preset === 'azaan-short') {
      // Azaan Short (~8 seconds): Opening Takbir + Hijaz resolve
      const phrase1 = [
        [293.66, 0.0, 1.1, 0.19],
        [311.13, 0.55, 1.1, 0.18],
        [369.99, 1.15, 1.5, 0.23],
        [392.0, 1.85, 1.6, 0.24],
        [440.0, 2.55, 1.8, 0.24],
        [392.0, 3.45, 1.4, 0.2],
        [369.99, 4.1, 1.5, 0.19],
        [311.13, 4.85, 1.3, 0.17],
        [293.66, 5.5, 2.6, 0.21]
      ];
      scheduleSequence(phrase1, 0);
    } else if (preset === 'azaan-long') {
      // Azaan Long (~30 seconds): Full 5-phrase Hijaz Adhan progression
      const takbirOpening = [
        [293.66, 0.0, 1.2, 0.18],
        [369.99, 0.75, 1.4, 0.22],
        [392.0, 1.55, 1.6, 0.23],
        [440.0, 2.35, 2.0, 0.24],
        [392.0, 3.35, 1.5, 0.19],
        [293.66, 4.2, 2.1, 0.2]
      ];
      const shahadahPhrase = [
        [311.13, 0.0, 1.1, 0.17],
        [369.99, 0.7, 1.3, 0.21],
        [440.0, 1.45, 1.7, 0.23],
        [466.16, 2.25, 1.5, 0.21],
        [440.0, 3.05, 1.6, 0.22],
        [392.0, 3.9, 1.4, 0.18],
        [369.99, 4.6, 1.8, 0.19]
      ];
      const hayyaPeak = [
        [369.99, 0.0, 1.2, 0.2],
        [440.0, 0.7, 1.5, 0.23],
        [523.25, 1.5, 1.8, 0.24],
        [466.16, 2.45, 1.5, 0.21],
        [440.0, 3.25, 1.7, 0.22],
        [392.0, 4.15, 1.5, 0.19],
        [369.99, 4.9, 1.8, 0.18]
      ];
      const closingCadence = [
        [440.0, 0.0, 1.4, 0.22],
        [392.0, 0.85, 1.3, 0.19],
        [369.99, 1.6, 1.4, 0.19],
        [311.13, 2.35, 1.4, 0.18],
        [293.66, 3.1, 3.0, 0.22]
      ];
      scheduleSequence(takbirOpening, 0.0);
      scheduleSequence(shahadahPhrase, 6.4);
      scheduleSequence(hayyaPeak, 12.8);
      scheduleSequence(shahadahPhrase, 19.4);
      scheduleSequence(closingCadence, 25.8);
    } else {
      // Hijaz-inspired melodic Adhan call chime
      const hijaz = [
        [293.66, 0.0, 1.2, 0.18],
        [311.13, 0.45, 1.1, 0.17],
        [369.99, 0.9, 1.4, 0.22],
        [392.0, 1.45, 1.5, 0.22],
        [440.0, 2.05, 1.8, 0.24],
        [392.0, 2.75, 1.3, 0.19],
        [369.99, 3.3, 1.4, 0.18],
        [293.66, 3.9, 2.4, 0.2]
      ];
      scheduleSequence(hijaz, 0);
    }
  }

  /**
   * Subtle wooden bead click for Tasbih counter.
   */
  playTasbihClick(isMilestone = false) {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isMilestone ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isMilestone ? 740 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(isMilestone ? 420 : 180, now + 0.055);

    gain.gain.setValueAtTime(isMilestone ? 0.18 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isMilestone ? 0.22 : 0.06));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isMilestone ? 0.25 : 0.07));
  }

  async requestNotificationPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    try {
      return await Notification.requestPermission();
    } catch {
      return 'denied';
    }
  }

  notifyBrowser(title, body) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          tag: 'noor-prayer-alarm'
        });
      } catch {
        // Ignore browser notification exceptions in restricted environments
      }
    }
  }

  /**
   * Called every second by app clock to check whether any enabled alarm or pre-reminder should fire.
   */
  tick({ times, location, alarms, onTrigger }) {
    this.onTriggerCallback = onTrigger;
    if (!alarms || !alarms.masterEnabled || !times) return;

    const now = new Date();
    const zoned = getZonedParts(now, location.timeZone);
    const dateKey = `${zoned.year}-${zoned.month}-${zoned.day}`;
    const nowMin = zoned.hour * 60 + zoned.minute;

    // Check snooze wakeup
    if (this.snoozedUntil && Date.now() >= this.snoozedUntil) {
      const snoozeInfo = this.activeAlert || {
        prayerKey: 'prayer',
        label: 'Prayer Reminder',
        timeText: '',
        placeName: location.name,
        isPreReminder: false
      };
      this.snoozedUntil = null;
      this.triggerAlert(snoozeInfo, alarms.soundPreset);
      return;
    }

    const preMin = Number(alarms.preReminderMinutes || 0);
    for (const key of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) {
      if (!alarms.prayers?.[key]) continue;
      const entry = times[key];
      if (!entry) continue;

      // Exact prayer time check (fires within first 5 seconds of that minute)
      const exactId = `${dateKey}|${location.name}|${key}|exact`;
      if (nowMin === entry.totalMinutes && zoned.second < 10 && !this.triggeredToday.has(exactId)) {
        this.triggeredToday.add(exactId);
        this.triggerAlert(
          {
            prayerKey: key,
            label: PRAYER_LABELS[key],
            arabic: entry.arabic,
            timeText: entry.formatted12,
            placeName: location.name,
            isPreReminder: false
          },
          alarms.soundPreset
        );
      }

      // Pre-prayer reminder check
      if (preMin > 0) {
        const targetMin = (entry.totalMinutes - preMin + 1440) % 1440;
        const preId = `${dateKey}|${location.name}|${key}|pre${preMin}`;
        if (nowMin === targetMin && zoned.second < 10 && !this.triggeredToday.has(preId)) {
          this.triggeredToday.add(preId);
          this.triggerAlert(
            {
              prayerKey: key,
              label: `${PRAYER_LABELS[key]} in ${preMin} min`,
              arabic: entry.arabic,
              timeText: entry.formatted12,
              placeName: location.name,
              isPreReminder: true
            },
            'soft-bell'
          );
        }
      }
    }
  }

  triggerAlert(info, soundPreset = 'adhan-chime') {
    this.activeAlert = info;
    this.playSound(soundPreset);
    const title = info.isPreReminder
      ? `Upcoming Prayer: ${info.label}`
      : `Time for ${info.label} Prayer`;
    const body = `${info.placeName}${info.timeText ? ` • ${info.timeText}` : ''}`;
    this.notifyBrowser(title, body);
    if (this.onTriggerCallback) {
      this.onTriggerCallback(info);
    }
  }

  testAlarm(locationName = 'Current Location', soundPreset = 'adhan-chime') {
    this.triggerAlert(
      {
        prayerKey: 'dhuhr',
        label: 'Prayer Alarm Test',
        arabic: 'النداء للصلاة',
        timeText: 'Now',
        placeName: locationName,
        isPreReminder: false,
        isTest: true
      },
      soundPreset
    );
  }

  snooze(minutes = 5) {
    this.stopSound();
    this.snoozedUntil = Date.now() + minutes * 60 * 1000;
  }

  dismiss() {
    this.stopSound();
    this.activeAlert = null;
    this.snoozedUntil = null;
  }
}

export const alarmEngine = new PrayerAlarmEngine();
