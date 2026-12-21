# 뿡빵이네 경조사 수첩 (안드로이드 앱 버전)

GitHub Pages에서 열리는 설치형 웹앱(PWA)입니다. 데이터는 Firebase(Firestore)에 저장되고,
로그인한 두 사람의 폰·컴퓨터에 실시간으로 맞춰집니다. 이 저장소에는 명단 데이터가 들어 있지 않습니다.

- `index.html`, `shell.js` – 로그인, 처음 데이터 올리기, Firebase 연결
- `app.js`, `style.css` – 수첩 화면
- `firebase-config.js` – Firebase 웹앱 설정값 (공개돼도 되는 값)
- `firestore.rules` – Firebase 콘솔의 Firestore 규칙에 붙여 넣을 내용 (이메일 두 개만 허용)
- `sw.js`, `manifest.webmanifest`, `icons/` – 앱 설치용
