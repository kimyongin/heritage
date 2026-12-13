import { AirVent, AudioLines, CookingPot, Droplets, Flame, LampDesk, Microwave, Phone, Tv, Wind } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import tvRemotePhoto from '../assets/appliances/lg-tv-remote.webp'
import microwavePhoto from '../assets/appliances/lg-mw23gd.webp'
import microwaveTouch from '../assets/appliances/lg-mw23gd-touch.png'

interface ControlDiagram {
  title: string
  shape: 'remote' | 'panel' | 'switch'
  display?: string
  keys: { label: string; marked?: boolean }[]
  hint: string
}

export type ApplianceId = 'tv' | 'speaker' | 'purifier' | 'induction' | 'ac' | 'lamp' | 'microwave' | 'dryer' | 'boiler' | 'intercom'

export type ManualRoom = '주방' | '침실 1' | '침실 2' | '침실 3' | '거실' | '화장실 1' | '화장실 2' | '식사 공간' | '현관'

interface Appliance {
  id: ApplianceId
  name: string
  icon: LucideIcon
  room: ManualRoom
  location: string
  point: [number, number]
  steps: string[]
  faq: { question: string; answer: string }[]
  note?: string
  visual: ControlDiagram | {
    title: string
    photo: string
    alt: string
    product: string
    detail?: string
    manual?: string
    markers?: { label: string; x: number; y: number }[]
  }
}

