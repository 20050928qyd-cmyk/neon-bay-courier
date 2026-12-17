'use strict';
/* 霓虹湾快送 Neon Bay Courier — 原创原型
   全部图形由代码绘制，不使用任何第三方 IP 素材。 */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');

const WORLD = { w: 2200, h: 1580 };
const V_ROADS = [260, 660, 1060, 1460, 1840];
const H_ROADS = [240, 620, 1000, 1360];
const ROAD_W = 104;

let view = { w: 960, h: 600, dpr: 1, dprCap: 2 };
function resize() {
  view.dpr = Math.min(window.devicePixelRatio || 1, view.dprCap || 2);
  view.w = window.innerWidth; view.h = window.innerHeight;
  canvas.width = view.w * view.dpr; canvas.height = view.h * view.dpr;
}
window.addEventListener('resize', resize); resize();

// ---------- deterministic rng for town layout ----------
function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261215);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------- town ----------
const BUILDING_COLORS = ['#3b4370', '#4a3a6b', '#2f4a6e', '#5b3a5e', '#374a5c', '#4d4468'];
const NEON = ['#ff5da2', '#ffd166', '#2ee6a8', '#4dc9ff', '#c792ff', '#ff9f43'];
const buildings = [], trees = [], lamps = [];
(function buildTown() {
  const xs = [40, ...V_ROADS.map(x => x + ROAD_W / 2 + 14)];
  const xe = [...V_ROADS.map(x => x - ROAD_W / 2 - 14), 1920];
  const ys = [36, ...H_ROADS.map(y => y + ROAD_W / 2 + 14)];
  const ye = [...H_ROADS.map(y => y - ROAD_W / 2 - 14), 1520];
  for (let i = 0; i < xs.length; i++) for (let j = 0; j < ys.length; j++) {
    const bw = xe[i] - xs[i], bh = ye[j] - ys[j];
    if (bw < 70 || bh < 60) continue;
    const roll = rng();
    if (roll < 0.14) { // park
      for (let k = 0; k < 7; k++) trees.push({ x: xs[i] + rng() * bw, y: ys[j] + rng() * bh, r: 13 + rng() * 10 });
      continue;
    }
    const cols = bw > 240 ? 2 : 1;
    for (let c = 0; c < cols; c++) {
      const w = bw / cols - 14, h = bh - 16;
      buildings.push({
        x: xs[i] + c * (bw / cols) + 7, y: ys[j] + 8, w, h,
        color: BUILDING_COLORS[Math.floor(rng() * BUILDING_COLORS.length)],
        neon: NEON[Math.floor(rng() * NEON.length)],
        seed: rng()
      });
    }
  }
  for (const x of V_ROADS) for (let y = 90; y < WORLD.h - 60; y += 190)
    lamps.push({ x: x - ROAD_W / 2 - 8, y }, { x: x + ROAD_W / 2 + 8, y: y + 95 });
})();

const LOCATIONS = [
  { name: '珍珠奶茶铺', en: 'Bubble Tea Shop', icon: '🧋', x: 330, y: 300 },
  { name: '海风面包房', en: 'Sea Breeze Bakery', icon: '🥐', x: 590, y: 560 },
  { name: '码头鱼市', en: 'Pier Fish Market', icon: '🐟', x: 1840, y: 1110 },
  { name: '霓虹花店', en: 'Neon Florist', icon: '💐', x: 990, y: 300 },
  { name: '旧时光书店', en: 'Old Times Bookstore', icon: '📚', x: 1390, y: 690 },
  { name: '星光集市', en: 'Starlight Market', icon: '🎪', x: 730, y: 1070 },
  { name: '海景公寓', en: 'Sea View Apartments', icon: '🏠', x: 1530, y: 300 },
  { name: '灯塔咖啡馆', en: 'Lighthouse Cafe', icon: '☕', x: 1910, y: 560 },
  { name: '南湾诊所', en: 'South Bay Clinic', icon: '🏥', x: 330, y: 1290 },
  { name: '彩虹幼儿园', en: 'Rainbow Kindergarten', icon: '🌈', x: 1130, y: 1430 },
  { name: '老街面馆', en: 'Old Street Noodles', icon: '🍜', x: 330, y: 690 },
  { name: '海滩救生站', en: 'Beach Lifeguard', icon: '🏖️', x: 1910, y: 1430 }
];
const CARGO = [
  { name: '热奶茶', en: 'Hot Bubble Tea', icon: '🧋', fragility: 0.7, turn: 0.15, note: '怕超时，趁热送！', noteEn: 'Serve it hot — do not be late!' },
  { name: '易碎花瓶', en: 'Fragile Vase', icon: '🏺', fragility: 1.8, turn: 0.6, note: '极怕碰撞，小心驾驶！', noteEn: 'Very fragile — drive carefully!' },
  { name: '活蹦鲜鱼', en: 'Live Fish', icon: '🐟', fragility: 1.1, turn: 1.0, note: '怕急转弯和碰撞', noteEn: 'Hates sharp turns and crashes' },
  { name: '生日蛋糕', en: 'Birthday Cake', icon: '🎂', fragility: 1.4, turn: 0.8, note: '怕撞，奶油会塌', noteEn: 'Fragile — the cream may collapse' },
  { name: '普通包裹', en: 'Regular Parcel', icon: '📦', fragility: 0.4, turn: 0, note: '结实耐造，放心飙', noteEn: 'Sturdy — full speed ahead' }
];

// ---------- procedural text pools (offline template composition) ----------
/* Dialogue / quest / order-note text is composed at runtime from bilingual
   template pools below (greeting × intro × slots). The pools were written
   with AI assistance during development; no model or API is called while
   playing, so the game stays fully offline. Indices are stored on each
   order/quest so switching language re-renders the same combination. */
const TEXT = {
  customers: [
    { zh: '阿珍', en: 'Jen' }, { zh: '老吴', en: 'Old Wu' }, { zh: '小葵', en: 'Aoi' },
    { zh: '船长阿海', en: 'Captain Hai' }, { zh: '梅子', en: 'Meizi' }, { zh: '阿哲', en: 'Zhe' },
    { zh: '苏苏', en: 'Susu' }, { zh: '大刘', en: 'Big Liu' }
  ],
  orderNotes: {
    zh: ['麻烦快一点，这边等着开饭呢！', '放门口就行，敲三下门哦。', '路上小心，我在窗边看着你！',
      '要是准时到，下次还点你家！', '别走老街，那边今天堵车。', '辛苦啦，骑手，路上注意安全。',
      '这单很重要，拜托拜托！', '到了喊我一声，我马上下楼。'],
    en: ['Please hurry — dinner is waiting!', 'Leave it at the door and knock three times.',
      'Careful on the road, I am watching from the window!', 'On time today, and I will order again!',
      'Avoid Old Street, traffic is bad today.', 'Thanks, rider — ride safe out there.',
      'This one really matters, please!', 'Shout when you arrive, I will come right down.']
  },
  greetings: {
    zh: ['哎呀，奶蛙骑手！', '正好，正愁没人帮忙呢。', '你来得太及时了！',
      '小镇最靠谱的骑手来啦。', '帮个忙，有报酬的！', '等你好久啦。'],
    en: ['Oh, the milk-frog rider!', 'Perfect timing — I need help.', 'You came just in time!',
      'The town\'s most reliable rider!', 'Help me out — there is pay!', 'I have been waiting for you.']
  },
  thanks: {
    zh: ['太感谢了，你真是小镇之光！', '就知道找你没错！', '下次请你喝奶茶！',
      '靠谱！声望又涨啦。', '辛苦啦，骑手大人。', '有你在，霓虹湾更安心了。'],
    en: ['Thank you — you are the light of this town!', 'Knew I could count on you!',
      'Bubble tea is on me next time!', 'Reliable as always — reputation up!',
      'Great work, rider!', 'Neon Bay feels safer with you around.']
  },
  cats: [
    { zh: '橘子', en: 'Mikan' }, { zh: '煤球', en: 'Coal' }, { zh: '奶糖', en: 'Toffee' },
    { zh: '小鱼干', en: 'Dried Fish' }, { zh: '月亮', en: 'Moon' }, { zh: '布丁', en: 'Pudding' }
  ],
  items: [
    { zh: '祖传渔网', en: 'heirloom fishing net', icon: '🕸️' },
    { zh: '一箱海盐', en: 'crate of sea salt', icon: '🧂' },
    { zh: '旧唱片', en: 'old vinyl record', icon: '💿' },
    { zh: '手工风筝', en: 'handmade kite', icon: '🪁' },
    { zh: '一篮贝壳', en: 'basket of shells', icon: '🐚' },
    { zh: '修理工具箱', en: 'repair toolbox', icon: '🧰' }
  ],
  questIntro: {
    cat: {
      zh: ['我家猫「{cat}」跑丢了，好像在{place}附近，帮我找回来吧！',
        '「{cat}」又溜出去了，最后看见它在{place}，拜托你啦。',
        '急！猫咪「{cat}」不见了，有人说在{place}听见它叫。',
        '帮我把「{cat}」从{place}带回来，它最喜欢你了。'],
      en: ['My cat "{cat}" ran off — last seen near {place}. Please bring it back!',
        '"{cat}" slipped out again, spotted by {place}. I am counting on you.',
        'Urgent! "{cat}" is missing — someone heard it meowing at {place}.',
        'Please fetch "{cat}" from {place}; it adores you.']
    },
    letter: {
      zh: ['这封信要送到{place}，请亲手交到对方手里，别偷看哦。',
        '帮我把情书送去{place}，我的幸福就靠你了！',
        '一封重要的信，送到{place}，越快越好。',
        '把这封信带到{place}，对方等了很久了。'],
      en: ['Take this letter to {place} and hand it over in person — no peeking!',
        'Deliver my love letter to {place}; my happiness rides with you!',
        'An important letter for {place} — as fast as you can.',
        'Bring this letter to {place}; they have waited a long time.']
    },
    fetch: {
      zh: ['我的{item}落在{place}了，帮我取回来好吗？',
        '去{place}帮我拿{item}，我这边走不开。',
        '{item}还在{place}，拜托你跑一趟。',
        '急需{item}，就在{place}，取回来重重有谢！'],
      en: ['I left my {item} at {place} — could you fetch it for me?',
        'Please pick up the {item} from {place}; I cannot leave here.',
        'The {item} is still at {place}. One quick trip, please!',
        'I urgently need the {item} from {place} — big thanks in advance!']
    },
    escort: {
      zh: ['能陪我去{place}吗？一个人走夜路有点怕。',
        '护送我到{place}吧，我请你吃夜宵。',
        '我要去{place}，跟我一起走，路上聊聊天。',
        '送我去{place}，你的车技我最放心。'],
      en: ['Walk with me to {place}? The night road feels scary alone.',
        'Escort me to {place} and supper is on me.',
        'I am heading to {place} — come along and keep me company.',
        'Take me to {place}; I trust your riding the most.']
    }
  },
  pedLines: {
    zh: ['哇，慢点骑呀！', '奶蛙骑手，加油！', '今晚的霓虹真好看。', '小心车流哦。',
      '这单肯定准时！', '海风好舒服~', '别撞到我啦！', '送完来喝奶茶！'],
    en: ['Whoa, slow down!', 'Go, milk-frog rider!', 'The neon looks lovely tonight.',
      'Watch the traffic!', 'That delivery will be on time!', 'Nice sea breeze~',
      'Hey, watch it!', 'Bubble tea after your shift!']
  },
  titles: {
    zh: ['新手骑手', '熟练骑手', '霓虹湾红人', '传奇骑手'],
    en: ['Rookie Rider', 'Seasoned Rider', 'Neon Bay Star', 'Legendary Rider']
  }
};
const REP_LEVELS = [0, 10, 25, 50]; // reputation thresholds per title
const QUEST_ICONS = { cat: '🐱', letter: '💌', fetch: '🎒', escort: '🚶' };
const NPCS = [
  { id: 'granny', name: '陈奶奶', en: 'Granny Chen', icon: '👵', color: '#c792ff', x: 700, y: 820, kinds: ['cat', 'fetch'] },
  { id: 'poet', name: '诗人小海', en: 'Poet Hai', icon: '📝', color: '#4dc9ff', x: 1100, y: 420, kinds: ['letter', 'cat'] },
  { id: 'fisher', name: '渔夫老周', en: 'Fisher Zhou', icon: '🎣', color: '#2ee6a8', x: 1800, y: 900, kinds: ['fetch', 'escort'] },
  { id: 'teacher', name: '林老师', en: 'Ms. Lin', icon: '🍎', color: '#ffd166', x: 620, y: 1040, kinds: ['escort', 'letter'] },
  { id: 'kid', name: '小满', en: 'Xiaoman', icon: '🧒', color: '#ff9f43', x: 1500, y: 820, kinds: ['cat', 'letter', 'fetch'] }
];
for (const npc of NPCS) {
  npc.homeX = npc.x; npc.homeY = npc.y;
  npc.phase = Math.random() * Math.PI * 2;
  npc.cooldown = 0; npc.quest = null;
}
const npcName = n => lang === 'en' ? n.en : n.name;
function npcPos(npc) { // gentle idle sway; escort NPCs move for real
  if (game.side && game.side.npcId === npc.id && game.side.kind === 'escort')
    return { x: npc.x, y: npc.y };
  return { x: npc.x + Math.sin(game.t * 0.9 + npc.phase) * 9, y: npc.y };
}

