import type { GuideLanguage } from '../domain/guest-guide'
import type { ApplianceId, ManualRoom } from './appliance-manual-data'

export const guestLanguages = {
  ko: '한국어',
  'zh-CN': '简体中文',
  ja: '日本語',
  en: 'English',
} as const satisfies Record<GuideLanguage, string>

export type GuestLanguage = GuideLanguage

export interface GuestUi {
  language: string
  title: string
  intro: string
  scroll: string
  floor: string
  guideButton: (name: string) => string
  basics: string
  faq: string
  close: string
  sample: string
  lgSample: string
  lgProduct: string
  lgManual: string
  touchAlt: string
  touchCaption: string
  originalLanguage: (language: GuestLanguage) => string
}

export const guestUi: Record<GuestLanguage, GuestUi> = {
  ko: {
    originalLanguage: language => '원문 · ' + guestLanguages[language],
    language: '언어', title: '숙소 매뉴얼', intro: '평면도에서 안내 버튼을 누르면 가전과 가구의 사용법을 볼 수 있습니다.',
    scroll: '좁은 화면에서는 평면도를 좌우로 밀어 보세요.', floor: '숙소 예시 평면도',
    guideButton: name => name + ' 사용 설명서', basics: '기본 설명', faq: 'FAQ', close: '닫기',
    sample: '버튼 배치 예시', lgSample: '예시 모델 · LG전자 공식 자료', lgProduct: 'LG 제품 정보', lgManual: 'LG 공식 설명서',
    touchAlt: '시작/선택 버튼의 중앙을 손가락 면으로 누르는 터치 방법', touchCaption: '시작/선택 버튼의 가운데를 터치하세요.',
  },
  'zh-CN': {
    originalLanguage: language => '原文 · ' + guestLanguages[language],
    language: '语言', title: '住宿指南', intro: '点击平面图上的按钮，即可查看电器和家具的使用说明。',
    scroll: '在较窄的屏幕上可左右滑动查看平面图。', floor: '住宿平面示意图',
    guideButton: name => name + '使用说明', basics: '基本用法', faq: '常见问题', close: '关闭',
    sample: '按键布局示意', lgSample: '示例型号 · LG 官方资料', lgProduct: 'LG 产品信息（韩语）', lgManual: 'LG 官方说明书（韩语）',
    touchAlt: '用指腹触按开始／选择键中央的示意图', touchCaption: '请用指腹触按「시작/선택」（开始／选择）键的中央。',
  },
  ja: {
    originalLanguage: language => '原文 · ' + guestLanguages[language],
    language: '言語', title: '宿泊ガイド', intro: '間取り図のボタンを押すと、家電や家具の使い方を確認できます。',
    scroll: '画面が狭い場合は、左右にスワイプして間取り図をご覧ください。', floor: '宿泊施設の間取り図（例）',
    guideButton: name => name + 'の使い方', basics: '基本の使い方', faq: 'よくある質問', close: '閉じる',
    sample: 'ボタン配置の例', lgSample: '機種の例 · LG公式資料', lgProduct: 'LG製品情報（韓国語）', lgManual: 'LG公式取扱説明書（韓国語）',
    touchAlt: '指の腹でスタート／選択ボタンの中央に触れる図', touchCaption: '「시작/선택」（スタート／選択）ボタンの中央に指の腹で触れてください。',
  },
  en: {
    originalLanguage: language => 'Original language · ' + guestLanguages[language],
    language: 'Language', title: 'Guest manual', intro: 'Select a button on the floor plan to see how to use an appliance or piece of furniture.',
    scroll: 'Swipe sideways to explore the floor plan on smaller screens.', floor: 'Sample floor plan',
    guideButton: name => 'How to use the ' + name, basics: 'How to use it', faq: 'FAQ', close: 'Close',
    sample: 'Sample button layout', lgSample: 'Sample model · Official LG materials', lgProduct: 'LG product information (Korean)', lgManual: 'Official LG manual (Korean)',
    touchAlt: 'How to use the pad of your finger to tap the center of Start/Select', touchCaption: 'Tap the center of the “시작/선택” (Start/Select) button.',
  },
}

