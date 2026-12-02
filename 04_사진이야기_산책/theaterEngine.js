/* ==========================================================================
   K-GAB 사진·이야기 산책 — 3단계 내 목소리 영상 자서전 극장 엔진
   Zero-Build ES5/Vanilla JS (file:// & HTTPS 100% 호환)
   - F5-TTS 학습용 16-bit PCM WAV 변환·내보내기
   - 확정 원고 기반 시간순 챕터·문장 자막 타임라인 구성 (3장~무제한 확장 지원)
   - Canvas 2D 극장 렌더러 (16:9 TV·PC / 9:16 스마트폰·카톡, Ken Burns 줌인,
     짧은 영상 음소거 합성, 시니어 고대비 대형 자막, 오프닝/엔딩 타이틀)
   - Web Audio API 내장 감성 피아노 배경음악(ON/OFF·음량 조절, 외부 음원 불필요)
   - 오프닝 실제 내 목소리 + 장면별 자동 낭독 미리보기 / AI 학습 복제 음성 입히기
   - Canvas + MediaRecorder 통합 동영상 파일(화면 + 내레이션 + BGM) 저장
   ========================================================================== */
window.KGAB_WALK = window.KGAB_WALK || {};

window.KGAB_WALK.theaterEngine = (function () {
  "use strict";

  var ASPECT_SPECS = {
    "16:9": { width: 1280, height: 720, label: "가로형 16:9 (텔레비전·컴퓨터용)" },
    "9:16": { width: 720, height: 1280, label: "세로형 9:16 (스마트폰·카톡용)" }
  };

  /* ------------------------------------------------------------------------
     1. 오디오 → 표준 16-bit PCM WAV 변환 (F5-TTS Zero-Shot 학습 최적화)
     ------------------------------------------------------------------------ */
  function encodeFloat32ToWavBlob(channelData, sampleRate) {
    var numSamples = channelData.length;
    var buffer = new ArrayBuffer(44 + numSamples * 2);
    var view = new DataView(buffer);

    function writeStr(offset, str) {
      for (var i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples * 2, true);

    for (var i = 0; i < numSamples; i++) {
      var s = Math.max(-1, Math.min(1, channelData[i]));
      view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    return new Blob([buffer], { type: "audio/wav" });
  }

  function dataUrlToBlob(dataUrl) {
    var parts = String(dataUrl || "").split(",");
    if (parts.length < 2) return null;
    var mimeMatch = parts[0].match(/:(.*?);/);
    var mime = mimeMatch ? mimeMatch[1] : "audio/wav";
    var binary = atob(parts[1]);
    var len = binary.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }

  function convertAudioUrlToWavBlob(audioUrl) {
    return new Promise(function (resolve, reject) {
      if (!audioUrl) {
        reject(new Error("음성 파일 주소가 없습니다."));
        return;
      }

      var fetchPromise = audioUrl.indexOf("data:") === 0
        ? Promise.resolve(dataUrlToBlob(audioUrl))
        : fetch(audioUrl).then(function (res) { return res.blob(); });

      fetchPromise.then(function (rawBlob) {
        if (!rawBlob) {
          reject(new Error("음성 데이터를 읽을 수 없습니다."));
          return;
        }
        // 이미 WAV 형식이면 그대로 반환
        if ((rawBlob.type || "").toLowerCase().indexOf("wav") !== -1) {
          resolve(rawBlob);
          return;
        }
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx || !rawBlob.arrayBuffer) {
          resolve(rawBlob);
          return;
        }
        rawBlob.arrayBuffer().then(function (arrBuf) {
          var ctx = new AudioCtx();
          ctx.decodeAudioData(arrBuf, function (audioBuffer) {
            try {
              var ch0 = audioBuffer.getChannelData(0);
              var wavBlob = encodeFloat32ToWavBlob(ch0, audioBuffer.sampleRate || 24000);
              if (ctx.close) ctx.close();
              resolve(wavBlob);
            } catch (e) {
              if (ctx.close) ctx.close();
              resolve(rawBlob);
            }
          }, function () {
            if (ctx.close) ctx.close();
            resolve(rawBlob);
          });
        }).catch(function () {
          resolve(rawBlob);
        });
      }).catch(reject);
    });
  }

  /* ------------------------------------------------------------------------
     2. 확정 원고 → 시간순 챕터 & 문장 자막 타임라인 구성
     ------------------------------------------------------------------------ */
  function splitToSubtitleSentences(text) {
    var cleaned = String(text || "").replace(/\s+/g, " ").trim();
    if (!cleaned) return [];
    var rawSentences = cleaned.match(/[^.?!]+(?:[.?!]+|$)/g) || [cleaned];
    var chunks = [];
    rawSentences.forEach(function (s) {
      var trimmed = s.trim();
      if (!trimmed) return;
      if (trimmed.length <= 58) {
        chunks.push(trimmed);
      } else {
        // 긴 문장은 어르신이 읽기 편하도록 쉼표 또는 어절 기준으로 2토막 분리
        var mid = Math.floor(trimmed.length / 2);
        var commaIdx = trimmed.indexOf(",", Math.max(15, mid - 16));
        var splitAt = (commaIdx !== -1 && commaIdx < trimmed.length - 12)
          ? commaIdx + 1
          : trimmed.indexOf(" ", mid);
        if (splitAt > 12 && splitAt < trimmed.length - 8) {
          chunks.push(trimmed.slice(0, splitAt).trim());
          chunks.push(trimmed.slice(splitAt).trim());
        } else {
          chunks.push(trimmed);
        }
      }
    });
    return chunks;
  }

  function parseChaptersFromStage3Data(stage3Data, liveScenes) {
    var title = (stage3Data && stage3Data.title) || "내 목소리로 남기는 영상 자서전";
    var finalText = String((stage3Data && stage3Data.finalManuscript) || "").trim();
    var savedEpisodes = (stage3Data && Array.isArray(stage3Data.episodes)) ? stage3Data.episodes : [];

    // [1장. 소제목] 블록 기준 파싱 (어르신이 편집창에서 고친 최종 본문 최우선 반영!)
    var parsedBlocks = [];
    if (finalText) {
      var regex = /\[([^\]]+)\]\s*([\s\S]*?)(?=(?:\n\s*\[[^\]]+\])|$)/g;
      var match;
      while ((match = regex.exec(finalText)) !== null) {
        var bSub = match[1].trim();
        var bText = match[2].trim();
        if (bText) {
          parsedBlocks.push({ subtitle: bSub, text: bText });
        }
      }
    }

    // 미디어 소스 찾기 (라이브 세션 우선 → 저장본 폴백)
    var mediaPool = [];
    if (Array.isArray(liveScenes)) {
      liveScenes.forEach(function (sc, idx) {
        if (sc && sc.media && sc.media.url) {
          mediaPool.push({
            sceneId: sc.id,
            sceneNumber: idx + 1,
            mediaType: sc.media.type || "image",
            mediaUrl: sc.media.url
          });
        }
      });
    }

    var chapters = [];
    var count = Math.max(parsedBlocks.length, savedEpisodes.length);

    if (count === 0 && finalText) {
      // 소제목 헤더가 모두 지워진 자유 편집 본문이라도 완성 장면 수만큼 균등 분배
      var fallbackMedia = mediaPool.length ? mediaPool : [{ sceneNumber: 1, mediaType: "image", mediaUrl: "" }];
      var allSents = splitToSubtitleSentences(finalText);
      var perChapter = Math.max(1, Math.ceil(allSents.length / fallbackMedia.length));
      fallbackMedia.forEach(function (m, i) {
        var slice = allSents.slice(i * perChapter, (i + 1) * perChapter);
        if (slice.length === 0 && i > 0) return;
        chapters.push({
          index: i,
          sceneNumber: m.sceneNumber || (i + 1),
          subtitle: (i + 1) + "장. 내 기억 속 소중한 장면",
          mediaType: m.mediaType,
          mediaUrl: m.mediaUrl,
          text: slice.join(" ") || finalText,
          sentences: slice.length ? slice : [finalText]
        });
      });
    } else {
      for (var i = 0; i < count; i++) {
        var block = parsedBlocks[i] || null;
        var ep = savedEpisodes[i] || null;
        var liveMatch = null;
        if (ep && ep.sceneId) {
          liveMatch = mediaPool.find(function (m) { return m.sceneId === ep.sceneId; }) || null;
        }
        if (!liveMatch && mediaPool[i]) {
          liveMatch = mediaPool[i];
        }

        var chapterText = (block && block.text) || (ep && ep.text) || "";
        if (!chapterText) continue;

        var sentences = splitToSubtitleSentences(chapterText);
        chapters.push({
          index: chapters.length,
          sceneNumber: (ep && ep.sceneNumber) || (liveMatch && liveMatch.sceneNumber) || (i + 1),
          subtitle: (block && block.subtitle) || (ep && ep.subtitle) || ((i + 1) + "장. 추억의 장면"),
          mediaType: (liveMatch && liveMatch.mediaType) || (ep && ep.mediaType) || "image",
          mediaUrl: (liveMatch && liveMatch.mediaUrl) || (ep && ep.mediaUrl) || "",
          text: chapterText,
          sentences: sentences.length ? sentences : [chapterText]
        });
      }
    }

    return {
      title: title,
      chapters: chapters
    };
  }

  /* 타임라인 슬롯 계산: 오프닝 → 챕터(문장 단위) → 엔딩 */
  function buildTimeline(parsed, options) {
    var opts = options || {};
    var hasCustomAiVoice = Boolean(opts.aiAudioDurationSec && opts.aiAudioDurationSec > 2);
    var openingSec = opts.openingSec || (hasCustomAiVoice ? 3.5 : 5.0);
    var endingSec = 3.5;

    var segments = [];
    var cursor = 0;

    // 1) 오프닝 타이틀 카드
    segments.push({
      kind: "opening",
      start: cursor,
      end: cursor + openingSec,
      duration: openingSec,
      title: parsed.title,
      subtitle: "지시적 자서전(K-GAB) · 내 목소리로 남기는 영상 자서전"
    });
    cursor += openingSec;

    // 2) 본편 챕터별 문장 길이 비례 배분
    var totalChars = 0;
    parsed.chapters.forEach(function (ch) {
      ch.sentences.forEach(function (s) { totalChars += Math.max(12, s.length); });
    });
    totalChars = Math.max(1, totalChars);

    // AI 복제 음성이 입혀져 있으면 그 오디오 길이에 정확히 맞추고,
    // 기본 미리보기 모드에서는 어르신이 읽기 편한 1초당 약 7.5자(초당 편안한 낭독 속도) 적용
    var bodyTotalSec = hasCustomAiVoice
      ? Math.max(8, opts.aiAudioDurationSec - openingSec)
      : Math.max(parsed.chapters.length * 7, Math.min(180, Math.round(totalChars / 7.5)));

    parsed.chapters.forEach(function (ch, chIdx) {
      var chChars = 0;
      ch.sentences.forEach(function (s) { chChars += Math.max(12, s.length); });
      var chDuration = (chChars / totalChars) * bodyTotalSec;
      var chStart = cursor;

      var sentCursor = cursor;
      var sentenceSlots = ch.sentences.map(function (sentText, sIdx) {
        var sDur = (Math.max(12, sentText.length) / Math.max(1, chChars)) * chDuration;
        var slot = {
          text: sentText,
          index: sIdx,
          start: sentCursor,
          end: sentCursor + sDur,
          duration: sDur
        };
        sentCursor += sDur;
        return slot;
      });

      segments.push({
        kind: "chapter",
        chapterIndex: chIdx,
        sceneNumber: ch.sceneNumber,
        subtitle: ch.subtitle,
        mediaType: ch.mediaType,
        mediaUrl: ch.mediaUrl,
        text: ch.text,
        sentences: sentenceSlots,
        start: chStart,
        end: chStart + chDuration,
        duration: chDuration
      });

      cursor += chDuration;
    });

    // 3) 엔딩 크레딧 카드
    segments.push({
      kind: "ending",
      start: cursor,
      end: cursor + endingSec,
      duration: endingSec,
      title: parsed.title,
      subtitle: "사랑하는 가족에게 남기는 나의 생애 기록 · K-GAB 사진·이야기 산책"
    });
    cursor += endingSec;

    return {
      title: parsed.title,
      totalDuration: cursor,
      segments: segments,
      chapterCount: parsed.chapters.length
    };
  }

  /* ------------------------------------------------------------------------
     3. Web Audio API 내장 감성 피아노 배경음악 합성기 (외부 음원 파일 0개)
     ------------------------------------------------------------------------ */
  function PianoBgmSynth(audioCtx, destNode, initialVolume) {
    this.ctx = audioCtx;
    this.masterGain = audioCtx.createGain();
    this.masterGain.gain.value = typeof initialVolume === "number" ? initialVolume : 0.35;
    this.masterGain.connect(audioCtx.destination);
    if (destNode) {
      this.masterGain.connect(destNode);
    }

    this.enabled = true;
    this.volume = typeof initialVolume === "number" ? initialVolume : 0.35;
    this.timerId = null;
    this.stepIdx = 0;

    // 따뜻하고 잔잔한 피아노 발라드 코드 아르페지오 (C - Am7 - Fmaj7 - G6)
    this.pattern = [
      261.63, 329.63, 392.00, 523.25, 392.00, 329.63,
      220.00, 261.63, 329.63, 392.00, 329.63, 261.63,
      174.61, 220.00, 261.63, 329.63, 261.63, 220.00,
      196.00, 246.94, 293.66, 392.00, 329.63, 293.66
    ];
  }

  PianoBgmSynth.prototype.setEnabled = function (flag) {
    this.enabled = Boolean(flag);
    this.syncGain();
  };

  PianoBgmSynth.prototype.setVolume = function (vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    this.syncGain();
  };

  PianoBgmSynth.prototype.syncGain = function () {
    if (!this.ctx || !this.masterGain) return;
    var target = this.enabled ? this.volume * 0.45 : 0;
    try {
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    } catch (e) {
      this.masterGain.gain.value = target;
    }
  };

  PianoBgmSynth.prototype.playNote = function (freq, durationSec) {
    if (!this.ctx || !this.enabled) return;
    var now = this.ctx.currentTime;

    var oscMain = this.ctx.createOscillator();
    var oscHarm = this.ctx.createOscillator();
    var filter = this.ctx.createBiquadFilter();
    var noteGain = this.ctx.createGain();

    oscMain.type = "triangle";
    oscMain.frequency.setValueAtTime(freq, now);
    oscHarm.type = "sine";
    oscHarm.frequency.setValueAtTime(freq * 2, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + durationSec);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(0.24, now + 0.035);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

    var harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.22;

    oscMain.connect(filter);
    oscHarm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.masterGain);

    oscMain.start(now);
    oscHarm.start(now);
    oscMain.stop(now + durationSec + 0.05);
    oscHarm.stop(now + durationSec + 0.05);
  };

  PianoBgmSynth.prototype.start = function () {
    var self = this;
    this.stop();
    this.syncGain();
    this.stepIdx = 0;

    var tick = function () {
      var freq = self.pattern[self.stepIdx % self.pattern.length];
      self.playNote(freq, 1.85);
      // 6박마다 따뜻한 저음 화음 받침
      if (self.stepIdx % 6 === 0) {
        self.playNote(freq * 0.5, 2.8);
      }
      self.stepIdx += 1;
    };

    tick();
    this.timerId = setInterval(tick, 720);
  };

  PianoBgmSynth.prototype.stop = function () {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  };

  /* ------------------------------------------------------------------------
     4. Canvas 2D 극장 프레임 렌더러 (Ken Burns + 동영상 + 시니어 대형 자막)
     ------------------------------------------------------------------------ */
  function wrapKoreanText(ctx, text, maxWidth, maxLines) {
    var words = String(text || "").trim().split(/\s+/);
    var lines = [];
    var current = "";

    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      var candidate = current ? (current + " " + word) : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines - 1) break;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    return lines;
  }

  function drawCoverMedia(ctx, mediaEl, cw, ch, zoomScale, panX, panY) {
    var mw = mediaEl.videoWidth || mediaEl.naturalWidth || mediaEl.width || cw;
    var mh = mediaEl.videoHeight || mediaEl.naturalHeight || mediaEl.height || ch;
    if (!mw || !mh) return;

    var baseScale = Math.max(cw / mw, ch / mh);
    var drawW = mw * baseScale * zoomScale;
    var drawH = mh * baseScale * zoomScale;
    var dx = (cw - drawW) / 2 + panX;
    var dy = (ch - drawH) / 2 + panY;

    ctx.drawImage(mediaEl, dx, dy, drawW, drawH);
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function renderCinemaFrame(ctx, canvas, timeline, currentTime, assetMap, isPortrait) {
    var cw = canvas.width;
    var ch = canvas.height;

    // 배경 클리어
    ctx.fillStyle = "#111A2E";
    ctx.fillRect(0, 0, cw, ch);

    // 현재 시점의 세그먼트 찾기
    var seg = timeline.segments[timeline.segments.length - 1];
    for (var i = 0; i < timeline.segments.length; i++) {
      if (currentTime >= timeline.segments[i].start && currentTime <= timeline.segments[i].end) {
        seg = timeline.segments[i];
        break;
      }
    }
    if (!seg) return null;

    var localProgress = Math.max(0, Math.min(1, (currentTime - seg.start) / Math.max(0.1, seg.duration)));
    var fadeAlpha = 1;
    if (localProgress < 0.08) fadeAlpha = localProgress / 0.08;
    else if (localProgress > 0.94) fadeAlpha = Math.max(0, (1 - localProgress) / 0.06);

    if (seg.kind === "opening" || seg.kind === "ending") {
      // 따뜻한 K-GAB 오프닝/엔딩 시네마 카드
      var grad = ctx.createLinearGradient(0, 0, cw, ch);
      grad.addColorStop(0, "#13203A");
      grad.addColorStop(0.55, "#1E3459");
      grad.addColorStop(1, "#163F34");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);

      // 금빛 액자 테두리
      ctx.save();
      ctx.globalAlpha = 0.85 * fadeAlpha;
      ctx.strokeStyle = "#D4A13E";
      ctx.lineWidth = isPortrait ? 6 : 5;
      ctx.strokeRect(34, 34, cw - 68, ch - 68);

      // 상단 배지
      ctx.fillStyle = "#F7DF9C";
      ctx.font = "700 " + (isPortrait ? 28 : 26) + "px 'Noto Sans KR', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        seg.kind === "opening" ? "🌿 지시적 자서전(K-GAB) · 영상 자서전" : "✨ 나의 생애사 기록을 마칩니다",
        cw / 2,
        ch * (isPortrait ? 0.36 : 0.34)
      );

      // 메인 제목 (줄바꿈)
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "900 " + (isPortrait ? 48 : 54) + "px 'Noto Serif KR', serif";
      var titleLines = wrapKoreanText(ctx, seg.title, cw - 130, 3);
      var lineH = isPortrait ? 68 : 74;
      var startY = ch * 0.47 - ((titleLines.length - 1) * lineH) / 2;
      titleLines.forEach(function (line, idx) {
        ctx.fillText(line, cw / 2, startY + idx * lineH);
      });

      // 하단 부제
      ctx.fillStyle = "rgba(255, 253, 249, 0.88)";
      ctx.font = "600 " + (isPortrait ? 24 : 24) + "px 'Noto Sans KR', sans-serif";
      var subLines = wrapKoreanText(ctx, seg.subtitle, cw - 140, 2);
      subLines.forEach(function (line, idx) {
        ctx.fillText(line, cw / 2, ch * (isPortrait ? 0.68 : 0.72) + idx * 36);
      });
      ctx.restore();

      return { segment: seg, sentenceSlot: null };
    }

    // 본편 챕터 렌더링 (사진 Ken Burns 줌인 / 짧은 영상 프레임)
    var asset = assetMap && assetMap[seg.chapterIndex];
    ctx.save();
    if (asset && asset.element && asset.ready) {
      var zoom = asset.type === "video" ? 1.0 : (1.0 + localProgress * 0.12);
      var panDir = (seg.chapterIndex % 2 === 0) ? 1 : -1;
      var panX = asset.type === "video" ? 0 : panDir * (localProgress - 0.5) * (isPortrait ? 24 : 38);
      var panY = asset.type === "video" ? 0 : -(localProgress - 0.5) * 16;
      drawCoverMedia(ctx, asset.element, cw, ch, zoom, panX, panY);
    } else {
      // 미디어 미로드 폴백 따뜻한 빈티지 그라데이션
      var bgGrad = ctx.createLinearGradient(0, 0, cw, ch);
      bgGrad.addColorStop(0, "#2C3E50");
      bgGrad.addColorStop(1, "#4A6572");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);
    }

    // 상단·하단 시네마 비네트 그라데이션 (자막 가독성 극대화)
    var topShade = ctx.createLinearGradient(0, 0, 0, ch * 0.22);
    topShade.addColorStop(0, "rgba(12, 20, 36, 0.72)");
    topShade.addColorStop(1, "rgba(12, 20, 36, 0)");
    ctx.fillStyle = topShade;
    ctx.fillRect(0, 0, cw, ch * 0.22);

    var botShade = ctx.createLinearGradient(0, ch * 0.58, 0, ch);
    botShade.addColorStop(0, "rgba(12, 20, 36, 0)");
    botShade.addColorStop(0.45, "rgba(12, 20, 36, 0.72)");
    botShade.addColorStop(1, "rgba(10, 16, 30, 0.94)");
    ctx.fillStyle = botShade;
    ctx.fillRect(0, ch * 0.58, cw, ch * 0.42);

    // 좌상단 장면 챕터 배지
    var badgeText = (seg.mediaType === "video" ? "🎬 " : "📷 ") + seg.subtitle;
    ctx.font = "800 " + (isPortrait ? 24 : 24) + "px 'Noto Sans KR', sans-serif";
    var badgeW = Math.min(cw - 64, ctx.measureText(badgeText).width + 44);
    drawRoundedRect(ctx, 32, 32, badgeW, 52, 26);
    ctx.fillStyle = "rgba(19, 32, 58, 0.84)";
    ctx.fill();
    ctx.strokeStyle = "rgba(212, 161, 62, 0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#FDE7B0";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, 54, 58, cw - 104);

    // 현재 시점의 문장 자막 선택
    var activeSlot = seg.sentences[seg.sentences.length - 1];
    for (var s = 0; s < seg.sentences.length; s++) {
      if (currentTime >= seg.sentences[s].start && currentTime <= seg.sentences[s].end) {
        activeSlot = seg.sentences[s];
        break;
      }
    }

    // 하단 시니어 고대비 대형 자막 박스
    var boxPadX = isPortrait ? 34 : 64;
    var boxW = cw - boxPadX * 2;
    var boxH = isPortrait ? 240 : 178;
    var boxY = ch - boxH - (isPortrait ? 52 : 34);

    drawRoundedRect(ctx, boxPadX, boxY, boxW, boxH, 20);
    ctx.fillStyle = "rgba(14, 22, 38, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // 자막 텍스트 (시니어 고대비 대형 글씨)
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var subFontSize = isPortrait ? 32 : 34;
    ctx.font = "800 " + subFontSize + "px 'Noto Sans KR', sans-serif";
    var subLines = wrapKoreanText(ctx, activeSlot ? activeSlot.text : seg.text, boxW - 56, 3);
    var subLineH = isPortrait ? 48 : 48;
    var textBlockH = subLines.length * subLineH;
    var firstLineY = boxY + (boxH - textBlockH) / 2 + subLineH / 2;

    subLines.forEach(function (line, idx) {
      ctx.fillText(line, cw / 2, firstLineY + idx * subLineH);
    });

    // 최하단 얇은 진행 바
    var totalPct = Math.max(0, Math.min(1, currentTime / Math.max(0.1, timeline.totalDuration)));
    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    ctx.fillRect(0, ch - 8, cw, 8);
    ctx.fillStyle = "#D4A13E";
    ctx.fillRect(0, ch - 8, cw * totalPct, 8);

    ctx.restore();
    return { segment: seg, sentenceSlot: activeSlot };
  }

  /* ------------------------------------------------------------------------
     5. 극장 세션 컨트롤러 (재생 + 자동 낭독 + BGM + MediaRecorder 동영상 저장)
     ------------------------------------------------------------------------ */
  function preloadChapterAssets(timeline) {
    var tasks = timeline.segments.map(function (seg) {
      if (seg.kind !== "chapter") return Promise.resolve(null);
      return new Promise(function (resolve) {
        if (!seg.mediaUrl) {
          resolve({ chapterIndex: seg.chapterIndex, type: "none", element: null, ready: false });
          return;
        }
        if (seg.mediaType === "video") {
          var v = document.createElement("video");
          v.muted = true;
          v.loop = true;
          v.playsInline = true;
          v.crossOrigin = "anonymous";
          v.preload = "auto";
          var done = false;
          var finish = function (ok) {
            if (done) return;
            done = true;
            resolve({ chapterIndex: seg.chapterIndex, type: "video", element: v, ready: ok });
          };
          v.onloadeddata = function () { finish(true); };
          v.onerror = function () { finish(false); };
          setTimeout(function () { finish(v.readyState >= 2); }, 2500);
          v.src = seg.mediaUrl;
        } else {
          var img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = function () {
            resolve({ chapterIndex: seg.chapterIndex, type: "image", element: img, ready: true });
          };
          img.onerror = function () {
            resolve({ chapterIndex: seg.chapterIndex, type: "image", element: null, ready: false });
          };
          img.src = seg.mediaUrl;
        }
      });
    });

    return Promise.all(tasks).then(function (list) {
      var map = {};
      list.forEach(function (item) {
        if (item && typeof item.chapterIndex === "number") {
          map[item.chapterIndex] = item;
        }
      });
      return map;
    });
  }

  function pickSupportedVideoMimeType() {
    if (typeof window.MediaRecorder === "undefined" || !window.MediaRecorder.isTypeSupported) {
      return "";
    }
    var candidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4"
    ];
    for (var i = 0; i < candidates.length; i++) {
      if (window.MediaRecorder.isTypeSupported(candidates[i])) {
        return candidates[i];
      }
    }
    return "";
  }

  function createTheaterPlayer(canvas) {
    var ctx = canvas.getContext("2d");
    var rafId = null;
    var audioCtx = null;
    var bgmSynth = null;
    var mixDest = null;
    var activeAudioEl = null;
    var activeAudioSource = null;
    var mediaRecorder = null;
    var recordedChunks = [];
    var assetMap = {};
    var stateObj = {
      isPlaying: false,
      isRecording: false,
      aspect: "16:9",
      bgmEnabled: true,
      bgmVolume: 0.35,
      timeline: null,
      startedAtMs: 0,
      lastSpokenKey: "",
      activeVideoChapterIdx: -1
    };

    function applyAspect(aspectKey) {
      var spec = ASPECT_SPECS[aspectKey] || ASPECT_SPECS["16:9"];
      stateObj.aspect = aspectKey === "9:16" ? "9:16" : "16:9";
      canvas.width = spec.width;
      canvas.height = spec.height;
    }

    function stopSpeechSynthesis() {
      try {
        if (window.speechSynthesis) {
          window.speechSynthesis.cancel();
        }
      } catch (e) {}
    }

    function speakKoreanLine(text) {
      if (!text || typeof window.speechSynthesis === "undefined") return;
      try {
        window.speechSynthesis.cancel();
        var utter = new SpeechSynthesisUtterance(text);
        utter.lang = "ko-KR";
        utter.rate = 0.92;
        utter.pitch = 1.0;
        window.speechSynthesis.speak(utter);
      } catch (e) {}
    }

    function pauseAllVideos() {
      Object.keys(assetMap).forEach(function (k) {
        var a = assetMap[k];
        if (a && a.type === "video" && a.element) {
          try { a.element.pause(); } catch (e) {}
        }
      });
      stateObj.activeVideoChapterIdx = -1;
    }

    function cleanupAudioResources() {
      stopSpeechSynthesis();
      if (bgmSynth) {
        bgmSynth.stop();
        bgmSynth = null;
      }
      if (activeAudioEl) {
        try {
          activeAudioEl.pause();
          activeAudioEl.src = "";
        } catch (e) {}
        activeAudioEl = null;
      }
      activeAudioSource = null;
      if (audioCtx) {
        try { if (audioCtx.close) audioCtx.close(); } catch (e) {}
        audioCtx = null;
      }
      mixDest = null;
    }

    function stop(onStopped) {
      stateObj.isPlaying = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      pauseAllVideos();

      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        try { mediaRecorder.stop(); } catch (e) {}
      }
      mediaRecorder = null;
      stateObj.isRecording = false;

      cleanupAudioResources();
      if (typeof onStopped === "function") onStopped();
    }

    function drawStaticPreview(timeline) {
      stateObj.timeline = timeline;
      applyAspect(stateObj.aspect);
      preloadChapterAssets(timeline).then(function (map) {
        assetMap = map;
        renderCinemaFrame(ctx, canvas, timeline, 0.5, assetMap, stateObj.aspect === "9:16");
      });
    }

    function play(options) {
      var opts = options || {};
      var timeline = opts.timeline;
      if (!timeline) return;

      stop();
      stateObj.timeline = timeline;
      applyAspect(opts.aspect || stateObj.aspect);

      preloadChapterAssets(timeline).then(function (map) {
        assetMap = map;
        stateObj.isPlaying = true;
        stateObj.isRecording = Boolean(opts.recordToFile);
        stateObj.lastSpokenKey = "";

        // Web Audio 믹서 초기화 (BGM + 내레이션 통합)
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          if (audioCtx.resume) {
            try { audioCtx.resume(); } catch (e) {}
          }
          mixDest = audioCtx.createMediaStreamDestination();
          bgmSynth = new PianoBgmSynth(audioCtx, mixDest, stateObj.bgmVolume);
          bgmSynth.setEnabled(stateObj.bgmEnabled);
          bgmSynth.start();
        }

        // 내레이션 오디오 결정:
        // ① AI 학습 복제 음성(MP3/WAV)이 있으면 전체 재생 & 믹서 연결
        // ② 없으면 오프닝에서 1단계 채집 실제 15초 내 목소리를 재생 & 믹서 연결 + 본편 자동 낭독
        var useAiVoice = Boolean(opts.aiVoiceUrl);
        var narrationUrl = useAiVoice ? opts.aiVoiceUrl : (opts.openingVoiceUrl || "");

        if (narrationUrl) {
          activeAudioEl = document.createElement("audio");
          activeAudioEl.crossOrigin = "anonymous";
          activeAudioEl.src = narrationUrl;
          activeAudioEl.volume = 1.0;

          if (audioCtx && mixDest) {
            try {
              activeAudioSource = audioCtx.createMediaElementSource(activeAudioEl);
              activeAudioSource.connect(audioCtx.destination);
              activeAudioSource.connect(mixDest);
            } catch (e) {}
          }

          activeAudioEl.play().catch(function () {});
        }

        // 동영상 파일 저장 모드일 때 Canvas + Audio MediaRecorder 시작
        if (stateObj.isRecording) {
          recordedChunks = [];
          try {
            var videoStream = canvas.captureStream ? canvas.captureStream(30) : null;
            if (!videoStream) {
              throw new Error("이 브라우저는 캔버스 동영상 녹화를 지원하지 않습니다.");
            }
            var tracks = videoStream.getVideoTracks().slice();
            if (mixDest && mixDest.stream) {
              mixDest.stream.getAudioTracks().forEach(function (t) { tracks.push(t); });
            }
            var combinedStream = new MediaStream(tracks);
            var mime = pickSupportedVideoMimeType();
            mediaRecorder = mime ? new MediaRecorder(combinedStream, { mimeType: mime }) : new MediaRecorder(combinedStream);

            mediaRecorder.ondataavailable = function (ev) {
              if (ev.data && ev.data.size > 0) {
                recordedChunks.push(ev.data);
              }
            };

            mediaRecorder.onstop = function () {
              if (recordedChunks.length > 0 && typeof opts.onRecorded === "function") {
                var outMime = (mediaRecorder && mediaRecorder.mimeType) || mime || "video/webm";
                var ext = outMime.indexOf("mp4") !== -1 ? "mp4" : "webm";
                var outBlob = new Blob(recordedChunks, { type: outMime });
                opts.onRecorded(outBlob, ext);
              }
              recordedChunks = [];
            };

            mediaRecorder.start(400);
          } catch (recErr) {
            stateObj.isRecording = false;
            if (typeof opts.onError === "function") {
              opts.onError(recErr.message || "영상 파일 저장 준비 중 오류가 발생했습니다.");
            }
          }
        }

        stateObj.startedAtMs = performance.now();

        var frameLoop = function (nowMs) {
          if (!stateObj.isPlaying) return;

          var elapsedSec = (nowMs - stateObj.startedAtMs) / 1000;
          if (useAiVoice && activeAudioEl && !activeAudioEl.paused && isFinite(activeAudioEl.currentTime) && activeAudioEl.currentTime > 0) {
            elapsedSec = Math.max(elapsedSec, activeAudioEl.currentTime);
          }

          if (elapsedSec >= timeline.totalDuration) {
            renderCinemaFrame(ctx, canvas, timeline, timeline.totalDuration, assetMap, stateObj.aspect === "9:16");
            if (typeof opts.onProgress === "function") {
              opts.onProgress(timeline.totalDuration, timeline.totalDuration, "엔딩 크레딧");
            }
            stop(opts.onComplete);
            return;
          }

          // 오프닝 내 목소리가 끝나고 본편으로 넘어갈 때 오프닝 샘플 오디오는 부드럽게 정지
          if (!useAiVoice && activeAudioEl && !activeAudioEl.paused) {
            var openingEnd = timeline.segments[0] ? timeline.segments[0].end : 5.0;
            if (elapsedSec >= openingEnd) {
              try { activeAudioEl.pause(); } catch (e) {}
            }
          }

          var rendered = renderCinemaFrame(ctx, canvas, timeline, elapsedSec, assetMap, stateObj.aspect === "9:16");

          if (rendered && rendered.segment) {
            var seg = rendered.segment;

            // 비디오 챕터일 때 해당 숨김 <video> 자동 재생
            if (seg.kind === "chapter" && seg.mediaType === "video") {
              if (stateObj.activeVideoChapterIdx !== seg.chapterIndex) {
                pauseAllVideos();
                var vAsset = assetMap[seg.chapterIndex];
                if (vAsset && vAsset.element) {
                  vAsset.element.muted = true;
                  vAsset.element.currentTime = 0;
                  vAsset.element.play().catch(function () {});
                  stateObj.activeVideoChapterIdx = seg.chapterIndex;
                }
              }
            } else if (stateObj.activeVideoChapterIdx !== -1) {
              pauseAllVideos();
            }

            // 기본 미리보기 모드일 때 장면 문장 바뀔 때마다 자동 한국어 낭독
            if (!useAiVoice && seg.kind === "chapter" && rendered.sentenceSlot) {
              var key = seg.chapterIndex + "_" + rendered.sentenceSlot.index;
              if (stateObj.lastSpokenKey !== key) {
                stateObj.lastSpokenKey = key;
                speakKoreanLine(rendered.sentenceSlot.text);
              }
            }

            if (typeof opts.onProgress === "function") {
              var label = seg.kind === "opening"
                ? "오프닝 (내 목소리 인트로)"
                : (seg.kind === "ending" ? "엔딩 크레딧" : seg.subtitle);
              opts.onProgress(elapsedSec, timeline.totalDuration, label);
            }
          }

          rafId = requestAnimationFrame(frameLoop);
        };

        rafId = requestAnimationFrame(frameLoop);
      });
    }

    return {
      setAspect: function (aspectKey) {
        applyAspect(aspectKey);
        if (stateObj.timeline && !stateObj.isPlaying) {
          renderCinemaFrame(ctx, canvas, stateObj.timeline, 0.5, assetMap, stateObj.aspect === "9:16");
        }
      },
      setBgmEnabled: function (flag) {
        stateObj.bgmEnabled = Boolean(flag);
        if (bgmSynth) bgmSynth.setEnabled(stateObj.bgmEnabled);
      },
      setBgmVolume: function (vol) {
        stateObj.bgmVolume = Math.max(0, Math.min(1, Number(vol) || 0));
        if (bgmSynth) bgmSynth.setVolume(stateObj.bgmVolume);
      },
      getState: function () { return stateObj; },
      drawStaticPreview: drawStaticPreview,
      play: play,
      stop: stop
    };
  }

  return {
    ASPECT_SPECS: ASPECT_SPECS,
    encodeFloat32ToWavBlob: encodeFloat32ToWavBlob,
    convertAudioUrlToWavBlob: convertAudioUrlToWavBlob,
    splitToSubtitleSentences: splitToSubtitleSentences,
    parseChaptersFromStage3Data: parseChaptersFromStage3Data,
    buildTimeline: buildTimeline,
    createTheaterPlayer: createTheaterPlayer
  };
})();