// ---------- i18n ----------
const I18N = {
  zh: {
    brand:'🛵 霓虹湾快送', title:'🛵 霓虹湾快送', subtitle:'Neon Bay Courier · 奶蛙小队原创游戏',
    intro:'在霓虹海滨小镇当奶蛙骑手：一局 4 分钟，接单 → 取货 → 躲开车流与封路 → 限时送达，赚金币升级装备，冲击 S 评级！',
    how1:'⌨️ WASD / 方向键移动，或按住鼠标朝指针驾驶；E 交互，F 步行/骑行切换',
    how2:'📱 手机可用左下虚拟摇杆 + 右下按钮',
    how3:'🚧 小心封路施工、暴雨路滑；双倍报酬时段别错过，夜市快闪期间全城送达报酬×1.5；海风顺风时借风加速；霓虹灯塔亮起时骑进光环可加时修货；花车巡游时骑进巡游区可借欢呼加速',
    how4:'💥 撞车扣时间并损伤货物；高速急转弯也会晃坏活鱼/蛋糕等货物，先刹车再过弯！金币可在暂停/结算时买升级',
    how5:'💜 靠近头顶有 ! 的镇民按 E 接支线委托（找猫/送情书/取物/护送），涨声望解锁高报酬远单',
    start:'开始送货 ▶', paused:'⏸ 已暂停', shopHint:'用金币升级装备，下一单立刻生效',
    resume:'继续送货 ▶', quit:'结束本局', shiftEnd:'🏁 班次结束', again:'再来一局 ↻', menu:'回主菜单',
    help:'WASD / 方向键 / 按住鼠标移动 · E 交互 · F 骑行切换 · 空格刹车 · P 暂停/商店 · M 静音',
    orders:n=>`✅ ${n} 单`, riding:'🛵 骑行', walking:'🚶 步行',
    offer:'📋 新订单（按 E 接单）', toPickup:'🟡 前往取货', delivering:'🟢 送货中',
    reward:(r,d,m)=>`报酬 <b>${r}</b> 金币${d?' <b>×2 双倍中!</b>':''}${m?' <b>×1.5 夜市中!</b>':''}`,
    left:(s,i)=>`剩余 <b>${s}s</b> · 货物完好 ${i}%`, distTo:m=>` · 距目标 ${m}m`, limit:s=>`时限 ${s}s`,
    actAccept:'E 接单', actPickup:'E 取货', actDeliver:'E 送达',
    accepted:(i,n)=>`接单成功！去 ${i} ${n} 取货`, picked:(c,i,n)=>`已取货 ${c} 送往 ${i} ${n}！`,
    delivered:(pay,i)=>`🎉 送达！报酬 +${pay} 金币（货物完好 ${i}%）`,
    tooFar:(m,w)=>`还差 ${m} 米，先到${w}再按 E`, pickupPoint:'取货点', dropPoint:'送达点',
    crashDmg:(d)=>`💥 撞车！货物完好 -${d}%，时间 -3s`, crash:'💥 撞车了！小心车流',
    turnDmg:(d)=>`🌀 急转弯！货物完好 -${d}%，过弯先刹车`,
    timeout:'⏰ 超时！订单取消，换一单再来', firstOrder:'按 E 接下第一单，开始送货！🛵',
    evClosure:'🚧 封路施工！路段已封闭，请绕行（看小地图红叉）',
    evDouble:'✨ 双倍报酬时段！送达报酬 ×2，冲呀！',
    evRain:'🌧 暴雨来袭！路面湿滑，刹车变慢，小心驾驶',
    evMarket:'🏮 夜市快闪开张！灯火摊位点亮街头，送达报酬×1.5！',
    evWind:arrow=>`💨 海风顺风 ${arrow}！顺风加速、逆风减速，借风送货！`,
    windHud:arrow=>`💨 海风顺风 ${arrow}（顺风加速）`,
    evBeacon:'🗼 霓虹灯塔亮起！骑进光环，+6 秒班次时间并修复货物！',
    beaconHud:'🗼 霓虹灯塔光环未领取（骑进去 +6 秒）',
    beaconClaimed:'🗼 灯塔充能！班次时间 +6 秒，货物完好修复',
    evParade:'🎉 花车巡游经过！骑进巡游区，观众欢呼让你加速 +18%！',
    paradeHud:'🎉 花车巡游区内加速 +18%（观众欢呼中）',
    evEnd:'事件结束，小镇恢复平静',
    best:(c,n)=>`🏆 历史最佳：${c} 金币 · ${n} 单`,
    endStats:(c,n,f,r)=>`本局收入 <b>${c}</b> 金币<br>完成 <b>${n}</b> 单 · 超时 <b>${f}</b> 单<br>评级 <b>${r}</b>`,
    upSpeed:'涡轮引擎', upSpeedDesc:'移动速度 +12% / 级', upArmor:'防撞货箱', upArmorDesc:'货物损伤（撞车/急转弯）-30% / 级',
    upNav:'智能导航', upNavDesc:'1级:大箭头+精确距离 2级:路线指引线',
    buy:c=>`购买 🪙${c}`, maxed:'已满级', lv:(a,b)=>`Lv ${a}/${b}`,
    bought:n=>`✅ 已升级：${n}`, noCoins:'金币不足，先多送几单！',
    shiftLow:'⏰ 班次快结束了，抓紧送最后一单！', hurry:'🔴 时间不多了，冲刺送达！',
    rep:(r,title)=>`⭐ ${r} ${title}`, premium:'⭐ 高报酬远单',
    repUp:title=>`⭐ 声望提升！新称号：${title}（高报酬远单已解锁/更常见）`,
    sideTitle:(icon,kind,name)=>`${icon} 支线·${kind}（${name}）`,
    questKind:{cat:'找猫',letter:'送情书',fetch:'取物',escort:'护送'},
    sideMeta:(pay,rep,m)=>`报酬 🪙${pay} · 声望 +${rep}${m!=null?` · 距目标 ${m}m`:''}`,
    sideReturn:name=>`回到 ${name} 身边按 E 交付`,
    tutSkip:'跳过引导 ✕', tutTitle:'🎓 新手引导',
    tut0:'🚶 用 WASD / 方向键 / 按住鼠标移动（手机用虚拟摇杆）',
    tut1:'📋 按 E 接下订单（手机点右下按钮）',
    tut2:'🟡 跟着箭头去黄色光环处取货，到达后按 E',
    tut3:'🟢 把货物送到绿色光环处按 E 送达，小心车流！',
    tut4:'💜 完成！靠近头顶有 ! 的镇民按 E 可接支线涨声望，F 骑行更快哦',
    soundTitle:'声音开/关 (M)', helpTitle:'重看新手引导',
    sideAccepted:(icon,name)=>`${icon} 接下 ${name} 的支线委托！看紫色标记`,
    sideDone:(pay,rep,thanks)=>`💜 支线完成！+${pay} 金币 · 声望 +${rep}「${thanks}」`,
    catFound:cat=>`🐱 找到「${cat}」了！带它回去吧`,
    itemGot:item=>`🎒 拿到${item}了，回去交付吧`,
    actSide:'E 支线', actSideGo:'E 交付支线', actTalk:'E 聊聊',
    endStats2:(side,rep)=>`<br>支线完成 <b>${side}</b> 个 · 本局声望 +<b>${rep}</b>`,
    boardTitle:'🏅 本地排行榜（Top 5）', boardEmpty:'暂无记录，完成一局上榜！',
    boardRow:(i,c,n,s,r)=>`${i}. 🪙${c} · ${n} 单 · 支线 ${s} · ${r}`,
    achTitle:(a,b)=>`🏆 成就 ${a}/${b}`, achUnlocked:name=>`🏆 成就解锁：${name}！`,
    newRecord:'🎉 新纪录！本局登上排行榜第一',
    settings:'⚙️ 设置', settingsTitle:'⚙️ 设置', setVolume:'🔊 音量', setMute:'🔇 静音',
    setParticles:'✨ 粒子特效', setSpeedLines:'💨 速度线', setShake:'📳 屏幕震动', setGuide:'🧭 方向箭头指引',
    setLanguage:'🌐 语言 / Language', setTutorial:'🎓 重看新手引导', setClose:'完成',
    setOn:'开', setOff:'关', settingsTitleAttr:'设置',
    setHelp:'操作：WASD/方向键/按住鼠标移动 · E 交互 · F 骑行切换 · 空格刹车 · P 暂停 · M 静音 · 手机用虚拟摇杆'
  },
  en: {
    brand:'🛵 Neon Bay Courier', title:'🛵 Neon Bay Courier', subtitle:'A Milk-Frog Squad original game',
    intro:'Ride for the neon seaside town: 4 minutes per shift. Accept orders, pick up cargo, dodge traffic and road closures, deliver on time, earn coins, upgrade your gear and chase an S rating!',
    how1:'⌨️ WASD / Arrow keys, or hold the mouse to drive toward the pointer; E to interact, F to walk/ride',
    how2:'📱 On phones, use the virtual joystick and buttons',
    how3:'🚧 Watch for road closures and slippery rain; do not miss Double Pay time or Night Market Rush (pay x1.5); ride the Tailwind Gust for extra speed; ride into the Neon Beacon ring to gain time and repair cargo; ride into the Festival Parade zone for a cheering speed boost',
    how4:'💥 Crashes cost time and damage cargo; fast sharp turns also jolt fish, cakes and other cargo — brake before corners! Spend coins on upgrades when paused or at shift end',
    how5:'💜 Press E near townsfolk with a ! overhead for side quests (lost cat / love letter / fetch / escort); reputation unlocks premium long-distance orders',
    start:'Start Delivering ▶', paused:'⏸ Paused', shopHint:'Spend coins on upgrades — they apply from your next order',
    resume:'Keep Delivering ▶', quit:'End Shift', shiftEnd:'🏁 Shift Over', again:'Play Again ↻', menu:'Main Menu',
    help:'WASD / Arrows / Hold mouse to move · E interact · F ride toggle · Space brake · P pause/shop · M mute',
    orders:n=>`✅ ${n} done`, riding:'🛵 Riding', walking:'🚶 Walking',
    offer:'📋 New order (press E)', toPickup:'🟡 Go to pickup', delivering:'🟢 Delivering',
    reward:(r,d,m)=>`Pay <b>${r}</b> coins${d?' <b>×2 DOUBLE!</b>':''}${m?' <b>x1.5 NIGHT MARKET!</b>':''}`,
    left:(s,i)=>`<b>${s}s</b> left · Cargo ${i}%`, distTo:m=>` · ${m}m to target`, limit:s=>`Time limit ${s}s`,
    actAccept:'E Accept', actPickup:'E Pick up', actDeliver:'E Deliver',
    accepted:(i,n)=>`Order accepted! Pick up at ${i} ${n}`, picked:(c,i,n)=>`Picked up ${c} — deliver to ${i} ${n}!`,
    delivered:(pay,i)=>`🎉 Delivered! +${pay} coins (cargo ${i}%)`,
    tooFar:(m,w)=>`${m}m to go — reach the ${w} first, then press E`, pickupPoint:'pickup point', dropPoint:'drop-off point',
    crashDmg:(d)=>`💥 Crash! Cargo -${d}%, time -3s`, crash:'💥 Crash! Watch the traffic',
    turnDmg:(d)=>`🌀 Sharp turn! Cargo -${d}% — brake before corners`,
    timeout:'⏰ Too late! Order cancelled — take the next one', firstOrder:'Press E to accept your first order! 🛵',
    evClosure:'🚧 Road closed for construction! Detour (red X on minimap)',
    evDouble:'✨ Double Pay time! Delivery pay ×2 — go go go!',
    evRain:'🌧 Heavy rain! Slippery roads, slower braking — drive carefully',
    evMarket:'🏮 Night Market Rush! Lantern stalls light up the streets — delivery pay x1.5!',
    evWind:arrow=>`💨 Tailwind Gust ${arrow}! Ride with the wind for speed — headwinds slow you down!`,
    windHud:arrow=>`💨 Tailwind Gust ${arrow} (ride with it!)`,
    evBeacon:'🗼 Neon Beacon lit! Ride into the ring for +6s shift time and cargo repair!',
    beaconHud:'🗼 Neon Beacon ring unclaimed (ride in for +6s)',
    beaconClaimed:'🗼 Beacon charged! +6s shift time, cargo repaired',
    evParade:'🎉 Festival Parade passing through! Ride into the parade zone — crowd cheers give +18% speed!',
    paradeHud:'🎉 In the parade zone: +18% speed (crowd cheering!)',
    evEnd:'Event over — the town calms down',
    best:(c,n)=>`🏆 Best shift: ${c} coins · ${n} deliveries`,
    endStats:(c,n,f,r)=>`Earned <b>${c}</b> coins this shift<br>Completed <b>${n}</b> · Timed out <b>${f}</b><br>Rating <b>${r}</b>`,
    upSpeed:'Turbo Engine', upSpeedDesc:'+12% move speed / level', upArmor:'Armored Cargo Box', upArmorDesc:'-30% cargo damage (crashes & sharp turns) / level',
    upNav:'Smart Navigation', upNavDesc:'Lv1: bigger arrow + exact distance · Lv2: route guide line',
    buy:c=>`Buy 🪙${c}`, maxed:'MAX', lv:(a,b)=>`Lv ${a}/${b}`,
    bought:n=>`✅ Upgraded: ${n}`, noCoins:'Not enough coins — deliver more orders!',
    shiftLow:'⏰ Shift almost over — finish that last delivery!', hurry:'🔴 Almost out of time — sprint!',
    rep:(r,title)=>`⭐ ${r} ${title}`, premium:'⭐ Premium long haul',
    repUp:title=>`⭐ Reputation up! New title: ${title} (premium orders unlocked / more frequent)`,
    sideTitle:(icon,kind,name)=>`${icon} Side quest · ${kind} (${name})`,
    questKind:{cat:'Lost Cat',letter:'Love Letter',fetch:'Fetch',escort:'Escort'},
    sideMeta:(pay,rep,m)=>`Pay 🪙${pay} · Rep +${rep}${m!=null?` · ${m}m to target`:''}`,
    sideReturn:name=>`Return to ${name} and press E`,
    tutSkip:'Skip tutorial ✕', tutTitle:'🎓 Tutorial',
    tut0:'🚶 Move with WASD / Arrow keys / hold mouse (joystick on phones)',
    tut1:'📋 Press E to accept the order (tap the button on phones)',
    tut2:'🟡 Follow the arrow to the yellow ring and press E to pick up',
    tut3:'🟢 Deliver to the green ring with E — watch the traffic!',
    tut4:'💜 Done! Press E near townsfolk with ! for side quests; F to ride faster',
    soundTitle:'Sound on/off (M)', helpTitle:'Replay tutorial',
    sideAccepted:(icon,name)=>`${icon} Side quest accepted from ${name}! Follow the purple marker`,
    sideDone:(pay,rep,thanks)=>`💜 Side quest done! +${pay} coins · Rep +${rep} "${thanks}"`,
    catFound:cat=>`🐱 Found "${cat}"! Take it back home`,
    itemGot:item=>`🎒 Got the ${item} — head back to deliver`,
    actSide:'E Side quest', actSideGo:'E Hand in', actTalk:'E Talk',
    endStats2:(side,rep)=>`<br>Side quests done <b>${side}</b> · Reputation +<b>${rep}</b> this shift`,
    boardTitle:'🏅 Local Leaderboard (Top 5)', boardEmpty:'No records yet — finish a shift to rank!',
    boardRow:(i,c,n,s,r)=>`${i}. 🪙${c} · ${n} deliveries · side ${s} · ${r}`,
    achTitle:(a,b)=>`🏆 Achievements ${a}/${b}`, achUnlocked:name=>`🏆 Achievement unlocked: ${name}!`,
    newRecord:'🎉 New record! This shift tops the leaderboard',
    settings:'⚙️ Settings', settingsTitle:'⚙️ Settings', setVolume:'🔊 Volume', setMute:'🔇 Mute',
    setParticles:'✨ Particles', setSpeedLines:'💨 Speed lines', setShake:'📳 Screen shake', setGuide:'🧭 Direction arrow',
    setLanguage:'🌐 Language / 语言', setTutorial:'🎓 Replay tutorial', setClose:'Done',
    setOn:'On', setOff:'Off', settingsTitleAttr:'Settings',
    setHelp:'Controls: WASD / Arrows / hold mouse to move · E interact · F ride toggle · Space brake · P pause · M mute · joystick on phones'
  }
};
let lang = 'zh';
try { lang = localStorage.getItem('nbc-lang') === 'en' ? 'en' : 'zh'; } catch (e) { /* storage unavailable */ }
const t = () => I18N[lang];
const locName = l => lang === 'en' ? l.en : l.name;
const cargoName = c => lang === 'en' ? c.en : c.name;
const cargoNote = c => lang === 'en' ? c.noteEn : c.note;

// ---------- state ----------
const player = { x: 1060, y: 700, r: 20, angle: -Math.PI / 2, vx: 0, vy: 0, riding: false, crashCd: 0, turnCd: 0 };
const SHIFT_LEN = 240;
/* Central balance knobs — tuned from tools/balance-sim.js bot shifts.
   Order timer covers BOTH legs (accept -> pickup -> deliver), so the limit
   includes a fixed allowance on top of the pickup->drop distance. */
const BALANCE = {
  orderBase: 30, orderPerDist: 1 / 16, premiumMul: 1.6,
  limitPerDist: 1 / 270, limitBase: 34, limitMin: 40, limitMax: 82,
  timeBonusPerSec: 0.35, integrityFloor: 0.35,
  rating: { S: [1400, 16], A: [950, 12], B: [550, 8] } // [coins, deliveries]
};
const game = {
  started: false, paused: false, over: false, coins: 0, completed: 0, failed: 0,
  order: null, phase: 'offer', timeLeft: 0, integrity: 100, shake: 0, t: 0,
  shiftLeft: SHIFT_LEN, runCoins: 0, warnedLow: false,
  event: null, eventTimer: 26, eventKindIdx: 0,
  reputation: 0, repRun: 0, side: null, sideDone: 0,
  tutorial: { active: false, step: 0, timer: 0, moved: 0 },
  upgrades: { speed: 0, armor: 0, nav: 0 }
};
try {
  const saved = JSON.parse(localStorage.getItem('nbc-save') || 'null');
  if (saved) {
    game.coins = saved.coins | 0;
    game.reputation = Math.max(0, saved.reputation | 0);
    Object.assign(game.upgrades, saved.upgrades || {});
  }
} catch (e) { /* storage unavailable */ }
function saveGame() {
  try { localStorage.setItem('nbc-save', JSON.stringify({ coins: game.coins, reputation: game.reputation, upgrades: game.upgrades })); } catch (e) { /* ignore */ }
}
const UPGRADES = [
  { key: 'speed', icon: '🚀', nameKey: 'upSpeed', descKey: 'upSpeedDesc', max: 3, costs: [150, 300, 520] },
  { key: 'armor', icon: '🧰', nameKey: 'upArmor', descKey: 'upArmorDesc', max: 3, costs: [130, 260, 450] },
  { key: 'nav', icon: '🧭', nameKey: 'upNav', descKey: 'upNavDesc', max: 2, costs: [120, 300] }
];
const particles = [];
const floaters = []; // rising feedback text {x,y,text,color,life,maxLife}
const cars = [];
(function spawnCars() {
  const colors = ['#ff5d5d', '#4dc9ff', '#ffd166', '#2ee6a8', '#c792ff', '#f2f2f2', '#ff9f43'];
  for (let i = 0; i < 16; i++) {
    const vertical = i % 2 === 0;
    const dir = Math.random() < 0.5 ? 1 : -1;
    cars.push({
      vertical, dir,
      road: vertical ? pick(V_ROADS) : pick(H_ROADS),
      pos: rand(0, vertical ? WORLD.h : WORLD.w),
      speed: rand(120, 210), speedCur: 0, waitT: 0, lane: 26 * dir,
      color: pick(colors), w: 58, h: 30
    });
  }
})();
function carXY(c) {
  const lane = c.lane == null ? 26 * c.dir : c.lane;
  return c.vertical ? { x: c.road + lane, y: c.pos } : { x: c.pos, y: c.road - lane };
}
/* Traffic that respects road closures: cars brake to a stop before the
   barrier, queue behind each other instead of overlapping, and after
   waiting a few seconds make a smooth U-turn (lane offset eases across)
   so a closure never causes pass-throughs or a permanent jam. */
