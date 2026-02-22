# RuneHub CLI — Build Task

구현 목표: TypeScript Node.js CLI + 런타임 엔진 + 3개 실제 실행 룬

## 폴더 구조 (전체 생성)

```
rune-hub-cli/
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── README.md
├── bin/rune.ts
├── src/
│   ├── cli/index.ts
│   ├── cli/cmd-run.ts
│   ├── cli/cmd-install.ts
│   ├── cli/cmd-list.ts
│   ├── cli/cmd-auth.ts
│   ├── runtime/types.ts
│   ├── runtime/engine.ts
│   ├── runtime/loader.ts
│   ├── runtime/auth-store.ts
│   ├── skills/_base.ts
│   ├── skills/index.ts
│   ├── skills/gmail.ts
│   ├── skills/openweathermap.ts
│   ├── skills/brave-search.ts
│   ├── skills/claude.ts
│   ├── skills/telegram.ts
│   ├── skills/coingecko.ts
│   ├── skills/arxiv.ts
│   ├── skills/notion.ts
│   └── utils/logger.ts
│   └── utils/template.ts
├── runes/morning-brief/rune.yaml
├── runes/alpha-watch/rune.yaml
└── runes/deep-research/rune.yaml
```

## package.json

```json
{
  "name": "rune-hub-cli",
  "version": "0.1.0",
  "description": "RuneHub CLI — AI pipeline runtime",
  "type": "module",
  "bin": { "rune": "./dist/bin/rune.js" },
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.39.0",
    "commander": "^13.0.0",
    "yaml": "^2.7.0",
    "chalk": "^5.4.0",
    "ora": "^8.0.0",
    "inquirer": "^12.0.0"
  },
  "devDependencies": {
    "tsup": "^8.0.0",
    "typescript": "^5.7.0",
    "@types/node": "^22.0.0"
  }
}
```

## 핵심 타입 (src/runtime/types.ts)

```typescript
export interface RuneManifest {
  name: string;
  version: string;
  description: string;
  steps: StepDef[];
}

export interface StepDef {
  id: string;
  skill: string;
  action: string;
  inputs: Record<string, string>;
  dependsOn?: string[];
}

export interface StepResult {
  stepId: string;
  status: 'success' | 'error' | 'skipped';
  output: Record<string, any>;
  durationMs: number;
  error?: string;
}

export interface RunContext {
  auth: Record<string, any>;
  results: Record<string, StepResult>;
  variables: Record<string, string>;
}
```

## 런타임 엔진 로직 (src/runtime/engine.ts)

1. inputs에서 `${stepId.output.field}` 패턴 파싱 → 의존성 그래프 자동 구축
2. Kahn's 알고리즘으로 위상 정렬 → 레벨 배열
3. 레벨별 `Promise.allSettled` 병렬 실행
4. 실패한 스텝 의존 후속 스텝 → skip

## 변수 치환 (src/utils/template.ts)

- `${stepId.output.field}` → 이전 스텝 결과
- `${input.key}` → CLI --set 인자
- 중첩 객체는 JSON.stringify

## 스킬 인터페이스 (src/skills/_base.ts)

```typescript
export abstract class BaseSkill {
  abstract name: string;
  abstract requiredAuth: string[];
  abstract execute(action: string, inputs: Record<string, any>, auth: Record<string, any>): Promise<Record<string, any>>;
  validateAuth(auth: Record<string, any>): void {
    for (const key of this.requiredAuth) {
      if (!auth[key]) throw new Error(`Missing auth: ${key}. Run: rune auth ${this.name}`);
    }
  }
}
```

## 각 스킬 구현

### gmail.ts
- Auth: GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN
- action: fetch-inbox → GET https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread&maxResults=5
- OAuth2: refresh token으로 access token 발급 후 사용
- Output: { messages: [{ id, subject, from, snippet, date }] }

### openweathermap.ts
- Auth: OPENWEATHER_API_KEY
- action: current → GET https://api.openweathermap.org/data/2.5/weather?q={city}&appid={key}&units=metric&lang=kr
- Output: { temp, feels_like, description, humidity, city, summary }

### brave-search.ts
- Auth: BRAVE_API_KEY
- action: search → GET https://api.search.brave.com/res/v1/web/search?q={query}&count=5
- action: news → GET https://api.search.brave.com/res/v1/news/search?q={query}&count=5
- Headers: Accept: application/json, X-Subscription-Token: {key}
- Output: { results: [{ title, url, description }] }

### claude.ts
- Auth: ANTHROPIC_API_KEY
- action: chat → @anthropic-ai/sdk 사용
- Input: { system, prompt, model?: "claude-opus-4-5" }
- Output: { text }

### telegram.ts
- Auth: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
- action: send → POST https://api.telegram.org/bot{token}/sendMessage
- Input: { text, parse_mode?: "Markdown" }
- Output: { message_id, ok }

### coingecko.ts
- Auth: 없음 (무료 API)
- action: prices → GET https://api.coingecko.com/api/v3/simple/price?ids={coins}&vs_currencies=usd&include_24hr_change=true
- action: trending → GET https://api.coingecko.com/api/v3/search/trending
- Output: prices → { prices: {...} }, trending → { coins: [{ name, symbol, market_cap_rank }] }

