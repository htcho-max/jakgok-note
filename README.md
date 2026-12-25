# 작곡 노트

휴대폰에서 쓰는 작곡 웹앱이에요. 악보를 쓰고, 코드와 멜로디를 서로 추천받고, 허밍을 악보로 옮길 수 있어요.

- **악보 편집**: 건반 모드(연주만 / 한 음씩 쓰기 / 박자대로 쓰기 — 누른 길이·간격을 템포 격자에 맞춰 옮김), 음표 길이·점음표·쉼표·붙임줄, 조성 11개, 되돌리기
- **자유 마디**: 음을 넣고 빼도 마디가 4박에 묶이지 않음(박 안 맞는 마디 표시). '마디 정리'가 흐름대로 다시 나누기·못갖춘마디·쉼표 채우기 중 추천
- **멜로디 → 코드**: 기본 / 세련됨 / 재즈 세 가지 진행 추천, 마디당 코드 1~2개
- **코드 → 멜로디**: 코드 진행(`Dm7 G7 | Cmaj7 | …`)으로 멜로디 후보 3개
- **음원 → 악보**: 음원 파일이나 들리는 음악을 녹음 → AI(HTDemucs, WebGPU)로 노래·드럼·베이스·그 밖 악기로 나누기 → 박 추적·마디 첫 박·조성·코드(크로마+베이스 Viterbi)·노래 멜로디(YIN)를 찾아 새 곡으로. 모든 처리는 기기 안에서
- **허밍 → 악보**: 마이크 녹음(메트로놈 카운트인) 또는 오디오 파일 → 음높이 분석(YIN) → 박자 격자에 맞춰 악보로. 녹음 지연 측정(스피커 → 마이크 클릭)과 박 자동 맞춤
- **내 곡**: 여러 곡 저장·복제·삭제, 백업 파일(.json) 저장·불러오기
- **기기 동기화**: 16자 동기화 코드를 넣은 기기끼리 곡 자동 맞춤 (Pages Functions + D1)
- **곡 구조**: 인트로·벌스·코러스 등 구간 나누기, 순서 바꾸기·복제·구간만 듣기, 팝 구조 틀
- **오프라인**: 서비스 워커가 화면·악기 샘플을 저장해 인터넷 없이도 열려요
- **재생**: 피아노·스트링·합창 샘플, 반주 패턴 5가지, 4성부 화음
- **내보내기**: MusicXML 복사·파일 저장 (MuseScore에서 열기), MIDI 파일(멜로디·코드 2트랙, 구간 마커)

## 구조

빌드 단계 없이 `public/`을 그대로 배포해요.

```
public/
  index.html            앱 전체 (HTML·CSS·JS 한 파일)
  samples/*.mp3         악기 샘플 (VCSL·MusyngKite)
  sep-worker.js         소리 나누기 워커 (onnxruntime-web은 jsDelivr, 모델은 Hugging Face에서 처음 한 번 받아 Cache API에 저장)
  vendor/demucs-web/    demucs-web 소스(MIT)
  sw.js                 서비스 워커 (오프라인, 캐시 이름 = 버전)
  manifest.webmanifest  홈 화면에 추가용
  icon.svg, icon-*.png
  _headers              Cloudflare Pages 캐시·마이크 권한 헤더
functions/
  api/sync.js           기기 동기화 API (POST /api/sync, D1 바인딩 DB)
```

## 배포 (Cloudflare Pages)

Cloudflare 대시보드 → Workers & Pages → 만들기 → Pages → Git에 연결 → 이 저장소 선택

- 프로덕션 분기: `main`
- 프레임워크: 없음, 빌드 명령: 비움
- 빌드 출력 디렉터리: `public`

이후 `main`에 push하면 자동으로 배포돼요.

### 기기 동기화용 D1 연결

1. Workers & Pages → D1 SQL 데이터베이스 → 만들기 → 이름 `jakgok-db`
2. Pages 프로젝트 → 설정 → 바인딩 → 추가 → D1 데이터베이스 → 변수 이름 `DB`, 데이터베이스 `jakgok-db`
3. 배포 → 최근 배포의 ⋯ → 다시 배포

표는 첫 동기화 때 자동으로 만들어요. 연결 전에는 앱에 "서버에 D1 저장소가 아직 연결되지 않았어요"라고 나와요.

## 버전 올릴 때

`public/index.html`의 `VERSION`과 `public/sw.js`의 `VERSION`을 같이 올려요. 그래야 새 샘플·아이콘이 캐시에 다시 담겨요.

## 로컬에서 보기

```
cd public && python3 -m http.server 8000      # 화면만
npx wrangler pages dev public --d1 DB          # 동기화 API까지
```

마이크는 `localhost`나 HTTPS 주소에서만 켜져요.

## 출처

- 소리 나누기: Meta [HTDemucs](https://github.com/facebookresearch/demucs)(MIT) → [demucs-web](https://github.com/timcsy/demucs-web)(MIT, ONNX 모델 `timcsy/demucs-web-onnx`) → [ONNX Runtime Web](https://github.com/microsoft/onnxruntime)(MIT)

## 샘플 출처

악기 샘플(0.24부터): 피아노(Steinway B, 세기 3단계)와 드럼(스네어·하이햇·탐·심벌·클랩·셰이커)은 Versilian Studios의 [VCSL](https://github.com/sgossner/VCSL) — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). 그 밖의 악기는 MusyngKite 사운드폰트를 [gleitz/midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts)가 mp3로 바꾼 것에서 일부를 골라 음량을 고르게 다시 저장한 것 — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (이 samples/ 안의 MusyngKite 파생 파일도 같은 라이선스). 킥 드럼·울림은 합성.

드럼 소리는 샘플 없이 코드로 합성해요(킥·스네어·하이햇·클랩·림·셰이커·라이드·탐·크래시). 울림(리버브)도 합성 공간 응답이에요.