function updateCars(dt) {
  const e = game.event && game.event.kind === 'closure' ? game.event : null;
  for (const c of cars) {
    if (c.speedCur == null) c.speedCur = c.speed;
    let target = c.speed, blocked = false;
    if (e && e.vertical === c.vertical && e.road === c.road) {
      const d = (e.at - c.pos) * c.dir; // signed distance to closure centre
      const stopAt = 70 + 38; // barrier half-length + car half-length + margin
      if (d > 0 && d < stopAt + 210) {
        target = c.speed * clamp((d - stopAt) / 210, 0, 1);
        blocked = d <= stopAt + 26;
      }
    }
    for (const o of cars) { // simple car-following on the same lane
      if (o === c || o.vertical !== c.vertical || o.road !== c.road || o.dir !== c.dir) continue;
      const gap = (o.pos - c.pos) * c.dir;
      if (gap > 0 && gap < 96) target = Math.min(target, (o.speedCur == null ? o.speed : o.speedCur) * clamp((gap - 62) / 34, 0, 1));
    }
    const accel = target > c.speedCur ? 240 : 460;
    c.speedCur += clamp(target - c.speedCur, -accel * dt, accel * dt);
    if (blocked && c.speedCur < 6) {
      c.waitT = (c.waitT || 0) + dt;
      if (c.waitT > 2.6) { c.dir *= -1; c.waitT = 0; c.speedCur = 0; } // U-turn away
    } else c.waitT = 0;
    c.pos += c.speedCur * c.dir * dt;
    if (e && e.vertical === c.vertical && e.road === c.road) { // hard guarantee: never enter the barrier
      const d = (e.at - c.pos) * c.dir;
      if (d > 0 && d < 70 + 34) c.pos = e.at - c.dir * (70 + 34);
    }
    const lim = c.vertical ? WORLD.h + 90 : WORLD.w + 90;
    if (c.pos > lim) { c.pos = -90; c.speedCur = c.speed; }
    if (c.pos < -90) { c.pos = lim; c.speedCur = c.speed; }
    const laneTarget = 26 * c.dir;
    c.lane = (c.lane == null ? laneTarget : c.lane) + clamp(laneTarget - (c.lane == null ? laneTarget : c.lane), -90 * dt, 90 * dt);
  }
}

// ---------- ambient pedestrians ----------
/* Townsfolk stroll the sidewalks (the band between road edge and building
   fronts), turn at intersections, hop aside when the rider barrels toward
   them, and chat in bilingual speech bubbles. Pure ambience: no collision
   penalty, they always get out of the way. */