export const appliances: Appliance[] = [
  {
    id: 'tv', name: 'TV', icon: Tv, room: '거실', location: '소파 맞은편 벽', point: [101, 694],
    visual: {
      title: 'LG TV 리모컨 AKB76045101',
      photo: tvRemotePhoto,
      alt: 'LG 인공지능 리모컨 앞면. 전원 버튼은 위쪽 왼편, 홈 버튼은 방향키 위 왼편에 있습니다.',
      product: 'https://www.lge.co.kr/care-accessories/tv/akb76045101',
      markers: [{ label: '전원', x: 47, y: 8 }, { label: '홈', x: 44, y: 44 }],
    },
    steps: ['리모컨을 TV 쪽으로 향해 전원 버튼을 누르세요.', '외부 기기는 외부입력에서 연결된 HDMI를 선택하세요. 스트리밍 앱은 홈 화면에서 열 수 있습니다.', '개인 계정을 사용했다면 퇴실 전에 로그아웃해 주세요.'],
    faq: [{ question: '화면에 신호 없음이 떠요.', answer: '연결한 기기의 전원이 켜져 있는지 확인하고, TV의 외부입력에서 해당 HDMI 번호를 선택하세요.' }],
  },
  {
    id: 'speaker', name: '블루투스 스피커', icon: AudioLines, room: '거실', location: '소파 옆 협탁', point: [502, 678],
    visual: { title: '스피커 상단 버튼', shape: 'panel', keys: [{ label: '⏻ 전원' }, { label: '블루투스', marked: true }, { label: '−' }, { label: '+' }], hint: '전원을 켠 뒤 블루투스 버튼을 찾아 연결 모드로 전환하세요.' },
    steps: ['스피커를 연결 모드로 전환한 뒤 휴대폰의 블루투스 설정을 여세요.', '주변 기기 목록에서 스피커를 선택하고 작은 볼륨으로 재생을 시작하세요.'],
    faq: [{ question: '휴대폰 목록에서 스피커를 못 찾겠어요.', answer: '스피커에 가까이 가서 연결 모드로 다시 전환하세요. 다른 기기가 사용 중이면 먼저 그 기기의 연결을 해제해 주세요.' }],
  },
  {
    id: 'purifier', name: '정수기', icon: Droplets, room: '주방', location: '싱크대 옆 상판', point: [201, 89],
    visual: { title: '정수기 출수 조작부', shape: 'panel', keys: [{ label: '냉수' }, { label: '정수' }, { label: '온수' }, { label: '출수', marked: true }], hint: '물 종류를 선택한 뒤 출수 버튼을 누르세요.' },
    steps: ['출수구 아래에 컵을 놓으세요.', '원하는 물을 선택하고 출수 버튼을 누르세요. 온수는 내열 컵을 사용하세요.'],
    faq: [{ question: '온수가 안 나와요.', answer: '온수 잠금 표시를 확인하고, 정수기 조작부에 표기된 해제 방법을 따르세요.' }],
  },
  {
    id: 'induction', name: '인덕션', icon: CookingPot, room: '주방', location: '왼쪽 조리대', point: [99, 183],
    visual: { title: '인덕션 터치 조작부', shape: 'panel', display: '5', keys: [{ label: '⏻ 전원' }, { label: '화구', marked: true }, { label: '−' }, { label: '+', marked: true }], hint: '냄비가 올라간 화구를 선택하고 − / +로 화력을 조절하세요.' },
    steps: ['인덕션용 냄비를 화구 가운데에 놓으세요.', '전원을 켜고 화구와 화력을 선택하세요. 조리를 마치면 전원을 끄세요.'],
    note: '잔열 표시가 켜져 있는 동안 상판을 만지지 마세요.',
    faq: [{ question: '전원은 켜지는데 냄비가 안 데워져요.', answer: '냄비에 인덕션 사용 표시가 있는지, 선택한 화구 가운데에 놓였는지 확인하세요.' }],
  },
  {
    id: 'ac', name: '에어컨', icon: AirVent, room: '거실', location: '침실 3 아래쪽 벽', point: [224, 551],
    visual: { title: '에어컨 리모컨', shape: 'remote', display: '냉방 24 °C', keys: [{ label: '⏻ 전원', marked: true }, { label: '운전 선택', marked: true }, { label: '온도 ▲' }, { label: '온도 ▼' }], hint: '운전 선택에서 냉방을 고르고 온도를 조절하세요.' },
    steps: ['창문을 닫고 리모컨을 실내기 쪽으로 향하게 한 뒤 전원을 누르세요.', '시원한 바람이 필요할 때는 냉방, 습도를 낮출 때는 제습을 선택하세요.'],
    faq: [{ question: '바람은 나오는데 시원하지 않아요.', answer: '냉방 모드인지, 설정 온도가 현재 실내 온도보다 낮은지 확인하세요.' }],
  },
  {
    id: 'lamp', name: '스탠드', icon: LampDesk, room: '침실 1', location: '침대 옆 협탁', point: [948, 81],
    visual: { title: '스탠드 전선 스위치', shape: 'switch', keys: [{ label: 'I 켜기', marked: true }, { label: 'O 끄기' }], hint: '스탠드 본체나 전선에서 스위치를 찾으세요.' },
    steps: ['스탠드가 안정적으로 놓였는지 확인하고 스위치를 켜세요.', '사용 후에는 스위치를 꺼 주세요.'],
    faq: [{ question: '스위치를 켜도 불이 안 들어와요.', answer: '플러그가 콘센트에 꽂혀 있는지 확인한 뒤, 계속 켜지지 않으면 호스트에게 알려 주세요.' }],
  },
  {
    id: 'microwave', name: '전자레인지', icon: Microwave, room: '주방', location: '위쪽 조리대 끝', point: [276, 130],
    visual: {
      title: 'LG 디오스 전자레인지 MW23GD',
      photo: microwavePhoto,
      alt: 'LG MW23GD 전자레인지 정면과 오른쪽 터치 조작부',
      detail: microwaveTouch,
      product: 'https://www.lge.co.kr/microwaves-and-ovens/mw23gd',
      manual: 'https://gscs-manual.lge.com/CVZ/MFL68822520/ko-kr/main.html#topic_16',
    },
    steps: [
      '전자레인지용 용기에 음식을 담으세요. 밀폐 뚜껑을 열고, 튀기 쉬운 음식은 전자레인지용 덮개로 느슨하게 덮으세요.',
      '용기를 회전 유리접시 가운데에 놓고 문을 닫으세요.',
      '오른쪽 아래 시작/선택 버튼의 가운데를 손가락 면으로 누르세요. 바로 가열이 시작되며, 한 번 누를 때마다 30초씩 늘어납니다.',
      '중간에 멈추려면 정지/취소를 누르세요. 가열이 끝나면 마른 주방장갑으로 용기를 꺼내세요.',
    ],
    note: '금속 용기, 알루미늄 포일, 금속 장식이 있는 접시는 사용하지 마세요. 빈 상태로 작동시키지 마세요.',
    faq: [
      { question: '표시창에 Loc가 뜨고 작동하지 않아요.', answer: '잠금 상태입니다. 정지/취소 버튼을 약 4초간 눌러 잠금을 해제하세요.' },
      { question: '배달 용기를 그대로 넣어도 되나요?', answer: '용기에 전자레인지 사용 가능 표시가 있는지 확인하세요. 표시가 없거나 확실하지 않다면 전자레인지용 용기에 옮겨 담으세요.' },
      { question: '1분 30초만 데우려면 어떻게 하나요?', answer: '음식을 넣고 문을 닫은 뒤 시작/선택을 세 번 누르세요. 첫 번째 터치부터 가열이 시작됩니다.' },
      { question: '불꽃이나 연기가 보이면 어떻게 하나요?', answer: '즉시 작동을 중지하고 문을 닫아 두세요. 안전하게 할 수 있다면 전원을 차단하고 호스트에게 알려 주세요.' },
    ],
  },
  {
    id: 'dryer', name: '드라이기', icon: Wind, room: '화장실 1', location: '세면대 옆 선반', point: [873, 433],
    visual: { title: '드라이기 손잡이 스위치', shape: 'switch', keys: [{ label: '0 정지' }, { label: 'I 약풍', marked: true }, { label: 'II 강풍' }], hint: '약풍부터 시작하고 사용 후 스위치를 0에 두세요.' },
    steps: ['손과 주변 물기를 닦은 뒤 플러그를 꽂으세요.', '풍량을 선택한 뒤 사용하고, 전원을 끈 다음 플러그를 뽑으세요.'],
    note: '물이 고인 세면대나 샤워 공간 주변에서는 사용하지 마세요.',
    faq: [{ question: '바람이 갑자기 멈췄어요.', answer: '전원을 끄고 플러그를 뽑은 다음 흡입구를 막고 있는 것이 있는지 확인하세요. 문제가 이어지면 호스트에게 알려 주세요.' }],
  },
  {
    id: 'boiler', name: '보일러', icon: Flame, room: '주방', location: '안쪽 벽의 보일러 조절기', point: [278, 267],
    visual: { title: '보일러 벽면 조절기', shape: 'panel', display: '실내 22 °C', keys: [
      { label: '난방', marked: true }, { label: '온수', marked: true }, { label: '온도 −' }, { label: '온도 +', marked: true },
    ], hint: '방을 데우려면 난방을 선택하고 온도 ±를 누르세요. 샤워 물 설정은 온수 버튼을 찾으세요.' },
    steps: ['실내를 데우려면 벽면 조절기에서 난방을 선택하세요.', '온도 조절 버튼으로 희망 온도를 선택하세요. 온수를 설정할 때는 조절기의 온수 표시를 확인하세요.'],
    faq: [{ question: '온수가 안 나오거나 오류가 표시돼요.', answer: '조절기의 온수 표시와 오류 코드를 확인해 호스트에게 알려 주세요.' }],
  },
  {
    id: 'intercom', name: '인터폰', icon: Phone, room: '현관', location: '문 오른쪽 벽', point: [657, 759],
    visual: { title: '현관 인터폰', shape: 'panel', display: '방문자 화면', keys: [{ label: '통화', marked: true }, { label: '종료' }], hint: '방문자를 확인한 뒤 통화 버튼을 누르세요.' },
    steps: ['호출음이 들리면 벽면 인터폰에서 방문자를 확인하세요.', '응대가 필요하면 통화 버튼을 누르고, 통화를 마친 뒤 종료 버튼을 누르세요.'],
    faq: [{ question: '화면에서 방문자를 확인하기 어려워요.', answer: '통화 버튼으로 방문 목적을 확인하세요. 확인이 어려우면 호스트에게 문의해 주세요.' }],
  },
]
