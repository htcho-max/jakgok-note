# 작곡 노트

휴대폰에서 쓰는 작곡 웹앱이에요. 악보를 쓰고, 코드와 멜로디를 서로 추천받고, 허밍을 악보로 옮길 수 있어요.

- **악보 편집**: 건반 입력, 음표 길이·점음표·쉼표, 조성 11개, 되돌리기
- **멜로디 → 코드**: 기본 / 세련됨 / 재즈 세 가지 진행 추천, 마디당 코드 1~2개
- **코드 → 멜로디**: 코드 진행(`Dm7 G7 | Cmaj7 | …`)으로 멜로디 후보 3개
- **허밍 → 악보**: 마이크 녹음(메트로놈 카운트인) 또는 오디오 파일 → 음높이 분석(YIN) → 박자 격자에 맞춰 악보로. 녹음 지연 측정(스피커 → 마이크 클릭)과 박 자동 맞춤
- **내 곡**: 여러 곡 저장·복제·삭제, 백업 파일(.json) 저장·불러오기
- **오프라인**: 서비스 워커가 화면·악기 샘플을 저장해 인터넷 없이도 열려요
- **재생**: 피아노·스트링·합창 샘플, 반주 패턴 5가지, 4성부 화음
- **내보내기**: MusicXML 복사·파일 저장 (MuseScore에서 열기)

## 구조

빌드 단계 없이 `public/`을 그대로 배포해요.

```
public/
  index.html            앱 전체 (HTML·CSS·JS 한 파일)
  samples/*.mp3         악기 샘플 (FluidR3 GM 사운드폰트에서 추출)
  sw.js                 서비스 워커 (오프라인, 캐시 이름 = 버전)
  manifest.webmanifest  홈 화면에 추가용
  icon.svg, icon-*.png
  _headers              Cloudflare Pages 캐시·마이크 권한 헤더
```

## 배포 (Cloudflare Pages)

Cloudflare 대시보드 → Workers & Pages → 만들기 → Pages → Git에 연결 → 이 저장소 선택

- 프로덕션 분기: `main`
- 프레임워크: 없음, 빌드 명령: 비움
- 빌드 출력 디렉터리: `public`

이후 `main`에 push하면 자동으로 배포돼요.

## 버전 올릴 때

`public/index.html`의 `VERSION`과 `public/sw.js`의 `VERSION`을 같이 올려요. 그래야 새 샘플·아이콘이 캐시에 다시 담겨요.

## 로컬에서 보기

```
cd public && python3 -m http.server 8000
```

마이크는 `localhost`나 HTTPS 주소에서만 켜져요.

## 샘플 출처

악기 샘플은 Frank Wen의 FluidR3_GM 사운드폰트를 [gleitz/midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts)가 mp3로 바꾼 것에서 일부를 추출했어요. 라이선스: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