const PED_COLORS = ['#ff8fab', '#7bf1ff', '#ffe29a', '#a7f3c9', '#d3b8ff', '#ffb27d', '#9fd0ff'];
const pedestrians = [];
(function spawnPedestrians() {
  for (let i = 0; i < 18; i++) {
    const vertical = i % 2 === 0;
    pedestrians.push({
      vertical, dir: Math.random() < 0.5 ? 1 : -1,
      road: vertical ? pick(V_ROADS) : pick(H_ROADS),
      side: Math.random() < 0.5 ? 1 : -1,
      pos: rand(80, vertical ? WORLD.h - 80 : WORLD.w - 140),
      speed: rand(36, 62), color: pick(PED_COLORS),
      phase: rand(0, Math.PI * 2), dodgeX: 0, dodgeY: 0,
      bubbleT: 0, bubbleCd: rand(2, 9), lineIdx: Math.floor(Math.random() * TEXT.pedLines.zh.length), turnCd: 0
    });
  }
})();
function pedXY(p) {
  const off = (ROAD_W / 2 + 8) * p.side;
  const base = p.vertical ? { x: p.road + off, y: p.pos } : { x: p.pos, y: p.road + off };
  return { x: base.x + p.dodgeX, y: base.y + p.dodgeY };
}
function updatePedestrians(dt) {
  const pSpeed = Math.hypot(player.vx, player.vy);
  for (const p of pedestrians) {
    p.turnCd = Math.max(0, p.turnCd - dt);
    p.bubbleCd -= dt; p.bubbleT = Math.max(0, p.bubbleT - dt);
    const xy = pedXY(p);
    const dx = xy.x - player.x, dy = xy.y - player.y;
    const d = Math.hypot(dx, dy);
    if (game.started && d < 105 && pSpeed > 90) { // hop aside, away from the rider
      const push = (105 - d) * 2.6 * dt + 26 * dt;
      p.dodgeX = clamp(p.dodgeX + (d ? dx / d : 1) * push, -46, 46);
      p.dodgeY = clamp(p.dodgeY + (d ? dy / d : 0) * push, -46, 46);
      if (p.bubbleCd <= 0) { p.bubbleT = 2.2; p.bubbleCd = rand(7, 14); p.lineIdx = Math.floor(Math.random() * TEXT.pedLines.zh.length); }
    } else { // ease back onto the sidewalk
      const k = Math.pow(0.12, dt);
      p.dodgeX *= k; p.dodgeY *= k;
      if (game.started && d < 150 && p.bubbleCd <= 0 && Math.random() < dt * 0.25) {
        p.bubbleT = 2.4; p.bubbleCd = rand(9, 16); p.lineIdx = Math.floor(Math.random() * TEXT.pedLines.zh.length);
      }
    }
    p.pos += p.speed * p.dir * dt;
    // turn onto a crossing street sometimes, else reverse at the town edge
    const cross = p.vertical ? H_ROADS : V_ROADS;
    if (p.turnCd <= 0) for (const r of cross) {
      if (Math.abs(p.pos - r) < 6 && Math.random() < 0.45) {
        p.vertical = !p.vertical; p.road = r;
        p.pos = clamp(p.road + (ROAD_W / 2 + 8) * p.side, 60, (p.vertical ? WORLD.h : WORLD.w) - 60);
        p.dir = Math.random() < 0.5 ? 1 : -1; p.turnCd = 2.5;
        break;
      }
    }
    const lim = (p.vertical ? WORLD.h : WORLD.w) - 70;
    if (p.pos > lim) { p.pos = lim; p.dir = -1; }
    if (p.pos < 60) { p.pos = 60; p.dir = 1; }
  }
}
function inView(x, y, m) {
  return x > (game.camX || 0) - m && x < (game.camX || 0) + view.w + m &&
         y > (game.camY || 0) - m && y < (game.camY || 0) + view.h + m;
}
function drawPedestrians() {
  for (const p of pedestrians) {
    const xy = pedXY(p);
    if (!inView(xy.x, xy.y, 90)) continue;
    const step = Math.sin(game.t * 7 + p.phase) * 2.4;
    ctx.save(); ctx.translate(xy.x, xy.y);
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath(); ctx.ellipse(0, 15, 12, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2c3350'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 6); ctx.lineTo(-5 + step, 15);
    ctx.moveTo(0, 6); ctx.lineTo(5 - step, 15);
    ctx.stroke();
    ctx.fillStyle = p.color; ctx.strokeStyle = 'rgba(20,16,48,.75)'; ctx.lineWidth = 1.8;
    roundRect(-9, -8, 18, 17, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd9b3';
    ctx.beginPath(); ctx.arc(0, -15, 8, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2c4f';
    ctx.beginPath(); ctx.arc(0, -17.5, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath(); ctx.arc(-2.8, -14, 1.3, 0, 7); ctx.arc(2.8, -14, 1.3, 0, 7); ctx.fill();
    ctx.restore();
    if (p.bubbleT > 0) {
      const line = TEXT.pedLines[lang][p.lineIdx % TEXT.pedLines[lang].length];
      ctx.font = '12.5px sans-serif'; ctx.textAlign = 'center';
      const bw = Math.min(220, ctx.measureText(line).width + 20);
      ctx.globalAlpha = clamp(p.bubbleT, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      roundRect(xy.x - bw / 2, xy.y - 58, bw, 25, 10); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(xy.x - 6, xy.y - 34); ctx.lineTo(xy.x + 6, xy.y - 34); ctx.lineTo(xy.x, xy.y - 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#221133';
      ctx.fillText(line, xy.x, xy.y - 41, bw - 10);
      ctx.globalAlpha = 1;
    }
  }
}

// ---------- settings & performance ----------
/* Player settings persist in localStorage; first visit honors
   prefers-reduced-motion. The perf monitor watches real frame times and
   steps quality down (DPR, particles, rain, speed lines) before the game
   ever feels slow, then steps back up when headroom returns. */
const settings = { volume: 0.9, particles: true, speedLines: true, shake: true, guideArrow: true };
try {
  const raw = localStorage.getItem('nbc-settings');
  if (raw) Object.assign(settings, JSON.parse(raw));
  else if (typeof window !== 'undefined' && window.matchMedia &&
           window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    settings.particles = false; settings.speedLines = false; settings.shake = false;
  }
} catch (e) { /* storage unavailable */ }
settings.volume = clamp(+settings.volume || 0, 0, 1);
for (const k of ['particles', 'speedLines', 'shake', 'guideArrow']) settings[k] = settings[k] !== false;
function saveSettings() {
  try { localStorage.setItem('nbc-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
}
const perf = { level: 0, emaMs: 16.7, sinceChange: 0, frames: 0 }; // 0 full, 1 reduced, 2 low
function perfDprCap() { return perf.level === 0 ? 2 : perf.level === 1 ? 1.25 : 1; }
function updatePerf(frameMs) {
  if (!(frameMs > 0) || frameMs > 250) return perf.level; // ignore tab-switch spikes
  perf.emaMs = perf.emaMs * 0.92 + frameMs * 0.08;
  perf.frames++; perf.sinceChange += frameMs;
  if (perf.sinceChange < 1800) return perf.level; // hysteresis: judge over ~2s
  if (perf.emaMs > 26 && perf.level < 2) { perf.level++; perf.sinceChange = 0; view.dprCap = perfDprCap(); resize(); }
  else if (perf.emaMs < 13.5 && perf.level > 0) { perf.level--; perf.sinceChange = 0; view.dprCap = perfDprCap(); resize(); }
  return perf.level;
}
function particleBudget() {
  if (!settings.particles) return 0;
  return perf.level === 0 ? 240 : perf.level === 1 ? 130 : 60;
}
let settingsReturnFocus = null, settingsWasPaused = false, settingsOpen = false;
function renderSettings() {
  const setToggle = (id, on) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute && el.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.textContent = on ? t().setOn : t().setOff;
  };
  const vol = document.getElementById('set-volume');
  if (vol) vol.value = Math.round(settings.volume * 100);
  const vv = document.getElementById('set-volume-val');
  if (vv) vv.textContent = Math.round(settings.volume * 100) + '%';
  setToggle('set-mute', muted);
  setToggle('set-particles', settings.particles);
  setToggle('set-speedlines', settings.speedLines);
  setToggle('set-shake', settings.shake);
  setToggle('set-guide', settings.guideArrow);
  for (const [id, on] of [['set-lang-zh', lang === 'zh'], ['set-lang-en', lang === 'en']]) {
    const el = document.getElementById(id);
    if (el && el.setAttribute) el.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  const bs = document.getElementById('btn-settings');
  if (bs) bs.title = t().settingsTitleAttr;
}
function applySettings() {
  saveSettings();
  if (masterGain) masterGain.gain.value = muted ? 0 : settings.volume;
  renderSettings();
}
function setSetting(key, value) {
  if (key === 'volume') settings.volume = clamp(+value || 0, 0, 1);
  else if (key in settings) settings[key] = !!value;
  else return false;
  if (key === 'volume' && settings.volume > 0 && muted) setMuted(false);
  applySettings();
  return true;
}
function openSettings() {
  const ov = document.getElementById('settings-overlay');
  if (!ov || settingsOpen) return false;
  settingsOpen = true;
  settingsReturnFocus = (typeof document !== 'undefined' && document.activeElement) || null;
  settingsWasPaused = game.paused;
  if (game.started && !game.over && !game.paused) setPaused(true);
  ov.classList.remove('hidden');
  renderSettings();
  const first = document.getElementById('set-volume');
  if (first && first.focus) first.focus();
  return true;
}
function closeSettings() {
  const ov = document.getElementById('settings-overlay');
  if (!ov || !settingsOpen) return false;
  settingsOpen = false;
  ov.classList.add('hidden');
  if (game.started && !game.over && game.paused && !settingsWasPaused) setPaused(false);
  if (settingsReturnFocus && settingsReturnFocus.focus) settingsReturnFocus.focus();
  settingsReturnFocus = null;
  return true;
}

// ---------- audio (all synthesized with WebAudio, no assets) ----------
/* Master chain: sfx/music/engine/rain -> masterGain -> destination.
   Mute (M key or 🔊 button) zeroes the master gain and persists.
   Music: gentle 4-chord loop (Am-F-C-G) — soft pad + bass + sparse arp,
   scheduled with lookahead; plays only during an active, unpaused shift. */
let audioCtx = null, masterGain = null, musicGain = null;
let engineNodes = null, rainNodes = null;
let muted = false;
try { muted = localStorage.getItem('nbc-muted') === '1'; } catch (e) { /* storage unavailable */ }
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume(); return true; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted ? 0 : settings.volume;
    masterGain.connect(audioCtx.destination);
    musicGain = audioCtx.createGain(); musicGain.gain.value = 0.8;
    musicGain.connect(masterGain);
    // engine: sawtooth through lowpass, pitch/volume follow speed
    const eOsc = audioCtx.createOscillator(); eOsc.type = 'sawtooth'; eOsc.frequency.value = 52;
    const eFilter = audioCtx.createBiquadFilter(); eFilter.type = 'lowpass'; eFilter.frequency.value = 380;
    const eGain = audioCtx.createGain(); eGain.gain.value = 0;
    eOsc.connect(eFilter); eFilter.connect(eGain); eGain.connect(masterGain); eOsc.start();
    engineNodes = { osc: eOsc, filter: eFilter, gain: eGain };
    // rain: looped filtered noise
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const rSrc = audioCtx.createBufferSource(); rSrc.buffer = buf; rSrc.loop = true;
    const rFilter = audioCtx.createBiquadFilter(); rFilter.type = 'lowpass'; rFilter.frequency.value = 850;
    const rGain = audioCtx.createGain(); rGain.gain.value = 0;
    rSrc.connect(rFilter); rFilter.connect(rGain); rGain.connect(masterGain); rSrc.start();
    rainNodes = { gain: rGain };
    startMusicScheduler();
    return true;
  } catch (e) { audioCtx = null; return false; }
}
function setMuted(on) {
  muted = !!on;
  try { localStorage.setItem('nbc-muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
  if (masterGain) masterGain.gain.value = muted ? 0 : settings.volume;
  renderSettings();
  const btn = document.getElementById('btn-sound');
  if (btn) { btn.textContent = muted ? '🔇' : '🔊'; btn.title = t().soundTitle; }
  return muted;
}
const toggleMute = () => setMuted(!muted);
function beep(freq, dur, type) {
  if (!audioCtx || muted) return;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type || 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.12, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  o.connect(g).connect(masterGain || audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
}
const sfx = {
  accept: () => { beep(660, .12); setTimeout(() => beep(880, .14), 90); },
  pickup: () => beep(990, .15, 'triangle'),
  deliver: () => [660, 880, 1320].forEach((f, i) => setTimeout(() => beep(f, .18, 'triangle'), i * 100)),
  crash: () => beep(110, .25, 'sawtooth'),
  fail: () => { beep(330, .2); setTimeout(() => beep(220, .3), 160); },
  upgrade: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .16, 'triangle'), i * 80))
};
// --- background music: original chord loop, fully synthesized ---
const MUSIC = {
  beat: 0.65, // ~92 BPM, relaxed
  chords: [ // Am - F - C - G (frequencies, Hz)
    { bass: 110.00, tones: [220.00, 261.63, 329.63] },
    { bass: 87.31,  tones: [174.61, 220.00, 261.63] },
    { bass: 130.81, tones: [261.63, 329.63, 392.00] },
    { bass: 98.00,  tones: [196.00, 246.94, 293.66] }
  ],
  arpPattern: [0, 1, 2, 1, 0, 2, 1, 2]
};
const music = { step: 0, nextTime: 0, timer: null, scheduled: 0 };
function toneAt(freq, time, dur, type, vol) {
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vol, time + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g); g.connect(musicGain);
  o.start(time); o.stop(time + dur + 0.05);
  music.scheduled++;
}
function scheduleMusicStep(step, time) {
  const bar = Math.floor(step / 8) % 4, eighth = step % 8;
  const chord = MUSIC.chords[bar];
  if (eighth === 0) for (const f of chord.tones) // soft pad for the whole bar
    toneAt(f, time, MUSIC.beat * 4, 'triangle', 0.016);
  if (eighth === 0 || eighth === 4) // gentle bass pulse
    toneAt(chord.bass, time, MUSIC.beat * 1.8, 'sine', 0.05);
  if (eighth % 2 === 0 || eighth === 7) // sparse sparkle arp, octave up
    toneAt(chord.tones[MUSIC.arpPattern[eighth]] * 2, time, MUSIC.beat * 0.9, 'sine', 0.02);
}
function musicTick() {
  if (!audioCtx) return;
  const playing = game.started && !game.paused && !game.over && !muted;
  if (!playing) { music.nextTime = 0; return; }
  if (!music.nextTime || music.nextTime < audioCtx.currentTime)
    music.nextTime = audioCtx.currentTime + 0.06;
  while (music.nextTime < audioCtx.currentTime + 0.4) {
    scheduleMusicStep(music.step, music.nextTime);
    music.step++;
    music.nextTime += MUSIC.beat / 2;
  }
}
function startMusicScheduler() {
  if (music.timer || typeof setInterval !== 'function') return;
  music.timer = setInterval(musicTick, 160);
}
function rampParam(param, value, tc) {
  if (!param) return;
  if (param.setTargetAtTime && audioCtx) param.setTargetAtTime(value, audioCtx.currentTime, tc || 0.12);
  else param.value = value;
}
function updateAudioLayers() {
  if (!audioCtx) return;
  const speed = Math.hypot(player.vx, player.vy);
  const ratio = clamp(speed / 380, 0, 1);
  const active = game.started && !game.paused && !game.over;
  if (engineNodes) {
    rampParam(engineNodes.osc.frequency, 50 + ratio * 95, 0.08);
    rampParam(engineNodes.filter.frequency, 320 + ratio * 700, 0.1);
    rampParam(engineNodes.gain.gain, active && player.riding && speed > 24 ? 0.012 + ratio * 0.03 : 0, 0.15);
  }
  if (rainNodes)
    rampParam(rainNodes.gain.gain, active && game.event && game.event.kind === 'rain' ? 0.032 : 0, 0.4);
}

// ---------- reputation ----------
function repLevel(rep) {
  let lv = 0;
  for (let i = 0; i < REP_LEVELS.length; i++) if ((rep == null ? game.reputation : rep) >= REP_LEVELS[i]) lv = i;
  return lv;
}
const repTitle = () => TEXT.titles[lang][repLevel()];
function addRep(n) {
  const before = repLevel();
  game.reputation += n; game.repRun += n;
  saveGame();
  if (repLevel() > before) { banner(t().repUp(repTitle())); sfx.deliver(); }
}

// ---------- procedural text generation ----------
const idx = arr => Math.floor(Math.random() * arr.length);
function genOrderNote(order) {
  const c = TEXT.customers[(order.customerIdx | 0) % TEXT.customers.length];
  return `💬 ${lang === 'en' ? c.en : c.zh}: ${TEXT.orderNotes[lang][(order.noteIdx | 0) % TEXT.orderNotes[lang].length]}`;
}
function genQuestText(q) {
  const tpl = TEXT.questIntro[q.kind][lang][q.introIdx % TEXT.questIntro[q.kind][lang].length];
  const cat = TEXT.cats[q.catIdx % TEXT.cats.length];
  const item = TEXT.items[q.itemIdx % TEXT.items.length];
  return tpl
    .replace('{place}', locName(q.target))
    .replace('{cat}', lang === 'en' ? cat.en : cat.zh)
    .replace('{item}', lang === 'en' ? item.en : item.zh);
}
const genGreeting = q => TEXT.greetings[lang][q.greetIdx % TEXT.greetings[lang].length];
const genThanks = q => TEXT.thanks[lang][q.thanksIdx % TEXT.thanks[lang].length];

// ---------- NPC side quests ----------
function makeQuest(npc) {
  const kind = pick(npc.kinds);
  let targetLoc = pick(LOCATIONS);
  for (let i = 0; i < 8 && dist(npc, targetLoc) < 520; i++) targetLoc = pick(LOCATIONS);
  const d = dist(npc, targetLoc);
  return {
    npcId: npc.id, kind, stage: 'goto', target: targetLoc,
    reward: Math.round(45 + d / 18), rep: 3,
    introIdx: idx(TEXT.questIntro[kind].zh), greetIdx: idx(TEXT.greetings.zh),
    thanksIdx: idx(TEXT.thanks.zh), catIdx: idx(TEXT.cats), itemIdx: idx(TEXT.items)
  };
}
function refreshQuests() {
  for (const npc of NPCS)
    if (!npc.quest && npc.cooldown <= 0 && !(game.side && game.side.npcId === npc.id))
      npc.quest = makeQuest(npc);
}
const sideNpc = () => game.side ? NPCS.find(n => n.id === game.side.npcId) : null;
function sideTarget() {
  if (!game.side) return null;
  if (game.side.stage === 'return') return npcPos(sideNpc());
  return game.side.target;
}
function nearNpc() {
  let best = null, bestD = 84;
  for (const npc of NPCS) {
    const d = dist(player, npcPos(npc));
    if (d < bestD) { bestD = d; best = npc; }
  }
  return best;
}
function acceptSide(npc) {
  if (!npc || !npc.quest || game.side) return false;
  game.side = npc.quest;
  sfx.accept();
  toast(t().sideAccepted(QUEST_ICONS[game.side.kind], npcName(npc)), 2600);
  updateHUD();
  return true;
}
function completeSide() {
  const q = game.side, npc = sideNpc();
  if (!q || !npc) return false;
  game.coins += q.reward; game.runCoins += q.reward; game.sideDone++;
  addRep(q.rep);
  if (q.kind === 'escort') { npc.homeX = npc.x; npc.homeY = npc.y; } // settles at destination
  npc.quest = null; npc.cooldown = 50;
  game.side = null;
  sfx.deliver(); saveGame(); game.shake = Math.max(game.shake, 3);
  burst(player.x, player.y, '#c792ff', 30); burst(player.x, player.y, '#ffd166', 16);
  addFloater(player.x, player.y, `+${q.reward} 🪙`, '#e3c8ff');
  addFloater(player.x, player.y + 6, `⭐ +${q.rep}`, '#9be7ff');
  toast(t().sideDone(q.reward, q.rep, genThanks(q)), 3800);
  checkAchievements({});
  updateHUD();
  return true;
}
// returns true when E was consumed by a side quest
function sideInteract() {
  const q = game.side;
  if (!q) {
    const npc = nearNpc();
    if (npc && npc.quest) return acceptSide(npc);
    return false;
  }
  if (q.stage === 'goto' && q.kind !== 'escort' && dist(player, q.target) < 86) {
    if (q.kind === 'letter') return completeSide();
    q.stage = 'return'; sfx.pickup();
    const cat = TEXT.cats[q.catIdx % TEXT.cats.length];
    const item = TEXT.items[q.itemIdx % TEXT.items.length];
    toast(q.kind === 'cat'
      ? t().catFound(lang === 'en' ? cat.en : cat.zh)
      : t().itemGot(lang === 'en' ? item.en : item.zh), 2600);
    burst(player.x, player.y, '#c792ff', 16);
    updateHUD();
    return true;
  }
  if (q.stage === 'return' && dist(player, npcPos(sideNpc())) < 88) return completeSide();
  return false;
}

// ---------- orders ----------
function newOrder() {
  // reputation unlocks premium long-distance orders (more frequent at higher titles)
  const premium = game.reputation >= REP_LEVELS[1] &&
    Math.random() < (game.reputation >= REP_LEVELS[2] ? 0.45 : 0.3);
  let a = pick(LOCATIONS), b = pick(LOCATIONS);
  while (b === a) b = pick(LOCATIONS);
  if (premium) for (let i = 0; i < 10 && dist(a, b) < 950; i++) { a = pick(LOCATIONS); b = pick(LOCATIONS); }
  while (b === a) b = pick(LOCATIONS);
  const d = dist(a, b);
  game.order = {
    from: a, to: b, cargo: pick(CARGO), premium,
    reward: Math.round((BALANCE.orderBase + d * BALANCE.orderPerDist) * (premium ? BALANCE.premiumMul : 1)),
    limit: Math.round(clamp(d * BALANCE.limitPerDist + BALANCE.limitBase, BALANCE.limitMin, BALANCE.limitMax)),
    customerIdx: idx(TEXT.customers), noteIdx: idx(TEXT.orderNotes.zh)
  };
  game.phase = 'offer'; game.integrity = 100; game.timeLeft = game.order.limit;
  updateHUD();
}
function toast(msg, ms) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), ms || 2600);
}
function burst(x, y, color, n) {
  const budget = particleBudget();
  if (!budget) return;
  n = Math.min(n || 22, Math.max(0, budget - particles.length));
  const shapes = ['circle', 'star', 'rect'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = rand(50, 250);
    particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      life: rand(.5, 1.1), maxLife: 1.1, color,
      shape: shapes[i % 3], rot: rand(0, Math.PI * 2), vr: rand(-7, 7), size: rand(3.2, 6)
    });
  }
}
function addFloater(x, y, text, color) {
  if (floaters.length > 24) floaters.splice(0, floaters.length - 24);
  floaters.push({ x: x + rand(-14, 14), y: y - 34, text, color: color || '#ffd166', life: 1.5, maxLife: 1.5 });
}
function target() {
  if (!game.order) return null;
  if (game.phase === 'pickup') return game.order.from;
  if (game.phase === 'deliver') return game.order.to;
  return null;
}
function interact() {
  if (!game.started || game.paused || game.over) return;
  if (sideInteract()) return; // NPC side quests take E priority when in range
  const o = game.order;
  if (game.phase === 'offer') {
    game.phase = 'pickup'; game.timeLeft = o.limit; sfx.accept();
    toast(t().accepted(o.from.icon, locName(o.from)), 2200);
  } else if (game.phase === 'pickup' && dist(player, o.from) < 82) {
    game.phase = 'deliver'; sfx.pickup(); burst(player.x, player.y, '#ffd166', 14);
    toast(t().picked(o.cargo.icon, o.to.icon, locName(o.to)), 2200);
  } else if (game.phase === 'deliver' && dist(player, o.to) < 82) {
    let pay = Math.max(5, Math.round(o.reward * (BALANCE.integrityFloor + (1 - BALANCE.integrityFloor) * game.integrity / 100) + game.timeLeft * BALANCE.timeBonusPerSec));
    if (game.event && game.event.kind === 'double') pay *= 2;
    else if (game.event && game.event.kind === 'market') pay = Math.round(pay * 1.5);
    game.coins += pay; game.runCoins += pay; game.completed++; sfx.deliver();
    game.shake = Math.max(game.shake, 4); // satisfying delivery thump
    addRep(game.integrity >= 90 ? 2 : 1); // clean deliveries build reputation faster
    saveGame();
    burst(player.x, player.y, '#2ee6a8', 34); burst(player.x, player.y, '#ffd166', 20);
    addFloater(player.x, player.y, `+${pay} 🪙`, '#ffd166');
    addFloater(player.x, player.y + 6, `⭐ +${game.integrity >= 90 ? 2 : 1}`, '#9be7ff');
    toast(t().delivered(pay, Math.round(game.integrity)), 3200);
    checkAchievements({ premium:o.premium, integrity:game.integrity, market: !!(game.event && game.event.kind === 'market'), wind: !!(game.event && game.event.kind === 'wind') });
    newOrder();
    return;
  } else {
    const tg = target();
    if (tg) toast(t().tooFar(Math.round(dist(player, tg)), game.phase === 'pickup' ? t().pickupPoint : t().dropPoint), 1600);
  }
  updateHUD();
}
function toggleRide() {
  if (!game.started || game.paused || game.over) return;
  player.riding = !player.riding;
  beep(player.riding ? 520 : 380, .1, 'triangle');
  updateHUD();
}

