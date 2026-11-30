export type Provider = "local" | "kakao" | "naver" | "google";
export type Role = "USER" | "ADMIN";
export type ContractType = "MONTHLY" | "JEONSE";
export type ContractStatus =
  | "UPLOADED"
  | "OCR"
  | "SPLIT"
  | "ANALYZING"
  | "ANALYZED"
  | "FAILED";
export type AnalysisStatus = "ANALYZING" | "DONE" | "FAILED";
export type RiskLevel = "HIGH" | "CAUTION" | "SAFE";
export type ChangeType = "ADDED" | "DELETED" | "MODIFIED" | "SAME";
export type CitationType = "LAW" | "PRECEDENT" | "KFTC_CASE";
export type MilestoneType =
  | "CONTRACT"
  | "BALANCE"
  | "MOVE_IN"
  | "RENEWAL_NOTICE"
  | "END"
  | "CUSTOM";
export type LedgerType = "GRANT" | "USE" | "REFUND" | "RESTORE";
export type PaymentStatus = "READY" | "IN_PROGRESS" | "WAITING_FOR_DEPOSIT" | "DONE" | "CANCELED" | "FAILED";
export type PaymentMethod = "CARD" | "VIRTUAL_ACCOUNT";
export type ExplanationTone = "기본" | "아주쉽게";

export type Page<T> = {
  items: T[];
  page: number;
  size: number;
  total: number;
};

export type AuthMe = {
  id: number;
  nickname: string;
  role: Role;
  provider: Provider;
};

export type Member = {
  id: number;
  nickname: string;
  email: string | null;
  role: Role;
  createdAt: string;
};

export type ContractSummary = {
  contractId: number;
  title: string;
  contractType: ContractType;
  status: ContractStatus;
  overallScore: number | null;
  createdAt: string;
};

export type ContractDetail = ContractSummary & {
  clauseCount: number;
  maskedText: string;
  errorMessage: string | null;
  /** 가장 최근에 접수한 분석(진행 중·실패 포함). 없으면 null */
  analysisId?: number | null;
};

export type ContractStatusBody = {
  status: ContractStatus;
  progress: number;
  errorMessage: string | null;
};

export type Clause = {
  clauseId: number;
  no: number;
  title: string;
  text: string;
  riskLevel: RiskLevel | null;
  needsReanalysis: boolean;
};

export type SimilarCase = {
  id: number;
  pressDate: string;
  title: string;
  before: string;
  after: string | null;
  afterIsDeletion: boolean | null;
  url: string;
  score: number;
};

export type AnalysisClause = {
  clauseId: number;
  riskLevel: RiskLevel;
  riskType: string;
  score: number;
  lowConfidence: boolean;
  evidence: string;
  similarCases: SimilarCase[];
  /** 이 조항에 가장 최근에 만든 설명. 없으면 null */
  explanationId?: number | null;
};

export type Analysis = {
  analysisId: number;
  contractId: number;
  status: AnalysisStatus;
  overallScore: number | null;
  summary: string | null;
  clauses: AnalysisClause[];
};

export type Citation = {
  type: CitationType;
  title: string;
  ref: string;
  url: string;
  /** 법령 조문이나 판례 본문 */
  text?: string;
  score?: number;
};

export type Explanation = {
  explanationId: number;
  clauseId: number;
  text: string;
  suggestion: string;
  citations: Citation[];
  disclaimer: string;
};

export type ComparisonPair = {
  beforeClauseId: number | null;
  afterClauseId: number | null;
  similarity: number;
  changeType: ChangeType;
  riskDelta: -1 | 0 | 1;
};

export type Comparison = {
  comparisonId: number;
  beforeContractId: number;
  afterContractId: number;
  pairs: ComparisonPair[];
  createdAt: string;
};

export type Milestone = {
  milestoneId: number;
  contractId: number | null;
  type: MilestoneType;
  title: string;
  dueDate: string;
  remindDays: number[];
  done: boolean;
};

export type MilestoneDates = {
  contractDate: string;
  balanceDate: string;
  moveInDate: string;
  endDate: string;
};

export type CalendarHoliday = {
  date: string;
  name: string;
  holiday: boolean;
};

export type NotificationItem = {
  notificationId: number;
  /** ANALYSIS_DONE, ANALYSIS_FAILED, PAYMENT_DONE 등 */
  type: string;
  /** 알림이 가리키는 계약. 계약과 무관하거나 삭제됐으면 null */
  contractId: number | null;
  title: string;
  sentAt: string;
  readAt: string | null;
};

/** 알림 목록 또는 보관함의 한 페이지 */
export type NotificationPage = Page<NotificationItem> & {
  /** 보관함을 뺀 읽지 않은 건수 */
  unread: number;
};

export type NotificationSettings = {
  emailEnabled: boolean;
  pushEnabled: boolean;
  remindDays: number[];
};

export type Product = {
  id: number;
  name: string;
  credits: number;
  price: number;
};

export type Order = {
  orderId: string;
  amount: number;
  orderName: string;
  customerKey: string;
};

/** 무통장입금으로 입금할 계좌 */
export type DepositAccount = {
  bankCode: string;
  accountNumber: string;
  dueDate: string;
};

export type Payment = {
  paymentId: number;
  orderId?: string;
  orderName: string;
  amount: number;
  status: PaymentStatus;
  /** 토스가 준 결제 수단 이름(카드, 가상계좌 등) */
  method?: string;
  approvedAt: string | null;
  virtualAccount?: DepositAccount | null;
};

export type PaymentConfirm = {
  paymentId: number;
  status: "DONE" | "WAITING_FOR_DEPOSIT";
  creditsAdded: number;
  virtualAccount?: DepositAccount | null;
};

export type PaymentCancel = {
  paymentId: number;
  status: "CANCELED";
  creditsRevoked: number;
};

export type Credits = {
  freeRemaining: number;
  paidRemaining: number;
};

export type LedgerEntry = {
  type: LedgerType;
  amount: number;
  refId: number | null;

  createdAt: string;
};

export type PrecedentHit = {
  type: "LAW" | "PRECEDENT";
  id: number;
  title: string;
  ref: string;
  snippet: string;
  score: number;
  url: string;
};

export type IngestJob = {
  jobId: number;
  type: string;
  status: "PENDING" | "RUNNING" | "DONE" | "FAILED";
  processed: number;
  failed: number;
  errors: { row: number; reason: string }[];
};

export type CreateContractResult = {
  contractId: number;
  status: ContractStatus;
};

export type StartAnalysisResult = {
  analysisId: number;
  status: AnalysisStatus;
};
