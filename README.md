# 霓虹湾快送 Neon Bay Courier

奶蛙小队原创网页游戏 / An original web game by Milk-Frog Squad (lu).

在霓虹海滨小镇当奶蛙骑手：一局 4 分钟，接单 → 取货 → 躲开车流、封路与暴雨 → 限时送达，赚金币升级装备，冲击 S 评级。
Ride for a neon seaside town: 4 minutes per shift. Accept orders, pick up cargo, dodge traffic, road closures and rain, deliver on time, earn coins, upgrade your gear and chase an S rating.

## 玩法 / How to play
- **桌面 Desktop**: WASD / 方向键移动，或按住鼠标朝指针驾驶；`E` 接单/取货/送达，`F` 步行/骑行切换，空格刹车，`P`/`Esc` 暂停与升级商店。
  WASD / Arrow keys, or hold the mouse to drive toward the pointer; `E` accept/pick up/deliver, `F` walk/ride, Space brake, `P`/`Esc` pause & upgrade shop.
- **手机 Mobile**: 左下虚拟摇杆移动，右下按钮交互/骑行。Virtual joystick + buttons.
- **语言 Language**: 右上角 EN/中文 切换。Toggle EN/中文 at top right.
- 动态事件（7 种）：封路施工（需绕行）、双倍报酬、暴雨路滑、夜市快闪（灯笼摊位点亮街口，期间送达报酬 ×1.5）、海风顺风（八向海风，顺风加速 22%、逆风减速，借风规划路线）、霓虹灯塔（骑进光环 +6 秒班次时间并修复货物完好）、花车巡游（骑进巡游区借观众欢呼加速 18%）。Events: road closures, Double Pay, slippery rain, Night Market Rush (lantern stalls pop up at an intersection; deliveries pay x1.5), Tailwind Gust (an 8-direction sea wind: +22% speed with it, slower against it), Neon Beacon (ride into the ring for +6s shift time and cargo repair), and Festival Parade (ride into the parade zone for a +18% crowd-cheer speed boost).
- 活小镇：18 位行人在人行道漫游、会在路口转弯，骑手冲过来时会跳开并冒中英对话气泡；AI 车流会在封路前刹车排队、久等后掉头绕行，不再穿障。Living town: 18 pedestrians stroll the sidewalks, turn at intersections, hop aside with bilingual chat bubbles; traffic brakes, queues and U-turns at road closures instead of passing through.
- 货物脾气：撞车损伤货物，高速急转弯也会晃坏活鱼/蛋糕/花瓶（先刹车再过弯，防撞货箱可减伤）；普通包裹不怕转弯。Cargo tempers: crashes damage cargo, and fast sharp turns jolt live fish, cakes and vases — brake before corners; the Armored Cargo Box reduces both.
- NPC 支线：靠近头顶有 ! 的镇民按 E 接委托（找猫/送情书/取物/护送），完成得金币与声望；声望涨称号（新手→传奇骑手）并解锁高报酬远单。
  NPC side quests: press E near townsfolk with a ! overhead (lost cat / love letter / fetch / escort) for coins and reputation; reputation raises your rider title and unlocks premium long-distance orders.
- 方向指引：接单后金色箭头指向取货点、取货后绿色箭头指向送达点（支线为紫色小箭头），箭头始终环绕骑手近距离轨道（紧贴人物、加大描边高对比），距离牌贴在箭头旁，靠近目标自动消失，可在设置里关闭。Direction guidance: a gold arrow points to pickup, green to drop-off (purple for side quests); it always orbits tight around the rider with a distance pill beside it, vanishes up close, and is toggleable in Settings.
- 升级：涡轮引擎 / 防撞货箱 / 智能导航，金币与升级本地保存。Upgrades: Turbo Engine / Armored Cargo Box / Smart Navigation; coins & upgrades persist locally.
- 表现：昼夜霓虹氛围渐变、送达/升级粒子与飘字反馈；WebAudio 合成背景音乐、引擎声与雨声，`M` 或 🔊 静音。
- 记录：本地排行榜 Top 5（金币/单量/支线/评级/日期）与 14 个成就（首单、五单、十单、支线、远单、毫发无损、夜市达人、御风骑手、灯塔守望、巡游明星、S 级等），开始与结算界面展示，解锁时横幅+飘字提示，本地持久化。
  Presentation: dusk-to-night neon ambience, particle & floating-text feedback; synthesized BGM, engine and rain audio — mute with `M` or the 🔊 button.
- 新手引导：首次开始有分步操作提示（可跳过），❓ 按钮可重看。First-run tutorial (skippable), replay via the ❓ button.
- 设置与无障碍：⚙️ 设置面板（音量/静音、粒子、速度线、屏幕震动、方向箭头、语言、重看引导）本地持久化；键盘焦点可见、Esc 关闭设置、低帧率自动降级（DPR/粒子/雨效），尊重系统减少动态效果偏好。Settings & accessibility: volume/mute, particles, speed lines, screen shake, direction arrow, language and tutorial replay in one persisted panel; visible keyboard focus, Esc to close, automatic low-FPS quality scaling, reduced-motion respected.
- 演示材料：v13 演示视频 https://www.youtube.com/watch?v=9_0Qe1F2e7Y （4:30）；10页演示文稿与6张实机截图随赛事投稿材料提供。Demo kit: v13 demo video https://www.youtube.com/watch?v=9_0Qe1F2e7Y (4:30); the 10-page deck and 6 gameplay screenshots are provided with the competition submission materials.

## 运行 / Run
纯 HTML5 Canvas + 原生 JavaScript，无构建步骤、无外部素材。直接打开 `index.html`，或任意静态服务器托管本目录即可游玩。
Pure HTML5 Canvas + vanilla JavaScript, no build step, no external assets. Open `index.html` or serve this folder with any static host.

## 原创与 AI 披露 / Originality & AI disclosure
- 全部图形、音乐与音效（WebAudio 合成：原创和弦 loop、引擎/雨声）、地图、角色与文案均为原创代码绘制/合成，不使用任何第三方 IP、现成美术或音乐素材。
  All art, synthesized audio (WebAudio), map, characters and text are original and code-drawn; no third-party IP, stock art or music.
- 本游戏由 lu 与 AI 助手「奶中正」(Muse) 协作开发，并由 Google Antigravity (Gemini) 参与部分代码子任务（如 v10 夜市快闪、v11 海风顺风、v12 霓虹灯塔、v13 花车巡游事件实现，经 Muse 复核与测试）：AI 参与概念设计、代码编写、文案与测试；玩法决策与参赛主体为 lu 本人。
  Built by lu in collaboration with the AI assistant "Naizhongzheng" (Muse), with Google Antigravity (Gemini) contributing some coding subtasks (e.g. the v10 Night Market Rush, v11 Tailwind Gust, v12 Neon Beacon and v13 Festival Parade events, reviewed and tested by Muse): AI contributed to concept design, code, copy and testing; game decisions and the entrant are lu.
- 游戏运行时不调用任何 AI 模型或在线接口，离线可玩、无密钥无付费依赖。NPC 对话、支线委托与订单备注由开发期 AI 辅助编写的双语模板池在运行时程序化组合生成（问候×委托句式×地点/猫名/物品等槽位，数百种变体），非实时模型生成。
  The game calls no AI model or online API at runtime and plays fully offline. NPC dialogue, side-quest briefs and order notes are procedurally composed at runtime from bilingual template pools written with AI assistance during development (greetings × quest phrasings × place/cat/item slots — hundreds of variants), not live model generation.
