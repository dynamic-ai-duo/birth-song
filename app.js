(function () {
  "use strict";

  const PAGE_SIZE = 5;        // 한 번에 보여 줄 곡 수 (노출 기준은 기획안 미결 3: 임시로 "전체를 5곡씩 더 보기")
  const MIN_YEAR = 1900;      // 임시 기준: 기획안에 없는 입력 하한

  const $ = (id) => document.getElementById(id);
  const views = ["input", "result", "loading", "error"].reduce((acc, k) => {
    acc[k] = $("view-" + k);
    return acc;
  }, {});

  const els = {
    form: $("date-form"),
    year: $("in-year"), month: $("in-month"), day: $("in-day"),
    formError: $("form-error"),
    submit: $("submit-btn"),
    chips: $("sample-chips"),
    resultDate: $("result-date"),
    notice: $("notice"), list: $("song-list"), more: $("more-btn"),
    retry: $("retry-btn"), errorRetry: $("error-retry"), errorBack: $("error-back"),
    source: $("source-label"),
    resultHead: $("result-head"), listHead: $("list-head"), recNotice: $("rec-notice"),
    othersBtn: $("others-btn"), retry2: $("retry-btn2"), emptyActions: $("empty-actions"),
    sheet: $("sheet"), sheetClose: $("sheet-close"),
    rec: $("rec"), audio: $("audio"), disc: $("disc"), discLabel: $("disc-label"),
    recWhen: $("rec-when"), recWhat: $("rec-what"), recTitle: $("rec-title"), recArtist: $("rec-artist"),
    heroPlay: $("hero-play"), heroNote: $("hero-note"), nowBar: $("now-bar"),
  };

  let lastIso = null;     // 마지막으로 조회한 날짜 (다시 시도용)
  let shown = 0;
  let current = [];       // 지금 결과 화면의 곡 목록

  els.source.textContent = window.SongSource.label;
  $("sample-note").textContent = window.SongSource.note || "";

  // ---------- 화면 전환 ----------
  function show(name) {
    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== name; });
    window.scrollTo(0, 0);
  }

  // ---------- 날짜 유틸 ----------
  const pad = (n, len = 2) => String(n).padStart(len, "0");
  const toIso = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate(); // m은 1~12, 0일 = 전달 말일 (윤년 반영)
  }

  function todayParts() {
    const t = new Date();
    return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
  }

  function formatKorean(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return `${y}년 ${m}월 ${d}일`;
  }

  // ---------- 입력 검사 (F1, AC3) ----------
  function validate(yRaw, mRaw, dRaw) {
    const y = yRaw.trim(), m = mRaw.trim(), d = dRaw.trim();
    if (!y || !m || !d) return { ok: false, field: !y ? "year" : !m ? "month" : "day", msg: "연, 월, 일을 모두 입력해 주세요." };
    if (![y, m, d].every((v) => /^\d+$/.test(v))) {
      const bad = !/^\d+$/.test(y) ? "year" : !/^\d+$/.test(m) ? "month" : "day";
      return { ok: false, field: bad, msg: "숫자만 입력해 주세요." };
    }
    const yn = Number(y), mn = Number(m), dn = Number(d);
    if (yn < MIN_YEAR) return { ok: false, field: "year", msg: `${MIN_YEAR}년 이후 날짜를 입력해 주세요.` };
    if (mn < 1 || mn > 12) return { ok: false, field: "month", msg: "존재하지 않는 날짜예요. 월은 1~12 사이로 입력해 주세요." };
    if (dn < 1 || dn > daysInMonth(yn, mn)) {
      return { ok: false, field: "day", msg: `존재하지 않는 날짜예요. ${yn}년 ${mn}월은 ${daysInMonth(yn, mn)}일까지 있어요.` };
    }
    const t = todayParts();
    if (yn * 10000 + mn * 100 + dn > t.y * 10000 + t.m * 100 + t.d) {
      return { ok: false, field: "year", msg: "미래 날짜는 조회할 수 없어요. 오늘까지의 날짜를 입력해 주세요." };
    }
    return { ok: true, iso: toIso(yn, mn, dn) };
  }

  function setFormError(msg, field) {
    [els.year, els.month, els.day].forEach((el) => el.removeAttribute("aria-invalid"));
    if (!msg) { els.formError.hidden = true; els.formError.textContent = ""; return; }
    els.formError.textContent = msg;
    els.formError.hidden = false;
    const target = { year: els.year, month: els.month, day: els.day }[field];
    if (target) { target.setAttribute("aria-invalid", "true"); target.focus(); }
  }

  // ---------- 곡 카드 (F2) ----------
  function hashHue(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h % 360;
  }

  function youtubeUrl(song) {
    return "https://www.youtube.com/results?search_query=" + encodeURIComponent(`${song.artist} ${song.title}`);
  }

  function coverEl(song) {
    const box = document.createElement("div");
    if (song.cover) {
      box.className = "cover";
      const img = document.createElement("img");
      img.src = song.cover;
      img.alt = `${song.title} 앨범 커버`;
      img.loading = "lazy";
      // 이미지를 불러오지 못하면 다음 후보(Cover Art Archive)를, 그것도 없으면 생성 이미지로 대체
      img.onerror = () => { box.replaceWith(coverEl({ ...song, cover: song.coverFallback && song.coverFallback !== song.cover ? song.coverFallback : null, coverFallback: null })); };
      box.appendChild(img);
      return box;
    }
    const hue = hashHue((song.album || "") + song.title);
    box.className = "cover gen";
    box.style.background = `linear-gradient(145deg, hsl(${hue} 42% 48%), hsl(${(hue + 40) % 360} 46% 28%))`;
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", `${song.title} 앨범 커버(이미지 없음)`);
    const label = document.createElement("b");
    label.textContent = song.album || song.title;
    box.appendChild(label);
    return box;
  }

  const WEEKDAYS = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
  const weekday = (iso) => { const [y, m, d] = iso.split("-").map(Number); return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };
  const isAlbum = (song) => song.kind === "앨범" || song.kind === "EP";

  // ---------- 목록의 곡 카드 ----------
  const PV_LABEL = "▶ LP에 올려 듣기";

  function songEl(song) {
    const li = document.createElement("li");
    li.className = "song";
    li.appendChild(coverEl(song));

    const info = document.createElement("div");
    info.className = "info";

    const title = document.createElement("div");
    title.className = "song-title";
    title.textContent = song.title;

    const artist = document.createElement("div");
    artist.className = "artist";
    artist.textContent = song.artist;

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `${[song.kind, song.album].filter(Boolean).join(" · ")} · ${formatKorean(song.date)} 발매`;

    const yt = document.createElement("a");
    yt.className = "yt";
    yt.href = youtubeUrl(song);
    yt.target = "_blank";
    yt.rel = "noopener noreferrer";
    yt.textContent = "유튜브";
    yt.setAttribute("aria-label", `${song.artist} 「${song.title}」 유튜브에서 검색해 듣기 (새 탭)`);

    const pv = document.createElement("button");
    pv.type = "button";
    pv.className = "pv";
    pv.textContent = PV_LABEL;
    pv.setAttribute("aria-label", `「${song.title}」 위 LP에 올려 30초 미리 듣기`);
    pv.addEventListener("click", () => {
      userPicked = true;
      closeSheet();
      setHero(song);
      playHero();
    });

    const links = document.createElement("div");
    links.className = "links";
    links.append(pv, yt);

    info.append(title, artist, meta, links);
    li.appendChild(info);
    song._li = li; song._pv = pv;
    if (song === heroSong) li.classList.add("on");
    return li;
  }

  function renderMore() {
    const next = current.slice(shown, shown + PAGE_SIZE);
    next.forEach((s) => els.list.appendChild(songEl(s)));
    shown += next.length;
    const remain = current.length - shown;
    els.more.hidden = remain <= 0;
    if (remain > 0) els.more.textContent = `더 보기 (${remain}곡 남음)`;
  }

  function renderResult({ iso, songs, notice, headingIso }) {
    stopAudio();
    heroSong = null; userPicked = false;
    current = songs;
    shown = 0;
    els.list.replaceChildren();
    closeSheet();
    const has = songs.length > 0;
    document.body.classList.toggle("one-page", has); // 곡이 있으면 휴대폰 한 화면에 딱 맞게
    els.rec.hidden = !has;
    els.resultHead.hidden = has;
    els.emptyActions.hidden = has;
    els.resultDate.textContent = formatKorean(headingIso || iso);
    els.listHead.textContent = `같은 날 나온 노래 ${songs.length}곡`;
    els.othersBtn.hidden = songs.length < 2;
    els.othersBtn.textContent = `같은 날 나온 다른 노래 ${songs.length - 1}곡 ▴`;
    // 안내 문구: 곡이 있으면 LP 위에 작게, 없으면 원래 자리에
    const box = has ? els.recNotice : els.notice;
    const other = has ? els.notice : els.recNotice;
    other.hidden = true; other.textContent = "";
    box.textContent = notice || ""; box.hidden = !notice;
    if (has) {
      PixelStage.setTheme(PixelStage.themeFor(songs[0].date));
      setHero(songs[0]);
    }
    renderMore();
    show("result");
    PixelStage.fit(); // 배경이 보이게 된 뒤 화면 크기에 맞춘다
    if (has) pickFeatured(songs);
  }

  // ---------- 그날의 레코드 (대표곡) ----------
  let heroSong = null;     // 지금 LP에 올라간 곡
  let heroLoaded = false;  // 그 곡의 음원을 오디오에 넣었는지
  let userPicked = false;  // 사용자가 직접 곡을 고른 뒤에는 대표곡을 자동으로 바꾸지 않는다

  function setHero(song) {
    if (heroSong === song) return;
    stopAudio();
    if (heroSong && heroSong._li) heroSong._li.classList.remove("on");
    heroSong = song;
    if (song._li) song._li.classList.add("on");

    els.recWhen.textContent = `${formatKorean(song.date)} ${weekday(song.date)}`;
    els.recWhat.textContent = `이날 세상에 나온 ${isAlbum(song) ? "앨범" : "노래"}`;
    els.recTitle.textContent = song.title;
    els.recArtist.textContent = `${song.artist} · ${song.kind}`;

    // LP 가운데 라벨 = 앨범 커버
    const label = coverEl(song);
    label.classList.add("label-cover");
    els.discLabel.replaceChildren(label);

    els.heroPlay.disabled = false;
    els.heroNote.textContent = "";
    syncPlayer();
  }

  async function playHero() {
    const song = heroSong;
    if (!song) return;
    if (heroLoaded) { if (els.audio.paused) els.audio.play(); else els.audio.pause(); return; }
    els.heroPlay.disabled = true;
    els.heroNote.textContent = "미리 듣기를 찾는 중…";
    let found;
    try { found = await findPreview(song); } catch (e) { found = undefined; }
    if (heroSong !== song) return; // 찾는 사이에 다른 곡으로 바뀜
    if (!found) {
      els.heroPlay.disabled = found === null;
      els.heroNote.textContent = found === null
        ? "이 곡은 미리 듣기가 없어요. 목록의 유튜브 링크로 들어 보세요."
        : "미리 듣기를 불러오지 못했어요. 다시 눌러 주세요.";
      if (found === null) markNoPreview(song);
      return;
    }
    els.heroPlay.disabled = false;
    els.heroNote.textContent = "";
    heroLoaded = true;
    els.audio.src = found.url;
    els.audio.play().catch(() => { els.heroNote.textContent = "재생하지 못했어요. 다시 눌러 주세요."; heroLoaded = false; });
  }

  function markNoPreview(song) {
    if (song._pv) { song._pv.textContent = "미리 듣기 없음"; song._pv.disabled = true; }
  }

  // 미리 듣기가 되는 곡을 대표로: 앞에서부터 3곡까지 찾아보고, 처음 찾은 곡을 LP에 올린다.
  async function pickFeatured(songs) {
    for (const song of songs.slice(0, 3)) {
      let found = null;
      try { found = await findPreview(song); } catch (e) { return; }
      if (current !== songs || userPicked) return;
      if (found) { setHero(song); return; }
      markNoPreview(song);
    }
  }

  // ---------- 미리 듣기 (iTunes Search API, 30초) ----------
  // "아티스트 곡명"(영어 이름 우선)으로 검색해 아티스트·곡명이 맞는 곡의 previewUrl을 쓴다.
  const ITUNES = "https://itunes.apple.com/search";
  const norm = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const looseMatch = (a, b) => { const x = norm(a), y = norm(b); return !!x && !!y && (x.includes(y) || y.includes(x)); };
  const previewCache = new Map();

  async function itunesSongs(term) {
    const q = new URLSearchParams({ term, entity: "song", limit: "10" });
    const res = await fetch(`${ITUNES}?${q}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error("iTunes HTTP " + res.status);
    return (await res.json()).results || [];
  }

  function findPreview(song) {
    const key = `${song.date}|${song.title}|${song.artist}`;
    if (!previewCache.has(key)) {
      const job = (async () => {
        const titles = [...new Set([song.titleEn, song.title].filter(Boolean))].slice(0, 2);
        const names = [...(song.artistsEn || []), ...song.artist.split(", ")].filter((a) => a && a !== "아티스트 정보 없음");
        const artists = [...new Set(names)].slice(0, 2);
        for (const artist of artists) {
          for (const title of titles) {
            const hit = (await itunesSongs(`${artist} ${title}`)).find((r) => r.previewUrl
              && looseMatch(r.artistName, artist)
              && (looseMatch(r.trackName, title) || looseMatch(r.collectionName, title)));
            if (hit) return { url: hit.previewUrl };
          }
        }
        return null;
      })();
      job.catch(() => previewCache.delete(key)); // 네트워크 실패는 저장하지 않아 다음에 다시 찾는다
      previewCache.set(key, job);
    }
    return previewCache.get(key);
  }

  // 오디오의 실제 상태에 화면(버튼·LP·캐릭터)을 맞춘다.
  function syncPlayer() {
    const on = heroLoaded && !els.audio.paused;
    PixelStage.setPlaying(on);
    els.disc.classList.toggle("on", on);
    if (!els.heroPlay.disabled || on) els.heroPlay.textContent = on ? "❚❚ 일시 정지" : "▶ 30초 미리 듣기";
    if (heroSong && heroSong._pv && !heroSong._pv.disabled) heroSong._pv.textContent = on ? "♪ 듣는 중" : PV_LABEL;
  }

  function stopAudio() {
    heroLoaded = false;
    els.audio.pause();
    els.audio.removeAttribute("src");
    els.audio.load();
    els.nowBar.style.width = "0%";
    if (heroSong && heroSong._pv && !heroSong._pv.disabled) heroSong._pv.textContent = PV_LABEL;
    syncPlayer();
  }

  // ---------- 같은 날 나온 다른 노래 (아래에서 올라오는 목록) ----------
  function openSheet() {
    els.sheet.hidden = false;
    document.body.classList.add("sheet-open");
    els.sheetClose.focus();
  }
  function closeSheet() {
    if (els.sheet.hidden) return;
    els.sheet.hidden = true;
    document.body.classList.remove("sheet-open");
    if (!els.othersBtn.hidden) els.othersBtn.focus();
  }
  els.othersBtn.addEventListener("click", openSheet);
  els.sheetClose.addEventListener("click", closeSheet);
  els.sheet.addEventListener("click", (e) => { if (e.target === els.sheet) closeSheet(); }); // 바깥 누르면 닫기
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });

  els.heroPlay.addEventListener("click", playHero);
  els.audio.addEventListener("play", syncPlayer);
  els.audio.addEventListener("pause", syncPlayer);
  els.audio.addEventListener("ended", () => { els.audio.currentTime = 0; syncPlayer(); });
  els.audio.addEventListener("timeupdate", () => {
    const total = els.audio.duration > 0 ? els.audio.duration : 30;
    els.nowBar.style.width = Math.min(100, (els.audio.currentTime / total) * 100) + "%";
  });
  PixelStage.mount($("stage"));
  PixelStage.setCharX(0.84); // 캐릭터는 오른쪽 아래, 가운데는 LP 자리

  // ---------- 조회 흐름 ----------
  async function search(iso) {
    lastIso = iso;
    history.replaceState(null, "", `${location.pathname}${location.search}#${iso}`);
    show("loading");
    try {
      const songs = await window.SongSource.getByDate(iso);
      if (songs.length > 0) {
        renderResult({ iso, songs });
        return;
      }
      // 그날 발매된 곡이 없을 때: 안내 + 가장 가까운 날짜의 발매곡 (AC2)
      const near = await window.SongSource.getNearest(iso);
      if (near && near.songs.length > 0) {
        renderResult({
          iso,
          songs: near.songs,
          headingIso: iso,
          notice: `${formatKorean(iso)}에 발매된 곡을 찾지 못했어요. 가장 가까운 ${formatKorean(near.date)}에 발매된 곡을 대신 보여 드려요.`,
        });
      } else {
        renderResult({
          iso,
          songs: [],
          notice: `${formatKorean(iso)}에 발매된 곡을 찾지 못했어요. 다른 날짜를 입력해 보세요.`,
        });
      }
    } catch (e) {
      show("error"); // 출처 연결 실패
    }
  }

  // ---------- 이벤트 ----------
  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = validate(els.year.value, els.month.value, els.day.value);
    if (!r.ok) { setFormError(r.msg, r.field); return; }
    setFormError(null);
    search(r.iso);
  });

  [els.year, els.month, els.day].forEach((el) => el.addEventListener("input", () => setFormError(null)));

  els.more.addEventListener("click", renderMore);

  function backToInput() {
    stopAudio();
    closeSheet();
    document.body.classList.remove("one-page");
    history.replaceState(null, "", location.pathname + location.search);
    show("input");
    els.year.focus();
  }
  els.retry.addEventListener("click", backToInput);
  els.retry2.addEventListener("click", backToInput);
  els.errorBack.addEventListener("click", backToInput);
  els.errorRetry.addEventListener("click", () => { if (lastIso) search(lastIso); else backToInput(); });

  // 샘플 날짜 버튼
  window.SongSource.sampleDates().forEach(({ date, count }) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.innerHTML = "";
    b.append(document.createTextNode(formatKorean(date)));
    if (count) {
      const small = document.createElement("small");
      small.textContent = `${count}곡`;
      b.appendChild(small);
    }
    b.addEventListener("click", () => {
      const [y, m, d] = date.split("-").map(Number);
      els.year.value = y; els.month.value = m; els.day.value = d;
      setFormError(null);
      search(date);
    });
    els.chips.appendChild(b);
  });
  // 곡이 없는 날(대체 결과 확인용)
  if (window.SongSource.noResultDate) {
    const nd = window.SongSource.noResultDate;
    const none = document.createElement("button");
    none.type = "button";
    none.className = "chip";
    none.textContent = formatKorean(nd);
    const noneSmall = document.createElement("small");
    noneSmall.textContent = "대체 결과 확인";
    none.appendChild(noneSmall);
    none.addEventListener("click", () => {
      const [y, mo, d] = nd.split("-").map(Number);
      els.year.value = y; els.month.value = mo; els.day.value = d;
      setFormError(null);
      search(nd);
    });
    els.chips.appendChild(none);
  }

  // 주소의 #YYYY-MM-DD 로 바로 열기
  const m = location.hash.match(/^#(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const r = validate(m[1], m[2], m[3]);
    if (r.ok) {
      els.year.value = Number(m[1]); els.month.value = Number(m[2]); els.day.value = Number(m[3]);
      search(r.iso);
    }
  }
})();