// ---------- HUD ----------
const $ = id => document.getElementById(id);
function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
const hudCache = {};
function setText(id, val) { if (hudCache[id] !== val) { hudCache[id] = val; $(id).textContent = val; } }
function setHTML(id, val) { if (hudCache[id] !== val) { hudCache[id] = val; $(id).innerHTML = val; } }
function updateHUD() {
  setText('coins', `🪙 ${game.coins}`);
  setText('done', t().orders(game.completed));
  setText('rep', t().rep(game.reputation, repTitle()));
  setText('mode', player.riding ? t().riding : t().walking);
  setText('shift', `⏱ ${fmtTime(game.shiftLeft)}`);
  $('shift').classList.toggle('low', game.started && game.shiftLeft < 30);
  setText('btn-ride', player.riding ? t().walking : t().riding);
  const o = game.order; if (!o) return;
  const phaseText = { offer: t().offer, pickup: t().toPickup, deliver: t().delivering }[game.phase];
  setText('order-title', (o.premium ? t().premium + ' · ' : '') + phaseText);
  setHTML('order-body',
    `${o.cargo.icon} <b>${cargoName(o.cargo)}</b>: ${o.from.icon}${locName(o.from)} → ${o.to.icon}${locName(o.to)}`);
  const tg = target();
  const dbl = !!(game.event && game.event.kind === 'double');
  const mkt = !!(game.event && game.event.kind === 'market');
  const wnd = !!(game.event && game.event.kind === 'wind');
  const bcn = !!(game.event && game.event.kind === 'beacon' && !game.event.claimed);
  const prd = !!(game.event && game.event.kind === 'parade');
  setHTML('order-meta',
    `${t().reward(o.reward, dbl, mkt)} · ${cargoNote(o.cargo)}<br>${genOrderNote(o)}` +
    (game.phase !== 'offer' ? `<br>${t().left(Math.ceil(game.timeLeft), Math.round(game.integrity))}` +
      (tg ? t().distTo(Math.round(dist(player, tg))) : '') : `<br>${t().limit(o.limit)}`) +
    (wnd ? `<br><b>${t().windHud(game.event.arrow)}</b>` : '') +
    (bcn ? `<br><b>${t().beaconHud}</b>` : '') +
    (prd ? `<br><b>${t().paradeHud}</b>` : ''));
  // side quest card + contextual action label
  const card = $('side-card');
  if (game.side) {
    const q = game.side, npc = sideNpc(), st = sideTarget();
    card.classList.remove('hidden');
    setText('side-title', t().sideTitle(QUEST_ICONS[q.kind], t().questKind[q.kind], npcName(npc)));
    setHTML('side-body',
      (q.stage === 'return' ? t().sideReturn(npcName(npc)) : genQuestText(q)) +
      `<br>${t().sideMeta(q.reward, q.rep, st ? Math.round(dist(player, st)) : null)}`);
  } else card.classList.add('hidden');
  const near = game.started ? nearNpc() : null;
  setText('btn-action',
    (!game.side && near && near.quest) ? t().actSide :
    (game.side && game.side.stage === 'return' && near && near.id === game.side.npcId) ? t().actSideGo :
    (game.side && game.side.stage === 'goto' && game.side.kind !== 'escort' && dist(player, game.side.target) < 86) ? t().actSideGo :
    game.phase === 'offer' ? t().actAccept : game.phase === 'pickup' ? t().actPickup : t().actDeliver);
  const bar = $('timer-bar');
  const pct = game.phase === 'offer' ? 100 : clamp(game.timeLeft / o.limit * 100, 0, 100);
  bar.style.width = pct + '%';
  bar.classList.toggle('low', pct < 28);
  const urgent = game.started && game.phase !== 'offer' && game.timeLeft <= 8;
  $('order-card').classList.toggle('urgent', urgent);
  if (urgent && !String(hudCache['order-meta']).includes('hurry'))
    setHTML('order-meta', hudCache['order-meta'] + `<br><b class="hurry">${t().hurry}</b>`);
}
function applyLang() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = lang === 'en' ? 'Neon Bay Courier' : '霓虹湾快送 Neon Bay Courier';
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const v = t()[el.dataset.i18n];
    if (typeof v === 'string') el.textContent = v;
  });
  $('btn-lang').textContent = lang === 'en' ? '中文' : 'EN';
  $('btn-lang-start').textContent = lang === 'en' ? '中文' : 'English';
  setMuted(muted);
  $('btn-help').title = t().helpTitle;
  renderSettings();
  renderTutorial();
  updateBestLine(); renderShops(); renderRecords(); updateHUD();
}
function setLang(next) {
  lang = next === 'en' ? 'en' : 'zh';
  try { localStorage.setItem('nbc-lang', lang); } catch (e) { /* ignore */ }
  applyLang();
}
function bestShift() {
  try { return JSON.parse(localStorage.getItem('nbc-best') || 'null'); } catch (e) { return null; }
}
function updateBestLine() {
  const b = bestShift();
  $('best-line').textContent = b ? t().best(b.coins, b.completed) : '';
}
function renderShops() {
  for (const id of ['shop-pause', 'shop-end']) {
    const box = $(id); if (!box) continue;
    box.innerHTML = '';
    for (const up of UPGRADES) {
      const lv = game.upgrades[up.key];
      const maxed = lv >= up.max;
      const cost = maxed ? null : up.costs[lv];
      const div = document.createElement('div');
      div.className = 'shop-item';
      div.innerHTML = `<div class="icon">${up.icon}</div><div class="name">${t()[up.nameKey]}</div>` +
        `<div class="desc">${t()[up.descKey]}</div><div class="lv">${'★'.repeat(lv)}${'☆'.repeat(up.max - lv)} ${t().lv(lv, up.max)}</div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = maxed ? t().maxed : t().buy(cost);
      btn.disabled = maxed || game.coins < cost;
      btn.addEventListener('click', () => buyUpgrade(up.key));
      div.appendChild(btn);
      box.appendChild(div);
    }
  }
}
function buyUpgrade(key) {
  const up = UPGRADES.find(u => u.key === key);
  const lv = game.upgrades[key];
  if (!up || lv >= up.max) return false;
  const cost = up.costs[lv];
  if (game.coins < cost) { toast(t().noCoins, 1800); return false; }
  game.coins -= cost; game.upgrades[key]++;
  saveGame(); sfx.upgrade();
  burst(player.x, player.y, '#ffd166', 26); burst(player.x, player.y, '#2ee6a8', 18);
  addFloater(player.x, player.y, `⬆ ${t()[up.nameKey]} Lv${game.upgrades[key]}`, '#ffd166');
  toast(t().bought(t()[up.nameKey]), 2000);
  renderShops(); updateHUD();
  return true;
}
function banner(msg) {
  const el = $('event-banner');
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(banner._t);
  banner._t = setTimeout(() => el.classList.add('hidden'), 4200);
}
// ---------- dynamic events ----------
function triggerEvent(kind) {
  const kinds = ['closure', 'double', 'rain', 'market', 'wind', 'beacon', 'parade'];
  kind = kind || kinds[game.eventKindIdx++ % kinds.length];
  if (kind === 'closure') {
    const vertical = Math.random() < 0.5;
    const road = vertical ? pick(V_ROADS) : pick(H_ROADS);
    const at = rand(420, (vertical ? WORLD.h : WORLD.w) - 520);
    game.event = { kind, left: 38, vertical, road, at,
      x: vertical ? road : at, y: vertical ? at : road };
    banner(t().evClosure);
  } else if (kind === 'double') {
    game.event = { kind, left: 32 };
    banner(t().evDouble);
  } else if (kind === 'market') {
    game.event = { kind: 'market', left: 36, x: pick(V_ROADS), y: pick(H_ROADS) };
    banner(t().evMarket);
  } else if (kind === 'wind') {
    const dirIdx = Math.floor(Math.random() * 8);
    const angle = dirIdx * (Math.PI / 4);
    const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
    const arrow = arrows[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];
    game.event = { kind: 'wind', left: 34, angle, dx: Math.cos(angle), dy: Math.sin(angle), arrow };
    banner(t().evWind(arrow));
  } else if (kind === 'beacon') {
    game.event = { kind: 'beacon', left: 36, x: pick(V_ROADS), y: pick(H_ROADS), claimed: false };
    banner(t().evBeacon);
  } else if (kind === 'parade') {
    game.event = { kind: 'parade', left: 36, x: pick(V_ROADS), y: pick(H_ROADS), visited: false };
    banner(t().evParade);
  } else if (kind === 'rain') {
    game.event = { kind: 'rain', left: 32 };
    banner(t().evRain);
  } else {
    game.event = { kind: 'rain', left: 32 };
    banner(t().evRain);
  }
  sfx.accept(); updateHUD();
  return game.event;
}
function updateEvents(dt) {
  if (game.event) {
    game.event.left -= dt;
    if (game.event.left <= 0) {
      game.event = null; game.eventTimer = rand(34, 52);
      banner(t().evEnd); updateHUD();
    } else if (game.event.kind === 'beacon' && !game.event.claimed && game.started && dist(player, game.event) < 76) {
      game.event.claimed = true;
      game.shiftLeft += 6;
      game.integrity = Math.min(100, game.integrity + 20);
      addFloater(player.x, player.y - 14, '+6s 🗼', '#4dc9ff');
      burst(player.x, player.y, '#4dc9ff', 26);
      sfx.deliver();
      checkAchievements({ beacon: true });
      banner(t().beaconClaimed); // after achievement banner so the +6s reward stays visible
      updateHUD();
    } else if (game.event.kind === 'parade' && !game.event.visited && game.started && inParadeZone()) {
      game.event.visited = true;
      addFloater(player.x, player.y - 14, '🎉 +18%', '#ff5da2');
      burst(player.x, player.y, '#ff5da2', 22);
      checkAchievements({ parade: true });
      updateHUD();
    }
  } else {
    game.eventTimer -= dt;
    if (game.eventTimer <= 0) triggerEvent();
  }
}
function closureRect() {
  const e = game.event;
  if (!e || e.kind !== 'closure') return null;
  return e.vertical
    ? { x: e.road - ROAD_W / 2, y: e.at - 70, w: ROAD_W, h: 140 }
    : { x: e.at - 70, y: e.road - ROAD_W / 2, w: 140, h: ROAD_W };
}
function collideClosure(p) {
  const r = closureRect(); if (!r) return;
  const cx = clamp(p.x, r.x, r.x + r.w), cy = clamp(p.y, r.y, r.y + r.h);
  const dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
  if (d2 < p.r * p.r) {
    if (d2 === 0) { p.y = r.y - p.r; return; }
    const d = Math.sqrt(d2);
    p.x = cx + dx / d * p.r; p.y = cy + dy / d * p.r;
  }
}
function windFactorFor(ix, iy) {
  if (!game.event || game.event.kind !== 'wind') return 1;
  const m = Math.hypot(ix, iy);
  if (!m) return 1;
  const dot = (ix / m) * game.event.dx + (iy / m) * game.event.dy;
  return 1 + 0.22 * dot;
}
function inParadeZone() {
  return !!(game.event && game.event.kind === 'parade' && dist(player, game.event) <= 120);
}
// ---------- first-run tutorial ----------
/* Short guided sequence on the very first shift (move -> accept -> pick up
   -> deliver -> side-quest tip), driven by real game state so it can never
   desync. Skippable; completion persists; ❓ button replays it anytime. */
function tutorialSeen() {
  try { return localStorage.getItem('nbc-tutorial-done') === '1'; } catch (e) { return false; }
}
function renderTutorial() {
  const box = $('tutorial');
  if (!game.tutorial.active) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  $('tut-title').textContent = t().tutTitle;
  $('tut-text').textContent = t()['tut' + game.tutorial.step];
  $('tut-progress').textContent = '●'.repeat(game.tutorial.step + 1) + '○'.repeat(4 - game.tutorial.step);
  $('tut-skip').textContent = t().tutSkip;
}
function startTutorial(force) {
  if (!force && tutorialSeen()) return false;
  game.tutorial = { active: true, step: 0, timer: 0, moved: 0 };
  renderTutorial();
  return true;
}
function finishTutorial() {
  game.tutorial.active = false;
  try { localStorage.setItem('nbc-tutorial-done', '1'); } catch (e) { /* ignore */ }
  renderTutorial();
}
function updateTutorial(dt) {
  const tut = game.tutorial;
  if (!tut.active || !game.started || game.paused || game.over) return;
  if (Math.hypot(player.vx, player.vy) > 40) tut.moved += dt;
  const done = [
    tut.moved > 0.35,
    game.phase !== 'offer',
    game.phase === 'deliver' || game.completed > 0,
    game.completed > 0
  ];
  if (tut.step < 4 && done[tut.step]) {
    tut.step++; tut.timer = 0; beep(880, .1, 'triangle'); renderTutorial();
  } else if (tut.step === 4) {
    tut.timer += dt;
    if (tut.timer > 7) finishTutorial();
  }
}


// ---------- leaderboard & achievements (local only, persisted) ----------
const ACHIEVEMENTS = [
  { id:'first',   icon:'🛵', zh:'首单送达',   en:'First Delivery',   test:(g,c)=>g.completed>=1 },
  { id:'five',    icon:'🔥', zh:'五单连送',   en:'Five in a Shift',  test:(g,c)=>g.completed>=5 },
  { id:'ten',     icon:'🚀', zh:'十单达人',   en:'Ten Deliveries',   test:(g,c)=>g.completed>=10 },
  { id:'side1',   icon:'💜', zh:'热心邻居',   en:'Good Neighbor',    test:(g,c)=>g.sideDone>=1 },
  { id:'side3',   icon:'🌟', zh:'小镇红人',   en:'Town Favorite',    test:(g,c)=>g.sideDone>=3 },
  { id:'premium', icon:'⭐', zh:'远单专家',   en:'Long-Haul Pro',    test:(g,c)=>!!c.premium },
  { id:'perfect', icon:'💎', zh:'毫发无损',   en:'Flawless Cargo',   test:(g,c)=>c.integrity!=null && c.integrity>=99 },
  { id:'rich',    icon:'🪙', zh:'金币大户',   en:'Coin Collector',   test:(g,c)=>g.runCoins>=950 },
  { id:'srating', icon:'👑', zh:'S 级骑手',   en:'S-Rank Rider',     test:(g,c)=>c.rating==='S' },
  { id:'rep25',   icon:'🏅', zh:'声名远扬',   en:'Renowned',         test:(g,c)=>g.reputation>=REP_LEVELS[2] },
  { id:'market',  icon:'🏮', zh:'夜市达人',   en:'Night Market Star', test:(g,c)=>!!c.market },
  { id:'wind',    icon:'🪁', zh:'御风骑手',   en:'Wind Rider',       test:(g,c)=>!!c.wind },
  { id:'beacon',  icon:'🗼', zh:'灯塔守望',   en:'Beacon Keeper',    test:(g,c)=>!!c.beacon },
  { id:'parade',  icon:'🎉', zh:'巡游明星',   en:'Parade Star',      test:(g,c)=>!!c.parade }
];
const achName = a => lang==='en' ? a.en : a.zh;
function loadAchievements() {
  try { const v = JSON.parse(localStorage.getItem('nbc-achievements') || '{}'); return (v && typeof v==='object') ? v : {}; }
  catch (e) { return {}; }
}
let achievements = loadAchievements();
// returns list of newly unlocked achievements; announces via banner + floater
function checkAchievements(ctx) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!achievements[a.id] && a.test(game, ctx || {})) {
      achievements[a.id] = new Date().toISOString();
      fresh.push(a);
    }
  }
  if (fresh.length) {
    try { localStorage.setItem('nbc-achievements', JSON.stringify(achievements)); } catch (e) { /* ignore */ }
    banner(t().achUnlocked(fresh.map(a=>a.icon+' '+achName(a)).join(' · ')));
    addFloater(player.x, player.y - 10, '🏆 ' + fresh.map(a=>achName(a)).join(' · '), '#ffd166');
    burst(player.x, player.y, '#ffd166', 26);
  }
  return fresh;
}
function loadLeaderboard() {
  try {
    const v = JSON.parse(localStorage.getItem('nbc-leaderboard') || 'null');
    if (Array.isArray(v)) return v.filter(r=>r && isFinite(r.coins)).slice(0,5);
  } catch (e) { /* fall through to migration */ }
  const b = bestShift(); // migrate legacy single best, date unknown
  return b ? [{ coins:b.coins|0, completed:b.completed|0, side:0, rating:ratingFor(b.coins|0, b.completed|0), date:null }] : [];
}
// records a finished shift; returns 1-based rank or 0 if it did not make Top 5 / was empty
function recordShift(rating) {
  if (game.runCoins <= 0 && game.completed <= 0) return 0;
  const entry = { coins:game.runCoins, completed:game.completed, side:game.sideDone,
                  rating, date:new Date().toISOString().slice(0,10) };
  const board = loadLeaderboard();
  board.push(entry);
  board.sort((a,b)=> b.coins-a.coins || b.completed-a.completed || b.side-a.side);
  const top = board.slice(0,5);
  try { localStorage.setItem('nbc-leaderboard', JSON.stringify(top)); } catch (e) { /* ignore */ }
  return top.indexOf(entry) + 1;
}
function renderRecords() {
  const board = loadLeaderboard();
  const rows = board.length
    ? board.map((r,i)=>`<div class="board-row${i===0?' first':''}">${t().boardRow(i+1, r.coins, r.completed, r.side||0, r.rating||'-')}${r.date?` <span class="board-date">${r.date}</span>`:''}</div>`).join('')
    : `<div class="board-row">${t().boardEmpty}</div>`;
  const unlocked = ACHIEVEMENTS.filter(a=>achievements[a.id]).length;
  const icons = ACHIEVEMENTS.map(a=>
    `<span class="ach${achievements[a.id]?' on':''}" title="${achName(a)}">${a.icon}</span>`).join('');
  for (const id of ['records-start','records-end']) {
    const el = $(id); if (!el) continue;
    el.innerHTML = `<div class="records-title">${t().boardTitle}</div>${rows}` +
      `<div class="records-title">${t().achTitle(unlocked, ACHIEVEMENTS.length)}</div><div class="ach-row">${icons}</div>`;
  }
}

// ---------- run flow ----------
function resetRun() {
  game.completed = 0; game.failed = 0; game.runCoins = 0;
  game.side = null; game.sideDone = 0; game.repRun = 0;
  for (const npc of NPCS) {
    npc.x = npc.homeX; npc.y = npc.homeY; npc.cooldown = 0; npc.quest = null;
  }
  refreshQuests();
  game.shiftLeft = SHIFT_LEN; game.warnedLow = false;
  game.event = null; game.eventTimer = 26; game.eventKindIdx = 0;
  game.over = false; game.paused = false;
  player.x = 1060; player.y = 700; player.vx = player.vy = 0; player.riding = false;
  newOrder();
}
function startGame() {
  resetRun();
  game.started = true;
  $('start-overlay').classList.add('hidden');
  $('end-overlay').classList.add('hidden');
  $('pause-overlay').classList.add('hidden');
  ensureAudio();
  sfx.accept();
  startTutorial(false);
  toast(t().firstOrder, 2800);
  updateHUD();
}
function ratingFor(coins, completed) {
  for (const r of ['S', 'A', 'B'])
    if (coins >= BALANCE.rating[r][0] || completed >= BALANCE.rating[r][1]) return r;
  return 'C';
}
function endShift() {
  if (game.over) return;
  game.over = true; game.paused = false;
  const rating = ratingFor(game.runCoins, game.completed);
  const prev = bestShift();
  if (!prev || game.runCoins > prev.coins) {
    try { localStorage.setItem('nbc-best', JSON.stringify({ coins: game.runCoins, completed: game.completed })); } catch (e) { /* ignore */ }
  }
  const rank = recordShift(rating);
  checkAchievements({ rating });
  $('rating').textContent = rating;
  $('end-stats').innerHTML = t().endStats(game.runCoins, game.completed, game.failed, rating) +
    t().endStats2(game.sideDone, game.repRun) +
    (rank === 1 ? `<br><b>${t().newRecord}</b>` : '');
  $('pause-overlay').classList.add('hidden');
  $('end-overlay').classList.remove('hidden');
  renderShops(); updateBestLine(); renderRecords(); sfx.deliver();
}
function setPaused(on) {
  if (!game.started || game.over) return;
  game.paused = on;
  $('pause-overlay').classList.toggle('hidden', !on);
  if (on) renderShops();
}

// ---------- input ----------
const keys = {};
const mouse = { down: false, x: 0, y: 0 };
window.addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  const inControl = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON';
  const k = e.key.toLowerCase();
  if (k === 'escape' && settingsOpen) { closeSettings(); return; }
  if (inControl) return; // let sliders/buttons keep their native keys (Tab, arrows, Space, Enter)
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  if (k === 'e') interact();
  if (k === 'f' || k === 'shift') toggleRide();
  if ((k === 'p' || k === 'escape') && game.started) setPaused(!game.paused);
  if (k === 'm') { ensureAudio(); toggleMute(); }
  if (k === 'enter') interact();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });

const joy = { active: false, x: 0, y: 0, id: null };
if ('ontouchstart' in window) document.body.classList.add('touch');
const joyEl = $('joystick'), stickEl = $('stick');
function joyMove(e) {
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const m = Math.hypot(dx, dy), max = r.width / 2 - 8;
  if (m > max) { dx = dx / m * max; dy = dy / m * max; }
  stickEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joy.x = dx / max; joy.y = dy / max;
}
joyEl.addEventListener('pointerdown', e => { joy.active = true; joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyMove(e); });
joyEl.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) joyMove(e); });
const joyEnd = () => { joy.active = false; joy.x = joy.y = 0; stickEl.style.transform = 'translate(-50%,-50%)'; };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
$('btn-action').addEventListener('click', interact);
$('btn-ride').addEventListener('click', toggleRide);
$('btn-start').addEventListener('click', startGame);
$('btn-again').addEventListener('click', startGame);
$('btn-menu').addEventListener('click', () => {
  game.started = false; game.over = false;
  game.tutorial.active = false; renderTutorial();
  $('end-overlay').classList.add('hidden');
  $('start-overlay').classList.remove('hidden');
  updateBestLine(); renderRecords();
});
$('btn-resume').addEventListener('click', () => setPaused(false));
$('btn-quit').addEventListener('click', endShift);
$('btn-pause').addEventListener('click', () => setPaused(!game.paused));
$('btn-lang').addEventListener('click', () => setLang(lang === 'en' ? 'zh' : 'en'));
$('btn-sound').addEventListener('click', () => { ensureAudio(); toggleMute(); });
$('btn-help').addEventListener('click', () => {
  if (!game.started || game.over) startGame();
  startTutorial(true);
});
$('tut-skip').addEventListener('click', finishTutorial);
$('btn-lang-start').addEventListener('click', () => setLang(lang === 'en' ? 'zh' : 'en'));
for (const id of ['btn-settings', 'btn-settings-start', 'btn-settings-pause'])
  $(id).addEventListener('click', openSettings);
$('btn-settings-close').addEventListener('click', closeSettings);
$('settings-overlay').addEventListener('click', e => { if (e.target === $('settings-overlay')) closeSettings(); });
$('set-volume').addEventListener('input', e => { ensureAudio(); setSetting('volume', (+e.target.value || 0) / 100); });
$('set-mute').addEventListener('click', () => { ensureAudio(); toggleMute(); renderSettings(); });
$('set-particles').addEventListener('click', () => setSetting('particles', !settings.particles));
$('set-speedlines').addEventListener('click', () => setSetting('speedLines', !settings.speedLines));
$('set-shake').addEventListener('click', () => setSetting('shake', !settings.shake));
$('set-guide').addEventListener('click', () => setSetting('guideArrow', !settings.guideArrow));
$('set-lang-zh').addEventListener('click', () => setLang('zh'));
$('set-lang-en').addEventListener('click', () => setLang('en'));
$('btn-settings-tutorial').addEventListener('click', () => {
  closeSettings();
  if (!game.started || game.over) startGame();
  else if (game.paused) setPaused(false);
  startTutorial(true);
});
// mouse steering: hold on the canvas to drive toward the pointer
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; } });
window.addEventListener('pointermove', e => { if (mouse.down) { mouse.x = e.clientX; mouse.y = e.clientY; } });
window.addEventListener('pointerup', () => { mouse.down = false; });
canvas.addEventListener('dblclick', interact);

// ---------- simulation ----------
function collideBuildings(p) {
  for (const b of buildings) {
    const cx = clamp(p.x, b.x, b.x + b.w), cy = clamp(p.y, b.y, b.y + b.h);
    const dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
    if (d2 < p.r * p.r) {
      if (d2 === 0) { p.y = b.y - p.r; continue; }
      const d = Math.sqrt(d2);
      p.x = cx + dx / d * p.r; p.y = cy + dy / d * p.r;
    }
  }
}
/* Sharp-turn cargo damage: only while delivering, at riding speed, when the
   velocity direction swings >=75 degrees in one step (dry-road steering is
   instant, so this is the player's cornering choice; braking/walking first
   keeps speed under the threshold and avoids it). Damage scales with the
   cargo's turn sensitivity, swing angle and speed; the armored box helps.
   A cooldown stops wiggling from stacking hits. Returns damage dealt. */
function checkSharpTurn(prevVx, prevVy, nextVx, nextVy) {
  if (game.phase !== 'deliver' || !game.order || player.turnCd > 0) return 0;
  const sens = game.order.cargo.turn || 0;
  if (!sens) return 0;
  const nvx = nextVx == null ? player.vx : nextVx, nvy = nextVy == null ? player.vy : nextVy;
  const prevSpeed = Math.hypot(prevVx, prevVy), speed = Math.hypot(nvx, nvy);
  if (prevSpeed < 240 || speed < 240) return 0;
  const cos = clamp((prevVx * nvx + prevVy * nvy) / (prevSpeed * speed), -1, 1);
  const swing = Math.acos(cos);
  if (swing < 1.31) return 0; // < 75 degrees: a normal lane change, no harm
  const dmg = Math.round(3 * sens * (swing / (Math.PI / 2)) *
    clamp(speed / 355, 0.7, 1.3) * Math.pow(0.7, game.upgrades.armor));
  if (dmg <= 0) return 0;
  player.turnCd = 1.2;
  game.integrity = Math.max(0, game.integrity - dmg);
  game.shake = Math.max(game.shake, 3);
  addFloater(player.x, player.y, `🌀 -${dmg}%`, '#ffb3d9');
  toast(t().turnDmg(dmg), 1600);
  return dmg;
}
function update(dt) {
  game.t += dt;
  updateCars(dt);
  if (!game.paused) updatePedestrians(dt);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vy += 300 * dt; // confetti gravity
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.rot += p.vr * dt; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 46 * dt; f.life -= dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
  updateAudioLayers();
  if (!game.started || game.paused || game.over) return;

  game.shiftLeft -= dt;
  if (game.shiftLeft <= 30 && !game.warnedLow) { game.warnedLow = true; toast(t().shiftLow, 2600); }
  if (game.shiftLeft <= 0) { game.shiftLeft = 0; updateHUD(); endShift(); return; }
  updateEvents(dt);
  updateTutorial(dt);

  // NPC side quests: cooldowns, fresh quests, escort following
  for (const npc of NPCS) if (npc.cooldown > 0) npc.cooldown -= dt;
  refreshQuests();
  if (game.side && game.side.kind === 'escort') {
    const npc = sideNpc(), q = game.side;
    const d = dist(npc, player);
    if (d > 54) {
      const sp = Math.min(430, 150 + d * 1.6); // keeps up, catches up when left behind
      npc.x += (player.x - npc.x) / d * sp * dt;
      npc.y += (player.y - npc.y) / d * sp * dt;
    }
    if (dist(npc, q.target) < 92 && dist(player, q.target) < 140) completeSide();
  }

  let ix = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  let iy = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  if (joy.active) { ix = joy.x; iy = joy.y; }
  if (mouse.down && ix === 0 && iy === 0) {
    const dx = mouse.x - view.w / 2, dy = mouse.y - view.h / 2;
    const m = Math.hypot(dx, dy);
    if (m > 26) { ix = dx / m; iy = dy / m; }
  }
  const prevVx = player.vx, prevVy = player.vy;
  const mag = Math.hypot(ix, iy);
  const braking = keys[' '];
  const raining = game.event && game.event.kind === 'rain';
  const speedMul = (1 + 0.12 * game.upgrades.speed) * (raining ? 0.92 : 1) * windFactorFor(ix, iy) * (inParadeZone() ? 1.18 : 1);
  const maxSpeed = (player.riding ? 355 : 175) * speedMul * (braking ? (raining ? 0.55 : 0.35) : 1);
  if (mag > 0.12) {
    const s = Math.min(mag, 1);
    const tx = ix / (mag || 1) * maxSpeed * s, ty = iy / (mag || 1) * maxSpeed * s;
    // sharp-turn damage is judged on the rider's intended direction change
    // at speed, so acceleration smoothing cannot be used to cheat it
    checkSharpTurn(prevVx, prevVy, tx, ty);
    if (raining) { // slippery inertia, frame-rate independent
      const grip = 1 - Math.pow(1 - 0.045, dt * 60);
      player.vx += (tx - player.vx) * grip;
      player.vy += (ty - player.vy) * grip;
    } else {
      // acceleration ramp: snappy launch, weightier direction changes,
      // strong brakes — frame-rate independent via a max delta-v per step
      const accel = braking ? 2800 : (player.riding ? 1650 : 1250);
      const dvx = tx - player.vx, dvy = ty - player.vy;
      const dv = Math.hypot(dvx, dvy), cap = accel * dt;
      if (dv > cap) { player.vx += dvx / dv * cap; player.vy += dvy / dv * cap; }
      else { player.vx = tx; player.vy = ty; }
    }
    if (Math.hypot(player.vx, player.vy) > 12) player.angle = Math.atan2(player.vy, player.vx);
    // skid puffs when braking hard or throwing the scooter into a turn
    const spdNow = Math.hypot(player.vx, player.vy);
    player.skidT = Math.max(0, (player.skidT || 0) - dt);
    if (player.riding && spdNow > 190 && player.skidT === 0 &&
        (braking || Math.hypot(tx - prevVx, ty - prevVy) > 300)) {
      player.skidT = 0.07;
      burst(player.x - Math.cos(player.angle) * 22, player.y - Math.sin(player.angle) * 22, '#cfd8ff', 2);
    }
  } else { const f = Math.pow(raining ? 0.965 : 0.8, dt * 60); player.vx *= f; player.vy *= f; }
  player.x = clamp(player.x + player.vx * dt, 26, 1960);
  player.y = clamp(player.y + player.vy * dt, 26, WORLD.h - 26);
  collideBuildings(player);
  collideClosure(player);

  player.crashCd = Math.max(0, player.crashCd - dt);
  player.turnCd = Math.max(0, player.turnCd - dt);
  game.shake = Math.max(0, game.shake - dt * 26);
  for (const c of cars) {
    const cp = carXY(c);
    const hit = c.vertical
      ? Math.abs(player.x - cp.x) < 36 && Math.abs(player.y - cp.y) < 46
      : Math.abs(player.x - cp.x) < 46 && Math.abs(player.y - cp.y) < 36;
    if (hit && player.crashCd === 0) {
      player.crashCd = 1.1; game.shake = 9; sfx.crash();
      const away = Math.atan2(player.y - cp.y, player.x - cp.x);
      player.x += Math.cos(away) * 42; player.y += Math.sin(away) * 42;
      player.vx = player.vy = 0;
      burst(player.x, player.y, '#ff9f43', 16);
      if (game.phase === 'deliver') {
        const dmg = Math.max(1, Math.round(9 * game.order.cargo.fragility * Math.pow(0.7, game.upgrades.armor)));
        game.integrity = Math.max(0, game.integrity - dmg);
        game.timeLeft = Math.max(0, game.timeLeft - 3);
        addFloater(player.x, player.y, `💥 -${dmg}%`, '#ff9f9f');
        toast(t().crashDmg(dmg), 2000);
      } else toast(t().crash, 1600);
      updateHUD();
    }
  }

  if (game.phase === 'pickup' || game.phase === 'deliver') {
    game.timeLeft -= dt;
    const warnSec = Math.ceil(game.timeLeft);
    if (game.timeLeft <= 8 && game.timeLeft > 0 && game.warnSec !== warnSec) {
      game.warnSec = warnSec; beep(warnSec <= 3 ? 1180 : 880, .09, 'square'); // countdown ticks
    }
    if (game.timeLeft <= 0) {
      game.failed++; sfx.fail();
      addFloater(player.x, player.y, '⏰', '#ff9f9f');
      toast(t().timeout, 2800);
      newOrder();
    }
  }
  game.hudAcc = (game.hudAcc || 0) + dt;
  const urgentNow = game.phase !== 'offer' && game.timeLeft <= 8 && game.timeLeft > 0;
  if (game.hudAcc > 0.1 || urgentNow !== !!game.urgentShown) {
    game.hudAcc = 0; game.urgentShown = urgentNow; updateHUD(); // 10Hz text, urgency instant
  }
}

// ---------- day/night ambience ----------
/* One full dusk -> night -> dawn cycle per 4-minute shift. The overlay is
   capped at 20% alpha and neon glow scales up at night, so readability is
   preserved while the town visibly breathes. */
const DAY_STOPS = [ // [cyclePos, r, g, b, overlayAlpha, neonGlow]
  [0.00, 255, 150, 90, 0.10, 0.75],
  [0.30, 40, 50, 140, 0.16, 1.25],
  [0.62, 16, 20, 80, 0.20, 1.50],
  [0.85, 120, 70, 160, 0.13, 1.10],
  [1.00, 255, 150, 90, 0.10, 0.75]
];
function dayPhaseAt(sec) {
  const pos = ((sec % SHIFT_LEN) + SHIFT_LEN) % SHIFT_LEN / SHIFT_LEN;
  for (let i = 0; i < DAY_STOPS.length - 1; i++) {
    const a = DAY_STOPS[i], b = DAY_STOPS[i + 1];
    if (pos >= a[0] && pos <= b[0]) {
      const f = (pos - a[0]) / (b[0] - a[0]);
      const mix = (x, y) => x + (y - x) * f;
      return {
        pos, r: Math.round(mix(a[1], b[1])), g: Math.round(mix(a[2], b[2])),
        b: Math.round(mix(a[3], b[3])), alpha: mix(a[4], b[4]), neon: mix(a[5], b[5])
      };
    }
  }
  const last = DAY_STOPS[DAY_STOPS.length - 1];
  return { pos, r: last[1], g: last[2], b: last[3], alpha: last[4], neon: last[5] };
}

// ---------- drawing ----------
function roundRect(x, y, w, h, r, c) {
  c = c || ctx;
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r); c.closePath();
}
/* The town itself never moves, so it is rendered once to an offscreen
   canvas (re-rendered only when the language changes location labels)
   and blitted each frame — hundreds of building/window/lamp draw calls
   become one drawImage. Dynamic glow/tint layers stay per-frame. */
let townLayer = null, townLayerLang = '';
function renderTownLayer() {
  try {
    const layer = document.createElement('canvas');
    layer.width = WORLD.w; layer.height = WORLD.h;
    const c = layer.getContext('2d');
    if (!c) { townLayer = null; return null; }
    // ground districts
    c.fillStyle = '#27355e'; c.fillRect(0, 0, 1960, WORLD.h);
    c.fillStyle = '#2c3d68';
    c.fillRect(0, 0, 860, 820); c.fillRect(1260, 820, 700, 760);
    // beach + sea
    c.fillStyle = '#e8cf9a'; c.fillRect(1920, 0, 110, WORLD.h);
    const sea = c.createLinearGradient(2030, 0, WORLD.w, 0);
    sea.addColorStop(0, '#1b6f9e'); sea.addColorStop(1, '#0d3f6e');
    c.fillStyle = sea; c.fillRect(2030, 0, WORLD.w - 2030, WORLD.h);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      const wy = i * 185 + Math.sin(i) * 9;
      c.moveTo(2042, wy); c.quadraticCurveTo(2110, wy - 16, 2190, wy); c.stroke();
    }
    // pier
    c.fillStyle = '#8a6a4a'; c.fillRect(1900, 1064, 230, 34);
    c.fillStyle = '#75573c';
    for (let x = 1912; x < 2120; x += 34) c.fillRect(x, 1064, 5, 34);

    // roads
    c.fillStyle = '#333a52';
    for (const x of V_ROADS) c.fillRect(x - ROAD_W / 2, 0, ROAD_W, WORLD.h);
    for (const y of H_ROADS) c.fillRect(0, y - ROAD_W / 2, 1965, ROAD_W);
    c.strokeStyle = 'rgba(255,209,102,.85)'; c.lineWidth = 4; c.setLineDash([26, 22]);
    for (const x of V_ROADS) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, WORLD.h); c.stroke(); }
    for (const y of H_ROADS) { c.beginPath(); c.moveTo(0, y); c.lineTo(1965, y); c.stroke(); }
    c.setLineDash([]);
    // crosswalks
    c.fillStyle = 'rgba(255,255,255,.5)';
    for (const x of V_ROADS) for (const y of H_ROADS)
      for (let i = -2; i <= 2; i++) c.fillRect(x - 44, y + i * 18 - 5, 88, 9);

    // buildings
    for (const b of buildings) {
      c.fillStyle = 'rgba(0,0,0,.35)'; roundRect(b.x + 7, b.y + 9, b.w, b.h, 10, c); c.fill();
      c.fillStyle = b.color; roundRect(b.x, b.y, b.w, b.h, 10, c); c.fill();
      c.strokeStyle = b.neon; c.lineWidth = 2.5;
      c.shadowColor = b.neon; c.shadowBlur = 8;
      roundRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 8, c); c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = 'rgba(255,230,160,.85)';
      const cols = Math.max(2, Math.floor(b.w / 42)), rows = Math.max(2, Math.floor(b.h / 42));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
        if ((i * 7 + j * 13 + Math.floor(b.seed * 97)) % 3 !== 0)
          c.fillRect(b.x + 16 + i * (b.w - 32) / Math.max(1, cols - 1) - 6,
                       b.y + 16 + j * (b.h - 32) / Math.max(1, rows - 1) - 6, 12, 12);
    }
    // trees & lamps
    for (const t of trees) {
      c.fillStyle = '#1f7a55'; c.beginPath(); c.arc(t.x, t.y, t.r, 0, 7); c.fill();
      c.fillStyle = '#2ea36f'; c.beginPath(); c.arc(t.x - 4, t.y - 4, t.r * .62, 0, 7); c.fill();
    }
    for (const l of lamps) {
      c.fillStyle = 'rgba(255,220,140,.20)'; c.beginPath(); c.arc(l.x, l.y, 26, 0, 7); c.fill();
      c.fillStyle = '#ffe6a0'; c.beginPath(); c.arc(l.x, l.y, 4, 0, 7); c.fill();
    }

    // locations
    c.textAlign = 'center';
    for (const loc of LOCATIONS) {
      c.fillStyle = 'rgba(14,18,48,.88)';
      roundRect(loc.x - 78, loc.y - 52, 156, 34, 9, c); c.fill();
      c.strokeStyle = 'rgba(120,220,255,.6)'; c.lineWidth = 1.5; c.stroke();
      c.font = '15px sans-serif'; c.fillStyle = '#fff';
      c.fillText(`${loc.icon} ${locName(loc)}`, loc.x, loc.y - 30);
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(loc.x, loc.y, 7, 0, 7); c.fill();
      c.fillStyle = '#221133'; c.beginPath(); c.arc(loc.x, loc.y, 3, 0, 7); c.fill();
    }


    townLayer = layer; townLayerLang = lang;
    return layer;
  } catch (e) { townLayer = null; return null; }
}

/* Direction-arrow guidance (v9.1): always available while an order/side
   quest is active (settings.guideArrow, default on). Per rider feedback the
   arrow always orbits tight around the rider (main 48px, side 36px — just
   outside the ~21px body) instead of hugging the screen edge, so it stays
   in the player's focus; big, dark-outlined, high-contrast and gently
   pulsing for readability on any background. It only fades out inside
   interaction range. Nav upgrade Lv1 enlarges it further + exact distance.
   Pure state function is exported for tests. */
function guideArrowState(tx, ty, camX, camY, opts) {
  const o = opts || {};
  const px = player.x - camX, py = player.y - camY;
  const sx = tx - camX, sy = ty - camY;
  const dx = tx - player.x, dy = ty - player.y;
  const distance = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const onScreen = sx >= 36 && sx <= view.w - 36 && sy >= 76 && sy <= view.h - 36;
  const nearFade = clamp((distance - 70) / 70, 0, 1); // gone inside ~70px
  const orbit = o.side ? 36 : 48;
  const x = px + Math.cos(angle) * orbit;
  const y = py + Math.sin(angle) * orbit;
  const alpha = (o.side ? 0.9 : 1) * nearFade;
  const scale = o.side ? 0.8 : o.nav >= 1 ? 1.45 : 1.25;
  return { x, y, angle, distance, meters: Math.round(distance), onScreen, alpha, scale, orbit, px, py };
}
function drawGuideArrow(tx, ty, camX, camY, color, opts) {
  if (!settings.guideArrow) return null;
  const st = guideArrowState(tx, ty, camX, camY, opts);
  if (st.alpha <= 0.02) return st;
  const pulse = 1 + Math.sin(game.t * 7) * 0.12;
  ctx.save();
  ctx.globalAlpha = st.alpha;
  ctx.translate(st.x, st.y);
  ctx.rotate(st.angle);
  ctx.scale(st.scale * pulse, st.scale * pulse);
  // soft halo so the arrow pops on roads, grass and neon alike
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.arc(2, 0, 24, 0, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(10,8,36,.95)';
  ctx.lineWidth = 3.6; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(27, 0); ctx.lineTo(-16, -17); ctx.lineTo(-8, 0); ctx.lineTo(-16, 17);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // white core highlight for extra contrast
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-4, 0); ctx.stroke();
  ctx.restore();
  // distance pill tucked right beside the arrow (perpendicular offset,
  // exact meters with nav Lv1, else rounded to 10m)
  const label = (opts && opts.nav >= 1 && !opts.side) ? st.meters + 'm'
    : Math.max(10, Math.round(st.meters / 10) * 10) + 'm';
  ctx.save();
  ctx.globalAlpha = st.alpha;
  ctx.font = 'bold ' + ((opts && opts.side) ? 11 : 12) + 'px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width + 12;
  const off = 30 * st.scale;
  let lx = st.x - Math.sin(st.angle) * off;
  let ly = st.y + Math.cos(st.angle) * off;
  if (ly < 84 || ly > view.h - 16) { lx = st.x + Math.sin(st.angle) * off; ly = st.y - Math.cos(st.angle) * off; }
  lx = clamp(lx, tw / 2 + 4, view.w - tw / 2 - 4);
  ly = clamp(ly, 84, view.h - 16);
  ctx.fillStyle = 'rgba(14,18,48,.88)';
  roundRect(lx - tw / 2, ly - 11, tw, 22, 11); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1.6;
  roundRect(lx - tw / 2, ly - 11, tw, 22, 11); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, lx, ly + 0.5);
  ctx.restore();
  ctx.globalAlpha = 1;
  return st;
}
function draw() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const camX = clamp(player.x - view.w / 2, 0, Math.max(0, WORLD.w - view.w));
  const camY = clamp(player.y - view.h / 2, 0, Math.max(0, WORLD.h - view.h));
  const shX = game.shake && settings.shake ? rand(-game.shake, game.shake) : 0;
  const shY = game.shake && settings.shake ? rand(-game.shake, game.shake) : 0;
  const phase = dayPhaseAt(game.t);
  game.camX = camX; game.camY = camY;
  ctx.fillStyle = '#1d2b4f'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.save(); ctx.translate(-camX + shX, -camY + shY);

  if (!townLayer || townLayerLang !== lang) renderTownLayer();
  if (townLayer) ctx.drawImage(townLayer, 0, 0, WORLD.w, WORLD.h);
  // target beacon
  const tg = target();
  if (tg) {
    const pulse = 1 + Math.sin(game.t * 5) * 0.16;
    const col = game.phase === 'pickup' ? '#ffd166' : '#2ee6a8';
    // vertical light pillar so the goal reads from across the street
    const beam = ctx.createLinearGradient(0, tg.y - 300, 0, tg.y);
    beam.addColorStop(0, 'rgba(255,255,255,0)');
    beam.addColorStop(1, game.phase === 'pickup' ? 'rgba(255,209,102,.42)' : 'rgba(46,230,168,.42)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(tg.x - 15, tg.y); ctx.lineTo(tg.x - 6, tg.y - 300);
    ctx.lineTo(tg.x + 6, tg.y - 300); ctx.lineTo(tg.x + 15, tg.y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 11; ctx.globalAlpha = .28;
    ctx.beginPath(); ctx.arc(tg.x, tg.y, 46 * pulse, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(tg.x, tg.y, 46 * pulse, 0, 7); ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(tg.x, tg.y, 30 * pulse, 0, 7); ctx.stroke();
    ctx.font = '36px sans-serif';
    ctx.fillText(game.phase === 'pickup' ? '📦' : '🎯', tg.x, tg.y - 70 + Math.sin(game.t * 4) * 6);
  }

  drawPedestrians();
  // NPC townsfolk + side quest markers
  drawNPCs();
  const st = sideTarget();
  if (st && game.started) {
    const pulse = 1 + Math.sin(game.t * 5 + 1) * 0.16;
    const beam = ctx.createLinearGradient(0, st.y - 210, 0, st.y);
    beam.addColorStop(0, 'rgba(199,146,255,0)');
    beam.addColorStop(1, 'rgba(199,146,255,.36)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(st.x - 11, st.y); ctx.lineTo(st.x - 4, st.y - 210);
    ctx.lineTo(st.x + 4, st.y - 210); ctx.lineTo(st.x + 11, st.y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c792ff'; ctx.lineWidth = 10; ctx.globalAlpha = .26;
    ctx.beginPath(); ctx.arc(st.x, st.y, 40 * pulse, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(st.x, st.y, 40 * pulse, 0, 7); ctx.stroke();
    ctx.font = '30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(QUEST_ICONS[game.side.kind], st.x, st.y - 56 + Math.sin(game.t * 4 + 1) * 6);
  }

  // road closure barriers
  const cr = closureRect();
  if (cr) {
    ctx.fillStyle = 'rgba(255,93,93,.16)'; ctx.fillRect(cr.x, cr.y, cr.w, cr.h);
    ctx.save(); ctx.beginPath(); ctx.rect(cr.x, cr.y, cr.w, cr.h); ctx.clip();
    ctx.strokeStyle = 'rgba(255,159,67,.9)'; ctx.lineWidth = 13;
    for (let i = -6; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo(cr.x + i * 34, cr.y + cr.h + 8);
      ctx.lineTo(cr.x + i * 34 + cr.h, cr.y - 8);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = 4; ctx.strokeRect(cr.x, cr.y, cr.w, cr.h);
    for (let i = 0; i < 5; i++) {
      const px = cr.x + (cr.w / 4) * i, py = cr.y + (cr.h / 4) * i;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath(); ctx.moveTo(px, py - 13); ctx.lineTo(px - 10, py + 10); ctx.lineTo(px + 10, py + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(px - 6, py - 1, 12, 4);
    }
    ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🚧', cr.x + cr.w / 2, cr.y + cr.h / 2 + 10);
  }
  // night market rush popup zone
  if (game.event && game.event.kind === 'market' && inView(game.event.x, game.event.y, 260)) {
    const mx = game.event.x, my = game.event.y;
    const mr = 120 + Math.sin(game.t * 3.5) * 10;
    ctx.save();
    ctx.fillStyle = 'rgba(255,159,67,.16)';
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,159,67,.35)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.stroke();
    // 6 surrounding stalls (rectangle + triangular canopy)
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 6;
      const sx = mx + Math.cos(a) * 86, sy = my + Math.sin(a) * 86;
      const col = NEON[i % NEON.length];
      ctx.fillStyle = 'rgba(24,20,52,.88)'; ctx.fillRect(sx - 15, sy - 4, 30, 16);
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(sx - 15, sy - 4, 30, 16);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(sx - 19, sy - 4); ctx.lineTo(sx, sy - 19); ctx.lineTo(sx + 19, sy - 4); ctx.closePath(); ctx.fill();
    }
    // string of lantern dots
    ctx.strokeStyle = 'rgba(255,209,102,.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(mx, my, 102, 0, 7); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const la = i * Math.PI / 6;
      const lx = mx + Math.cos(la) * 102, ly = my + Math.sin(la) * 102 + Math.sin(game.t * 4 + i) * 2;
      ctx.fillStyle = i % 2 ? '#ff9f43' : '#ffd166';
      ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, 7); ctx.fill();
    }
    ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🏮', mx, my - 26 + Math.sin(game.t * 4) * 4);
    ctx.restore();
  }
  // neon beacon ring
  if (game.event && game.event.kind === 'beacon' && inView(game.event.x, game.event.y, 300)) {
    const bx = game.event.x, by = game.event.y, claimed = !!game.event.claimed;
    const br = 76 + Math.sin(game.t * 4) * 6;
    ctx.save();
    // vertical light pillar
    ctx.fillStyle = claimed ? 'rgba(77,201,255,.07)' : 'rgba(77,201,255,.22)';
    ctx.fillRect(bx - 16, by - 220, 32, 220);
    ctx.fillStyle = claimed ? 'rgba(180,240,255,.05)' : 'rgba(180,240,255,.18)';
    ctx.fillRect(bx - 7, by - 220, 14, 220);
    // pulsing cyan ring
    ctx.fillStyle = claimed ? 'rgba(77,201,255,.05)' : 'rgba(77,201,255,.14)';
    ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fill();
    ctx.strokeStyle = claimed ? 'rgba(77,201,255,.12)' : 'rgba(77,201,255,.32)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.stroke();
    ctx.strokeStyle = claimed ? 'rgba(77,201,255,.35)' : '#4dc9ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.stroke();
    ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.globalAlpha = claimed ? 0.45 : 1;
    ctx.fillText('🗼', bx, by - 22 + Math.sin(game.t * 4) * 4);
    ctx.restore();
  }
  // festival parade zone
  if (game.event && game.event.kind === 'parade' && inView(game.event.x, game.event.y, 340)) {
    const px = game.event.x, py = game.event.y;
    const pr = 120;
    ctx.save();
    ctx.fillStyle = 'rgba(255,93,162,.16)';
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,93,162,.35)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#ff5da2'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const pa = i * Math.PI / 6 + game.t * 1.2;
      const dx = px + Math.cos(pa) * pr, dy = py + Math.sin(pa) * pr;
      ctx.fillStyle = NEON[i % NEON.length];
      ctx.beginPath(); ctx.arc(dx, dy, 5, 0, 7); ctx.fill();
    }
    ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🎉', px, py - 24 + Math.sin(game.t * 4) * 5);
    ctx.restore();
  }
  // navigation guide line (upgrade lv2)
  if (tg && game.started && game.upgrades.nav >= 2) {
    ctx.strokeStyle = 'rgba(46,230,168,.75)'; ctx.lineWidth = 4; ctx.setLineDash([14, 12]);
    ctx.lineDashOffset = -game.t * 60;
    ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(tg.x, tg.y); ctx.stroke();
    ctx.setLineDash([]);
  }

  // cars (culled to viewport)
  for (const c of cars) {
    const cp = carXY(c);
    if (cp.x < camX - 130 || cp.x > camX + view.w + 130 || cp.y < camY - 130 || cp.y > camY + view.h + 130) continue;
    ctx.save(); ctx.translate(cp.x, cp.y);
    ctx.rotate(c.vertical ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI));
    ctx.fillStyle = 'rgba(255,240,180,.16)';
    ctx.beginPath(); ctx.moveTo(30, -11); ctx.lineTo(96, -24); ctx.lineTo(96, 24); ctx.lineTo(30, 11); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(-27, -13, 58, 30, 9); ctx.fill();
    ctx.fillStyle = c.color; roundRect(-29, -15, 58, 30, 9); ctx.fill();
    ctx.fillStyle = '#1c2745'; roundRect(-10, -11, 24, 22, 6); ctx.fill();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath(); ctx.arc(27, -9, 3.4, 0, 7); ctx.arc(27, 9, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff4040';
    ctx.beginPath(); ctx.arc(-27, -9, 3, 0, 7); ctx.arc(-27, 9, 3, 0, 7); ctx.fill();
    ctx.restore();
  }

  drawPlayer();
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / (p.maxLife || 1), 0, 1);
    ctx.fillStyle = p.color;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
    if (p.shape === 'rect') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    else if (p.shape === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? p.size * 0.45 : p.size, aa = i * Math.PI / 5 - Math.PI / 2;
        i ? ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
      }
      ctx.closePath(); ctx.fill();
    } else { ctx.beginPath(); ctx.arc(0, 0, p.size * 0.75, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.font = 'bold 21px sans-serif';
  for (const f of floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,14,44,.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // day/night tint + soft vignette (screen space, readability-capped)
  const tint = ctx.createLinearGradient(0, 0, 0, view.h);
  tint.addColorStop(0, `rgba(${phase.r},${phase.g},${phase.b},${phase.alpha.toFixed(3)})`);
  tint.addColorStop(1, `rgba(${phase.r},${phase.g},${phase.b},${(phase.alpha * 0.35).toFixed(3)})`);
  ctx.fillStyle = tint; ctx.fillRect(0, 0, view.w, view.h);
  const vg = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.42,
    view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.78);
  if (vg && vg.addColorStop) {
    vg.addColorStop(0, 'rgba(8,8,32,0)');
    vg.addColorStop(1, `rgba(8,8,32,${(0.10 + 0.10 * phase.neon).toFixed(3)})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, view.w, view.h);
  }

  // direction arrows: order target (gold pickup / green deliver) + side quest (purple)
  if (game.started && !game.over) {
    if (st) drawGuideArrow(st.x, st.y, camX, camY, '#c792ff', { side: true, nav: game.upgrades.nav });
    if (tg) drawGuideArrow(tg.x, tg.y, camX, camY,
      game.phase === 'pickup' ? '#ffd166' : '#2ee6a8', { nav: game.upgrades.nav });
  }
  if (game.event && game.event.kind === 'rain' && game.started) {
    ctx.fillStyle = 'rgba(70,110,180,.14)'; ctx.fillRect(0, 0, view.w, view.h);
    ctx.strokeStyle = 'rgba(180,220,255,.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    const drops = perf.level === 0 ? 90 : perf.level === 1 ? 55 : 28;
    for (let i = 0; i < drops; i++) {
      const rx = (i * 173 + game.t * 620) % (view.w + 60) - 30;
      const ry = (i * 269 + game.t * 980) % (view.h + 60) - 30;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 22);
    }
    ctx.stroke();
  }
  if (game.event && game.event.kind === 'wind' && game.started) {
    const dx = game.event.dx, dy = game.event.dy;
    const spanW = view.w + 120, spanH = view.h + 120;
    ctx.strokeStyle = 'rgba(160,240,255,.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    const streaks = perf.level === 0 ? 26 : perf.level === 1 ? 16 : 9;
    for (let i = 0; i < streaks; i++) {
      const wx = (((i * 193 + game.t * 460 * dx) % spanW) + spanW) % spanW - 60;
      const wy = (((i * 277 + game.t * 460 * dy) % spanH) + spanH) % spanH - 60;
      ctx.moveTo(wx, wy); ctx.lineTo(wx + dx * 46, wy + dy * 46);
    }
    ctx.stroke();
  }
  // speed lines when riding fast
  const spd = Math.hypot(player.vx, player.vy);
  if (game.started && player.riding && spd > 265 && settings.speedLines && perf.level < 2) {
    const a = Math.atan2(player.vy, player.vx);
    const inten = clamp((spd - 265) / 130, 0, 1);
    ctx.strokeStyle = `rgba(255,255,255,${(0.28 * inten).toFixed(3)})`;
    ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath();
    const lines = perf.level === 0 ? 16 : 9;
    for (let i = 0; i < lines; i++) {
      const off = ((i * 197 + game.t * 900) % 720) - 360;
      const px = view.w / 2 + Math.cos(a + Math.PI / 2) * off + Math.cos(a) * ((i * 89) % 300 - 60);
      const py = view.h / 2 + Math.sin(a + Math.PI / 2) * off + Math.sin(a) * ((i * 89) % 300 - 60);
      const len = 34 + inten * 56;
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.cos(a) * len, py - Math.sin(a) * len);
    }
    ctx.stroke();
  }
  // low order-time warning: pulsing red edges
  if (game.started && !game.over && game.phase !== 'offer' && game.timeLeft <= 8 && game.timeLeft > 0) {
    const pulseA = 0.10 + 0.10 * (0.5 + 0.5 * Math.sin(game.t * 7));
    const edge = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.38,
      view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.72);
    if (edge && edge.addColorStop) {
      edge.addColorStop(0, 'rgba(255,45,45,0)');
      edge.addColorStop(1, `rgba(255,45,45,${pulseA.toFixed(3)})`);
      ctx.fillStyle = edge; ctx.fillRect(0, 0, view.w, view.h);
    }
  }
  if (game.t - (draw._mmT || 0) > 0.12) { draw._mmT = game.t; drawMinimap(); }
}

