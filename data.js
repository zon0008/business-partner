// 비즈니스파트너 (화재보험) 업종별 플랜 및 시뮬레이터 기준 데이터

export const BRAND_INFO = {
  name: '비즈니스파트너',
  subName: '(화재보험)',
  tagline: '업종별 화재·배상책임 종합보험',
  trustBadge: '지급여력비율 229.7% · A.M.Best "A" 등급',
  disclaimer:
    '※ 위 보장 내용 및 예상만기환급률은 가입 예시 기준이며, 공시이율 변동 및 계약 조건에 따라 달라질 수 있으므로 반드시 약관 및 담당 PA 상담을 통해 확인하시기 바랍니다.',
  simDisclaimer:
    '※ 본 계산 결과는 업종·면적·급수·기간에 따른 이해를 돕기 위한 예상 시뮬레이션이며, 실제 보험료 및 만기환급금은 건물 구조, 공시이율, 가입 조건 및 심사 결과에 따라 달라질 수 있습니다.'
};

export const BUILDING_GRADES = [
  {
    id: 'grade1',
    label: '1급 (철근콘크리트)',
    shortLabel: '1급 · 내화구조',
    desc: '기둥·보·외벽·지붕이 모두 콘크리트·벽돌 등 불연재 구조',
    multiplier: 1.0
  },
  {
    id: 'grade2',
    label: '2급 (철골·조적조)',
    shortLabel: '2급 · 철골/조적',
    desc: '기둥 철골, 외벽 벽돌·블록 등 준내화 구조',
    multiplier: 1.22
  },
  {
    id: 'grade3',
    label: '3급 (판넬·목조 등)',
    shortLabel: '3급 · 판넬/기타',
    desc: '샌드위치판넬, 목조 등 가연성 자재 포함 구조',
    multiplier: 1.55
  }
];

export const TERM_OPTIONS = [
  { years: 3, label: '3년', refundRate: 85, yieldFactor: 1.045, tag: '단기' },
  { years: 5, label: '5년', refundRate: 95, yieldFactor: 1.115, tag: '추천 · 95% 환급' },
  { years: 7, label: '7년', refundRate: 97, yieldFactor: 1.165, tag: '중기' },
  { years: 10, label: '10년', refundRate: 99, yieldFactor: 1.24, tag: '장기' }
];

