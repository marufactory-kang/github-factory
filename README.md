# GitHub Factory

등록한 GitHub 저장소의 배포(Actions)와 PR 처리를 공장으로 보여주는 웹 페이지입니다. 저장소마다 담당 로봇이 한 대씩 있고, 일이 생기면 해당 구역으로 가서 처리합니다.

## 먼저 둘러보기

GitHub 설정 없이 예시 저장소로 실행합니다. github.com에는 아무것도 보내지 않습니다. Node 24 이상이 필요합니다.

```sh
npm install
npm run demo
```

http://localhost:5180 을 열고 예시 계정을 고르면 됩니다.

## 내 저장소로 실행하기

1. GitHub의 Settings > Developer settings > OAuth Apps에서 앱을 만듭니다.
   - Homepage URL: `http://localhost:5180`
   - Authorization callback URL: `http://localhost:5180/auth/callback`
2. `.env.example`을 `.env`로 복사하고 Client ID, Client secret, `SESSION_SECRET`을 채웁니다.
3. `npm run dev`를 실행합니다.
4. 로그인한 뒤 오른쪽 위의 "설정"을 누르고 "저장소 이름"에 `owner/repo`를 넣어 등록합니다.

조직 저장소가 보이지 않으면 조직 관리자가 이 OAuth App을 승인해야 할 수 있습니다(조직 Settings > Third-party Access).

### Jira 카드로 이슈 만들기 (선택)

"일 맡기기"의 "이슈 생성하기"에서는 제목과 내용을 직접 쓸 수 있습니다. `.env`에 아래 항목을 채우고 서버를 다시 시작하면 Jira 카드 번호로 내용을 불러올 수도 있습니다. Jira Cloud만 지원합니다.

| 항목 | 값 |
| --- | --- |
| `JIRA_URL` | `https://회사이름.atlassian.net` |
| `JIRA_EMAIL` | 토큰을 만든 Atlassian 계정의 이메일 |
| `JIRA_TOKEN` | [API 토큰](https://id.atlassian.com/manage-profile/security/api-tokens). 범위(scope)를 지정하지 않는 "Create API token"으로 만듭니다. |
| `JIRA_PROJECTS` | 불러올 수 있는 프로젝트 키(필수). 쉼표로 구분합니다. |

접속한 모든 사람이 이 토큰의 권한으로 카드를 읽습니다. 그래서 `JIRA_PROJECTS`에 적은 프로젝트의 카드만 불러올 수 있고, 비워 두면 Jira 연결이 꺼집니다. 데모에서는 `DEMO-12`와 `DEMO-7`을 넣어 볼 수 있습니다.

서버에 올릴 때는 `npm run build` 후 `npm start`를 실행합니다. `APP_URL`을 실제 주소(https)로 바꾸고 OAuth App의 두 주소도 같게 맞춥니다.

## 동작 방식

- **권한**: 로그인한 사용자가 admin인 저장소만 보이고, 배포와 다시 실행은 그 사용자의 권한으로 요청합니다.
- **토큰**: GitHub 토큰은 암호화된 쿠키에만 있고 서버 디스크에는 저장하지 않습니다. OAuth 권한 범위는 `repo`입니다.
- **배포**: `workflow_dispatch`가 있는 워크플로의 입력 항목을 읽어 작업 지시서를 만듭니다. PROD는 한 번 더 확인합니다.
- **배포 로그**: 배포를 시작하면 로그가 열립니다. 배포 중이거나 실패한 로봇, 또는 "배포 로그 보기"를 눌러도 됩니다. GitHub은 단계가 끝나야 그 단계의 로그를 주므로, 실행 중인 단계는 경과 시간만 보입니다. 로그는 그 저장소의 admin에게만 보이고 서버에 저장하지 않습니다. GitHub이 가려 주는 것은 시크릿으로 등록한 값뿐이라, 워크플로가 출력한 다른 값은 그대로 보입니다.
- **PR**: CI 테스트, 사람 리뷰, 머지 순서로 보여줍니다. 리뷰와 머지는 GitHub에서 합니다. 초안 PR은 표시하지 않습니다.
- **이슈**: 새 이슈가 생기면 로봇이 이슈 접수대로 갑니다. 이슈는 직접 쓰거나 Jira 카드 번호로 불러와 만들며, 로그인한 사용자의 권한을 씁니다. 카드의 첨부 파일은 옮기지 않습니다. Jira에는 아무것도 쓰지 않습니다.
- **갱신**: admin 사용자가 접속해 있는 동안 GitHub를 확인합니다. 진행 중인 일이 있으면 4초, 없으면 12초 간격입니다.
- **언어**: 화면은 영어가 기본이고, 설정에서 한국어로 바꿀 수 있습니다. 선택은 브라우저마다 저장됩니다.
- **저장**: 등록한 저장소 목록과 최근 배포 대상은 `data/factory.json`에 저장합니다. 저장소는 8개까지 등록할 수 있습니다. 설정에서 "빼기"를 누르면 모든 접속자의 화면에서 사라지고, GitHub에는 영향이 없습니다.

이 페이지 밖에서 시작한 배포는 실행 제목에 DEV나 PROD가 있어야 상자에 대상이 표시됩니다. 워크플로에 아래처럼 `run-name`을 두면 됩니다. `target`은 배포 대상 입력의 이름입니다.

```yaml
run-name: Deploy ${{ inputs.target }}
```

## 개발

```sh
npm run check   # 타입 검사
npm test        # 단위 테스트
```

| 폴더 | 내용 |
| --- | --- |
| `server/` | 로그인, GitHub 조회와 요청, 실시간 전송 |
| `web/` | 화면. `engine/`은 움직임, `scene/`은 그림, `panel/`은 오른쪽 패널 |
| `shared/` | 서버와 화면이 함께 쓰는 타입과 배포 계획 계산 |
| `mock/` | 데모용 가짜 GitHub |