### arxiv.ts
- Auth: 없음
- action: search → GET http://export.arxiv.org/api/query?search_query=all:{query}&max_results=5&sortBy=submittedDate&sortOrder=descending
- XML 파싱 (native): entry 태그에서 title, summary, author, link 추출
- Output: { papers: [{ title, summary, authors, url, published }] }

### notion.ts
- Auth: NOTION_API_KEY, NOTION_DATABASE_ID
- action: create-page → POST https://api.notion.com/v1/pages
  - parent: { database_id }
  - properties: { Name/title: [{ text: { content: title } }] }
  - children: paragraph blocks from content (500자씩 분할)
- Headers: Authorization: Bearer {key}, Notion-Version: 2022-06-28, Content-Type: application/json
- Output: { page_id, url }

## CLI 커맨드

### bin/rune.ts (엔트리포인트)
```typescript
#!/usr/bin/env node
import { program } from '../src/cli/index.js';
program.parse();
```

### cmd-run.ts
```
rune run <name> [--set key=value...] [--verbose] [--dry-run]
```
1. ~/.rune/installed/<name>/rune.yaml 로드
2. auth 검증
3. --dry-run이면 DAG만 출력
4. 실행 → 진행상황 ora 스피너로 표시
5. 완료 요약 출력

### cmd-auth.ts
```
rune auth <service>   # 인터랙티브 설정
rune auth list        # 설정된 서비스 목록
```
inquirer로 키 입력 받아 ~/.rune/auth.json에 저장 (chmod 600)

### cmd-install.ts
```
rune install <name>
```
내장 runes/<name>/rune.yaml → ~/.rune/installed/<name>/rune.yaml 복사
필요한 auth 미설정 항목 안내

### cmd-list.ts
```
rune list
```
~/.rune/installed/ 디렉토리 스캔 → 설치된 룬 목록 출력

## auth-store.ts
- 위치: ~/.rune/auth.json
- 읽기: JSON.parse
- 쓰기: JSON.stringify + fs.chmod 0o600
- 서비스별 키: { anthropic: { apiKey }, telegram: { botToken, chatId }, ... }

## rune.yaml 파일들

### morning-brief
```yaml
name: morning-brief
version: "1.0.0"
description: "아침 브리핑: 이메일 + 날씨 + 뉴스 → Claude 요약 → Telegram"
steps:
  - id: emails
    skill: gmail
    action: fetch-inbox
    inputs:
      maxResults: "5"
  - id: weather
    skill: openweathermap
    action: current
    inputs:
      city: "Seoul"
  - id: news
    skill: brave-search
    action: news
    inputs:
      query: "AI crypto tech Korea"
  - id: compose
    skill: claude
    action: chat
    inputs:
      system: "당신은 개인 비서입니다. 아침 브리핑을 간결하게 작성합니다."
      prompt: |
        다음 정보로 아침 브리핑을 작성해줘 (한국어, 마크다운):
        
        이메일: ${emails.output.messages}
        날씨: ${weather.output.summary}
        뉴스: ${news.output.results}
  - id: send
    skill: telegram
    action: send
    inputs:
      text: "${compose.output.text}"
      parse_mode: "Markdown"
```

### alpha-watch
```yaml
name: alpha-watch
version: "1.0.0"
description: "크립토 시세 분석 → Telegram"
steps:
  - id: prices
    skill: coingecko
    action: prices
    inputs:
      coins: "bitcoin,ethereum,solana,sui"
  - id: trending
    skill: coingecko
    action: trending
    inputs: {}
  - id: analyze
    skill: claude
    action: chat
    inputs:
      system: "당신은 크립토 시장 분석가입니다."
      prompt: |
        시세: ${prices.output.prices}
        트렌딩: ${trending.output.coins}
        주목할 변동과 간단한 전망을 한국어로 분석해줘.
  - id: alert
    skill: telegram
    action: send
    inputs:
      text: "🔔 *Alpha Watch*\n\n${analyze.output.text}"
      parse_mode: "Markdown"
```

### deep-research
```yaml
name: deep-research
version: "1.0.0"
description: "심층 리서치 → Notion 저장"
steps:
  - id: web
    skill: brave-search
    action: search
    inputs:
      query: "${input.query}"
  - id: papers
    skill: arxiv
    action: search
    inputs:
      query: "${input.query}"
  - id: synthesize
    skill: claude
    action: chat
    inputs:
      system: "당신은 연구 분석가입니다."
      prompt: |
        주제: ${input.query}
        웹 결과: ${web.output.results}
        논문: ${papers.output.papers}
        종합 리서치 보고서를 작성해줘 (핵심요약, 주요발견, 결론).
  - id: save
    skill: notion
    action: create-page
    inputs:
      title: "Research: ${input.query}"
      content: "${synthesize.output.text}"
```

## 완료 기준
1. `npm run build` 성공
2. `rune auth telegram` 실행 가능
3. `rune install morning-brief` 실행 가능
4. `rune run morning-brief --dry-run` 실행 시 DAG 출력
5. 실제 API 키 있으면 `rune run alpha-watch` 실행 시 Telegram 메시지 전송

## 완료 후 알림
모든 작업이 완료되면 반드시 실행:
openclaw system event --text "Done: RuneHub CLI built — rune run/install/auth all working, 3 runes ready" --mode now
