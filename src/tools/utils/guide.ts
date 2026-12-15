import type { GuideConfig } from "@common/components/GuideTour";

export const EXTRACT_GUIDE: GuideConfig = {
  id: "pattern/tools-extract",
  steps: [
    {
      target: "tools-upload",
      title: "파일 올리기",
      body: "파일을 끌어다 놓거나 눌러서 고른 뒤 추출을 누릅니다. 여러 개를 한 번에 올릴 수 있고, 압축 · 인스톨러 · 팩은 한 단계 풀어서 키를 뽑습니다. '원본도 추출' 을 켜면 풀기 전 원본의 키도 뽑습니다.",
    },
    { target: "tools-jobs", title: "내 작업", body: "올린 작업은 24시간 동안 남습니다. 다른 화면에 다녀오거나 창을 닫았어도 여기서 골라 이어서 봅니다. 한 사람이 동시에 3개까지 열 수 있습니다." },
    { target: "tools-progress", title: "진행", body: "추출이 끝난 파일 수와 노드 · 키 · 경고 · 실패 수입니다. 추출하는 동안 저절로 새로 고칩니다." },
    { target: "tools-filter", title: "거르기 · 비우기", body: "결과 표를 키 있음 · 고른 것 · 경고 · 실패로 거릅니다. 비우기는 이 작업과 올린 파일을 서버에서 지웁니다." },
    { target: "tools-tree", title: "결과 표", body: "파일 아래에 풀린 항목이 └ 로 붙고, 키마다 DB 상태가 보입니다. 예외 · 등록할 키를 체크합니다. 맨 위 체크는 전부 고르기 · 풀기입니다." },
    { target: "tools-except", title: "예외", body: "고른 키를 예외합니다. 예외 사유를 적고 시작하면 근거 샘플 · 예외 키 · 패턴 예외를 키 하나씩 반영합니다. 되돌리기는 없고, 멈춘 뒤 다시 시작하면 이어서 합니다." },
    { target: "tools-register", title: "등록", body: "고른 키를 진단명 하나(카테고리 + 패밀리)로 등록합니다. 이미 다른 진단명으로 등록된 키는 빼고, HSB 키가 있으면 등록 사유가 필요합니다. IHB 가 있는 줄은 LDB 클러스터 편입을 고를 수 있습니다." },
  ],
};