type TranslatedLanguage = Exclude<GuestLanguage, 'ko'>

interface ApplianceTranslation {
  name: string
  mapLabel?: string
  location: string
  visualTitle: string
  visualDescription: string
  steps: string[]
  faq: [question: string, answer: string][]
  note?: string
}

export const translatedRooms: Record<TranslatedLanguage, Record<ManualRoom, string>> = {
  en: { '주방': 'Kitchen', '침실 1': 'Bedroom 1', '침실 2': 'Bedroom 2', '침실 3': 'Bedroom 3', '거실': 'Living room', '화장실 1': 'Bathroom 1', '화장실 2': 'Bathroom 2', '식사 공간': 'Dining area', '현관': 'Entry' },
  'zh-CN': { '주방': '厨房', '침실 1': '卧室 1', '침실 2': '卧室 2', '침실 3': '卧室 3', '거실': '客厅', '화장실 1': '浴室 1', '화장실 2': '浴室 2', '식사 공간': '用餐区', '현관': '玄关' },
  ja: { '주방': 'キッチン', '침실 1': '寝室1', '침실 2': '寝室2', '침실 3': '寝室3', '거실': 'リビング', '화장실 1': 'バスルーム1', '화장실 2': 'バスルーム2', '식사 공간': 'ダイニング', '현관': '玄関' },
}

export const translatedControls: Record<TranslatedLanguage, Record<string, string>> = {
  en: {
    '전원': 'Power', '홈': 'Home', '⏻ 전원': '⏻ Power', '블루투스': 'Bluetooth', '냉수': 'Cold', '정수': 'Ambient',
    '온수': 'Hot water', '출수': 'Dispense', '화구': 'Zone', '냉방 24 °C': 'Cool 24 °C', '운전 선택': 'Mode',
    '온도 ▲': 'Temp ▲', '온도 ▼': 'Temp ▼', 'I 켜기': 'I On', 'O 끄기': 'O Off', '0 정지': '0 Off',
    'I 약풍': 'I Low', 'II 강풍': 'II High', '실내 22 °C': 'Room 22 °C', '난방': 'Heat', '온도 −': 'Temp −',
    '온도 +': 'Temp +', '방문자 화면': 'Visitor screen', '통화': 'Talk', '종료': 'End',
  },
  'zh-CN': {
    '전원': '电源', '홈': '主页', '⏻ 전원': '⏻ 电源', '블루투스': '蓝牙', '냉수': '冷水', '정수': '常温水',
    '온수': '热水', '출수': '出水', '화구': '炉区', '냉방 24 °C': '制冷 24 °C', '운전 선택': '模式',
    '온도 ▲': '升温 ▲', '온도 ▼': '降温 ▼', 'I 켜기': 'I 开', 'O 끄기': 'O 关', '0 정지': '0 关闭',
    'I 약풍': 'I 低风', 'II 강풍': 'II 高风', '실내 22 °C': '室温 22 °C', '난방': '供暖', '온도 −': '温度 −',
    '온도 +': '温度 +', '방문자 화면': '访客画面', '통화': '通话', '종료': '结束',
  },
  ja: {
    '전원': '電源', '홈': 'ホーム', '⏻ 전원': '⏻ 電源', '블루투스': 'Bluetooth', '냉수': '冷水', '정수': '常温水',
    '온수': 'お湯', '출수': '出水', '화구': '加熱口', '냉방 24 °C': '冷房 24 °C', '운전 선택': '運転切替',
    '온도 ▲': '温度 ▲', '온도 ▼': '温度 ▼', 'I 켜기': 'I 入', 'O 끄기': 'O 切', '0 정지': '0 停止',
    'I 약풍': 'I 弱', 'II 강풍': 'II 強', '실내 22 °C': '室温 22 °C', '난방': '暖房', '온도 −': '温度 −',
    '온도 +': '温度 +', '방문자 화면': '来訪者の映像', '통화': '通話', '종료': '終了',
  },
}

