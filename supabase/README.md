# STAR RUSH V20 계정 저장 설정
1. Supabase 프로젝트를 생성합니다. Authentication의 Email provider를 활성화합니다.
2. SQL Editor에서 setup.sql을 실행합니다. 사용자별 저장 데이터는 RLS 정책으로 접근을 제한합니다.
3. Vercel 프로젝트 환경 변수에 VITE_SUPABASE_URL (프로젝트 URL), VITE_SUPABASE_ANON_KEY (공개 anon/publishable key)를 설정합니다. service_role 또는 비밀 키를 절대 브라우저 환경 변수에 넣지 마세요.
4. Supabase Authentication URL Configuration의 Site URL을 https://minigameplaform.vercel.app/ 로 설정하고 가입 확인 링크가 돌아올 수 있게 허용합니다.
5. 다시 배포 후 회원가입, 이메일 인증, 로그인, 10초 자동 저장, 저장 후 종료, 이어하기 및 다른 브라우저에서 동기화를 검증합니다.

설정이 없으면 비회원 게임과 로컬 도감은 사용 가능하지만 실제 로그인/계정 저장은 활성화되지 않습니다. 저장 스냅샷과 개인 점수는 클라이언트 생성 데이터이므로 공개 경쟁 랭킹에 사용하기 전에 서버 측 검증을 추가해야 합니다.