export const PLANS = [
  {
    id: 'fitness',
    navLabel: '운동시설',
    badge: '운동시설 Plan',
    badgeTheme: 'blue',
    name: '운동시설 플랜',
    subtitle: '헬스장·골프·수영장',
    popular: false,
    icon: 'dumbbell',
    summaryBullets: [
      { label: '화재손해', value: '최고 6,000만 원' },
      { label: '시설소유자배상', value: '1사고당 3억' },
      { label: '골프연습장배상', value: '1사고당 3억' },
      { label: '5년만기 환급률', value: '95%' }
    ],
    recommendedFor: '헬스장, 필라테스, 스크린골프·골프연습장, 수영장, 크로스핏 등 체육시설 사업자',
    keyRisk: '운동기구 이용 중 고객 상해, 타구 사고, 샤워실 미끄럼 사고 및 전기 과부하 화재',
    defaultArea: 60,
    minArea: 15,
    maxArea: 300,
    areaPresets: [30, 60, 100, 180],
    defaultFireLimit: 6000,
    fireLimitOptions: [
      { value: 3000, label: '3,000만 원' },
      { value: 6000, label: '6,000만 원 (추천)' },
      { value: 10000, label: '1억 원' }
    ],
    baseRiskPerPyeong: 290,
    riders: [
      {
        id: 'facilityLiability',
        name: '시설소유자배상책임',
        limit: '1사고당 3억 원',
        desc: '사업장 내 시설 결함·관리 소홀로 고객 신체·재물 피해 배상',
        monthlyRisk: 10500,
        defaultOn: true
      },
      {
        id: 'golfLiability',
        name: '골프연습장배상책임',
        limit: '1사고당 3억 원',
        desc: '타석·연습장 이용 중 발생하는 타구·안전사고 손해 배상',
        monthlyRisk: 8200,
        defaultOn: true
      },
      {
        id: 'fireFine',
        name: '화재배상책임·벌금',
        limit: '최고 2,000만 원',
        desc: '화재로 인한 타인 피해 배상 및 실화 벌금 보장',
        monthlyRisk: 4200,
        defaultOn: true
      },
      {
        id: 'glassDamage',
        name: '유리·거울 파손 특약',
        limit: '최고 500만 원',
        desc: '대형 전면 유리 및 운동공간 거울 파손 손해 보장',
        monthlyRisk: 3600,
        defaultOn: false
      }
    ]
  },
  {
    id: 'factory',
    navLabel: '공장',
    badge: '공장 Plan',
    badgeTheme: 'orange',
    name: '공장 플랜',
    subtitle: '금속가공·조립·제조',
    popular: true,
    icon: 'factory',
    summaryBullets: [
      { label: '화재·폭발 각 보험금액', value: '1억 원' },
      { label: '가스사고배상', value: '1사고당 3억' },
      { label: '취업중상해 의료비', value: '1,000만' },
      { label: '5년만기 환급률', value: '95%' }
    ],
    recommendedFor: '금속가공, 기계조립, 부품 제조, 인쇄·포장, 목공 및 중소 제조 공장 사업자',
    keyRisk: '기계 과열·용접 불티 화재, 가스 폭발, 작업 중 임직원 상해 및 인접 공장 연소 피해',
    defaultArea: 100,
    minArea: 20,
    maxArea: 500,
    areaPresets: [50, 100, 200, 350],
    defaultFireLimit: 10000,
    fireLimitOptions: [
      { value: 5000, label: '5,000만 원' },
      { value: 10000, label: '1억 원 (추천)' },
      { value: 20000, label: '2억 원' }
    ],
    baseRiskPerPyeong: 390,
    riders: [
      {
        id: 'explosionCoverage',
        name: '폭발·파열 손해',
        limit: '보험금액 1억 원',
        desc: '공장 설비·보일러·가스 폭발 및 파열로 인한 직접 손해 보장',
        monthlyRisk: 12500,
        defaultOn: true
      },
      {
        id: 'gasLiability',
        name: '가스사고배상책임',
        limit: '1사고당 3억 원',
        desc: '가스 누출·폭발 사고로 타인의 생명·신체·재산 피해 배상',
        monthlyRisk: 8800,
        defaultOn: true
      },
      {
        id: 'workInjury',
        name: '취업중상해 의료비',
        limit: '1,000만 원',
        desc: '작업 현장에서 발생한 급격·우연한 상해 의료비 지원',
        monthlyRisk: 10800,
        defaultOn: true
      },
      {
        id: 'businessInterruption',
        name: '화재 휴업손해 특약',
        limit: '복구기간 일당 지원',
        desc: '화재 사고 후 조업 중단 시 고정비 및 휴업 손실 완화',
        monthlyRisk: 9500,
        defaultOn: false
      }
    ]
  },
  {
    id: 'pharmacy',
    navLabel: '약국·의료',
    badge: '의료시설 Plan',
    badgeTheme: 'emerald',
    name: '약국·의료 플랜',
    subtitle: '약국·병원·의원',
    popular: false,
    icon: 'medical',
    summaryBullets: [
      { label: '화재·폭발 각 최고', value: '1억 원' },
      { label: '의약품배상책임', value: '1사고당 5천만' },
      { label: '도난손해', value: '1,000만 원' },
      { label: '5년만기 환급률', value: '95%' }
    ],
    recommendedFor: '조제약국, 한의원, 치과, 피부과, 내과·정형외과 등 병·의원 개원 사업자',
    keyRisk: '고가 의약품·의료장비 화재 및 도난, 조제·투약 관련 배상책임, 전기설비 누전',
    defaultArea: 35,
    minArea: 10,
    maxArea: 250,
    areaPresets: [20, 35, 70, 120],
    defaultFireLimit: 10000,
    fireLimitOptions: [
      { value: 5000, label: '5,000만 원' },
      { value: 10000, label: '1억 원 (추천)' },
      { value: 15000, label: '1억 5,000만 원' }
    ],
    baseRiskPerPyeong: 320,
    riders: [
      {
        id: 'explosionCoverage',
        name: '폭발·파열 손해',
        limit: '최고 1억 원',
        desc: '의료가스·멸균기 등 폭발 및 파열로 인한 시설·재고 손해',
        monthlyRisk: 7200,
        defaultOn: true
      },
      {
        id: 'pharmaLiability',
        name: '의약품배상책임',
        limit: '1사고당 5,000만 원',
        desc: '의약품 조제·판매 과정의 우연한 사고로 인한 법률상 배상책임',
        monthlyRisk: 10200,
        defaultOn: true
      },
      {
        id: 'theftDamage',
        name: '도난손해 보장',
        limit: '1,000만 원',
        desc: '야간 침입 등으로 인한 의약품·기기·현금 도난 손해 보장',
        monthlyRisk: 6400,
        defaultOn: true
      },
      {
        id: 'medicalEquipment',
        name: '의료기기·냉장 의약품 특약',
        limit: '최고 1,500만 원',
        desc: '정전·고장으로 인한 냉장 보관 의약품 및 고가 장비 손해',
        monthlyRisk: 7800,
        defaultOn: false
      }
    ]
  },
  {
    id: 'kindergarten',
    navLabel: '유치원',
    badge: '유치원 Plan',
    badgeTheme: 'amber',
    name: '유치원 플랜',
    subtitle: '유치원·어린이집',
    popular: false,
    icon: 'school',
    summaryBullets: [
      { label: '화재손해', value: '최고 6,000만 원' },
      { label: '학교경영자배상', value: '1사고당 3억' },
      { label: '음식물배상', value: '1사고당 1억' },
      { label: '5년만기 환급률', value: '95%' }
    ],
    recommendedFor: '사립유치원, 민간·가정 어린이집, 놀이학교, 아동 학원 및 보육시설 운영자',
    keyRisk: '원내 놀이·활동 중 원아 안전사고, 급식·간식 식중독 배상, 주방·난방 화재',
    defaultArea: 70,
    minArea: 15,
    maxArea: 300,
    areaPresets: [35, 70, 120, 200],
    defaultFireLimit: 6000,
    fireLimitOptions: [
      { value: 3000, label: '3,000만 원' },
      { value: 6000, label: '6,000만 원 (추천)' },
      { value: 10000, label: '1억 원' }
    ],
    baseRiskPerPyeong: 270,
    riders: [
      {
        id: 'schoolLiability',
        name: '학교경영자배상책임',
        limit: '1사고당 3억 원',
        desc: '교육·보육 활동 및 시설 관리 중 발생한 사고의 법률상 배상',
        monthlyRisk: 11800,
        defaultOn: true
      },
      {
        id: 'foodLiability',
        name: '음식물배상책임',
        limit: '1사고당 1억 원',
        desc: '원내 급식·간식으로 인한 식중독 등 음식물 사고 배상',
        monthlyRisk: 7200,
        defaultOn: true
      },
      {
        id: 'fireFine',
        name: '화재배상책임·벌금',
        limit: '최고 2,000만 원',
        desc: '화재로 인한 대인·대물 배상 및 실화 벌금 보장',
        monthlyRisk: 3900,
        defaultOn: true
      },
      {
        id: 'childAccident',
        name: '구내치료비 특약',
        limit: '1인당 500만 원',
        desc: '과실 유무와 관계없이 원내 사고 치료비를 신속 지원',
        monthlyRisk: 8500,
        defaultOn: false
      }
    ]
  }
];