export const translatedAppliances: Record<TranslatedLanguage, Record<ApplianceId, ApplianceTranslation>> = {
  en: {
    tv: {
      name: 'TV', location: 'Wall opposite the sofa', visualTitle: 'LG TV remote AKB76045101',
      visualDescription: 'LG remote from the front. Power is at the top left. Home is just above and to the left of the navigation wheel.',
      steps: ['Point the remote at the TV and press Power.', 'For an external device, open Input and select its HDMI port. Open streaming apps from Home.', 'If you signed into a personal account, sign out before checking out.'],
      faq: [['Why does the TV say No Signal?', 'Turn on the connected device and use the TV input menu to select the matching HDMI port.']],
    },
    speaker: {
      name: 'Bluetooth speaker', mapLabel: 'Speaker', location: 'Side table next to the sofa', visualTitle: 'Speaker buttons',
      visualDescription: 'Turn on the speaker, then use the Bluetooth button to enter pairing mode.',
      steps: ['Put the speaker in pairing mode and open Bluetooth settings on your phone.', 'Select the speaker from nearby devices and start playback at a low volume.'],
      faq: [['Why can’t I find the speaker on my phone?', 'Move closer and put the speaker back into pairing mode. If another device is connected, disconnect it first.']],
    },
    purifier: {
      name: 'Water purifier', mapLabel: 'Water', location: 'Counter beside the sink', visualTitle: 'Water dispenser controls',
      visualDescription: 'Choose the water temperature, then press Dispense.',
      steps: ['Place a cup under the spout.', 'Select the water temperature and press Dispense. Use a heat-resistant cup for hot water.'],
      faq: [['Why is there no hot water?', 'Check the hot water lock indicator and follow the instructions on the panel to unlock it.']],
    },
    induction: {
      name: 'Induction cooktop', mapLabel: 'Cooktop', location: 'Left-hand kitchen counter', visualTitle: 'Induction touch controls',
      visualDescription: 'Select the cooking zone under the pan and adjust the heat with − or +.',
      steps: ['Place an induction-compatible pan in the center of a cooking zone.', 'Turn on the cooktop, select the zone and set the heat. Turn it off after cooking.'],
      note: 'Do not touch the surface while the residual heat indicator is lit.',
      faq: [['The cooktop is on. Why won’t the pan heat up?', 'Check the pan’s induction marking and make sure it is centered on the selected zone.']],
    },
    ac: {
      name: 'Air conditioner', mapLabel: 'A/C', location: 'Living-room wall next to Bedroom 3', visualTitle: 'Air conditioner remote',
      visualDescription: 'Use Mode to select Cool, then adjust the temperature.',
      steps: ['Close the windows, point the remote at the indoor unit and press Power.', 'Choose Cool to lower the temperature or Dry to reduce humidity.'],
      faq: [['Why is the air blowing but the room isn’t cooling?', 'Check that Cool mode is selected and the set temperature is below the current room temperature.']],
    },
    lamp: {
      name: 'Lamp', location: 'Bedside table', visualTitle: 'Lamp cord switch',
      visualDescription: 'Look for the switch on the lamp or on its cord.',
      steps: ['Make sure the lamp is stable, then turn it on.', 'Switch the lamp off after use.'],
      faq: [['Why won’t the lamp turn on?', 'Check that it is plugged in. If it still doesn’t work, let the host know.']],
    },
    microwave: {
      name: 'Microwave', location: 'End of the upper counter on the plan', visualTitle: 'LG DIOS microwave MW23GD',
      visualDescription: 'Front of the LG MW23GD microwave, with its touch controls on the right.',
      steps: ['Put food in a microwave-safe container. Open sealed lids and loosely cover foods that may splatter with a microwave-safe cover.', 'Place the container in the center of the glass turntable and close the door.', 'Tap the middle of Start/Select (시작/선택) at the bottom right with the pad of your finger. Heating starts right away and each tap adds 30 seconds.', 'Press Stop/Cancel (정지/취소) to stop early. Use dry oven mitts to remove the container.'],
      note: 'Do not put metal containers, foil or metal-trimmed dishes in the microwave. Never run it empty.',
      faq: [
        ['What does Loc mean, and why won’t the microwave start?', 'The controls are locked. Hold Stop/Cancel (정지/취소) for about four seconds to unlock them.'],
        ['Can I use a takeaway container?', 'Check for a microwave-safe label. If you cannot find one or are unsure, transfer the food to a microwave-safe container.'],
        ['How do I heat food for just 90 seconds?', 'Put the food in, close the door and tap Start/Select (시작/선택) three times. Heating starts on the first tap.'],
        ['What should I do if I see sparks or smoke?', 'Stop the microwave immediately and keep the door closed. If it is safe to do so, disconnect power and tell the host.'],
      ],
    },
    dryer: {
      name: 'Hair dryer', location: 'Shelf beside the sink', visualTitle: 'Hair dryer handle switch',
      visualDescription: 'Start on low and return the switch to 0 after use.',
      steps: ['Dry your hands and wipe away water nearby before plugging it in.', 'Choose an airflow setting. After use, switch the dryer off and unplug it.'],
      note: 'Do not use it near standing water or in the shower area.',
      faq: [['Why did the hair dryer stop suddenly?', 'Turn it off, unplug it and check for a blocked air intake. If the problem persists, tell the host.']],
    },
    boiler: {
      name: 'Boiler', location: 'Controller on the inner kitchen wall', visualTitle: 'Wall-mounted boiler controller',
      visualDescription: 'Select Heat and use Temp ± to warm the room. Use Hot water to adjust the shower water setting.',
      steps: ['Select Heat on the wall controller to warm the room.', 'Set the desired room temperature with the temperature buttons. Check the Hot water indicator when adjusting the water setting.'],
      faq: [['There’s no hot water, or the controller shows an error. What should I do?', 'Check the Hot water indicator and send the host any error code you see.']],
    },
    intercom: {
      name: 'Intercom', location: 'Wall to the right of the door', visualTitle: 'Entry intercom',
      visualDescription: 'Check who is at the door before pressing Talk.',
      steps: ['When the intercom rings, check the visitor on the screen by the door.', 'Press Talk to answer and End when you are done.'],
      faq: [['What if I can’t see the visitor clearly?', 'Press Talk and ask who they are. If you are unsure, contact the host.']],
    },
  },
  'zh-CN': {
    tv: {
      name: '电视', location: '沙发对面的墙上', visualTitle: 'LG 电视遥控器 AKB76045101',
      visualDescription: 'LG 遥控器正面。电源键在左上方，主页键在方向键的左上方。',
      steps: ['将遥控器对准电视，按电源键。', '使用外接设备时，从输入源菜单选择对应的 HDMI 接口。流媒体应用可从主页打开。', '如登录了个人账号，请在退房前退出。'],
      faq: [['电视为什么显示无信号？', '请打开外接设备电源，并在电视的输入源菜单中选择对应的 HDMI 接口。']],
    },
    speaker: {
      name: '蓝牙音箱', location: '沙发旁的边几上', visualTitle: '音箱顶部按键',
      visualDescription: '打开音箱后，使用蓝牙键进入配对模式。',
      steps: ['让音箱进入配对模式，再打开手机的蓝牙设置。', '在附近设备列表中选择音箱，并从较低音量开始播放。'],
      faq: [['为什么手机找不到音箱？', '靠近音箱并重新进入配对模式。如果已有其他设备连接，请先断开该连接。']],
    },
    purifier: {
      name: '净水器', location: '水槽旁的台面上', visualTitle: '净水器出水面板',
      visualDescription: '选择水温后按出水键。',
      steps: ['将杯子放在出水口下方。', '选择所需水温并按出水键。接热水时请使用耐热杯。'],
      faq: [['为什么不出热水？', '请查看热水锁定指示，并按面板上的说明解锁。']],
    },
    induction: {
      name: '电磁炉', location: '厨房左侧台面', visualTitle: '电磁炉触控面板',
      visualDescription: '选择锅具所在的炉区，然后用 − 或 + 调节火力。',
      steps: ['将适用于电磁炉的锅具放在炉区中央。', '打开电源，选择炉区并调节火力。烹饪结束后请关机。'],
      note: '余热指示灯亮起时，请勿触摸炉面。',
      faq: [['为什么电磁炉已开机，锅却不热？', '确认锅具标有电磁炉适用标识，且放在所选炉区的中央。']],
    },
    ac: {
      name: '空调', location: '客厅靠近卧室 3 的墙上', visualTitle: '空调遥控器',
      visualDescription: '在模式中选择制冷，然后调节温度。',
      steps: ['关上窗户，将遥控器对准室内机，再按电源键。', '想降温时选择制冷，想降低湿度时选择除湿。'],
      faq: [['为什么空调有风却不凉？', '请确认已选择制冷模式，且设定温度低于当前室温。']],
    },
    lamp: {
      name: '台灯', location: '床头柜上', visualTitle: '台灯电源线开关',
      visualDescription: '请在灯身或电源线上找开关。',
      steps: ['确认台灯放稳后再打开开关。', '使用后请关闭开关。'],
      faq: [['为什么打开开关后台灯不亮？', '确认插头已插好。如果仍然不亮，请联系房东。']],
    },
    microwave: {
      name: '微波炉', location: '平面图上方台面的末端', visualTitle: 'LG DIOS 微波炉 MW23GD',
      visualDescription: 'LG MW23GD 微波炉正面，触控面板在右侧。',
      steps: ['将食物放入微波炉专用容器。打开密封盖，容易飞溅的食物可用微波炉专用盖松松盖住。', '将容器放在玻璃转盘中央并关门。', '用指腹触按右下方「시작/선택」（开始／选择）键的中央。加热立即开始，每按一次增加 30 秒。', '如需提前停止，请按「정지/취소」（停止／取消）。取出容器时请戴干燥的隔热手套。'],
      note: '请勿放入金属容器、铝箔或带金属装饰的餐具，切勿空转。',
      faq: [
        ['显示屏出现 Loc，为什么启动不了？', '按键已锁定。长按「정지/취소」（停止／取消）约 4 秒解锁。'],
        ['可以直接加热外卖盒吗？', '请确认容器上有可用微波炉加热的标识。没有标识或无法确认时，请将食物移到微波炉专用容器中。'],
        ['如何只加热 1 分 30 秒？', '放入食物并关门后，按三次「시작/선택」（开始／选择）。第一次触按即开始加热。'],
        ['看见火花或烟雾怎么办？', '立即停止加热并保持炉门关闭。如果安全可行，请切断电源并告知房东。'],
      ],
    },
    dryer: {
      name: '吹风机', location: '洗手盆旁的置物架上', visualTitle: '吹风机手柄开关',
      visualDescription: '从低风档开始，使用后将开关拨回 0。',
      steps: ['擦干双手和附近的水，再插上电源。', '选择风速，使用完毕后关闭电源并拔下插头。'],
      note: '请勿在有积水的地方或淋浴区使用。',
      faq: [['吹风机为什么突然停了？', '关机拔掉插头，再检查进风口是否被堵住。如果问题仍未解决，请联系房东。']],
    },
    boiler: {
      name: '供暖热水炉', location: '厨房内侧墙上的控制器', visualTitle: '壁挂式供暖热水炉控制器',
      visualDescription: '取暖时选择供暖，再用温度 ± 调节。洗澡用水可通过热水键调节。',
      steps: ['如需让室内变暖，请在墙上的控制器选择供暖。', '用温度键设定所需室温。设置热水时请查看热水指示。'],
      faq: [['没有热水或显示故障怎么办？', '请查看热水指示，并将显示的故障代码告知房东。']],
    },
    intercom: {
      name: '对讲机', location: '门右侧墙上', visualTitle: '玄关对讲机',
      visualDescription: '确认访客身份后按通话键。',
      steps: ['铃声响起时，在门旁的屏幕上确认访客。', '按通话键应答，通话结束后按结束键。'],
      faq: [['屏幕上看不清访客怎么办？', '按通话键询问对方身份。如果仍无法确认，请联系房东。']],
    },
  },
  ja: {
    tv: {
      name: 'テレビ', location: 'ソファの向かい側の壁', visualTitle: 'LG テレビリモコン AKB76045101',
      visualDescription: 'LGリモコンの正面。電源ボタンは左上、ホームボタンは方向キーの左上にあります。',
      steps: ['リモコンをテレビに向け、電源ボタンを押してください。', '外部機器を使う場合は、入力切替から接続先のHDMI端子を選んでください。動画配信アプリはホーム画面から開けます。', '個人アカウントにログインした場合は、チェックアウト前にログアウトしてください。'],
      faq: [['「信号なし」と表示されます。', '接続した機器の電源を入れ、テレビの入力切替で接続先のHDMI端子を選んでください。']],
    },
    speaker: {
      name: 'Bluetoothスピーカー', mapLabel: 'スピーカー', location: 'ソファ横のサイドテーブル', visualTitle: 'スピーカー上部のボタン',
      visualDescription: '電源を入れてから、Bluetoothボタンでペアリングモードに切り替えます。',
      steps: ['スピーカーをペアリングモードにし、スマートフォンのBluetooth設定を開いてください。', '近くの機器の一覧からスピーカーを選び、音量を小さめにして再生してください。'],
      faq: [['スマートフォンにスピーカーが表示されません。', 'スピーカーに近づいて、もう一度ペアリングモードにしてください。別の機器が接続されている場合は、その接続を先に解除します。']],
    },
    purifier: {
      name: '浄水器', location: 'シンク横のカウンター', visualTitle: '浄水器の操作パネル',
      visualDescription: '水の温度を選んでから出水ボタンを押します。',
      steps: ['注ぎ口の下にカップを置いてください。', '水の温度を選び、出水ボタンを押します。お湯には耐熱カップを使ってください。'],
      faq: [['お湯が出ません。', 'お湯のロック表示を確認し、操作パネルに記載の手順で解除してください。']],
    },
    induction: {
      name: 'IHコンロ', location: 'キッチン左側の調理台', visualTitle: 'IHコンロのタッチ操作部',
      visualDescription: '鍋を置いた加熱口を選び、− または + で火力を調整します。',
      steps: ['IH対応の鍋を加熱口の中央に置いてください。', '電源を入れ、加熱口と火力を選びます。調理が終わったら電源を切ってください。'],
      note: '余熱表示が点灯している間は、天板に触れないでください。',
      faq: [['電源が入っているのに鍋が温まりません。', '鍋にIH対応表示があることと、選んだ加熱口の中央に置かれていることを確認してください。']],
    },
    ac: {
      name: 'エアコン', location: 'リビングの寝室3側の壁', visualTitle: 'エアコンのリモコン',
      visualDescription: '運転切替で冷房を選び、温度を調整します。',
      steps: ['窓を閉め、リモコンを室内機に向けて電源ボタンを押してください。', '部屋を涼しくするには冷房、湿度を下げるには除湿を選んでください。'],
      faq: [['風は出ていますが涼しくなりません。', '冷房モードになっていることと、設定温度が現在の室温より低いことを確認してください。']],
    },
    lamp: {
      name: 'スタンドライト', mapLabel: 'ライト', location: 'ベッド横のサイドテーブル', visualTitle: 'スタンドライトのコードスイッチ',
      visualDescription: '本体または電源コードにあるスイッチを探してください。',
      steps: ['ライトが安定した場所にあることを確認してから、スイッチを入れてください。', '使い終わったらスイッチを切ってください。'],
      faq: [['スイッチを入れても点灯しません。', 'プラグがコンセントに差し込まれていることを確認してください。それでも点灯しない場合はホストにお知らせください。']],
    },
    microwave: {
      name: '電子レンジ', location: '間取り図上部の調理台の端', visualTitle: 'LG DIOS 電子レンジ MW23GD',
      visualDescription: 'LG MW23GDの正面。右側にタッチ操作部があります。',
      steps: ['食品を電子レンジ対応の容器に入れてください。密閉容器はふたを開け、飛び散りやすい食品は電子レンジ対応のふたを軽くかぶせます。', '容器をガラス製の回転皿の中央に置き、扉を閉めてください。', '右下にある「시작/선택」（スタート／選択）ボタンの中央に指の腹で触れてください。すぐに加熱が始まり、押すたびに30秒ずつ延長されます。', '途中で止めるときは「정지/취소」（停止／取消）を押してください。容器の取り出しには乾いたミトンを使ってください。'],
      note: '金属容器、アルミホイル、金属の装飾がある食器は使用しないでください。空のまま運転しないでください。',
      faq: [
        ['表示部に Loc が出て動きません。', 'ロックがかかっています。「정지/취소」（停止／取消）ボタンを約4秒間長押しして解除してください。'],
        ['テイクアウト容器のまま温められますか？', '電子レンジ対応の表示を確認してください。表示がない場合や判断できない場合は、電子レンジ対応の容器に移してください。'],
        ['1分30秒だけ温めるにはどうすればよいですか？', '食品を入れて扉を閉め、「시작/선택」（スタート／選択）を3回押してください。1回目の操作から加熱が始まります。'],
        ['火花や煙が出た場合はどうすればよいですか？', 'すぐに運転を停止し、扉は閉めたままにしてください。安全にできる場合は電源を遮断し、ホストにお知らせください。'],
      ],
    },
    dryer: {
      name: 'ヘアドライヤー', mapLabel: 'ドライヤー', location: '洗面台横の棚', visualTitle: 'ドライヤーの持ち手にあるスイッチ',
      visualDescription: '弱から使い始め、使用後はスイッチを0に戻してください。',
      steps: ['手を乾かし、周囲の水気を拭いてからプラグを差してください。', '風量を選んで使い、使用後は電源を切ってプラグを抜いてください。'],
      note: '水がたまっている場所やシャワーを浴びる場所の近くでは使用しないでください。',
      faq: [['風が急に止まりました。', '電源を切り、プラグを抜いてから吸い込み口がふさがっていないか確認してください。問題が続く場合はホストにお知らせください。']],
    },
    boiler: {
      name: '給湯・暖房機', location: 'キッチン奥の壁にある操作パネル', visualTitle: '壁掛けの給湯・暖房リモコン',
      visualDescription: '部屋を暖めるには暖房を選び、温度 ± で調整します。シャワーのお湯は「お湯」ボタンで設定します。',
      steps: ['部屋を暖めるときは、壁のリモコンで暖房を選んでください。', '温度ボタンで希望の室温に設定してください。給湯設定を変えるときは、お湯の表示を確認してください。'],
      faq: [['お湯が出ない、またはエラーが表示されます。', 'お湯の表示を確認し、エラーコードがあればホストにお知らせください。']],
    },
    intercom: {
      name: 'インターホン', location: '玄関ドアの右側の壁', visualTitle: '玄関のインターホン',
      visualDescription: '来訪者を確認してから通話ボタンを押してください。',
      steps: ['呼び出し音が鳴ったら、玄関の画面で来訪者を確認してください。', '応答するには通話ボタンを押し、話し終わったら終了ボタンを押してください。'],
      faq: [['画面で来訪者がよく見えません。', '通話ボタンを押して相手を確認してください。確認できない場合はホストにお問い合わせください。']],
    },
  },
}
