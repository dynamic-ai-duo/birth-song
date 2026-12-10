/*
 * 발매곡 데이터 어댑터
 *
 * 기본은 실제 데이터(apiSource: Wikidata)를 쓰고, 주소 끝에 ?source=sample 을 붙이면 샘플 데이터를 씁니다.
 * 샘플 곡은 모두 가상의 곡이며 실제 발매 정보가 아닙니다.
 *
 * 화면(app.js)이 기대하는 인터페이스
 *   SongSource.getByDate("YYYY-MM-DD")  -> Promise<Song[]>   그날 발매된 곡
 *   SongSource.getNearest("YYYY-MM-DD") -> Promise<{ date: "YYYY-MM-DD", songs: Song[] } | null>
 *   Song = { title, artist, album, date: "YYYY-MM-DD", cover?: string(이미지 URL, 없으면 생성 이미지) }
 */
(function () {
  const SAMPLE = [
    // 1995-05-15 (3곡)
    ["1995-05-15", "달빛 정거장", "새벽 라디오", "밤의 노선도"],
    ["1995-05-15", "열두 시의 우산", "푸른 필름", "비 오는 날의 기록"],
    ["1995-05-15", "손 편지", "오월의 합창단", "첫 번째 우체통"],
    // 2000-02-29 (윤년, 2곡)
    ["2000-02-29", "사 년에 한 번", "윤일 클럽", "29"],
    ["2000-02-29", "없는 날의 노래", "달력 속 사람들", "빈 칸"],
    // 2003-10-10 (8곡, 더보기 확인용)
    ["2003-10-10", "가을 문턱", "은행나무 길", "노란 편지"],
    ["2003-10-10", "카세트 B면", "테이프 소년", "되감기"],
    ["2003-10-10", "골목 끝 레코드점", "동네 오케스트라", "골목 풍경"],
    ["2003-10-10", "열 번째 달", "시월 이십 일", "열 번째"],
    ["2003-10-10", "버스 맨 뒷자리", "종점 클럽", "마지막 정류장"],
    ["2003-10-10", "라디오 신청곡", "오후 두 시", "사연 도착"],
    ["2003-10-10", "아날로그 하트", "턴테이블 걸", "분당 33회전"],
    ["2003-10-10", "창가의 먼지", "느린 오후", "햇살 조각"],
    // 2010-07-07 (1곡)
    ["2010-07-07", "칠월 칠석", "은하수 다리", "견우와 직녀"],
    // 2015-03-14 (4곡)
    ["2015-03-14", "화이트데이 전야", "사탕 가게", "달콤한 숫자"],
    ["2015-03-14", "파이의 밤", "원주율 밴드", "3.14"],
    ["2015-03-14", "봄이 오는 소리", "개나리 합창", "삼월"],
    ["2015-03-14", "교복 마지막 학기", "졸업 앨범", "서랍 속 사진"],
    // 2021-12-25 (3곡)
    ["2021-12-25", "눈 내리는 편의점", "겨울 야간조", "따뜻한 캔커피"],
    ["2021-12-25", "트리 불빛", "성탄 전야", "깜빡이는 밤"],
    ["2021-12-25", "혼자 먹는 케이크", "일인분 파티", "촛불 하나"],
    // 2024-05-05 (2곡)
    ["2024-05-05", "어린이날 어른이", "큰 아이들", "다시 열 살"],
    ["2024-05-05", "놀이공원 폐장 시간", "회전목마", "마지막 퍼레이드"],
  ].map(([date, title, artist, album]) => ({ date, title, artist, album }));

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 샘플 단계에서 "출처 연결 실패" 화면을 확인하기 위한 장치: 주소 끝에 ?fail=1
  function shouldFail() {
    return new URLSearchParams(location.search).get("fail") === "1";
  }

  function toNum(iso) {
    return Number(iso.replaceAll("-", ""));
  }

  function dayIndex(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return Math.round(Date.UTC(y, m - 1, d) / 86400000);
  }

  // 샘플 곡(가상 데이터). 주소에 ?source=sample 을 붙이면 이 출처를 쓴다.
  const sampleSource = {
    label: "샘플 데이터 (가상의 곡, 실제 발매 정보 아님)",
    note: "지금은 가상의 샘플 곡으로 동작해요. 실제 곡이 아니에요.",

    async getByDate(iso) {
      await sleep(350);
      if (shouldFail()) throw new Error("source unavailable");
      return SAMPLE.filter((s) => s.date === iso);
    },

    async getNearest(iso) {
      await sleep(200);
      if (shouldFail()) throw new Error("source unavailable");
      if (SAMPLE.length === 0) return null;
      const target = dayIndex(iso);
      let best = null;
      for (const s of SAMPLE) {
        const diff = Math.abs(dayIndex(s.date) - target);
        // 거리가 같으면 더 과거의 날짜를 택한다.
        if (best === null || diff < best.diff || (diff === best.diff && toNum(s.date) < toNum(best.date))) {
          best = { diff, date: s.date };
        }
      }
      return { date: best.date, songs: SAMPLE.filter((s) => s.date === best.date) };
    },

    // 화면의 "샘플 날짜로 해 보기" 버튼용
    sampleDates() {
      const counts = new Map();
      SAMPLE.forEach((s) => counts.set(s.date, (counts.get(s.date) || 0) + 1));
      return [...counts.entries()].map(([date, count]) => ({ date, count }));
    },
    noResultDate: "1999-01-01",
  };

  // 실제 데이터: 브라우저에서 Wikidata(날짜 조회)를 바로 부르고, 앨범 커버는 Cover Art Archive에서 가져온다.
  // 서버 없이 동작해야 GitHub Pages 같은 정적 호스팅에 올릴 수 있다. (Wikidata SPARQL은 CORS를 허용한다)
  //
  // 왜 MusicBrainz로 날짜를 찾지 않는가: MusicBrainz 검색은 발매일을 "일 단위"로 정확히 걸러 주지 않는다.
  // (date:2003-10-10 으로 검색해도 2003년 발매 전체 45,191건이 연도 일치로 섞여 나옴)
  const ENDPOINT = "https://query.wikidata.org/sparql";
  const TIMEOUT_MS = 30000;

  // 작품 종류: Wikidata 항목 → 화면에 보일 이름과 정렬 우선순위
  const TYPES = {
    Q134556: { label: "싱글", rank: 0 },
    Q7366: { label: "노래", rank: 0 },
    Q169930: { label: "EP", rank: 1 },
    Q482994: { label: "앨범", rank: 2 },
  };

  function shiftIso(iso, days) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  }

  function datesBetween(fromIso, toIso) {
    const out = [];
    for (let d = fromIso; d <= toIso; d = shiftIso(d, 1)) out.push(d);
    return out;
  }

  function buildQuery(fromIso, toIso) {
    // 범위 필터(FILTER)는 Wikidata에서 시간 초과가 나서, 날짜를 하나씩 나열(VALUES)해 정확히 일치시키는 방식으로 조회한다.
    const values = datesBetween(fromIso, toIso).map((d) => `"${d}T00:00:00Z"^^xsd:dateTime`).join(" ");
    return `
SELECT ?item ?itemLabel ?artistLabel ?titleEn ?artistEn ?type ?t ?image ?mbid WHERE {
  VALUES ?t { ${values} }
  ?v wikibase:timeValue ?t ; wikibase:timePrecision 11 .
  ?item p:P577/psv:P577 ?v .
  VALUES ?type { wd:Q482994 wd:Q134556 wd:Q7366 wd:Q169930 }
  ?item wdt:P31 ?type .
  OPTIONAL { ?item wdt:P175 ?artist . OPTIONAL { ?artist rdfs:label ?artistEn . FILTER(LANG(?artistEn) IN ("en", "mul", "en-gb", "en-us")) } }
  OPTIONAL { ?item wdt:P18 ?image . }
  OPTIONAL { ?item wdt:P436 ?mbid . }
  OPTIONAL { ?item rdfs:label ?titleEn . FILTER(LANG(?titleEn) IN ("en", "mul", "en-gb", "en-us")) }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "ko,en". }
} LIMIT 400`;
  }

  const cache = new Map(); // 같은 화면에서 다시 찾을 때 재사용

  async function runSparql(fromIso, toIso) {
    const key = `${fromIso}..${toIso}`;
    if (cache.has(key)) return cache.get(key);
    const url = ENDPOINT + "?format=json&query=" + encodeURIComponent(buildQuery(fromIso, toIso));
    const res = await fetch(url, {
      headers: { Accept: "application/sparql-results+json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error("Wikidata HTTP " + res.status);
    const rows = (await res.json()).results.bindings;
    cache.set(key, rows);
    return rows;
  }

  const isQid = (s) => /^Q\d+$/.test(s || "");
  const lastSegment = (uri) => (uri || "").split("/").pop();

  function coverUrl(s) {
    // 1순위: Wikidata에 연결된 이미지(Wikimedia Commons), 2순위: Cover Art Archive
    if (s.image) {
      const https = s.image.replace(/^http:\/\//, "https://");
      return https + (https.includes("?") ? "&" : "?") + "width=300";
    }
    if (s.mbid) return `https://coverartarchive.org/release-group/${s.mbid}/front-250`;
    return null;
  }

  function normalize(rows) {
    const byItem = new Map();
    for (const r of rows) {
      const id = lastSegment(r.item.value);
      const title = r.itemLabel && r.itemLabel.value;
      if (!title || isQid(title)) continue; // 이름이 없는 항목은 제외
      const rec = byItem.get(id) || {
        title, artists: new Set(), artistsEn: new Set(), titleEn: null, typeId: lastSegment(r.type.value), date: r.t.value.slice(0, 10), image: null, mbid: null,
      };
      // 미리 듣기(iTunes)는 영어 이름으로 찾아야 잘 나와서 영어 이름도 같이 받아 둔다.
      if (r.titleEn && !rec.titleEn) rec.titleEn = r.titleEn.value;
      if (r.artistEn) rec.artistsEn.add(r.artistEn.value);
      const a = r.artistLabel && r.artistLabel.value;
      if (a && !isQid(a)) rec.artists.add(a);
      if (r.image && !rec.image) rec.image = r.image.value;
      if (r.mbid && !rec.mbid) rec.mbid = r.mbid.value;
      byItem.set(id, rec);
    }

    // 같은 제목·아티스트(예: 노래와 싱글로 따로 등록된 경우)는 하나로 합친다.
    const merged = new Map();
    for (const rec of byItem.values()) {
      const artist = [...rec.artists].join(", ");
      const key = `${rec.date}|${rec.title.toLowerCase()}|${artist.toLowerCase()}`;
      const kind = TYPES[rec.typeId] || { label: "음반", rank: 3 };
      const cur = merged.get(key);
      if (!cur) {
        merged.set(key, { title: rec.title, artist, titleEn: rec.titleEn, artistsEn: [...rec.artistsEn], kind: kind.label, rank: kind.rank, date: rec.date, image: rec.image, mbid: rec.mbid });
      } else {
        if (kind.rank < cur.rank) { cur.kind = kind.label; cur.rank = kind.rank; }
        cur.image = cur.image || rec.image;
        cur.mbid = cur.mbid || rec.mbid;
      }
    }

    return [...merged.values()]
      .sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title, "ko"))
      .map((s) => ({
        title: s.title,
        artist: s.artist || "아티스트 정보 없음",
        titleEn: s.titleEn || null,
        artistsEn: s.artistsEn,
        kind: s.kind,
        date: s.date,
        cover: coverUrl(s),
        coverFallback: s.mbid ? `https://coverartarchive.org/release-group/${s.mbid}/front-250` : null,
      }));
  }

  const apiSource = {
    label: "Wikidata · 앨범 커버는 Cover Art Archive",
    note: "Wikidata에 등록된 작품만 나와요. 등록되지 않은 곡은 보이지 않을 수 있어요.",

    async getByDate(iso) {
      return normalize(await runSparql(iso, iso));
    },

    async getNearest(iso) {
      // 범위를 넓혀 가며 찾는다. 날짜를 나열하는 방식이라 범위가 너무 넓으면 Wikidata가 거절하므로 90일까지만 본다.
      const spans = [3, 7, 30, 90];
      for (let i = 0; i < spans.length; i++) {
        let rows;
        try {
          rows = await runSparql(shiftIso(iso, -spans[i]), shiftIso(iso, spans[i]));
        } catch (e) {
          if (i === 0) throw e; // 처음부터 실패하면 출처 연결 실패로 처리
          return null;          // 넓은 범위에서 거절되면 "가까운 날짜 없음"으로 처리
        }
        const songs = normalize(rows).filter((s) => s.date !== iso);
        if (songs.length === 0) continue;
        const target = dayIndex(iso);
        let best = null;
        for (const s of songs) {
          const diff = Math.abs(dayIndex(s.date) - target);
          // 거리가 같으면 더 과거 날짜를 택한다.
          if (!best || diff < best.diff || (diff === best.diff && s.date < best.date)) best = { diff, date: s.date };
        }
        return { date: best.date, songs: songs.filter((s) => s.date === best.date) };
      }
      return null;
    },

    // 직접 확인한 결과가 있는 날짜(곡 수는 일부러 표시하지 않는다)
    sampleDates() {
      return [{ date: "1995-05-15" }, { date: "2003-10-10" }];
    },
    // Wikidata 등록 내용은 계속 바뀌어 "결과 없는 날"을 고정할 수 없으므로 예시 버튼을 두지 않는다.
  };

  const useSample = new URLSearchParams(location.search).get("source") === "sample";
  window.SongSource = useSample ? sampleSource : apiSource;
})();