export const FAQ_ITEMS = [
  {
    q: '만기환급형(95%)과 순수보장형의 차이는 무엇인가요?',
    a: '순수보장형은 매월 납입하는 보험료가 저렴하지만 만기 시 환급금이 없습니다. 반면 5년 만기환급형은 보장보험료에 적립보험료를 함께 납입하여 만기 시 약 95%(가입조건·공시이율에 따라 변동) 수준을 돌려받아, 사업장 목돈 마련과 실질 부담 경감 효과를 동시에 기대할 수 있습니다.'
  },
  {
    q: '임차(월세) 사업장도 화재보험에 가입해야 하나요?',
    a: '네, 임차 사업장에서 화재가 발생해 건물주 소유 건물이나 옆 점포에 피해를 입히면 임차인에게 손해배상 책임이 발생할 수 있습니다. 화재손해(시설·집기비품)와 화재배상책임 특약을 함께 구성하는 것이 안전합니다.'
  },
  {
    q: '건물 급수(1급·2급·3급)는 어떻게 확인하나요?',
    a: '건축물대장의 "주구조" 항목에서 확인할 수 있습니다. 일반적으로 철근콘크리트조는 1급, 철골·벽돌조는 2급, 샌드위치판넬이나 목조가 포함된 경우 3급으로 분류되며 정확한 급수는 무료 상담 시 담당 PA가 확인해 드립니다.'
  },
  {
    q: '시뮬레이터에서 나온 금액으로 바로 가입할 수 있나요?',
    a: '시뮬레이터는 업종·면적·급수·기간에 따른 예상 보험료와 환급금을 빠르게 가늠해 보실 수 있도록 만든 도구입니다. "이 조건으로 무료 상담 신청"을 눌러 주시면 시뮬레이션 조건이 그대로 전달되어 정확한 공식 가입제안서를 받아보실 수 있습니다.'
  }
];
