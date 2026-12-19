// 命理页「补运」（2026-12-05 加入）：按这个人的八字和紫微斗数，指出盘里的不足，再给传统上的补法和自己能做的生活习惯。
//   用户原话：“怎么补充或者弥补自己的八字缺陷 / 紫薇缺陷？我该怎么补才能让自己变得更好？”（用户 2026-12-05 选了四部分全要、放在总览下面、用小卡片）
//   ① 八字：五行多少（缺的不一定补，要看喜用）、补喜用的日常做法（颜色、方位、作息时段、饮食、月份、运动习惯、行业）、少碰忌神、调候、身强身弱、十神短板
//   ② 紫微：生年化忌在哪一宫（和它冲的对宫）、命宫主星的短处、没有主星的宫、煞星扎堆的宫、关键宫主星落陷
//   ③ 用长补短（喜用对应的十神、化禄权科、禄存、魁钺、辅弼在哪一宫）、这十年（大运 + 紫微大限和大限四化）、每天先做的几件事
// 每张卡片都带“依据”（盘里的哪一部分）。只用浏览器里已经排好的盘（fortune.js 的 buildChart 结果），不发送任何东西。
// 都是传统说法，供参考；不是医疗、心理、理财建议；不推荐买任何开运物品（用家里已有的东西、改习惯就行）。
// 依赖 calendar.js、ziwei.js、fortune.js、ask.js（颜色、物件、月份、行业、身体的五行对应表）。放置位置：assets/remedy.js
(function () {
  "use strict";
  const CAL = window.GEPCal, ZW = window.GEPZiwei, F = window.GEPFortune;
  const A = () => window.GEPAsk;
  const SEP = () => T("、", ", ");
  const par = x => T(`（${x}）`, ` (${x})`);
  const pct = x => `${Math.round(x * 100)}%`;
  const el = e => CAL.elName(e);
  const els = list => list.map(el).join(SEP());

  // ---------- 五行：日常怎么补（0 木 1 火 2 土 3 金 4 水，同 calendar.js） ----------
  const EL_TIME = [
    ["早睡早起：寅卯时（早上 3–7 点）属木，起床后先到户外走走，重要的事放在上午做", "Early to bed, early to rise: 3–7 am (the Yin and Mao hours) is Wood time — get outside first thing and do important work in the morning"],
    ["白天多活动：巳午时（上午 9 点到下午 1 点）属火，最重要的事放在这段时间做，白天多见阳光", "Be active by day: 9 am–1 pm (the Si and Wu hours) is Fire time — do the most important things then and get daylight"],
    ["作息、三餐定时：土管“稳”，每天固定时间起床、吃饭、睡觉，比挑哪个时段更要紧", "Keep regular hours and meals: Earth is about steadiness, so a fixed routine matters more than any particular hour"],
    ["傍晚做总结：申酉时（下午 3–7 点）属金，适合整理、复盘、定计划", "Review in the late afternoon: 3–7 pm (the Shen and You hours) is Metal time — good for tidying, reviewing and planning"],
    ["睡够觉：亥子时（晚上 9 点到凌晨 1 点）属水，传统上说这段时间要休息，晚上 11 点前睡最好", "Sleep enough: 9 pm–1 am (the Hai and Zi hours) is Water time — tradition says rest then; asleep by 11 pm is best"]
  ];
  const EL_FOOD = [
    ["绿色蔬菜多一点，带点酸味的（柠檬、醋）适量", "More green vegetables, and a little sour flavour (lemon, vinegar)"],
    ["红色的食物（番茄、红枣、红豆、红椒），苦瓜一类带苦味的适量", "Red foods (tomato, red dates, red beans, capsicum), and a little bitter flavour (bitter melon)"],
    ["黄色的食物（小米、南瓜、玉米、红薯），三餐定时，少吃生冷", "Yellow foods (millet, pumpkin, corn, sweet potato), regular meals, less raw or icy food"],
    ["白色的食物（白萝卜、梨、山药、百合、银耳），葱姜一类辛味适量", "White foods (daikon, pear, yam, lily bulb, white fungus), and a little pungent flavour (spring onion, ginger)"],
    ["黑色的食物（黑豆、黑芝麻、黑木耳、海带、紫菜），多喝水；传统说咸入肾，但盐不宜多", "Dark foods (black beans, black sesame, wood-ear fungus, kelp, nori) and plenty of water; tradition links salt to the kidneys, but go easy on it"]
  ];
  const EL_HABIT = [
    [["每天到户外走走，去公园、树多的地方", "Walk outdoors every day — parks, places with trees"], ["养几盆绿植，或者种点东西", "Keep a few plants or grow something"], ["多读书、学新东西；做伸展、瑜伽", "Read and learn new things; stretching or yoga"]],
    [["多晒太阳（注意防晒）", "Get sunlight (with sun protection)"], ["做让心跳快起来的运动：快走、跑步、跳舞", "Cardio: brisk walking, running, dancing"], ["多和人见面聊天，家里保持明亮", "See people often and keep your home bright"]],
    [["规律作息、按时吃饭", "Keep regular hours and meals"], ["徒步、爬山、做园艺，多接触泥土", "Hiking and gardening — time on the ground"], ["说到做到、慢慢存钱，做事有始有终", "Keep your word, save steadily, finish what you start"]],
    [["整理房间、断舍离，东西各归其位", "Declutter and give everything a place"], ["定计划、定规矩，照清单做事", "Make plans and rules; work from lists"], ["做力量训练、深呼吸练习", "Strength training and breathing exercises"]],
    [["游泳，或到海边、河边、湖边散步", "Swim, or walk by the sea, a river or a lake"], ["冥想、静坐，睡前少看手机", "Meditate; less screen time before bed"], ["多喝水；多学习、多交流，出去走走看看", "Drink water; keep learning, talking and travelling"]]
  ];
  const EL_AVOID = [
    ["少同时开很多新计划，一次专心做一件；家里绿植不用太多", "Don't start many new things at once — one at a time; no need for lots of plants"],
    ["少急躁、少熬夜，少吃煎炸辛辣；家里不用太多红色和强光", "Less rushing and fewer late nights, less fried and spicy food; not too much red or harsh light at home"],
    ["家里别堆杂物、少囤东西；少吃太甜太腻的", "Don't hoard or let clutter pile up; less very sweet or rich food"],
    ["对自己和别人别太苛刻，少钻牛角尖；家里金属摆设少一点", "Go easier on yourself and others, less dwelling; fewer metal ornaments at home"],
    ["少熬夜、少泡在情绪里，少喝冰的；家里潮湿要通风", "Fewer late nights and less brooding, fewer icy drinks; air out damp rooms"]
  ];

  // ---------- 十神（0 比劫 1 食伤 2 财 3 官杀 4 印，同 calendar.js 的 relOf） ----------
  const REL_FULL = [
    ["比劫（比肩、劫财）：自己、兄弟朋友、同辈", "Companions (Peer, Rob Wealth): self, siblings, friends"],
    ["食伤（食神、伤官）：表达、才华、创意", "Output (Eating God, Hurting Officer): expression, talent, ideas"],
    ["财星（正财、偏财）：钱、务实", "Wealth (Direct and Indirect Wealth): money, practicality"],
    ["官杀（正官、七杀）：规矩、事业、压力", "Power (Direct Officer, Seven Killings): rules, career, pressure"],
    ["印星（正印、偏印）：学习、长辈、贵人、休息", "Resource (Direct and Indirect Resource): learning, elders, mentors, rest"]
  ];
  const REL_USE = [["朋友、同伴、团队", "friends, peers and teams"], ["表达、才艺、创意", "expression, talent and ideas"], ["务实做事、理财", "practical work and money sense"],
                   ["规矩、职位、责任", "structure, roles and responsibility"], ["学习、长辈、贵人", "learning, elders and mentors"]];
  // [少的时候, 太重的时候]：[短标题中, 短标题英, [[建议中, 建议英], ...]]
  const TEN = [
    [["自信和同伴的支持少", "little self-backing or peer support", [["多交几个能互相帮忙的朋友，参加社团、兴趣小组", "Build a few friendships where you help each other — clubs, interest groups"], ["练习说出自己的立场，不要什么都让", "Practise stating your position instead of always giving way"], ["大事找人商量，不要一个人扛", "Talk big decisions through with someone"]]],
     ["太要强，钱容易被分走", "headstrong; money slips away", [["学会合作、分享功劳", "Learn to cooperate and share credit"], ["不和亲友合伙做生意，不借钱给人、不替人担保", "No business partnerships with friends; don't lend money or guarantee loans"], ["冲动想买东西时，等一天再说", "When tempted to buy on impulse, wait a day"]]]],
    [["不太会表达，少了出口和乐趣", "hard to express yourself; few outlets", [["每天写几句日记或随手记", "Write a few lines a day — a journal or notes"], ["学一门手艺或才艺：画画、乐器、做菜都行", "Take up a craft: drawing, an instrument, cooking"], ["开会、聊天时试着先说出自己的想法", "In meetings and chats, try voicing your idea first"], ["每周留一段时间做纯粹喜欢的事", "Keep some time each week just for what you enjoy"]]],
     ["想法多、话多，容易得罪人或不服管", "many ideas and words; clashes with people or rules", [["说话前停三秒，批评留到私下说", "Pause three seconds before speaking; criticise in private"], ["把想法做成作品或计划，一件做完再开下一件", "Turn ideas into finished work, one at a time"], ["尊重规则和上司，用成绩说话", "Respect rules and bosses; let results speak"]]]],
    [["对钱不敏感，不太会理财", "not money-minded", [["记账：知道钱花到哪里去了", "Track spending so you know where the money goes"], ["每月发薪先存一部分，再花剩下的", "Pay yourself first: save a fixed share each payday"], ["学一点基本的理财常识（这里不是理财建议）", "Learn basic money skills (this is not financial advice)"], ["做事多看结果和回报", "Judge efforts by their results"]]],
     ["为钱操劳，想要的多", "money worries; wanting a lot", [["量力而行，不做超过能力的投资或借贷", "Stay within your means — no investments or loans beyond them"], ["先存后花，留一笔应急钱", "Save first and keep an emergency fund"], ["多留时间给家人和身体，钱不是全部", "Make time for family and health — money isn't everything"]]]],
    [["少了约束和目标感", "little structure or direction", [["给自己定目标和截止日期，写下来", "Set goals and deadlines, and write them down"], ["找一位导师，或者加入有规矩的团队", "Find a mentor, or join a team with clear rules"], ["养成守时、守约的习惯", "Make punctuality and keeping promises a habit"]]],
     ["压力大、容易焦虑、被人管", "heavy pressure, anxiety, being controlled", [["多学习、提高能力（传统叫“印化杀”：用学习化解压力）", "Keep learning — tradition says study turns pressure into strength"], ["运动、睡够觉，给压力一个出口", "Exercise and sleep enough to let pressure out"], ["遇事不硬扛，找长辈或专业的人帮忙", "Don't tough it out alone; ask elders or professionals for help"], ["压力大到影响生活时，找心理专业人士聊聊", "If stress affects daily life, talk to a mental-health professional"]]]],
    [["缺少充电和靠山", "little recharge or backing", [["持续学习：读书、上课、考证", "Keep learning: books, courses, certificates"], ["多向长辈、前辈请教", "Ask elders and mentors for advice"], ["给自己留休息时间，睡好觉", "Build in rest and good sleep"]]],
     ["想得多做得少，容易依赖别人", "thinking more than doing; leaning on others", [["把计划落实：今天就做第一步", "Act on plans — take the first step today"], ["自己做决定，少等别人安排", "Make your own decisions rather than waiting"], ["多动手、多运动，少空想", "Do hands-on things and exercise; less rumination"]]]]
  ];

  // ---------- 紫微：生年化忌所在的宫 ----------
  const JI_PAL = {
    ming:     [["容易想太多、对自己要求高、劳碌", "overthinking, self-pressure, toil"], [["放过自己一点：目标定小一点，做到了就肯定自己", "Ease up: set smaller goals and give yourself credit when you meet them"], ["遇到大事先睡一觉再决定", "Sleep on big decisions"], ["每周留一段时间完全休息", "Keep some time each week for complete rest"]]],
    xiongdi:  [["和兄弟朋友容易有钱上的纠缠，手头现金常紧", "money tangles with siblings or friends; tight cash"], [["不和亲友合伙；借钱量力、写清楚", "No business partnerships with family or friends; lend only what you can spare, in writing"], ["留一笔应急钱（大约 3–6 个月的生活费）", "Keep an emergency fund (about 3–6 months of expenses)"]]],
    fuqi:     [["感情里容易多牵挂、多误会", "worry and misunderstandings in relationships"], [["多沟通、少猜：有事当面说清楚", "Talk rather than guess; raise things face to face"], ["给对方空间，也给自己空间", "Give each other space"], ["传统上说晚一点结婚比较稳", "Tradition says marrying a little later is steadier"]]],
    zinv:     [["为孩子、晚辈多操心；合伙、投资容易出岔子", "worry over children or juniors; partnerships and investments go awry"], [["陪伴比要求更重要，别把期望都压在孩子身上", "Being there matters more than expectations"], ["合伙、投资之前把条件写清楚", "Put the terms of any partnership or investment in writing"]]],
    caibo:    [["钱来得辛苦，容易左手进右手出", "money comes hard and goes fast"], [["记账，每月固定比例先存起来", "Track spending and save a fixed share first"], ["不投机、不借钱给人、不替人担保", "Avoid speculation, lending and guaranteeing others' loans"], ["赚稳定的钱比赚快钱适合你", "Steady income suits you better than quick money"]]],
    jie:      [["身体某方面比较弱，容易累", "a weaker spot in health; tiring easily"], [["每年体检，作息规律，别硬撑", "Annual check-ups, regular hours, don't push through illness"], ["身体不舒服就看医生（这不是医疗意见）", "See a doctor when unwell (this is not medical advice)"]]],
    qianyi:   [["在外奔波辛苦，出门多小意外", "toil away from home; small mishaps on the road"], [["出门多留时间，开车慢一点", "Leave extra time and drive a little slower"], ["在外地少和人起冲突；搬家、出远门前计划好", "Avoid disputes away from home; plan moves and long trips well"]]],
    jiaoyou:  [["朋友、同事的事容易拖累你", "friends' or colleagues' troubles spill onto you"], [["交朋友重质不重量", "Choose friends for quality, not number"], ["合作写清楚，不替人担保", "Put collaborations in writing; don't guarantee for others"]]],
    guanlu:   [["工作压力大、起伏多，容易和上司有摩擦", "work pressure, ups and downs, friction with bosses"], [["练一门别人拿不走的硬本事", "Build a solid skill no one can take away"], ["换工作前想清楚，稳定为主", "Think hard before changing jobs; favour stability"], ["做事留记录，重要的事用邮件确认", "Keep records and confirm important things by email"]]],
    tianzhai: [["家里琐事多，买房置业多波折", "household hassles; bumpy property deals"], [["买房多看几次、查清楚（找房页的检查能帮你）", "View homes several times and check them well (the home finder's checks help)"], ["家里保持整洁、明亮、通风", "Keep your home tidy, bright and aired"]]],
    fude:     [["心里不容易放松，爱钻牛角尖，睡不好", "hard to relax; rumination; poor sleep"], [["培养一个能让脑子放空的爱好", "Find a hobby that lets your mind rest"], ["散步、冥想、规律作息", "Walk, meditate, keep regular hours"], ["心情一直低落时，找信任的人或心理专业人士聊聊", "If low moods persist, talk to someone you trust or a mental-health professional"]]],
    fumu:     [["和长辈、上司有代沟，文书合同容易出错", "gaps with elders or bosses; errors in paperwork"], [["多体谅长辈，主动联系", "Be patient with elders and reach out"], ["合同看清楚再签，重要文件留副本", "Read before you sign; keep copies of important papers"]]]
  };
  // 化忌的星：[这颗星化忌的意思, 怎么做]
  const JI_STAR = {
    taiyang:  [["付出多、回报少，名声上容易吃亏（传统上也提眼睛、男性长辈）", "giving more than you get back, credit goes elsewhere (tradition also flags the eyes and older men in the family)"], ["帮人量力而行、不求回报；用眼多休息", "Help within your limits and without expecting return; rest your eyes"]],
    taiyin:   [["情绪敏感，钱和房产上有起伏（传统上也提女性长辈）", "sensitive moods, ups and downs in money and property (tradition also flags older women in the family)"], ["照顾好情绪和睡眠；钱和房子的事稳着来", "Look after your moods and sleep; go steady with money and property"]],
    lianzhen: [["情绪、是非、规矩上的麻烦", "trouble with moods, gossip or rules"], ["守规矩、守合同，脾气上来先停一停", "Keep to rules and contracts; pause when your temper rises"]],
    jumen:    [["口舌是非、误会", "disputes and misunderstandings"], ["说话留余地，少在背后议论，重要的事写下来", "Leave room in what you say, avoid gossip, put important things in writing"]],
    tianji:   [["想太多，计划多变", "overthinking; plans keep changing"], ["想好就定下来，别反复改", "Once decided, commit and stop revising"]],
    wenqu:    [["口才、文书上的小错", "slips in speech or paperwork"], ["签字、考试、填表多检查一遍", "Double-check signatures, exams and forms"]],
    tiantong: [["想安逸却不顺心，容易不满足", "wanting ease yet feeling unsatisfied"], ["知足一点，按计划做事不拖", "Count your blessings and stick to plans"]],
    wenchang: [["文书合同、考试容易出错", "errors in contracts, paperwork or exams"], ["合同多看一遍，重要的事留底", "Read contracts twice and keep records"]],
    wuqu:     [["钱周转紧，做事太硬", "tight cash; too rigid"], ["理财保守一点，说话柔和一点", "Be conservative with money and softer in tone"]],
    tanlang:  [["欲望多、容易分心", "many desires; easily distracted"], ["专注一两件事；烟酒、熬夜、娱乐要节制", "Focus on one or two things; moderate drinking, late nights and entertainment"]]
  };
  // 十四主星的短处：[短处, 怎么补]
  const STAR_WEAK = {
    ziwei:     [["爱面子、自尊心强，不太听得进意见", "proud and slow to take advice"], ["多听不同意见，放下架子请人帮忙", "listen to other views and ask for help"]],
    tianji:    [["想得多、容易焦虑，主意变来变去", "overthinks, worries, keeps changing plans"], ["想好就定下来；多运动让脑子休息", "decide and commit; exercise to rest the mind"]],
    taiyang:   [["爱付出、操劳、好面子", "gives too much and overworks"], ["量力帮人，按时休息", "help within your limits and rest on time"]],
    wuqu:      [["刚直，说话硬，太看重钱和效率", "blunt, driven by money and efficiency"], ["说话柔和一点，留时间给感情", "soften your tone and make time for feelings"]],
    tiantong:  [["安逸、怕麻烦，容易拖", "comfort-seeking; procrastinates"], ["给自己定小目标，遇到难事不躲", "set small goals and face hard things"]],
    lianzhen:  [["好强、情绪起伏、爱较真", "competitive, moody, exacting"], ["情绪上来先停一停；守规矩，远离是非", "pause when emotions rise; keep clear of trouble"]],
    tianfu:    [["保守、怕变化、爱掌控", "cautious and controlling"], ["适当尝试新东西，学会放手", "try new things and let go a little"]],
    taiyin:    [["敏感、爱多想，心事闷着", "sensitive; keeps worries inside"], ["有心事说出来，规律作息", "talk worries out and keep regular hours"]],
    tanlang:   [["兴趣多、欲望多、容易分心", "many desires; easily distracted"], ["专注一两件事，节制烟酒和熬夜", "focus on one or two things; moderate drinking and late nights"]],
    jumen:     [["爱怀疑，说话直，容易有口舌", "suspicious and blunt; attracts disputes"], ["说话留余地，多相信别人一点", "leave room in what you say and trust a little more"]],
    tianxiang: [["心软、犹豫、怕得罪人", "soft-hearted and indecisive"], ["学会拒绝，自己拿主意", "learn to say no and make your own calls"]],
    tianliang: [["爱管事、爱讲道理，显得老成", "preachy; takes on everything"], ["少讲道理多倾听，别什么都揽", "listen more, lecture less, don't take on everything"]],
    qisha:     [["冲、急、不服输", "impulsive; hates losing"], ["三思而后行，学会和人合作", "think twice and learn to work with others"]],
    pojun:     [["爱变、破旧立新，花钱快", "restless; spends fast"], ["做事有始有终，先存后花", "finish what you start; save before spending"]]
  };
  // 六煞（含地空、地劫；兼容旧盘四煞）：[意思, 怎么做]
  const SHA_TIP = {
    qingyang: [["刚烈冲动，容易碰撞", "impulsive clashes"], ["遇事缓一缓再回应；开车、运动、用刀具注意安全", "pause before reacting; take care driving, in sport and with knives"]],
    tuoluo:   [["拖延、纠缠", "delays and entanglements"], ["定截止日期，事情一件件了结；家里少堆杂物", "set deadlines and close things one by one; less clutter"]],
    huoxing:  [["突然的火气", "sudden temper"], ["生气时先离开现场；注意用火用电", "step away when angry; take care with fire and electrics"]],
    lingxing: [["闷在心里的急躁", "simmering frustration"], ["有事说出来；给自己安静、整齐的空间", "say what bothers you; keep a calm, tidy space"]],
    dikong:   [["念头飘忽、计划易落空或有虚耗", "scattered plans, feeling empty or unproductive loss"], ["把想法写下来落实到小步骤；少做凭感觉的投资", "write plans into small concrete steps; avoid gut-feel speculation"]],
    dijie:    [["突然破耗、半路起波折或精力耗散", "sudden drains, mid-way disruptions or energy leaks"], ["留足应急金和缓冲时间；大额决定放慢一天", "keep an emergency buffer of cash and time; sleep on big spends"]]
  };
  const shaTipOf = s => SHA_TIP[s.id] || [["容易有摩擦或波折", "friction or setbacks"], ["放慢节奏，留出余地", "slow down and keep margin"]];
  // 某一宫没有主星（空宫）或主星落陷：这方面没定型 / 力量弱，怎么主动经营
  const AREA_TIP = {
    ming: ["选对环境和朋友很重要；可塑性大，适应力强", "your surroundings and friends shape you a lot — choose them well"],
    xiongdi: ["兄弟朋友的缘分靠主动维系", "keep sibling and peer ties alive yourself"],
    fuqi: ["感情要主动经营，多花时间相处", "invest time in your relationship"],
    zinv: ["和晚辈多互动，缘分会更深", "spend time with children and juniors"],
    caibo: ["收入方式可以多样；记账存钱，让钱留得住", "income can take many forms — budget so it stays"],
    jie: ["体质随生活习惯变化大，作息规律最要紧", "health follows habits — a regular routine matters most"],
    qianyi: ["在外的运受环境影响大，出门前做好准备", "luck away from home depends on the setting — prepare well"],
    jiaoyou: ["人际关系要挑，交友重质不重量", "be choosy — quality over quantity"],
    guanlu: ["职业方向可塑，选对行业和老板很关键", "your career is open — choosing the field and the boss matters"],
    tianzhai: ["住处对你影响大，选房多看几次", "where you live affects you — view homes carefully"],
    fude: ["心情受环境影响，给自己找一个固定的放松方式", "your mood follows your surroundings — have a fixed way to unwind"],
    fumu: ["和长辈的关系靠主动沟通", "keep in touch with elders yourself"]
  };
  const KEY_PALACES = ["ming", "caibo", "guanlu", "fuqi", "jie", "tianzhai", "fude", "qianyi"];   // 看主星落陷的宫

  const t2 = x => T(x[0], x[1]);
  const nm = s => String(s).split(" (")[0];                       // "Tai Yang (Sun)" → "Tai Yang"（中文没有括号，不受影响）
  const lc = s => s.charAt(0).toLowerCase() + s.slice(1);         // 英文接在冒号、破折号后面时首字母小写
  const palN = c => T(c.palaceZh.endsWith("宫") ? c.palaceZh : c.palaceZh + "宫", `${c.palaceEn} palace`);
  const brN = c => T(c.branchZh, c.branchPy);
  const starN = s => T(s.zh, s.en.split(" (")[0]);
  const starIdN = id => { const i = ZW.MAJOR_INFO[id] || ZW.MINOR_INFO[id]; return i ? T(i[0], i[1].split(" (")[0]) : id; };
  const majorsN = list => list.map(starN).join(SEP());
  const elDirs = (e, flip = false) => [0, 1, 2, 3, 4, 5, 6, 7].filter(d => F.DIR_EL[flip ? F.mirror(d) : d] === e).map(F.dirName).join(SEP());
  const elMonthPair = (ask, e, shMode, localLat) => {
    const trop = localLat != null && isFinite(localLat) && Math.abs(localLat) < 23.5;
    if (ask && typeof ask.elMonth === "function") {
      const r = ask.elMonth(e, { flip: shMode === "flip" || shMode === "season", south: localLat != null && localLat < 0, tropical: trop });
      return r ? [r.zh, r.en] : ["", ""];
    }
    return ask && ask.EL_MONTH ? ask.EL_MONTH[e] : ["", ""];
  };
  const favScoreOf = (a, e) => (a.fav.includes(e) ? 1 : (a.fav2 || []).includes(e) ? 0.5 : a.avoid.includes(e) ? -1 : 0);

  // ---------- 八字 ----------
  function baziPart(ch, opts = {}) {
    const a = ch.an, P = ch.b.pillars, d = a.dmEl;
    const flipDirs = !!opts.flip;
    const lat = ch.place && isFinite(ch.place.lat) ? ch.place.lat : null;
    const isTrop = a.season === "tropical" || (lat != null && Math.abs(lat) < 23.5);
    const shSeason = ch.sh === "flip" || (!!a.localSeason && !isTrop);
    const monthMode = isTrop ? "tropical" : shSeason ? "flip" : "std";
    const fv = e => favScoreOf(a, e);
    const share = a.score.map(v => v / a.total);
    // 八个字（三柱时六个字）：天干 + 地支本身的五行
    const POS = { year: ["年", "year"], month: ["月", "month"], day: ["日", "day"], hour: ["时", "hour"] };
    const keys = ["year", "month", "day", "hour"].filter(k => P[k]);
    const cnt = [0, 0, 0, 0, 0], where = [[], [], [], [], []];
    for (const k of keys) {
      const p = P[k], se = CAL.stemEl(p.stem), be = CAL.BRANCH_EL[p.branch];
      cnt[se]++; where[se].push(T(`${POS[k][0]}干${CAL.STEMS[p.stem]}`, `${POS[k][1]} stem ${CAL.STEMS_PY[p.stem]}`));
      cnt[be]++; where[be].push(T(`${POS[k][0]}支${CAL.BRANCHES[p.branch]}`, `${POS[k][1]} branch ${CAL.BRANCHES_PY[p.branch]}`));
    }
    const cards = [];
    const favTxt = T(`喜用 ${els(a.fav)}${(a.fav2 || []).length ? `（次喜 ${els(a.fav2)}）` : ""}，忌 ${els(a.avoid)}`,
                     `favourable ${els(a.fav)}${(a.fav2 || []).length ? ` (secondary ${els(a.fav2)})` : ""}, unfavourable ${els(a.avoid)}`);
    const threePillarNote = ch.noTime
      ? T("（只有三柱 6 个字、没有时柱：月令双倍权重会把比例拉得更极端，强弱与十神占比仅供参考）",
          " (3 pillars / 6 characters, no birth hour: double weight on the month branch exaggerates ratios — treat strength and ten-god shares as rough)")
      : "";

    // ① 五行多少
    const missing = [0, 1, 2, 3, 4].filter(e => cnt[e] === 0);
    const weak = [0, 1, 2, 3, 4].filter(e => cnt[e] > 0 && share[e] < 0.1);
    const heavy = [0, 1, 2, 3, 4].filter(e => share[e] >= 0.3);
    const tips = [];
    for (const e of [...missing, ...weak]) {
      const what = missing.includes(e) ? T(`${keys.length * 2} 个字里没有${el(e)}`, `No ${el(e)} among the ${keys.length * 2} characters`) : T(`${el(e)}偏少`, `${el(e)} is low`);
      const hidden = missing.includes(e) && a.score[e] > 0 ? T("（藏干里有一点）", " (a little in the hidden stems)") : "";
      tips.push(fv(e) > 0 ? T(`${what}${hidden}，而${el(e)}是你的${fv(e) >= 1 ? "喜用神" : "次喜五行"}：可以补，方法见「补${el(e)}」卡片`, `${what}${hidden}, and ${el(e)} is ${fv(e) >= 1 ? "favourable" : "secondarily favourable"} for you: add it — see the "Adding ${el(e)}" card`)
        : fv(e) < 0 ? T(`${what}${hidden}，但${el(e)}是你的忌神：缺了反而不是坏事，不用特意补`, `${what}${hidden}, but ${el(e)} is unfavourable for you: missing it is no loss, so don't add it`)
        : T(`${what}${hidden}，${el(e)}对你不喜不忌：有空可以稍微补一点，不是重点`, `${what}${hidden}; ${el(e)} is neutral for you — a little is fine, but it's not the priority`));
    }
    for (const e of heavy) {
      tips.push(fv(e) < 0 ? T(`${el(e)}太多（占 ${pct(share[e])}），又是忌神：少用${el(e)}的颜色和东西，用喜用的${els(a.fav)}来平衡`, `${el(e)} is heavy (${pct(share[e])}) and unfavourable: use less of its colours and objects, and balance it with ${els(a.fav)}`)
        : fv(e) > 0 ? T(`${el(e)}虽然多（占 ${pct(share[e])}），但对你是${fv(e) >= 1 ? "喜用" : "次喜"}，不用压`, `${el(e)} is heavy (${pct(share[e])}) but ${fv(e) >= 1 ? "favourable" : "secondarily favourable"} — no need to hold it back`)
        : T(`${el(e)}偏多（占 ${pct(share[e])}），不是忌神，平时不用特别避开`, `${el(e)} is on the heavy side (${pct(share[e])}) but not unfavourable — no need to avoid it`));
    }
    tips.push(T("传统的看法：缺什么不一定补什么，要看喜用神——补喜用、少碰忌神。", "The traditional view: you don't simply add whatever is missing — you add the favourable elements and ease off the unfavourable ones."));
    const head = [...missing.map(e => T(`缺${el(e)}`, `no ${el(e)}`)), ...weak.map(e => T(`${el(e)}少`, `low ${el(e)}`)), ...heavy.map(e => T(`${el(e)}多`, `heavy ${el(e)}`))];
    cards.push({
      id: "el-balance",
      kind: missing.length || weak.length || heavy.length ? "fix" : "info",
      tag: T("五行多少", "Element balance"),
      title: head.length ? head.join(SEP()) : T("五行比较齐全", "All five elements present"),
      short: head.length ? head.join(SEP()) : T("五行齐全", "elements even"),
      basis: T(`八字 ${keys.length * 2} 个字（天干 + 地支）：${[0, 1, 2, 3, 4].map(e => `${el(e)} ${cnt[e]}`).join("、")}；连藏干算的五行分数：${[0, 1, 2, 3, 4].map(e => `${el(e)} ${pct(share[e])}`).join("、")}；${favTxt}${threePillarNote}`,
               `the ${keys.length * 2} characters (stems + branches): ${[0, 1, 2, 3, 4].map(e => `${el(e)} ${cnt[e]}`).join(", ")}; element scores incl. hidden stems: ${[0, 1, 2, 3, 4].map(e => `${el(e)} ${pct(share[e])}`).join(", ")}; ${favTxt}${threePillarNote}`),
      tips
    });

    // ② 补喜用（每个喜用五行一张）
    const strengthTxt = { strong: T("身强，需要泄耗", "strong, so it needs draining"), weak: T("身弱，需要帮扶", "weak, so it needs support"), balanced: T("中和，补最少的", "balanced, so add what's least") }[a.strength];
    const dirTag = flipDirs ? T("（已按南半球南北对调）", " (mirrored N–S for southern hemisphere)") : "";
    const monthNote = isTrop ? T("（热带无明显四季寒暖，月份参考北半球干支月令）", " (tropical: no strong winter/summer swing; months follow standard branch calendar)")
      : shSeason ? T("（已按南半球季节对调参考月份）", " (months mirrored for southern-hemisphere seasons)") : "";
    for (const e of a.fav) {
      const r = CAL.relOf(d, e), ask = A(), mp = elMonthPair(ask, e, monthMode, lat);
      cards.push({
        id: "add-" + e,
        kind: "fix", tag: T("补喜用", "Add favourable"),
        title: T(`补${el(e)}：日常怎么做`, `Adding ${el(e)}: day to day`), short: T(`补${el(e)}`, `add ${el(e)}`),
        basis: T(`${el(e)}是你的喜用神：日主${CAL.STEMS[a.dm]}${el(d)}${strengthTxt}，${el(e)}对你是${CAL.REL[r]}`,
                 `${el(e)} is favourable: your Day Master ${CAL.STEMS_PY[a.dm]} ${el(d)} is ${strengthTxt}, and ${el(e)} is its ${CAL.REL_EN[r]}`),
        tips: [
          T(`颜色：衣服、包、手机壳、床单多用${ask.EL_COLOR[e][0]}`, `Colours: wear and use ${ask.EL_COLOR[e][1]}`),
          T(`方位：${elDirs(e, flipDirs)}${dirTag}——坐、睡、办公朝这些方向，出门发展也可以优先这些方向`, `Directions: ${elDirs(e, flipDirs)}${dirTag} — sit, sleep and work facing them; also good directions to grow towards`),
          T(`作息：${EL_TIME[e][0]}`, `Routine: ${lc(EL_TIME[e][1])}`),
          T(`饮食：${EL_FOOD[e][0]}`, `Food: ${lc(EL_FOOD[e][1])}`),
          T(`运动和习惯：${EL_HABIT[e].map(x => x[0]).join("；")}`, `Exercise and habits: ${EL_HABIT[e].map(x => lc(x[1])).join("; ")}`),
          T(`家里、办公桌：${ask.EL_ITEM[e][0]}（用家里已有的就行，不用特意去买）`, `At home or work: ${ask.EL_ITEM[e][1]} (use what you already have — no need to buy anything)`),
          T(`适合发力的月份：${mp[0]}${monthNote}`, `Months to push ahead: ${mp[1]}${monthNote}`),
          T(`行业：${ask.EL_WORK[e][0].split("、").slice(0, 5).join("、")}`, `Fields of work: ${ask.EL_WORK[e][1].split(", ").slice(0, 5).join(", ")}`)
        ]
      });
    }

    // ③ 少碰忌神
    {
      const ask = A();
      cards.push({
        id: "avoid",
        kind: "fix", tag: T("少碰忌神", "Ease off"),
        title: T(`${els(a.avoid)}：少碰一点`, `${els(a.avoid)}: ease off`), short: T(`少碰${els(a.avoid)}`, `less ${els(a.avoid)}`),
        basis: T(`${els(a.avoid)}是你的忌神`, `${els(a.avoid)} ${a.avoid.length > 1 ? "are" : "is"} unfavourable for your chart`),
        tips: [
          T(`颜色：少用大面积的${a.avoid.map(e => ask.EL_COLOR[e][0]).join("；")}（不用扔东西，平时少用就行）`, `Colours: less of ${a.avoid.map(e => ask.EL_COLOR[e][1]).join("; ")} in large amounts (no need to throw anything out)`),
          ...a.avoid.map(e => t2(EL_AVOID[e])),
          T(`${a.avoid.map(e => elMonthPair(ask, e, monthMode, lat)[0]).join("；")}${monthNote}是忌神当令的月份：大事多想一步，不硬冲`,
            `${a.avoid.map(e => elMonthPair(ask, e, monthMode, lat)[1]).join("; ")}${monthNote} are when the unfavourable elements are strong: think big moves through and don't force things`),
          T(`身体：传统上对应${a.avoid.map(e => ask.EL_BODY[e][0]).join("；")}，平时多留意（不是医疗意见）`, `Body: traditionally linked to ${a.avoid.map(e => ask.EL_BODY[e][1]).join("; ")} — keep an eye on these (not medical advice)`)
        ]
      });
    }

    // ④ 调候（冬天出生偏冷、夏天出生偏燥；热带地区不套用温带冬夏保暖）
    if (isTrop) {
      cards.push({
        id: "climate",
        kind: "info", tag: T("调候", "Climate balance"),
        title: T("生在热带：不按冬夏硬套寒暖", "Born in the tropics: no winter/summer flip"),
        short: T("热带平衡", "tropical balance"),
        basis: T(`出生地纬度约 ${lat != null ? Math.abs(lat).toFixed(1) + "°" : "< 23.5°"}（热带），全年偏暖湿，没有北半球或南温带那样冬冷夏热的变化`,
                 `birthplace latitude is ${lat != null ? Math.abs(lat).toFixed(1) + "°" : "< 23.5°"} (tropical) — warm year-round without temperate winter/summer swings`),
        tips: [
          T("保持室内通风与适度除湿，避免潮闷久坐", "Keep rooms aired and moderately dry — avoid stagnant humidity"),
          T("多补水、作息规律，湿热季节注意防晒与休息", "Stay hydrated and keep regular hours; pace yourself in hot, humid months"),
          T("颜色与方位照喜用神走即可，不用按“冬寒补火”硬套保暖", "Follow your favourable elements for colours and directions rather than forcing winter-warmth advice")
        ]
      });
    } else if (a.tiaohou != null) {
      const winter = a.season === "winter", mb = P.month.branch;
      const tips = winter
        ? [["多晒太阳（注意防晒），冬天也到户外动一动", "Get sunlight (with sun protection) and move outdoors even in winter"], ["保暖，尤其是手脚和腰", "Stay warm, especially hands, feet and lower back"], ["喝温热的，少吃冰的", "Warm drinks; less icy food"], ["家里用暖光、暖色", "Warm light and warm colours at home"]]
        : [["多喝水，少吃煎炸辛辣", "Drink plenty of water; less fried and spicy food"], ["早点睡，中午最热的时候少在外面", "Sleep early; stay out of the midday heat"], ["游泳或到水边散步", "Swim or walk by the water"], ["家里通风，多用冷色调", "Keep your home aired and use cool colours"]];
      const t = tips.map(t2);
      if (a.tiaohouConflict) t.push(T(`不过${el(a.tiaohou)}在你的盘里也是忌神：身体上${winter ? "保暖" : "降温"}就好，颜色、方向还是按喜用来`, `But ${el(a.tiaohou)} is also unfavourable in your chart: ${winter ? "keep your body warm" : "keep your body cool"}, but follow the favourable elements for colours and directions`));
      cards.push({
        id: "climate",
        kind: "fix", tag: T("调候", "Climate balance"),
        title: a.localSeason
          ? (winter ? T("生在当地的冬天：天冷，要暖", "Born in the local winter: wants warmth") : T("生在当地的夏天：天热，要润", "Born in the local summer: wants cooling and moisture"))
          : winter ? T("生在冬天：盘偏冷，要暖", "Born in winter: a cold chart that wants warmth") : T("生在夏天：盘偏燥热，要润", "Born in summer: a hot, dry chart that wants moisture"),
        short: winter ? T("偏冷要暖", "needs warmth") : T("偏燥要润", "needs cooling"),
        // 南半球选了"只按当地季节看冷暖"：季节是出生地真实的季节，和月支的季节相反，要说清楚
        basis: a.localSeason
          ? T(`月支${CAL.BRANCHES[mb]}按北半球是${winter ? "夏" : "冬"}季，但出生地（南半球）当时是${winter ? "冬" : "夏"}天；按当地季节，传统“调候”要用${el(a.tiaohou)}`,
              `month branch ${CAL.BRANCHES_PY[mb]} is a ${winter ? "summer" : "winter"} month up north, but it was ${a.season} where you were born (southern hemisphere); by the local season the climate balance calls for ${el(a.tiaohou)}`)
          : T(`月支${CAL.BRANCHES[mb]}，生在${winter ? "冬" : "夏"}季；传统“调候”要用${el(a.tiaohou)}`, `month branch ${CAL.BRANCHES_PY[mb]}, born in ${a.season}; the traditional climate balance calls for ${el(a.tiaohou)}`),
        tips: t
      });
    }

    // ⑤ 身强身弱
    {
      const s = a.strength, supp = pct(a.share);
      const card = s === "weak" ? {
        kind: "fix", title: T("身弱：自己的力量偏少，别一个人扛", "A weaker Day Master: don't carry everything alone"), short: T("身弱", "weak"),
        tips: [["多找帮手：大事先找朋友、家人或专业的人商量", "Find helpers: talk big things over with friends, family or professionals"], ["持续学习、充电（印星帮身）", "Keep learning and recharging (Resource supports you)"], ["量力而行，一次只做一两件大事", "Within your means: one or two big things at a time"], ["先把身体和睡眠顾好，精力是本钱", "Look after your health and sleep first — energy is your capital"], ["合伙、借钱要谨慎", "Be careful with partnerships and loans"]]
      } : s === "strong" ? {
        kind: "fix", title: T("身强：力量足，要找出口", "A strong Day Master: give that energy an outlet"), short: T("身强", "strong"),
        tips: [["多输出：表达、创作、教别人（食伤）", "Put things out: speak, create, teach (Output)"], ["主动争取机会和收入（财星）", "Go after opportunities and income (Wealth)"], ["接受规矩和挑战，给自己定高一点的目标（官杀）", "Take on rules and challenges and set higher goals (Power)"], ["多运动，把精力用掉", "Exercise to burn off energy"], ["多听别人的意见，别太固执", "Listen to others and don't be too stubborn"]]
      } : {
        kind: "info", title: T("中和：大体平衡", "Balanced: broadly even"), short: T("中和", "balanced"),
        tips: [["保持现在的节奏，不用大改", "Keep your current rhythm — no big changes needed"], ["平时补一点最少的五行（就是上面的喜用）", "Add a little of the weakest elements (your favourable ones above)"], ["大运、流年走到忌神时，再加强补", "Step it up when luck pillars or years bring unfavourable elements"]]
      };
      cards.push({
        id: "strength",
        kind: card.kind, tag: T("身强身弱", "Day Master strength"), title: card.title, short: card.short,
        basis: T(`同我（比劫）+ 生我（印星）的力量占 ${supp}${a.deLing ? "，得令（生在帮自己的月份）" : "，不得令（生在不帮自己的月份）"}；55% 以上算身强、45% 以下算身弱${threePillarNote}`,
                 `Companion + Resource make up ${supp}${a.deLing ? ", and you were born in a supporting month" : ", and you were born in a month that doesn't support you"}; 55%+ counts as strong, 45% or less as weak${threePillarNote}`),
        tips: card.tips.map(t2)
      });
    }

    // ⑥ 十神短板：少的（不是忌神）、太重的（不是喜用或次喜），最多 3 张
    const relShare = a.byRel.map(v => v / a.total), tenCards = [];
    for (let r = 0; r < 5; r++) {
      const e = (d + r) % 5, s = relShare[r];
      const lack = s < 0.08 && fv(e) >= 0, much = s >= 0.35 && fv(e) <= 0;
      if (!lack && !much) continue;
      const [tz, te, tl] = TEN[r][lack ? 0 : 1];
      const w = where[e].length ? T(`（${where[e].join("、")}）`, ` (${where[e].join(", ")})`) : lack ? (a.score[e] > 0 ? T(`（${keys.length * 2} 个字里没有，只在藏干里有一点）`, ` (none among the ${keys.length * 2} characters, a little in the hidden stems)`) : T("（连藏干里也没有）", " (none at all, not even hidden)")) : "";
      const tips = tl.map(t2);
      if (lack && fv(e) >= 1) tips.push(T(`${el(e)}正好是你的喜用神：照「补${el(e)}」卡片做，一举两得`, `${el(e)} is also favourable for you: the "Adding ${el(e)}" card helps here too`));
      tenCards.push({
        sev: lack ? 0.08 - s : s - 0.35,
        card: {
          id: "ten-" + r,
          kind: "fix", tag: T("十神", "Ten gods"), title: T(`${CAL.REL[r]}${lack ? "少" : "太重"}：${tz}`, `${lack ? "Little" : "Heavy"} ${CAL.REL_EN[r]}: ${te}`),
          short: T(`${CAL.REL[r]}${lack ? "少" : "重"}`, `${lack ? "little" : "heavy"} ${CAL.REL_EN[r]}`),
          basis: T(`${REL_FULL[r][0]}；属${el(e)}，在你的八字里占 ${pct(s)}${w}${threePillarNote}`, `${REL_FULL[r][1]}; ${el(e)}, ${pct(s)} of your chart${w}${threePillarNote}`),
          tips
        }
      });
    }
    tenCards.sort((x, y) => y.sev - x.sev).slice(0, 3).forEach(x => cards.push(x.card));
    return cards;
  }

  // ---------- 紫微 ----------
  function ziweiPart(ch) {
    const zw = ch.zw;
    if (!zw) return null;
    const cells = zw.cells, opp = c => cells[(c.branch + 6) % 12], cards = [];

    // ① 生年化忌
    const ji = zw.huaWhere.ji, jc = ji.cell, jp = JI_PAL[jc.palaceId], js = JI_STAR[ji.starId], oc = opp(jc);
    if (jp) {
      const tips = jp[1].map(t2);
      if (js) tips.push(T(`${ji.starName}化忌：${js[0][0]}——${js[1][0]}`, `${nm(ji.starName)} Ji: ${js[0][1]} — ${lc(js[1][1])}`));
      tips.push(T(`化忌也冲对面的${palN(oc)}（${oc.palaceDesc}）：这方面也一起留意`, `Ji also pushes against the opposite ${palN(oc)} (${oc.palaceDesc}): keep an eye on that too`));
      cards.push({
        id: "zw-ji",
        kind: "fix", tag: T("生年化忌", "Natal Ji"), title: T(`化忌在${palN(jc)}：${jp[0][0]}`, `Ji in the ${palN(jc)}: ${jp[0][1]}`), short: T(`化忌在${palN(jc)}`, `Ji in ${palN(jc)}`),
        basis: T(`生年四化：${ji.starName}化忌，落在${palN(jc)}（${brN(jc)}，管${jc.palaceDesc}）。化忌所在的宫，传统上是这辈子要多用心的“功课”`,
                 `natal transformations: ${nm(ji.starName)} turns Ji in the ${palN(jc)} (${brN(jc)}, ${jc.palaceDesc}). Tradition treats the Ji palace as a lifelong lesson`),
        tips
      });
    }

    // ② 命宫主星的短处
    const mg = zw.byPalace.ming, eff = zw.effectiveMajors(mg);
    if (eff.list.length) {
      const xian = eff.list.filter(s => s.bright === "X");
      const tips = eff.list.filter(s => STAR_WEAK[s.id]).map(s => T(`${starN(s)}：${STAR_WEAK[s.id][0][0]}——${STAR_WEAK[s.id][1][0]}`, `${starN(s)}: ${STAR_WEAK[s.id][0][1]} — ${STAR_WEAK[s.id][1][1]}`));
      if (xian.length) tips.push(T(`${majorsN(xian)}落陷：长处发挥得少、短处更明显，更要靠后天修`, `${majorsN(xian)} ${xian.length > 1 ? "are" : "is"} weak (Xian) here: the strengths show less and the blind spots more, so work on them`));
      if (eff.borrowed) tips.push(T(`命宫没有主星：${t2(AREA_TIP.ming)}`, `No major star in the Ming palace: ${t2(AREA_TIP.ming)}`));
      cards.push({
        id: "zw-ming",
        kind: "fix", tag: T("命宫主星", "Ming palace stars"), title: T(`命宫${majorsN(eff.list)}：性格上的短处`, `Ming palace ${majorsN(eff.list)}: blind spots`), short: T(`命宫${majorsN(eff.list)}`, `Ming ${majorsN(eff.list)}`),
        basis: T(`命宫在${brN(mg)}，主星${majorsN(eff.list)}${eff.borrowed ? "（命宫没有主星，借对宫）" : ""}；亮度：${eff.list.map(s => starN(s) + (ZW.BRIGHT_LABEL[s.bright] || [""])[0]).join("、")}`,
                 `Ming palace in ${brN(mg)}, stars ${majorsN(eff.list)}${eff.borrowed ? " (empty, so borrowed from the opposite palace)" : ""}; brightness: ${eff.list.map(s => `${starN(s)} ${(ZW.BRIGHT_LABEL[s.bright] || ["", ""])[1]}`).join(", ")}`),
        tips
      });
    }

    // ③ 煞星扎堆（一宫两颗以上，或命宫见煞），最多 3 张
    const shaCells = cells.map(c => ({ c, sha: c.minors.filter(s => s.kind === "warn") }))
      .filter(x => x.sha.length >= 2 || (x.sha.length && x.c.isMing))
      .sort((x, y) => y.sha.length - x.sha.length || (y.c.isMing ? 1 : 0) - (x.c.isMing ? 1 : 0)).slice(0, 3);
    for (const { c, sha } of shaCells) {
      cards.push({
        id: "zw-sha-" + c.palaceId,
        kind: "fix", tag: T("煞星", "Malefic stars"), title: T(`${palN(c)}见${sha.map(s => s.zh).join("、")}`, `${sha.map(s => s.en).join(", ")} in the ${palN(c)}`), short: T(`${palN(c)}见煞`, `malefics in ${palN(c)}`),
        basis: T(`${palN(c)}（${brN(c)}，管${c.palaceDesc}）里有煞星${sha.map(s => s.zh).join("、")}`, `the ${palN(c)} (${brN(c)}, ${c.palaceDesc}) holds ${sha.map(s => s.en).join(", ")}`),
        tips: [T(`“${c.palaceDesc}”方面容易有冲突或波折，多一分小心`, `Expect more friction or setbacks in ${c.palaceDesc} — take a little extra care`),
               ...sha.map(s => { const st = shaTipOf(s); return T(`${s.zh}：${st[0][0]}——${st[1][0]}`, `${s.en}: ${st[0][1]} — ${st[1][1]}`); })]
      });
    }

    // ④ 没有主星的宫（命宫的已经写在命宫卡片里）
    const empty = cells.filter(c => !c.majors.length && !c.isMing);
    if (empty.length) {
      cards.push({
        id: "zw-empty",
        kind: "info", tag: T("空宫", "Empty palaces"), title: T(`没有主星的宫：${empty.map(palN).join("、")}`, `Palaces without a major star: ${empty.map(palN).join(", ")}`),
        short: T(`空宫 ${empty.length} 个`, `${empty.length} empty`),
        basis: T("这几宫里没有十四主星，传统上借对宫的主星来看", "no major star sits in these palaces; tradition reads them through the opposite palace"),
        tips: [T("空宫不等于不好：这方面没定型，后天可以经营的空间大。", "An empty palace isn't bad: that area isn't fixed, so there's more room to shape it."),
               ...empty.map(c => T(`${palN(c)}（借对宫${majorsN(opp(c).majors) || "—"}）：${AREA_TIP[c.palaceId][0]}`, `${palN(c)} (borrowing ${majorsN(opp(c).majors) || "nothing"}): ${AREA_TIP[c.palaceId][1]}`))]
      });
    }

    // ⑤ 关键宫主星落陷（含空宫借对宫弱星；命宫的写在命宫卡片里）
    const xianRows = KEY_PALACES.filter(p => p !== "ming").map(p => zw.byPalace[p]).map(c => {
      const em = zw.effectiveMajors(c);
      return { c, borrowed: em.borrowed, xs: em.list.filter(s => s.bright === "X") };
    }).filter(x => x.xs.length);
    if (xianRows.length) {
      cards.push({
        id: "zw-xian",
        kind: "fix", tag: T("主星落陷", "Weak stars"), title: T(`主星落陷：${xianRows.map(x => palN(x.c)).join("、")}`, `Weak (Xian) stars: ${xianRows.map(x => palN(x.c)).join(", ")}`),
        short: T(`落陷 ${xianRows.length} 宫`, `${xianRows.length} weak`),
        basis: T("星的亮度分庙、旺、得、利、平、陷；“陷”是这颗星的力量发挥不出来（空宫借对宫时一并参看）", "star brightness runs from Miao (peak) to Xian (weak); Xian means the star can't show its strength (borrowed stars included for empty palaces)"),
        tips: xianRows.map(({ c, borrowed, xs }) => T(`${palN(c)}${borrowed ? "（借对宫）" : ""}的${majorsN(xs)}落陷：“${c.palaceDesc}”方面先天力量弱，要靠后天多用心——${AREA_TIP[c.palaceId][0]}`,
                                            `${majorsN(xs)} weak in the ${palN(c)}${borrowed ? " (borrowed)" : ""}: ${c.palaceDesc} takes more effort; ${AREA_TIP[c.palaceId][1]}`))
      });
    }
    return cards;
  }

  // ---------- 用长补短、这十年 ----------
  function plusPart(ch, ms = Date.now()) {
    const a = ch.an, d = a.dmEl, zw = ch.zw, cards = [];
    const fv = e => favScoreOf(a, e);
    const fn = x => (x >= 1 ? T("喜用", "favourable") : x > 0 ? T("次喜", "secondarily favourable") : x < 0 ? T("忌神", "unfavourable") : T("平", "neutral"));

    // ① 盘里的强项
    const rels = a.fav.map(e => CAL.relOf(d, e));
    const good = [T(`八字：喜用${els(a.fav)}，对你是${rels.map(r => CAL.REL[r]).join("、")}——多靠${rels.map(r => REL_USE[r][0]).join("、")}，这是你最该借的力`,
                    `BaZi: your favourable ${els(a.fav)} ${a.fav.length > 1 ? "are" : "is"} your ${rels.map(r => CAL.REL_EN[r]).join(" and ")} — lean on ${rels.map(r => REL_USE[r][1]).join(" and ")}`)];
    if (zw) {
      const hw = zw.huaWhere;
      const H = { lu: [T("化禄", "Lu"), T("福气和机会多从这方面来，把力气多花在这里，用它带动其他方面", "luck and openings come mostly from here — put effort here and let it carry the rest")],
                  quan: [T("化权", "Quan"), T("在这方面你有主导力，可以主动争取", "you have authority here — take the lead")],
                  ke: [T("化科", "Ke"), T("这方面容易得到好名声和贵人帮忙", "good name and helpful people come easily here")] };
      for (const k of ["lu", "quan", "ke"]) {
        const c = hw[k].cell;
        good.push(T(`${H[k][0]}（${hw[k].starName}）在${palN(c)}（${c.palaceDesc}）：${H[k][1]}`, `${H[k][0]} (${nm(hw[k].starName)}) in the ${palN(c)} (${c.palaceDesc}): ${H[k][1]}`));
      }
      const at = id => (zw.minorPos[id] != null ? zw.cells[zw.minorPos[id]] : null);
      const lc = at("lucun");
      if (lc) good.push(T(`禄存在${palN(lc)}（${lc.palaceDesc}）：这方面有稳定的福气，细水长流、慢慢积累`, `Lu Cun in the ${palN(lc)} (${lc.palaceDesc}): steady blessings here — build them up slowly`));
      const helpers = new Map();   // 同一宫的魁钺辅弼合成一行
      for (const id of ["tiankui", "tianyue", "zuofu", "youbi"]) { const c = at(id); if (c) (helpers.get(c) || helpers.set(c, []).get(c)).push(id); }
      for (const [c, ids] of helpers) {
        const role = [ids.some(id => id === "tiankui" || id === "tianyue") ? T("贵人", "helpers") : "", ids.some(id => id === "zuofu" || id === "youbi") ? T("助力", "support") : ""].filter(Boolean).join(T("、", ", "));
        good.push(T(`${ids.map(starIdN).join("、")}（${role}）在${palN(c)}：多从“${c.palaceDesc}”这方面找帮手`, `${ids.map(starIdN).join(", ")} (${role}) in the ${palN(c)}: look for help through ${c.palaceDesc}`));
      }
    }
    cards.push({
      id: "strengths",
      kind: "good", tag: T("用长补短", "Use your strengths"), title: T("盘里的强项：可以借力的地方", "Strengths in your chart to lean on"), short: T("强项", "strengths"),
      basis: zw ? T("八字的喜用神对应的十神；紫微的化禄、化权、化科、禄存、天魁天钺、左辅右弼落在哪一宫", "the ten gods behind your favourable elements; where Zi Wei's Lu, Quan, Ke, Lu Cun, Tian Kui / Tian Yue and Zuo Fu / You Bi fall")
                : T("八字的喜用神对应的十神", "the ten gods behind your favourable elements"),
      tips: good
    });

    // ② 这十年：八字大运（按节）+ 紫微大限（按农历年虚岁，与 fortune.js / ask.js 一致）
    const tips = [], basis = [];
    const dy = ch.luck && ch.luck.at(ms);
    if (dy) {
      const se = CAL.stemEl(dy.p.stem), be = CAL.BRANCH_EL[dy.p.branch], f = (fv(se) + fv(be)) / 2;
      const y1 = new Date(dy.from).getFullYear(), y2 = new Date(dy.to).getFullYear();
      basis.push(T(`八字大运${dy.p.name}（${y1}–${y2} 年）：天干属${el(se)}（${fn(fv(se))}）、地支属${el(be)}（${fn(fv(be))}）`, `BaZi luck pillar ${CAL.gzText(dy.p)} (${y1}–${y2}): stem ${el(se)} (${fn(fv(se))}), branch ${el(be)} (${fn(fv(be))})`));
      const how = f >= 1 ? T("是喜用", "is favourable") : f > 0 ? T("偏喜用", "leans favourable") : f <= -1 ? T("是忌神", "is unfavourable") : f < 0 ? T("偏忌", "leans unfavourable")
        : fv(se) ? T("一半喜一半忌", "is mixed") : T("不喜不忌", "is neutral");
      tips.push(f > 0 ? T(`大运${dy.p.name}${how}：这十年顺风，进修、换工作、置业这类大事可以多安排在这十年`, `The ${CAL.gzText(dy.p)} luck pillar ${how}: a tailwind decade — a good time for study, job moves or buying a home`)
        : f < 0 ? T(`大运${dy.p.name}${how}：这十年更要用上面「补喜用」的方法；大事稳着来，先守后攻，多存钱、多学习`, `The ${CAL.gzText(dy.p)} luck pillar ${how}: lean harder on the "Adding" cards above; take big steps slowly, save and keep learning`)
        : T(`大运${dy.p.name}${how}：这十年平稳，按上面的方法慢慢补`, `The ${CAL.gzText(dy.p)} luck pillar ${how}: a steady decade — keep adding your favourable elements`));
      const nx = ch.luck.list[ch.luck.list.indexOf(dy) + 1];
      if (nx) {
        const g = (fv(CAL.stemEl(nx.p.stem)) + fv(CAL.BRANCH_EL[nx.p.branch])) / 2;
        tips.push(T(`下一步大运${nx.p.name}（${new Date(nx.from).getFullYear()} 年起）：${g > 0 ? "偏喜用，会更顺" : g < 0 ? "偏忌，提前打好底子" : "喜忌参半，平稳"}`,
                    `Next luck pillar ${CAL.gzText(nx.p)} (from ${new Date(nx.from).getFullYear()}): ${g > 0 ? "leans favourable" : g < 0 ? "leans unfavourable — build a cushion beforehand" : "about even"}`));
      }
    }
    const tzName = ch.place && ch.place.tz;
    const Lnow = zw ? F.lunarOn(new Date(ms), tzName) : null;
    const ageNow = Lnow ? Lnow.year - zw.lunarYear + 1 : null;
    const dc = zw && ageNow != null ? (zw.cells.find(c => ageNow >= c.daxian[0] && ageNow <= c.daxian[1]) || null) : null;
    if (dc) {
      basis.push(T(`紫微大限在${palN(dc)}（虚岁 ${dc.daxian[0]}–${dc.daxian[1]}，当前虚岁 ${ageNow}，按农历年计，宫干${dc.stemZh}）`, `Zi Wei decade in the ${palN(dc)} (ages ${dc.daxian[0]}–${dc.daxian[1]}, current lunar age ${ageNow}, palace stem ${dc.stemPy})`));
      tips.push(T(`紫微大限走到${palN(dc)}：这十年“${dc.palaceDesc}”的事是重点`, `Your Zi Wei decade is in the ${palN(dc)}: ${dc.palaceDesc} is this decade's theme`));
      const jiIn = [...dc.majors, ...dc.minors].filter(s => s.hua && s.hua.key === "ji"), shaIn = dc.minors.filter(s => s.kind === "warn");
      const helpIn = dc.minors.filter(s => ["lucun", "tiankui", "tianyue", "zuofu", "youbi"].includes(s.id)).concat([...dc.majors, ...dc.minors].filter(s => s.hua && s.hua.key === "lu"));
      if (jiIn.length) tips.push(T(`这一宫有生年化忌（${jiIn.map(s => s.zh).join("、")}）：这十年这方面更要用心`, `This palace holds the natal Ji (${jiIn.map(starN).join(", ")}): give this area extra care this decade`));
      if (shaIn.length) tips.push(T(`这一宫有煞星${shaIn.map(s => s.zh).join("、")}：多一分小心`, `This palace holds ${shaIn.map(s => s.en).join(", ")}: take a little extra care`));
      if (helpIn.length) tips.push(T(`这一宫有${[...new Set(helpIn.map(s => s.zh))].join("、")}：可以借力`, `This palace holds ${[...new Set(helpIn.map(starN))].join(", ")}: help is at hand`));
      // 大限四化：按所选四化派别起四化，看化禄、化忌进哪一宫
      const sihuaTab = (ZW.SIHUA_SCHOOLS && ZW.SIHUA_SCHOOLS[zw.sihuaSchool]) || ZW.SIHUA;
      const hua = sihuaTab[dc.stem], where = id => zw.majorPos[id] != null ? zw.majorPos[id] : zw.minorPos[id];
      const lb = where(hua[0]), jb = where(hua[3]);
      if (lb != null) tips.push(T(`大限化禄（${starIdN(hua[0])}）进${palN(zw.cells[lb])}：这十年的机会多在“${zw.cells[lb].palaceDesc}”`, `Decade Lu (${starIdN(hua[0])}) enters the ${palN(zw.cells[lb])}: this decade's openings lie in ${zw.cells[lb].palaceDesc}`));
      if (jb != null) tips.push(T(`大限化忌（${starIdN(hua[3])}）进${palN(zw.cells[jb])}：这十年“${zw.cells[jb].palaceDesc}”方面多留心`, `Decade Ji (${starIdN(hua[3])}) enters the ${palN(zw.cells[jb])}: watch ${zw.cells[jb].palaceDesc} this decade`));
    }
    if (!dy && !ch.gender) tips.push(T("在第 1 步选了性别，才能排大运和紫微大限。", "Choose a gender in step 1 to see the luck pillars and Zi Wei decades."));
    if (tips.length) cards.push({ id: "decade", kind: "info", tag: T("这十年", "This decade"), title: T("这十年的重点", "This decade's focus"), short: T("这十年", "this decade"), basis: basis.join(T("；", "; ")), tips });
    return cards;
  }

  // ---------- 每天先做的几件事（按稳定 id 选取，不依赖文案字符串） ----------
  function dailyList(ch, bz, zwCards) {
    const a = ch.an, f0 = a.fav[0], ask = A(), out = [];
    const src = (sys, what) => T(`${sys} · ${what}`, `${sys} · ${what}`);
    const BZ = T("八字", "BaZi"), ZWN = T("紫微", "Zi Wei");
    out.push({ text: t2(EL_HABIT[f0][0]), src: src(BZ, T(`补${el(f0)}`, `add ${el(f0)}`)) });
    out.push({ text: T(`每天穿戴或随身用一点${ask.EL_COLOR[f0][0].split("、")[0]}`, `Wear or carry a little ${ask.EL_COLOR[f0][1].split(", ")[0]} each day`), src: src(BZ, T(`补${el(f0)}`, `add ${el(f0)}`)) });
    const th = bz.find(c => c.id === "climate");
    out.push(th ? { text: th.tips[0], src: src(BZ, T("调候", "climate")) } : { text: t2(EL_TIME[f0]).split(T("：", ": "))[0], src: src(BZ, T(`补${el(f0)}`, `add ${el(f0)}`)) });
    const ten = bz.find(c => c.id && c.id.startsWith("ten-")) || bz.find(c => c.id === "strength" && c.kind === "fix");
    if (ten) out.push({ text: ten.tips[0], src: src(BZ, ten.short) });
    if (zwCards) {
      const ji = zwCards.find(c => c.id === "zw-ji");
      if (ji) out.push({ text: ji.tips[0], src: src(ZWN, ji.short) });
      const mg = zwCards.find(c => c.id === "zw-ming");
      const s = ch.zw.effectiveMajors(ch.zw.byPalace.ming).list.find(x => STAR_WEAK[x.id]);
      if (mg && s) { const fx = t2(STAR_WEAK[s.id][1]); out.push({ text: fx.charAt(0).toUpperCase() + fx.slice(1), src: src(ZWN, mg.short) }); }
    }
    return out.slice(0, 6);
  }

  function build(ch, ms = Date.now(), opts = {}) {
    const bazi = baziPart(ch, opts), ziwei = ziweiPart(ch), plus = plusPart(ch, ms);
    const southFlipMonth = !!(ch.zw && ch.zw.southFlipMonth);
    const southNote = ch.sh === "flip"
      ? T("月柱对调模式同时把紫微斗数的出生月也加了六个月（命宫、身宫和辅弼位置随之改变）。", "Flip-month mode also shifts the Zi Wei birth month by six months (moving Ming, Body, Zuo Fu and You Bi).")
      : null;
    // south：南半球出生时，三种算法各自的喜用和调候（页面上说明用的是哪一种、别的算法差在哪里）
    return { bazi, ziwei, plus, daily: dailyList(ch, bazi, ziwei), south: ch.shAlt ? { sh: ch.sh, alts: ch.shAlt, southFlipMonth, note: southNote } : null };
  }

  window.GEPRemedy = { build, EL_TIME, EL_FOOD, EL_HABIT, EL_AVOID, TEN, JI_PAL, JI_STAR, STAR_WEAK, SHA_TIP, AREA_TIP };
})();