function drawNPCs() {
  for (const npc of NPCS) {
    const p = npcPos(npc);
    if (!inView(p.x, p.y, 170)) continue;
    const bob = Math.sin(game.t * 3 + npc.phase) * 1.6;
    ctx.save(); ctx.translate(p.x, p.y + bob * 0.4);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(0, 19, 17, 6.5, 0, 0, 7); ctx.fill();
    // original code-drawn townsfolk: colored coat, round head, hair cap
    ctx.fillStyle = npc.color; ctx.strokeStyle = 'rgba(20,16,48,.8)'; ctx.lineWidth = 2;
    roundRect(-13, -2, 26, 22, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd9b3';
    ctx.beginPath(); ctx.arc(0, -12, 11, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2c4f';
    ctx.beginPath(); ctx.arc(0, -15, 11, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath(); ctx.arc(-4, -11, 1.8, 0, 7); ctx.arc(4, -11, 1.8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, -7.5, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(npc.icon, 15, 8);
    // name label
    ctx.font = 'bold 12px sans-serif';
    const label = npcName(npc);
    const lw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(14,18,48,.85)';
    roundRect(-lw / 2, 23, lw, 18, 8); ctx.fill();
    ctx.fillStyle = '#e3c8ff'; ctx.fillText(label, 0, 36);
    ctx.restore();

    const isReturn = game.side && game.side.npcId === npc.id && game.side.stage === 'return';
    const available = !game.side && npc.quest && npc.cooldown <= 0;
    if (available || isReturn) {
      const by = p.y - 44 + Math.sin(game.t * 4.5 + npc.phase) * 4;
      ctx.fillStyle = isReturn ? '#c792ff' : '#ffd166';
      ctx.beginPath(); ctx.arc(p.x, by, 12, 0, 7); ctx.fill();
        ctx.fillStyle = '#221133'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(isReturn ? '?' : '!', p.x, by + 6);
      // greeting speech bubble when the player is close
      if (available && game.started && dist(player, p) < 175) {
        const line = genGreeting(npc.quest);
        ctx.font = '13px sans-serif';
        const bw = Math.min(250, ctx.measureText(line).width + 22);
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        roundRect(p.x - bw / 2, by - 46, bw, 27, 10); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(p.x - 7, by - 20); ctx.lineTo(p.x + 7, by - 20); ctx.lineTo(p.x, by - 11);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#221133';
        ctx.fillText(line, p.x, by - 28, bw - 12);
      }
    }
  }
}

function drawPlayer() {
  const bob = Math.hypot(player.vx, player.vy) > 20 ? Math.sin(game.t * 14) * 2.2 : 0;
  ctx.save(); ctx.translate(player.x, player.y + bob * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0, 20, 24, 8, 0, 0, 7); ctx.fill();
  if (player.riding) {
    ctx.save(); ctx.rotate(player.angle);
    // scooter (original code-drawn)
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(24, 0, 10, 0, 7); ctx.arc(-24, 0, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5da2'; roundRect(-28, -9, 56, 18, 9); ctx.fill();
    ctx.fillStyle = '#ffd166'; roundRect(-6, -12, 26, 24, 8); ctx.fill(); // delivery box base
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('送', 7, 5);
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(32, -12); ctx.moveTo(24, 0); ctx.lineTo(32, 12); ctx.stroke();
    ctx.restore();
  }
  // original frog rider: round yellow-green body, cream belly, helmet
  const lift = player.riding ? -13 : 0;
  ctx.translate(0, lift);
  ctx.fillStyle = '#f7c948'; // feet
  ctx.beginPath(); ctx.ellipse(-13, 19, 9, 6, -.4, 0, 7); ctx.ellipse(13, 19, 9, 6, .4, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd94d'; ctx.strokeStyle = '#7a5a12'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 2, 21, 20, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.ellipse(0, 9, 12.5, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd94d'; // arms
  ctx.beginPath(); ctx.ellipse(-21, 6, 6, 10, .5, 0, 7); ctx.ellipse(21, 6, 6, 10, -.5, 0, 7); ctx.fill(); ctx.stroke();
  // helmet
  ctx.fillStyle = '#fff3d6'; ctx.strokeStyle = '#ff5da2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -8, 17, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff5da2'; ctx.fillRect(-17, -11, 34, 5);
  // eyes + beak-like mouth
  for (const ex of [-8, 8]) {
    ctx.fillStyle = '#dff7c9'; ctx.beginPath(); ctx.arc(ex, -3, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.arc(ex, -3, 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 1.2, -4.5, 1.2, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#b07a2a';
  ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(4, 4); ctx.lineTo(0, 8.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,120,160,.65)';
  ctx.beginPath(); ctx.arc(-14, 4, 4, 0, 7); ctx.arc(14, 4, 4, 0, 7); ctx.fill();
  if (game.phase === 'deliver') { ctx.font = '19px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(game.order.cargo.icon, 0, -30); }
  if (game.side && game.side.stage === 'return') { // carrying the cat / fetched item home
    ctx.font = '19px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(game.side.kind === 'cat' ? '🐱' : TEXT.items[game.side.itemIdx % TEXT.items.length].icon, 24, -26);
  }
  ctx.restore();
}

function drawMinimap() {
  const W = minimap.width, H = minimap.height, sx = W / WORLD.w, sy = H / WORLD.h;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = '#1d2b4f'; mctx.fillRect(0, 0, W, H);
  mctx.fillStyle = '#0d5f8e'; mctx.fillRect(2030 * sx, 0, W - 2030 * sx, H);
  mctx.strokeStyle = 'rgba(255,255,255,.35)'; mctx.lineWidth = 3;
  for (const x of V_ROADS) { mctx.beginPath(); mctx.moveTo(x * sx, 0); mctx.lineTo(x * sx, H); mctx.stroke(); }
  for (const y of H_ROADS) { mctx.beginPath(); mctx.moveTo(0, y * sy); mctx.lineTo(1965 * sx, y * sy); mctx.stroke(); }
  const tg = target();
  if (tg) {
    mctx.fillStyle = game.phase === 'pickup' ? '#ffd166' : '#2ee6a8';
    mctx.beginPath(); mctx.arc(tg.x * sx, tg.y * sy, 5, 0, 7); mctx.fill();
  }
  const mcr = closureRect();
  if (mcr) {
    const cxp = (mcr.x + mcr.w / 2) * sx, cyp = (mcr.y + mcr.h / 2) * sy;
    mctx.strokeStyle = '#ff5d5d'; mctx.lineWidth = 3;
    mctx.beginPath();
    mctx.moveTo(cxp - 6, cyp - 6); mctx.lineTo(cxp + 6, cyp + 6);
    mctx.moveTo(cxp + 6, cyp - 6); mctx.lineTo(cxp - 6, cyp + 6);
    mctx.stroke();
  }
  for (const npc of NPCS) { // townsfolk with side quests
    if (game.side && game.side.npcId === npc.id) continue;
    if (!npc.quest || npc.cooldown > 0) continue;
    const p = npcPos(npc);
    mctx.fillStyle = '#c792ff';
    mctx.beginPath(); mctx.arc(p.x * sx, p.y * sy, 3.4, 0, 7); mctx.fill();
  }
  const mst = sideTarget();
  if (mst && game.started) {
    mctx.fillStyle = '#e3c8ff'; mctx.strokeStyle = '#7a3fd1'; mctx.lineWidth = 1.6;
    mctx.save(); mctx.translate(mst.x * sx, mst.y * sy); mctx.rotate(Math.PI / 4);
    mctx.fillRect(-4.4, -4.4, 8.8, 8.8); mctx.strokeRect(-4.4, -4.4, 8.8, 8.8);
    mctx.restore();
  }
  if (game.event && game.event.kind === 'double') {
    mctx.fillStyle = '#ffd166'; mctx.font = 'bold 11px sans-serif'; mctx.textAlign = 'left';
    mctx.fillText('×2', 5, 14);
  } else if (game.event && game.event.kind === 'market') {
    mctx.fillStyle = '#ff9f43';
    mctx.beginPath(); mctx.arc(game.event.x * sx, game.event.y * sy, 5.2, 0, 7); mctx.fill();
    mctx.font = 'bold 11px sans-serif'; mctx.textAlign = 'left';
    mctx.fillText('×1.5', 5, 14);
  } else if (game.event && game.event.kind === 'wind') {
    mctx.fillStyle = '#4dc9ff'; mctx.font = 'bold 11px sans-serif'; mctx.textAlign = 'left';
    mctx.fillText('💨' + game.event.arrow, 5, 14);
  } else if (game.event && game.event.kind === 'beacon') {
    mctx.fillStyle = '#4dc9ff';
    mctx.beginPath(); mctx.arc(game.event.x * sx, game.event.y * sy, 5.2, 0, 7); mctx.fill();
    mctx.font = 'bold 11px sans-serif'; mctx.textAlign = 'left';
    mctx.fillText('🗼', 5, 14);
  } else if (game.event && game.event.kind === 'parade') {
    mctx.fillStyle = '#ff5da2';
    mctx.beginPath(); mctx.arc(game.event.x * sx, game.event.y * sy, 5.2, 0, 7); mctx.fill();
    mctx.font = 'bold 11px sans-serif'; mctx.textAlign = 'left';
    mctx.fillText('🎉', 5, 14);
  }
  mctx.fillStyle = '#ff5da2'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.6;
  mctx.beginPath(); mctx.arc(player.x * sx, player.y * sy, 4.6, 0, 7); mctx.fill(); mctx.stroke();
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const rawMs = now - last;
  const dt = Math.min(rawMs / 1000, 0.05); last = now;
  updatePerf(rawMs);
  update(dt); draw();
  requestAnimationFrame(frame);
}
refreshQuests();
newOrder();
applyLang();
requestAnimationFrame(frame);

// exposed for automated smoke tests
window.__game = { game, player, interact, toggleRide, newOrder, LOCATIONS, startGame, endShift, setPaused, triggerEvent, buyUpgrade, setLang, ratingFor, closureRect, UPGRADES, getLang: () => lang,
  NPCS, TEXT, REP_LEVELS, dayPhaseAt, burst, addFloater, particles, floaters,
  ensureAudio, setMuted, toggleMute, isMuted: () => muted, music, musicTick, updateAudioLayers,
  startTutorial, finishTutorial, updateTutorial, tutorialSeen, ACHIEVEMENTS, checkAchievements, loadLeaderboard, recordShift, renderRecords, getAchievements:()=>achievements, repLevel, repTitle, addRep, makeQuest, refreshQuests, acceptSide, completeSide, sideTarget, nearNpc, npcPos, genOrderNote, genQuestText, genGreeting, genThanks, checkSharpTurn, CARGO, update, draw, cars, carXY, updateCars, pedestrians, pedXY, updatePedestrians, drawPedestrians, V_ROADS, H_ROADS, ROAD_W, WORLD, buildings, keys, updateHUD, settings, setSetting, applySettings, renderSettings, openSettings, closeSettings, isSettingsOpen: () => settingsOpen, perf, updatePerf, particleBudget, BALANCE, renderTownLayer, getTownLayer: () => townLayer, guideArrowState, drawGuideArrow, target, windFactorFor, inParadeZone };
